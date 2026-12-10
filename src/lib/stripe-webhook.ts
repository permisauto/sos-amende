/**
 * Vérification de signature des webhooks Stripe, SANS dépendance (node:crypto).
 *
 * Format de l'en-tête "Stripe-Signature" : `t=<timestamp>,v1=<sig>[,v1=<sig>…]`.
 * La chaîne signée est `${t}.${corpsBrut}` ; Stripe la signe en HMAC-SHA256
 * avec STRIPE_WEBHOOK_SECRET. On rejette tout en-tête absent/malformé, tout
 * horodatage hors d'une tolérance de ±5 minutes, et toute signature qui ne
 * correspond pas (comparaison en temps constant via `timingSafeEqual`).
 *
 * Aucun secret n'est journalisé ni renvoyé : on ne renvoie qu'une raison.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_SECONDES = 5 * 60; // 5 minutes

export type ResultatSignature =
  | { ok: true }
  | {
      ok: false;
      raison:
        | "secret-manquant"
        | "en-tete-absent"
        | "format-invalide"
        | "horodatage-invalide"
        | "signature-invalide";
    };

function lireSecret(): string | null {
  return process.env.STRIPE_WEBHOOK_SECRET?.replace(/^\uFEFF/, "").trim() || null;
}

export function verifierSignatureStripe(
  corpsBrut: string,
  enTeteSignature: string | null,
  maintenantMs: number = Date.now(),
): ResultatSignature {
  const secret = lireSecret();
  if (!secret) return { ok: false, raison: "secret-manquant" };
  if (!enTeteSignature) return { ok: false, raison: "en-tete-absent" };

  // Parse "t=123,v1=abc[,v1=def]" → { t: "123", v1: ["abc", "def"] }.
  const parties: Record<string, string[]> = {};
  for (const segment of enTeteSignature.split(",")) {
    const idx = segment.indexOf("=");
    if (idx <= 0) continue;
    const cle = segment.slice(0, idx).trim();
    const valeur = segment.slice(idx + 1).trim();
    if (cle && valeur) (parties[cle] ??= []).push(valeur);
  }

  const tStr = parties["t"]?.[0];
  const signatures = parties["v1"] ?? [];
  if (!tStr || signatures.length === 0) {
    return { ok: false, raison: "format-invalide" };
  }

  const t = Number(tStr);
  if (!Number.isFinite(t)) return { ok: false, raison: "format-invalide" };

  const ecartSecondes = Math.abs(maintenantMs / 1000 - t);
  if (ecartSecondes > TOLERANCE_SECONDES) {
    return { ok: false, raison: "horodatage-invalide" };
  }

  const chaineSignee = `${tStr}.${corpsBrut}`;
  const attendu = createHmac("sha256", secret).update(chaineSignee).digest("hex");
  const tamponAttendu = Buffer.from(attendu);

  for (const signature of signatures) {
    if (signature.length !== tamponAttendu.length) continue;
    const tamponRecu = Buffer.from(signature);
    if (timingSafeEqual(tamponRecu, tamponAttendu)) {
      return { ok: true };
    }
  }

  return { ok: false, raison: "signature-invalide" };
}