import { expect, test } from "@playwright/test";

const BANDEAU = { role: "dialog", name: "Consentement aux cookies" };

test("bandeau cookies : refus mémorisé et persistant au rechargement", async ({
  page,
}) => {
  await page.goto("/");

  const bandeau = page.getByRole(BANDEAU.role as "dialog", {
    name: BANDEAU.name,
  });
  await expect(bandeau).toBeVisible();

  await page.getByRole("button", { name: "Tout refuser" }).click();
  await expect(bandeau).toBeHidden();

  const brut = await page.evaluate(() =>
    localStorage.getItem("rppv-consentement"),
  );
  expect(brut).not.toBeNull();
  const consentement = JSON.parse(brut as string);
  expect(consentement.statut).toBe("refuse");
  expect(consentement.finalites).toEqual({ mesure: false, publicite: false });

  await page.reload();
  await expect(
    page.getByRole(BANDEAU.role as "dialog", { name: BANDEAU.name }),
  ).toBeHidden();
});

test("bandeau cookies : réapparition après effacement et acceptation mémorisée", async ({
  page,
}) => {
  await page.goto("/");

  // Même sans consentement mémorisé, le bandeau reste affiché après
  // effacement du stockage (le composant n'est monté que côté client).
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const bandeau = page.getByRole(BANDEAU.role as "dialog", {
    name: BANDEAU.name,
  });
  await expect(bandeau).toBeVisible();

  await page.getByRole("button", { name: "Tout accepter" }).click();
  await expect(bandeau).toBeHidden();

  const brut = await page.evaluate(() =>
    localStorage.getItem("rppv-consentement"),
  );
  expect(brut).not.toBeNull();
  const consentement = JSON.parse(brut as string);
  expect(consentement.statut).toBe("accepte");
  expect(consentement.finalites).toEqual({ mesure: true, publicite: true });

  await page.reload();
  await expect(
    page.getByRole(BANDEAU.role as "dialog", { name: BANDEAU.name }),
  ).toBeHidden();
});
