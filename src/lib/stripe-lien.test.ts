import { afterEach, describe, expect, it } from "vitest";
import { construireLienPaiement } from "./stripe-lien";

describe("construireLienPaiement", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK;
  });

  it("renvoie une chaîne vide si le lien n'est pas défini", () => {
    expect(construireLienPaiement("d1", "a@b.fr")).toBe("");
  });

  it("construit l'URL avec client_reference_id et email pré-rempli encodé", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK = "https://buy.stripe.com/test_abc";
    const url = construireLienPaiement("d1", "jean+test@exemple.fr");
    expect(url).toBe(
      "https://buy.stripe.com/test_abc?client_reference_id=d1&prefilled_email=jean%2Btest%40exemple.fr",
    );
  });

  it("omet prefilled_email quand l'email est absent", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK = "https://buy.stripe.com/test_abc";
    expect(construireLienPaiement("d1")).toBe(
      "https://buy.stripe.com/test_abc?client_reference_id=d1",
    );
  });
});