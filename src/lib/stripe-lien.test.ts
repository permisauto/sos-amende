import { afterEach, describe, expect, it } from "vitest";
import {
  construireLienOffre,
  construireLienPaiementTarif,
  offreLienDisponible,
  offreParDefaut,
  tarifLienDisponible,
} from "./stripe-lien";

const VARS = [
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE_LRAR",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX_LRAR",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_LRAR",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_REFERE",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_REFERE_LRAR",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_RAPO",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_RAPO_LRAR",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_CCSP",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_CCSP_LRAR",
];

afterEach(() => {
  for (const k of VARS) delete process.env[k];
});

describe("API rétro-compatible : tarifLienDisponible / construireLienPaiementTarif", () => {
  it("amende forfaitaire → variable AMENDE", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE = "https://buy.stripe.com/test_amen";
    expect(tarifLienDisponible("AMENDE", "AMENDE_FORFAITAIRE", false)).toBe(true);
    expect(
      construireLienPaiementTarif("ref1", "a@b.fr", "AMENDE", "AMENDE_FORFAITAIRE", false),
    ).toBe("https://buy.stripe.com/test_amen?client_reference_id=ref1&prefilled_email=a%40b.fr");
  });

  it("contentieux → variable CONTENTIEUX", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX = "https://buy.stripe.com/test_cont";
    expect(tarifLienDisponible("AMENDE", "CONTENTIEUX_CONTRAVENTION", false)).toBe(true);
  });

  it("suspension par défaut → SUSP_REP_REFERE (offre la plus complète)", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_REFERE = "https://buy.stripe.com/test_suspref";
    expect(tarifLienDisponible("SUSPENSION", null, false)).toBe(true);
  });

  it("tarif sans lien → indisponible et URL vide", () => {
    expect(tarifLienDisponible("SUSPENSION", null, false)).toBe(false);
    expect(construireLienPaiementTarif("ref1", null, "SUSPENSION", null, false)).toBe("");
  });
});

describe("API offre explicite : construireLienOffre / offreLienDisponible", () => {
  it("SUSP_REP (149 €) → variable dédiée", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP = "https://buy.stripe.com/test_rep";
    expect(offreLienDisponible("SUSP_REP", false)).toBe(true);
    expect(
      construireLienOffre("ref1", null, "SUSP_REP", false),
    ).toBe("https://buy.stripe.com/test_rep?client_reference_id=ref1");
  });

  it("SUSP_REP_REFERE (199 €) → variable dédiée", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_REFERE = "https://buy.stripe.com/test_repf";
    expect(offreLienDisponible("SUSP_REP_REFERE", false)).toBe(true);
  });

  it("SUSP_REP + LRAR → SUSP_REP_LRAR", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_LRAR = "https://buy.stripe.com/test_replr";
    expect(offreLienDisponible("SUSP_REP", true)).toBe(true);
  });

  it("omet prefilled_email quand l'email est absent", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE = "https://buy.stripe.com/test_amen";
    expect(
      construireLienPaiementTarif("ref1", null, "AMENDE", "AMENDE_FORFAITAIRE", false),
    ).toBe("https://buy.stripe.com/test_amen?client_reference_id=ref1");
  });
});

describe("FPS — Payment Links stationnement", () => {
  it("offreParDefaut d'un dossier FPS → FPS_RAPO", () => {
    expect(offreParDefaut("AMENDE", "FPS")).toBe("FPS_RAPO");
  });

  it("FPS_RAPO / FPS_CCSP lisent leur variable statique", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_RAPO = "https://buy.stripe.com/fps_rapo";
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_CCSP = "https://buy.stripe.com/fps_ccsp";
    expect(offreLienDisponible("FPS_RAPO", false)).toBe(true);
    expect(offreLienDisponible("FPS_CCSP", false)).toBe(true);
    expect(construireLienOffre("ref1", null, "FPS_CCSP", false)).toBe(
      "https://buy.stripe.com/fps_ccsp?client_reference_id=ref1",
    );
  });

  it("FPS + LRAR utilise la variante _LRAR", () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_RAPO_LRAR = "https://buy.stripe.com/fps_rapo_lr";
    expect(offreLienDisponible("FPS_RAPO", true)).toBe(true);
  });
});