import { expect, test } from "@playwright/test";
import { analyserDossier, createDossier, loginAs, loginAsJuriste, creerClientE2E } from "./helpers";

test("rejet juriste (statut REJETE) : motif affiché au client", async ({
  page,
  browser,
}) => {
  test.slow();

  // Compte client unique pour ce test (avec crédits)
  const email = await creerClientE2E("rejet");
  await loginAs(page, email);

  // Le client dépose et analyse son PV → dossier « À vérifier » (lettre générée)
  const dossierId = await createDossier(page);
  await analyserDossier(page);

  // Le juriste rejette le dossier (A_VERIFIER : actions de rejet uniquement)
  const ctx = await browser.newContext();
  const juriste = await ctx.newPage();
  await loginAsJuriste(juriste);
  await juriste.goto(`/dashboard/juriste/${dossierId}`);

  await expect(
    juriste.getByText("Motif du rejet (affiché au client)"),
  ).toBeVisible();

  // Le rejet se fait via un select de motifs pré-remplis (ou « Autre »).
  await juriste
    .getByRole("combobox")
    .filter({ has: juriste.locator('option[value="Aucune faille juridique applicable au dossier"]') })
    .selectOption({ label: "Aucune faille juridique applicable au dossier" });
  await juriste.getByRole("button", { name: "Rejeter le dossier" }).click();
  await expect(
    juriste.getByText("Dossier rejeté, le client est informé du motif."),
  ).toBeVisible();

  // Le client voit le bandeau de rejet avec le motif
  await page.goto(`/dashboard/cases/${dossierId}`);
  await expect(
    page.getByText("Dossier rejeté après examen", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Aucune faille juridique applicable au dossier").first(),
  ).toBeVisible();
  await expect(
    page.getByText("Votre crédit a été rendu", { exact: false }),
  ).toBeVisible();

  // La timeline du dossier retrace l'événement de rejet avec le motif
  await expect(page.getByText("Suivi du dossier", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Dossier rejeté", { exact: true }),
  ).toBeVisible();

  await ctx.close();
});