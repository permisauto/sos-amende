import { expect, test, type Browser } from "@playwright/test";
import { analyserDossier, createDossier, loginAs, loginAsJuriste, creerClientE2E } from "./helpers";

async function signerLettre(page: import("@playwright/test").Page) {
  // Si une signature a déjà été réutilisée (P2 : case « Réutiliser ma
  // signature enregistrée »), on la décoche pour retrouver le canvas de
  // signature — le test trace toujours une nouvelle signature.
  const caseReutiliser = page.getByRole("checkbox", {
    name: /Réutiliser ma signature enregistrée/,
  });
  if (await caseReutiliser.isVisible().catch(() => false)) {
    await caseReutiliser.uncheck();
  }
  const canvas = page.locator("canvas").first();
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 20, box.y + 40, { steps: 8 });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 40, {
    steps: 8,
  });
  await page.mouse.move(box.x + box.width - 20, box.y + 30, { steps: 8 });
  await page.mouse.up();
  await page
    .getByRole("button", { name: "Signer et générer le PDF" })
    .click();
  // Lettre validée par le juriste + signée → dépôt assisté : le dossier reste
  // PRET, le client dépose sa contestation sur le portail officiel puis la
  // marque comme déposée (plus d'envoi automatique). Patience large : la
  // génération du PDF s'ajoute à la charge des specs parallèles sur le même
  // compte client (production de plusieurs signatures simultanées).
  await expect(
    page.getByRole("button", { name: /déposé ma contestation/ }).first(),
  ).toBeVisible({ timeout: 20_000 });
}

async function approuverLettre(browser: Browser, dossierId: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await loginAsJuriste(page);

  // Confirmer que la session est bien celle du juriste
  await expect(page.getByText("Juriste E2E", { exact: true })).toBeVisible();

  await page.goto(`/dashboard/juriste/${dossierId}`);
  await page
    .getByLabel("Canal d'envoi de la contestation")
    .selectOption("ANTAI");
  await page
    .getByRole("button", { name: "Valider la lettre" })
    .click();
  // Lettre validée : en attente de la signature du client (Cas B) ou déjà
  // signée via la signature du profil (Cas A, dossier PRET). Le libellé stable
  // (timeline juriste) apparaît dans les deux cas.
  await expect(
    page.getByText("Validation par le juriste", { exact: true }),
  ).toBeVisible();

  await ctx.close();
}

async function decisionOmpJuriste(browser: Browser, dossierId: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await loginAsJuriste(page);

  await page.goto(`/dashboard/juriste/${dossierId}`);

  await expect(
    page.getByText("Dossier envoyé — contestation transmise", {
      exact: true,
    }),
  ).toBeVisible();
  // La lettre envoyée reste visible et téléchargeable côté juriste (B)
  await expect(
    page.getByRole("link", { name: "Télécharger la lettre (PDF)" }).first(),
  ).toBeVisible();

  // Suivi post-envoi : le juriste enregistre la décision OMP → dossier Résolu
  await page
    .getByLabel("Décision de l'OMP")
    .selectOption({ label: "Requête acceptée (amende annulée)" });
  await page
    .getByLabel("Note (optionnelle, affichée au client)")
    .fill("Annulation confirmée par l'OMP.");
  await page.getByRole("button", { name: "Enregistrer la décision" }).click();
  await expect(
    page.getByText("Décision OMP enregistrée, dossier résolu.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Dossier résolu — décision : requête acceptée",
    }),
  ).toBeVisible();

  await ctx.close();
}

test("flux complet : dépôt → analyse → validation juriste → signature → dépôt assisté client → décision OMP", async ({
  page,
  browser,
}) => {
  test.slow();

  // Compte client unique pour ce test (isolation complète, avec crédits)
  const email = await creerClientE2E("flux-complet");
  await loginAs(page, email);

  const dossierId = await createDossier(page);
  await analyserDossier(page);

  // Le client voit sa lettre, en attente de validation du juriste
  await expect(
    page.getByText("En attente de validation du juriste", { exact: false }),
  ).toBeVisible();

  // Le juriste approuve la lettre → signature du client (Cas B) ou dossier
  // déjà PRET (Cas A, signature du profil réutilisée)
  await approuverLettre(browser, dossierId);
  await page.goto(`/dashboard/cases/${dossierId}`);

  // Le client signe (si le canvas est affiché). Si la lettre a déjà été
  // signée via la signature du profil (Cas A), le bloc dépôt assisté est déjà
  // affiché.
  if (
    await page
      .getByRole("button", { name: "Signer et générer le PDF" })
      .isVisible()
      .catch(() => false)
  ) {
    await signerLettre(page);
  }

  // Dépôt assisté : le client dépose sa contestation sur le portail officiel
  // puis la marque comme déposée — le dossier passe ENVOYE (plus d'envoi
  // automatique côté juriste).
  await page
    .getByRole("button", { name: /déposé ma contestation/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Contestation envoyée" }),
  ).toBeVisible();
  await expect(
    page.getByText("déposée par le client", { exact: false }).first(),
  ).toBeVisible();

  // Côté client : la lettre est révélée
  await expect(
    page.getByRole("heading", { name: "Votre lettre de contestation" }),
  ).toBeVisible();
  await expect(
    page.getByText("relue, corrigée et validée par nos juristes", { exact: false }),
  ).toBeVisible();

  // Le juriste enregistre la décision OMP → dossier Résolu
  await decisionOmpJuriste(browser, dossierId);

  // Le client retrouve la décision : dossier résolu
  await page.goto(`/dashboard/cases/${dossierId}`);
  await expect(
    page.getByText(
      "Dossier résolu : votre contestation a été acceptée",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByText("déposée par le client", { exact: false }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("Décision OMP enregistrée", { exact: false }),
  ).toBeVisible();
});