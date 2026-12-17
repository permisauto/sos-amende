import { describe, it, expect } from "vitest";
import {
  FAILLES_PACK_ACTIVES,
  activerPropositionsCompletes,
  estActivable,
  estReglePlaceholder,
  injecterFaillesPack,
  manquantsPourActivation,
  messageActivationBloquee,
  referencesVerifiees,
} from "@/lib/failles";

/**
 * Le garde-fou d'activation protège le moteur ET les lettres : une faille
 * ACTIVE sans règle dégagée ni template produirait une lettre vide.
 */
describe("failles — activation", () => {
  const COMPLETE = {
    regle: "L'article L. 224-16 impose la notification de l'avis de contravention.",
    templateLettre: "Madame {nom}, votre avis de contravention n'a pas été notifié…",
  };

  it("accepte une faille complète", () => {
    expect(manquantsPourActivation(COMPLETE)).toEqual([]);
    expect(estActivable(COMPLETE)).toBe(true);
    expect(messageActivationBloquee(COMPLETE)).toBeNull();
  });

  it("refuse une « règle » réduite au marqueur du secours local (incident 2026-10-18)", () => {
    // Cas réel : faille `ACTIVE` issue du secours local de la veille — la
    // « règle » ne fait que citer la tête du texte (ici la paraphrase d'un
    // rejet) et la lettre est un squelette mécanique. Elle était envoyable.
    const placeholder = {
      regle:
        "Extraction locale (sans IA) — citation de tête retenue : « 1°) d'ordonner la suspension de l'exécution »",
      templateLettre: COMPLETE.templateLettre,
    };
    expect(estReglePlaceholder(placeholder.regle)).toBe(true);
    expect(manquantsPourActivation(placeholder)).toEqual(["regle"]);
    expect(estActivable(placeholder)).toBe(false);
    expect(messageActivationBloquee(placeholder)).toMatch(/règle/i);
  });

  it("estReglePlaceholder ne confond pas une vraie règle avec le marqueur", () => {
    expect(estReglePlaceholder(COMPLETE.regle)).toBe(false);
    expect(estReglePlaceholder(null)).toBe(false);
    expect(estReglePlaceholder("")).toBe(false);
  });

  it("refuse une proposition de veille (règle et template vides)", () => {
    // Cas réel d'une proposition dont la rédaction reste à faire.
    const veille = { regle: null, templateLettre: "" };
    expect(manquantsPourActivation(veille)).toEqual(["regle", "templateLettre"]);
    expect(estActivable(veille)).toBe(false);
    expect(messageActivationBloquee(veille)).toMatch(/règle dégagée et template/i);
  });

  it("refuse une règle manquante alors que le template existe", () => {
    const f = { regle: null, templateLettre: COMPLETE.templateLettre };
    expect(manquantsPourActivation(f)).toEqual(["regle"]);
    expect(messageActivationBloquee(f)).toMatch(/règle/i);
    expect(messageActivationBloquee(f)).not.toMatch(/template de lettre absent/i);
  });

  it("refuse un template manquant alors que la règle existe", () => {
    const f = { regle: COMPLETE.regle, templateLettre: "   " };
    expect(manquantsPourActivation(f)).toEqual(["templateLettre"]);
    expect(messageActivationBloquee(f)).toMatch(/template de lettre absent/i);
  });

  it("traite les espaces seuls comme un champ vide", () => {
    expect(manquantsPourActivation({ regle: "   ", templateLettre: "\n\t" })).toEqual([
      "regle",
      "templateLettre",
    ]);
  });

  it("ne signale que les champs réellement vides", () => {
    const f = { regle: "règle complète", templateLettre: "lettre complète" };
    expect(estActivable(f)).toBe(true);
  });

  it("refuse une proposition de veille sans lettre même avec un référé (SUSPENSION)", () => {
    // Verrou 2026-10-18 : `validerPropositionSource` passe désormais par
    // `estActivable`. Un `templateRefere` ne remplace pas la lettre au fond —
    // la faille doit rester PROPOSEE tant que `templateLettre` est vide.
    expect(
      estActivable({ regle: "obligation préalable au contradictoire", templateLettre: "" }),
    ).toBe(false);
  });
});

/**
 * Synchronisation manuelle de l'admin : « Synchroniser et activer » passe en
 * ACTIVE toutes les propositions complètes en un lot — et **seulement** elles.
 */
describe("activerPropositionsCompletes", () => {
  const COMPLETE = {
    id: "faille-complete",
    regle: "L'article impose la notification préalable.",
    templateLettre: "Je conteste pour absence de notification…",
  };
  const INCOMPLETE = {
    id: "faille-stationnement-panneau",
    regle: "Le panneau doit être perceptible.",
    templateLettre: "",
  };

  function fakeDep(proposees: Array<{ id: string; regle: string | null; templateLettre: string | null; jurisprudence?: unknown }>) {
    const updates: Array<{ where: unknown; data: unknown }> = [];
    const dep = {
      failleJuridique: {
        findMany: async () => proposees,
        update: async (args: { where: unknown; data: unknown }) => {
          updates.push(args);
          return {};
        },
      },
    };
    return { dep, updates };
  }

  it("active les propositions complètes et laisse les incomplètes", async () => {
    const { dep, updates } = fakeDep([COMPLETE, INCOMPLETE]);
    const bilan = await activerPropositionsCompletes(dep as never);

    expect(bilan.activees).toEqual(["faille-complete"]);
    expect(bilan.ignorees).toBe(1);
    expect(bilan.examinees).toBe(2);
    expect(updates).toHaveLength(1);
    expect(updates[0]?.data).toEqual({ statut: "ACTIVE", jurisprudence: [] });
    expect(updates[0]?.where).toEqual({ id: "faille-complete" });
  });

  it("ne conserve à l'activation que les références vérifiées", async () => {
    const verifiee = { juridiction: "CE", numero: "427431", verifiee: true };
    const brute = { reference: "2432996" };
    const { dep, updates } = fakeDep([
      { ...COMPLETE, jurisprudence: [verifiee, brute] },
    ]);
    await activerPropositionsCompletes(dep as never);

    expect(updates[0]?.data).toEqual({
      statut: "ACTIVE",
      jurisprudence: [verifiee],
    });
  });

  it("n'écrit rien quand aucune proposition n'est complète", async () => {
    const { dep, updates } = fakeDep([INCOMPLETE]);
    const bilan = await activerPropositionsCompletes(dep as never);

    expect(bilan.activees).toEqual([]);
    expect(bilan.ignorees).toBe(1);
    expect(updates).toHaveLength(0);
  });

  it("renvoie un bilan à zéro sans appel d'écriture sans proposition", async () => {
    const { dep, updates } = fakeDep([]);
    const bilan = await activerPropositionsCompletes(dep as never);

    expect(bilan).toEqual({ activees: [], ignorees: 0, examinees: 0 });
    expect(updates).toHaveLength(0);
  });
});

/**
 * Exception Pack 3F/48SI : les 4 failles validées produit sont injectées en
 * ACTIVE à chaque synchronisation du catalogue — et **seulement** elles.
 */
describe("injecterFaillesPack (injection pack 3F/48SI)", () => {
  const COMPLET = {
    regle: "La suspension d'urgence doit être prononcée dans les 72 heures.",
    templateLettre: "Je conteste la décision de suspension…",
  };

  function fakeDep(
    proposees: Array<{ id: string; regle: string | null; templateLettre: string | null; jurisprudence?: unknown }>,
  ) {
    const updates: Array<{ where: unknown; data: unknown }> = [];
    const dep = {
      failleJuridique: {
        findMany: async () => proposees,
        update: async (args: { where: unknown; data: unknown }) => {
          updates.push(args);
          return {};
        },
      },
    };
    return { dep, updates };
  }

  it("porte exactement les 17 ids validés (4 pack 3F/48SI + 13 FPS)", () => {
    expect([...FAILLES_PACK_ACTIVES].sort()).toEqual([
      "faille-3f-defaut-motivation",
      "faille-3f-delai-retention",
      "faille-48si-defaut-info",
      "faille-48si-plafond-8pts",
      "faille-fps-01-mentions-avis",
      "faille-fps-02-erreur-plaque",
      "faille-fps-03-redevance-payee",
      "faille-fps-04-vehicule-vendu",
      "faille-fps-05-vehicule-vole",
      "faille-fps-06-carte-mobilite-inclusion",
      "faille-fps-07-abonnement-resident",
      "faille-fps-08-signalisation-insuffisante",
      "faille-fps-09-horodateur-panne",
      "faille-fps-10-notification-mauvaise-adresse",
      "faille-fps-11-majoration-irreguliere",
      "faille-fps-12-incoherence-zone-tarif",
      "faille-fps-13-erreur-delais",
    ]);
    expect(FAILLES_PACK_ACTIVES).not.toContain("faille-3f-incompetence");
    expect(FAILLES_PACK_ACTIVES).not.toContain(
      "faille-48si-stage-avant-notification",
    );
  });

  it("n'active que les ids du pack et garde le verrou statut PROPOSEE", async () => {
    const { dep, updates } = fakeDep([
      { id: "faille-3f-delai-retention", ...COMPLET },
      { id: "faille-suspension-sans-contradictoire", ...COMPLET },
    ]);
    const activees = await injecterFaillesPack(dep as never);

    expect(activees).toEqual(["faille-3f-delai-retention"]);
    expect(updates).toHaveLength(1);
    expect(updates[0]?.data).toEqual({ statut: "ACTIVE", jurisprudence: [] });
    expect(updates[0]?.where).toEqual({
      id: "faille-3f-delai-retention",
      statut: "PROPOSEE",
    });
  });

  it("une faille pack incomplète n'est jamais injectée (même garde-fou)", async () => {
    const { dep, updates } = fakeDep([
      { id: "faille-48si-defaut-info", regle: "…", templateLettre: "   " },
    ]);
    const activees = await injecterFaillesPack(dep as never);

    expect(activees).toEqual([]);
    expect(updates).toHaveLength(0);
  });

  it("rien à promouvoir → aucune écriture (idempotent)", async () => {
    const { dep, updates } = fakeDep([]);
    const activees = await injecterFaillesPack(dep as never);

    expect(activees).toEqual([]);
    expect(updates).toHaveLength(0);
  });
});
describe("referencesVerifiees", () => {
  it("ne garde que les entrées explicitement vérifiées", () => {
    expect(
      referencesVerifiees([
        { numero: "a", verifiee: true },
        { numero: "b" },
        { numero: "c", verifiee: false },
      ]),
    ).toEqual([{ numero: "a", verifiee: true }]);
  });

  it("tolère une valeur absente ou invalide", () => {
    expect(referencesVerifiees(null)).toEqual([]);
    expect(referencesVerifiees(undefined)).toEqual([]);
    expect(referencesVerifiees("texte")).toEqual([]);
    expect(referencesVerifiees([null, "x"])).toEqual([]);
  });
});
