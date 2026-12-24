import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { loginAs } from "./helpers";

/**
 * Lot L + M — veille juridique : extraction proposée (articles retenus + règle
 * dégagée + conditions, bornés aux verbatims) puis décision humaine après
 * **lecture côte à côté** (drawer : texte/dispositif à gauche, règle à droite).
 *
 * Publication grainée **en début de test** (même approche que `veille.spec.ts`)
 * : chaque tentative repart d'un état vierge, le retry reste déterministe.
 * L'extraction tourne en mock (`VERIF_IA_PROVIDER=mock` du webServer) : aucun
 * appel réseau.
 *
 * Scénario : le juriste lit dans le drawer (dispositif + conditions) mais ne
 * valide PAS et ne corrige PAS ; le rôle admin est pris après déconnexion
 * (`/login` redirige sinon vers le dashboard déjà ouvert) → l'admin ouvre le
 * drawer, **corrige la règle via le formulaire d'édition** (brouillon en base,
 * retour à la consultation) puis **valide depuis le drawer** → la publication
 * quitte « À lire » pour « Promues », la faille apparaît **ACTIVE avec le
 * template pré-rédigé porté par la proposition** (lot 3 — aucun chip « Template
 * à rédiger ») dans la bibliothèque, avec la règle corrigée.
 */

// Les deux scénarios cliquent « Extraire les propositions » — un bouton de lot
// qui traite **toutes** les sources pendantes. En `fullyParallel` (config
// globale), leurs grains respectifs s'extraient mutuellement et l'assertion
// « non extraite » devenait un flaky documenté ; le mode séquentiel supprime
// la course sans toucher aux autres specs.
test.describe.configure({ mode: "serial" });

const TITRE = "Annulation avis contravention — défaut de motivation E2E veille";
const TITRE_REFUS = "Refus synchronisé veille — écartement bibliothèque E2E";

function databaseUrl(): string {
  return (
    process.env.DATABASE_URL ??
    "postgresql://johndoe:gTLwM3AhRdZmQk7nSiUpJE2q@localhost:5432/mydb?schema=public"
  );
}

/**
 * Le contenu contient un article littéral (« article L. 121-1 ») : l'extraction
 * mock en repère un, et la citation stockée est une tranche verbatim du contenu
 * (exigée par le garde-fou anti-hallucination du parser). Le **dispositif**
 * (« DÉCIDE : ») est aussi présent : le drawer l'affiche par défaut (extraction
 * locale, sans IA).
 */
const CONTENU =
  "Le Tribunal administratif de Nice, statuant sur la contestation d'un avis de contravention dressé au titre de l'article L. 121-1 du code de la route pour excès de vitesse, a annulé la décision attaquée en raison d'un défaut de motivation de l'arrêté attaqué, la juridiction retenant que l'autorité n'avait pas établi la régularité du contrôle effectué par l'agent assermenté au moment des faits, ni la concordance des relevés produits avec l'appareil de contrôle utilisé." +
  "\n\nDÉCIDE :\nArticle 1er : La décision attaquée est annulée et l'avis de contravention contesté est refusé.";

async function grainerSource(id: string, titre: string): Promise<void> {
  const citation = CONTENU.slice(0, 220) + "…";
  const c = new Client({ connectionString: databaseUrl() });
  await c.connect();
  try {
    await c.query(
      `
      INSERT INTO "SourceJuridique" (
        id, "cle", "idDila", source, nature, titre, juridiction, "dateSource",
        reference, ecli, url, contenu, citations, "matchsCore", "matchsAppui",
        score, "brouillonRegle", statut, "createdAt"
      ) VALUES (
        $4, $4, 'JURI-' || $4, 'JADE',
        'ARRET', $1,
        'Cour administrative d''appel de Marseille', '2026-10-01',
        'E2E-VEILLE-1', 'ECLI:FR:CAA:2026:' || $4, NULL,
        $2, $3::jsonb, '["excès de vitesse"]'::jsonb, '["motivation"]'::jsonb,
        99, 'Brouillon E2E — à reprendre par le juriste.', 'NOUVEAU', now()
      )
      ON CONFLICT ("cle") DO UPDATE SET
        statut = 'NOUVEAU',
        proposition = NULL,
        "failleId" = NULL,
        "reviewedAt" = NULL,
        "reviewedBy" = NULL,
        score = 99,
        contenu = EXCLUDED.contenu,
        citations = EXCLUDED.citations,
        titre = EXCLUDED.titre
      `,
      [titre, CONTENU, JSON.stringify([citation]), id],
    );
  } finally {
    await c.end();
  }
}

/** État de la faille liée à la publication de ce test (assertion SQL déterministe). */
async function etatFailleLiee(): Promise<{
  regle: string | null;
  template: string | null;
  statut: string | null;
}> {
  const c = new Client({ connectionString: databaseUrl() });
  await c.connect();
  try {
    const r = await c.query<{ regle: string | null; template: string | null; statut: string | null }>(
      `SELECT f.regle, f."templateLettre" AS template, f.statut
         FROM "SourceJuridique" s
         JOIN "FailleJuridique" f ON f.id = s."failleId"
        WHERE s.id = 'e2e-veille-proposition'`,
    );
    return {
      regle: r.rows[0]?.regle ?? null,
      template: r.rows[0]?.template ?? null,
      statut: r.rows[0]?.statut ?? null,
    };
  } finally {
    await c.end();
  }
}

test("veille : extraction proposée puis validation admin", async ({ page }) => {
  // Suite complète en parallèle : extraction + édition + validation + détails
  // de la bibliothèque dépasseraient les 30 s par défaut.
  test.slow();
  await grainerSource("e2e-veille-proposition", TITRE);

  // --- Admin : extraction (le lot est réservé à l'admin) ------------------
  await loginAs(page, "e2e-admin@test.local");
  await page.goto("/dashboard/juriste/veille");

  const carte = page.locator("article", { hasText: TITRE }).first();
  await expect(carte).toBeVisible();
  const encart = carte.getByTestId("proposition-encart");
  await expect(encart).toContainText("non extraite");

  // L'extraction n'est plus un bouton unitaire : l'admin lance le lot
  // « Extraire les propositions » en haut de la file.
  await page.getByTestId("extraire-lot").click();
  await expect(encart).toContainText("Proposition extraite", {
    timeout: 15_000,
  });
  // Article littéral du contenu, repéré par l'extraction mock.
  await expect(encart).toContainText("article L. 121-1");
  await expect(encart).toContainText("Règle dégagée");
  // Auto-proposition : la fin de l'extraction crée une faille PROPOSEE liée.
  await expect(carte.getByTestId("faille-proposee")).toBeVisible({
    timeout: 15_000,
  });

  // --- Juriste : lecture côte à côté (drawer), jamais de validation --------
  await page.getByRole("button", { name: "Déconnexion" }).click();
  await page.waitForURL("/", { timeout: 5_000 });
  await loginAs(page, "e2e-juriste@test.local");
  await page.goto("/dashboard/juriste/veille");
  const carteJuriste = page.locator("article", { hasText: TITRE }).first();
  await expect(carteJuriste).toBeVisible();
  // Le juriste ne voit jamais le bouton de validation.
  await expect(carteJuriste.getByTestId("valider-proposition")).toHaveCount(0);
  await expect(carteJuriste).toContainText(
    "En attente de validation par un administrateur",
  );

  await carteJuriste.getByTestId("lire-decision").click();
  const drawer = page.getByTestId("lecture-drawer");
  await expect(drawer).toBeVisible();
  // Dispositif extrait localement affiché par défaut (« DÉCIDE : » du seed).
  await expect(page.getByTestId("lecture-texte")).toContainText(
    "Article 1er : La décision attaquée est annulée",
  );
  // Bascule vers le texte intégral.
  await drawer.getByRole("button", { name: "Texte intégral" }).click();
  await expect(page.getByTestId("lecture-texte")).toContainText(
    "Tribunal administratif de Nice",
  );
  // Règle dégagée + conditions d'application à droite.
  await expect(page.getByTestId("lecture-regle")).toContainText(
    "Simulation (mock)",
  );
  await expect(page.getByTestId("lecture-conditions").locator("li")).toHaveCount(
    1,
  );
  // Template de lettre pré-rédigé par l'extraction (lot 3) : visible en
  // lecture, juriste compris — jamais éditable avant la validation admin.
  await expect(page.getByTestId("lecture-template")).toContainText("{nom}");
  // Le juriste lit mais ne valide jamais depuis le drawer (ni ne corrige).
  await expect(page.getByTestId("lecture-valider")).toHaveCount(0);
  await expect(page.getByTestId("lecture-modifier")).toHaveCount(0);
  await expect(drawer).toContainText(
    "En attente de validation par un administrateur",
  );
  await page.getByTestId("lecture-fermer").click();
  await expect(drawer).toHaveCount(0);

  // --- Admin : lecture puis validation **depuis le drawer** → ACTIVE -------
  // Changement de rôle : on se déconnecte d'abord, sinon `/login` redirige
  // vers le dashboard déjà ouvert et `loginAs` n'y trouve plus de formulaire.
  await page.getByRole("button", { name: "Déconnexion" }).click();
  await page.waitForURL("/", { timeout: 5_000 });

  await loginAs(page, "e2e-admin@test.local");
  await page.goto("/dashboard/juriste/veille");

  const carteAdmin = page.locator("article", { hasText: TITRE }).first();
  await expect(carteAdmin).toBeVisible();
  await expect(carteAdmin.getByTestId("proposition-encart")).toContainText(
    "Proposition extraite (IA)",
  );
  await carteAdmin.getByTestId("lire-decision").click();
  const drawerAdmin = page.getByTestId("lecture-drawer");
  await expect(drawerAdmin).toBeVisible();
  await expect(page.getByTestId("lecture-texte")).toContainText("DÉCIDE :");
  await expect(page.getByTestId("lecture-conditions").locator("li")).toHaveCount(
    1,
  );

  // --- Correction par l'admin (lot O) : édition dans le drawer ------------
  // Lecture seule d'abord, puis « Modifier la proposition » : la règle est
  // corrigée, enregistrée (brouillon → écrit en base, pas de faille) et
  // relue depuis la base avant la validation finale.
  await page.getByTestId("lecture-modifier").click();
  await expect(page.getByTestId("lecture-form-correction")).toBeVisible();
  // Le template pré-rédigé est proposé en édition (saisie humaine libre).
  await expect(page.getByTestId("lecture-template-edit")).toBeVisible();
  await expect(page.getByTestId("lecture-template-edit")).toContainText("{nom}");
  await page.getByTestId("lecture-regle-edit").fill(
    "La juridiction annule l'avis pour défaut de motivation — règle corrigée par l'admin E2E.",
  );
  await page.getByTestId("lecture-enregistrer").click();
  // Retour automatique à la consultation : la valeur affichée vient de la base.
  await expect(page.getByTestId("lecture-regle")).toContainText(
    "règle corrigée par l'admin E2E",
    { timeout: 15_000 },
  );

  await page.getByTestId("lecture-valider").click();

  // La publication est promue : elle quitte l'onglet « À lire ».
  await expect(page.locator("article", { hasText: TITRE })).toHaveCount(0, {
    timeout: 15_000,
  });
  await page.goto("/dashboard/juriste/veille?s=PROMU");
  await expect(
    page.locator("article", { hasText: TITRE }).first(),
  ).toBeVisible();

  // La faille créée porte la règle **corrigée** (la validation utilise les
  // valeurs enregistrées, plus la proposition IA brute) et le **template
  // pré-rédigé** porté par la proposition (lot 3) — elle est ACTIVE et peut
  // déjà nourrir une lettre après relecture du juriste. (Vérifié en SQL sur
  // la faille liée : la recherche `?q=` remonte aussi les failles de runs
  // précédents, inaptes à porter une assertion par compte de chips.)
  const liee = await etatFailleLiee();
  expect(liee.regle).toContain("règle corrigée par l'admin E2E");
  expect(liee.statut).toBe("ACTIVE");
  expect(liee.template).toContain("{nom}");

  // Faille née de la veille : chip « Proposition (veille) » (flip depuis le
  // drawer — la source liée est promue en même temps).
  await page.goto(
    "/dashboard/juriste/failles?q=" +
      encodeURIComponent("défaut de motivation E2E"),
  );
  await expect(page.getByText(TITRE).first()).toBeVisible();
  await expect(page.getByTestId("chip-veille").first()).toBeVisible();
});

/** État croisé faille/source pour le scénario de refus synchronisé. */
async function etatRefus(): Promise<{ faille: string | null; source: string }> {
  const c = new Client({ connectionString: databaseUrl() });
  await c.connect();
  try {
    const r = await c.query<{ faille: string | null; source: string }>(
      `SELECT f.statut AS faille, s.statut AS source
         FROM "SourceJuridique" s
         LEFT JOIN "FailleJuridique" f ON f.id = s."failleId"
        WHERE s.id = 'e2e-veille-refus'`,
    );
    return {
      faille: r.rows[0]?.faille ?? null,
      source: r.rows[0]?.source ?? "?",
    };
  } finally {
    await c.end();
  }
}

test("veille : le refus depuis la bibliothèque écarte la faille et sa source", async ({ page }) => {
  test.slow();
  await grainerSource("e2e-veille-refus", TITRE_REFUS);

  // --- Admin : extraction → auto-proposition PROPOSEE liée --------------
  await loginAs(page, "e2e-admin@test.local");
  await page.goto("/dashboard/juriste/veille");
  const carte = page.locator("article", { hasText: TITRE_REFUS }).first();
  await expect(carte).toBeVisible();
  await page.getByTestId("extraire-lot").click();
  await expect(carte.getByTestId("faille-proposee")).toBeVisible({
    timeout: 15_000,
  });
  expect(await etatRefus()).toEqual({ faille: "PROPOSEE", source: "NOUVEAU" });

  // --- Admin : « Écarter (Inactive) » depuis la bibliothèque --------------
  await page.goto(
    "/dashboard/juriste/failles?f=PROPOSEE&q=" +
      encodeURIComponent(TITRE_REFUS),
  );
  const boutonEcarter = page.getByRole("button", {
    name: "Écarter (Inactive)",
  });
  await expect(boutonEcarter.first()).toBeVisible();
  await expect(page.getByTestId("chip-veille").first()).toBeVisible();
  await boutonEcarter.first().click();

  // Les deux tables basculent ensemble (invariant « la source suit la faille »).
  await expect
    .poll(async () => etatRefus(), { timeout: 15_000 })
    .toEqual({ faille: "INACTIVE", source: "ECARTE" });
});

/**
 * Veille 2.0 — décision PERDANTE : le marqueur `PERDANT` dans le titre pilote
 * l'extraction mock (statut d'analyse déterministe). Invariants vérifiés :
 * badge rouge dans le drawer, aucun template ni question, **aucune faille
 * auto-créée** (l'IA n'écartera jamais seule — D1 : le clic admin « Écarter »
 * reste la seule voie), le juriste ne valide jamais.
 */
test("veille 2.0 : décision perdante → badge rouge, zéro template, aucune faille auto-créée", async ({ page }) => {
  test.slow();
  const TITRE_PERDANT =
    "Rejet du recours PERDANT — contestation non fondée E2E veille 2.0";
  await grainerSource("e2e-veille-perdant", TITRE_PERDANT);

  await loginAs(page, "e2e-admin@test.local");
  await page.goto("/dashboard/juriste/veille");
  const carte = page.locator("article", { hasText: TITRE_PERDANT }).first();
  await expect(carte).toBeVisible();

  await page.getByTestId("extraire-lot").click();
  await expect(carte.getByTestId("proposition-encart")).toContainText(
    "Proposition extraite",
    { timeout: 15_000 },
  );
  // Invariant D1 : jamais de faille auto-créée sur une décision perdante.
  await expect(carte.getByTestId("faille-proposee")).toHaveCount(0);

  // Drawer : badge PERDANT rouge, zéro template, zéro question.
  await carte.getByTestId("lire-decision").click();
  const drawer = page.getByTestId("lecture-drawer");
  await expect(drawer).toBeVisible();
  await expect(page.getByTestId("badge-statut-analyse")).toContainText(
    "perdante",
  );
  await expect(page.getByTestId("badge-statut-analyse")).toContainText(
    "l'IA n'écartera jamais seule",
  );
  await expect(page.getByTestId("lecture-template")).toHaveCount(0);
  await expect(page.getByTestId("lecture-template-refere")).toHaveCount(0);
  await expect(page.getByTestId("lecture-template-gracieux")).toHaveCount(0);
  await expect(page.getByTestId("lecture-questions")).toHaveCount(0);
  // La lecture et l'analyse restent affichées (règle + conditions + analyse).
  await expect(page.getByTestId("lecture-regle")).toContainText(
    "Simulation (mock)",
  );
  await expect(page.getByTestId("lecture-analyse")).toBeVisible();
  // L'admin peut valider/écarter ; le juriste ne valide jamais (couvert par
  // le scénario 1).
  await page.getByTestId("lecture-fermer").click();
  await expect(drawer).toHaveCount(0);
});
