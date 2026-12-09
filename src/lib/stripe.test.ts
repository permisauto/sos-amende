import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { StripeMock } = vi.hoisted(() => ({ StripeMock: vi.fn() }));

vi.mock("stripe", () => ({ default: StripeMock }));

import { getStripe, getStripeConfigError, getStripeWebhookSecret } from "./stripe";

const VARS = [
  "STRIPE_MODE",
  "STRIPE_SECRET_KEY",
  "STRIPE_SECRET_KEY_TEST",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_WEBHOOK_SECRET_TEST",
];

function poser(vars: Record<string, string | undefined>) {
  for (const [k, v] of Object.entries(vars)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of VARS) delete process.env[k];
});

afterEach(() => {
  for (const k of VARS) delete process.env[k];
});

describe("getStripeConfigError (mode test vs réel, sans jamais exposer de valeur)", () => {
  it("mode test → nomme STRIPE_SECRET_KEY_TEST quand elle manque", () => {
    poser({ STRIPE_MODE: "test", STRIPE_SECRET_KEY: "sk_live_xxx" });
    expect(getStripeConfigError()).toBe("STRIPE_SECRET_KEY_TEST manquante");
  });

  it("sans STRIPE_MODE → nomme STRIPE_SECRET_KEY quand elle manque", () => {
    poser({ STRIPE_SECRET_KEY_TEST: "sk_test_xxx" });
    expect(getStripeConfigError()).toBe("STRIPE_SECRET_KEY manquante");
  });

  it("mode test → nomme STRIPE_WEBHOOK_SECRET_TEST quand la clé secrète est là mais le webhook manque", () => {
    poser({
      STRIPE_MODE: "test",
      STRIPE_SECRET_KEY_TEST: "sk_test_xxx",
      STRIPE_WEBHOOK_SECRET: "whsec_live_yyy",
    });
    expect(getStripeConfigError()).toBe("STRIPE_WEBHOOK_SECRET_TEST manquante");
  });

  it("renvoie null quand tout est configuré (mode réel)", () => {
    poser({
      STRIPE_SECRET_KEY: "sk_live_xxx",
      STRIPE_WEBHOOK_SECRET: "whsec_live_yyy",
    });
    expect(getStripeConfigError()).toBeNull();
  });

  it("le message ne contient jamais la valeur d'une clé", () => {
    poser({ STRIPE_MODE: "test" });
    const erreur = getStripeConfigError();
    expect(erreur).not.toContain("sk_");
    expect(erreur).not.toContain("whsec_");
  });
});

describe("getStripeWebhookSecret (sélection du whsec selon le mode)", () => {
  it("mode test → STRIPE_WEBHOOK_SECRET_TEST", () => {
    poser({
      STRIPE_MODE: "test",
      STRIPE_WEBHOOK_SECRET: "whsec_live_yyy",
      STRIPE_WEBHOOK_SECRET_TEST: "whsec_test_zzz",
    });
    expect(getStripeWebhookSecret()).toBe("whsec_test_zzz");
  });

  it("sans STRIPE_MODE → STRIPE_WEBHOOK_SECRET", () => {
    poser({
      STRIPE_WEBHOOK_SECRET: "whsec_live_yyy",
      STRIPE_WEBHOOK_SECRET_TEST: "whsec_test_zzz",
    });
    expect(getStripeWebhookSecret()).toBe("whsec_live_yyy");
  });
});

describe("getStripe (choix de la clé secrète selon le mode)", () => {
  it("mode test → construit le client avec STRIPE_SECRET_KEY_TEST", () => {
    poser({
      STRIPE_MODE: "test",
      STRIPE_SECRET_KEY_TEST: "sk_test_abc",
      STRIPE_SECRET_KEY: "sk_live_xyz",
    });
    expect(getStripe()).not.toBeNull();
    expect(StripeMock).toHaveBeenLastCalledWith("sk_test_abc");
  });

  it("sans STRIPE_MODE → construit le client avec STRIPE_SECRET_KEY", () => {
    poser({
      STRIPE_SECRET_KEY: "sk_live_xyz",
      STRIPE_SECRET_KEY_TEST: "sk_test_abc",
    });
    expect(getStripe()).not.toBeNull();
    expect(StripeMock).toHaveBeenLastCalledWith("sk_live_xyz");
  });

  it("renvoie null quand la clé du mode courant manque", () => {
    poser({ STRIPE_MODE: "test" });
    expect(getStripe()).toBeNull();
  });
});