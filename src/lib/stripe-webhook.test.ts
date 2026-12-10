import { afterEach, describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { verifierSignatureStripe } from "./stripe-webhook";

const SECRET = "whsec_secret_de_test";

function signer(corps: string, t = Math.floor(Date.now() / 1000)): string {
  const sig = createHmac("sha256", SECRET).update(`${t}.${corps}`).digest("hex");
  return `t=${t},v1=${sig}`;
}

afterEach(() => {
  delete process.env.STRIPE_WEBHOOK_SECRET;
});

describe("verifierSignatureStripe", () => {
  it("accepte une signature valide", () => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const corps = '{"type":"checkout.session.completed"}';
    const res = verifierSignatureStripe(corps, signer(corps));
    expect(res).toEqual({ ok: true });
  });

  it("rejette un secret manquant", () => {
    const res = verifierSignatureStripe("corps", "t=1,v1=abc");
    expect(res).toEqual({ ok: false, raison: "secret-manquant" });
  });

  it("rejette un en-tête absent", () => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const res = verifierSignatureStripe("corps", null);
    expect(res).toEqual({ ok: false, raison: "en-tete-absent" });
  });

  it("rejette un en-tête mal formé", () => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const res = verifierSignatureStripe("corps", "nimporte-quoi");
    expect(res).toEqual({ ok: false, raison: "format-invalide" });
  });

  it("rejette un horodatage trop ancien (hors tolérance)", () => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const tVieux = Math.floor(Date.now() / 1000) - 400; // > 5 minutes
    const corps = "corps";
    const res = verifierSignatureStripe(corps, signer(corps, tVieux));
    expect(res).toEqual({ ok: false, raison: "horodatage-invalide" });
  });

  it("rejette un corps modifié après signature", () => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const signe = signer('{"montant":100}');
    const res = verifierSignatureStripe('{"montant":999}', signe);
    expect(res).toEqual({ ok: false, raison: "signature-invalide" });
  });

  it("rejette une signature signée avec un autre secret", () => {
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    const t = Math.floor(Date.now() / 1000);
    const mauvais = createHmac("sha256", "autre_secret")
      .update(`${t}.corps`)
      .digest("hex");
    const res = verifierSignatureStripe("corps", `t=${t},v1=${mauvais}`);
    expect(res).toEqual({ ok: false, raison: "signature-invalide" });
  });
});