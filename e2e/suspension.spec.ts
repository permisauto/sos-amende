import { expect, test } from "@playwright/test";
import { loginAs, loginAsJuriste, PV_PNG, creerClientE2E } from "./helpers";

test("flux SUSPENSION (infra) : dépôt → analyse type-aware → attente juriste → rejet", async ({
  page,
  browser,
}) => {
  test.slow();

  // Compte client unique pour ce test (avec crédits)
  const email = await creerClientE2E("suspension");
  await loginAs(page, email);

  // Le client crée un dossier SUSPENSION (sélecteur de type)
  await page.goto("/dashboard/cases/new");
  await page.getByLabel("Type de document").selectOption("SUSPENSION");
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "arrete-suspension.png", mimeType: "image/png", buffer: PV_PNG });
  await page.getByRole("button", { name: /Lancer l'analyse/ }).click();
  await page.waitForURL(/\/dashboard\/cases\/(?!new$)[^/]+$/);
  const dossierId = page.url().split("/").pop() as string;

  // L'analyse est type-aware : libellés SUSPENSION + questionnaire ciblé propre
  // à la suspension (notification / recours), jamais les questions AMENDE.
  await expect(page.getByLabel("Numéro de décision", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Date de la décision", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Notification de la décision", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Recours engagés", { exact: true })).toBeVisible();
  // Lot 5 : enclavement du domicile — groupe affiché pour toute suspension.
  await expect(page.getByText("Accès au domicile", { exact: true })).toBeVisible();
  await expect(page.getByText("J'ai déjà payé cette amende")).toHaveCount(0);

  await page.getByLabel("Nom", { exact: true }).fill("DUPONT");
  await page.getByLabel("Plaque (si mentionnée)", { exact: true }).fill("AB-123-CD");
  await page.getByLabel("Numéro de décision", { exact: true }).fill("DEC-2026-0421");
  await page.getByLabel("Date de la décision", { exact: true }).fill("2026-07-01");
  await page
    .getByRole("button", { name: "Analyser et générer la lettre" })
    .click();

  // Une faille SUSPENSION (pack 3F) est détectée → lettre générée, dossier en
  // attente de validation par le juriste (le callout d'urgence reste affiché).
  await expect(
    page.getByText("Validation du juriste", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Suspension de permis : délais de recours très courts", {
      exact: true,
    }),
  ).toBeVisible();

  // Le juriste voit le dossier avec le callout d'urgence et peut le rejeter
  const ctx = await browser.newContext();
  const juriste = await ctx.newPage();
  await loginAsJuriste(juriste);
  await juriste.goto(`/dashboard/juriste/${dossierId}`);
  await expect(
    juriste.getByText("Suspension de permis : délais de recours très courts", {
      exact: true,
    }),
  ).toBeVisible();
  await juriste
    .getByLabel("Motif du rejet (affiché au client)")
    .selectOption({ label: "Aucune faille juridique applicable au dossier" });
  await juriste.getByRole("button", { name: "Rejeter le dossier" }).click();
  await expect(
    juriste.getByText("Dossier rejeté, le client est informé du motif."),
  ).toBeVisible();

  // Le client retrouve le rejet (crédit rendu)
  await page.goto(`/dashboard/cases/${dossierId}`);
  await expect(
    page.getByText("Dossier rejeté après examen", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Votre crédit a été rendu", { exact: false }),
  ).toBeVisible();

  await ctx.close();
});