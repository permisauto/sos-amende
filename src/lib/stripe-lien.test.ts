import { afterEach, describe, expect, it } from "vitest";
import { construireLienPaiementTarif, tarifLienDisponible } from "./stripe-lien";

const VARS = [
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE_LRAR",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX_LRAR",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSPENSION",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSPENSION_LRAR",
];

afterEach(() => {
  for (const k of VARS) delete process.env[k];
});

describe("tarifLienDisponible / construireLienPaiementTarif", () => {
  it("amende forfaitaire → variable AMENDE", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE = "https://buy.stripe.com/test_amen";
    expect(tarifLienDisponible("AMENDE", "AMENDE_FORFAITAIRE", false)).toBe(true);
    expect(
      construireLienPaiementTarif("ref1", "a@b.fr", "AMENDE", "AMENDE_FORFAITAIRE", false),
    ).toBe("https://buy.stripe.com/test_amen?client_reference_id=ref1&prefilled_email=a%40b.fr");
  });

  it("amende + LRAR → variable AMENDE_LRAR", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE_LRAR = "https://buy.stripe.com/test_amenlr";
    expect(tarifLienDisponible("AMENDE", "AMENDE_FORFAITAIRE", true)).toBe(true);
  });

  it("contentieux → variable CONTENTIEUX", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX = "https://buy.stripe.com/test_cont";
    expect(tarifLienDisponible("AMENDE", "CONTENTIEUX_CONTRAVENTION", false)).toBe(true);
  });

  it("suspension → variable SUSPENSION", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSPENSION = "https://buy.stripe.com/test_susp";
    expect(tarifLienDisponible("SUSPENSION", null, false)).toBe(true);
  });

  it("suspension + LRAR → variable SUSPENSION_LRAR", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSPENSION_LRAR = "https://buy.stripe.com/test_susplr";
    expect(tarifLienDisponible("SUSPENSION", null, true)).toBe(true);
  });

  it("tarif sans lien → indisponible et URL vide", () => {
    expect(tarifLienDisponible("SUSPENSION", null, false)).toBe(false);
    expect(construireLienPaiementTarif("ref1", null, "SUSPENSION", null, false)).toBe("");
  });

  it("omet prefilled_email quand l'email est absent", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE = "https://buy.stripe.com/test_amen";
    expect(
      construireLienPaiementTarif("ref1", null, "AMENDE", "AMENDE_FORFAITAIRE", false),
    ).toBe("https://buy.stripe.com/test_amen?client_reference_id=ref1");
  });
});