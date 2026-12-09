/**
 * Client Stripe (serveur uniquement) — module unique de choix des clés.
 *
 * Sélection par `STRIPE_MODE` :
 * - `STRIPE_MODE === "test"` → clés `*_TEST` (STRIPE_SECRET_KEY_TEST /
 *   STRIPE_WEBHOOK_SECRET_TEST) ;
 * - sinon (absente ou autre valeur) → clés normales (STRIPE_SECRET_KEY /
 *   STRIPE_WEBHOOK_SECRET).
 *
 * Aucune clé n'est lue au chargement du module, aucun secret ne sort d'ici, et
 * `getStripeConfigError()` ne renvoie que le NOM de la variable manquante
 * (jamais sa valeur) — à destination des logs serveur uniquement.
 */
import Stripe from "stripe";

type ModeStripe = "test" | "live";

function lireMode(): ModeStripe {
  return process.env.STRIPE_MODE?.replace(/^\uFEFF/, "").trim() === "test"
    ? "test"
    : "live";
}

function nomCleSecrete(mode: ModeStripe): string {
  return mode === "test" ? "STRIPE_SECRET_KEY_TEST" : "STRIPE_SECRET_KEY";
}

function nomWhsec(mode: ModeStripe): string {
  return mode === "test" ? "STRIPE_WEBHOOK_SECRET_TEST" : "STRIPE_WEBHOOK_SECRET";
}

function lireVariable(nom: string): string | null {
  return process.env[nom]?.replace(/^\uFEFF/, "").trim() || null;
}

let client: Stripe | null = null;
let clientMode: ModeStripe | null = null;

/** Client Stripe du mode courant (null si la clé secrète du mode manque). */
export function getStripe(): Stripe | null {
  const mode = lireMode();
  const cle = lireVariable(nomCleSecrete(mode));
  if (!cle) return null;
  if (!client || clientMode !== mode) {
    client = new Stripe(cle);
    clientMode = mode;
  }
  return client;
}

/** Secret de signature webhook (whsec_…) du mode courant, null si absent. */
export function getStripeWebhookSecret(): string | null {
  return lireVariable(nomWhsec(lireMode()));
}

/**
 * Nom précis de la variable manquante (clé secrète d'abord, puis webhook),
 * sans jamais contenir la valeur de la clé. Null si tout est configuré.
 * À écrire UNIQUEMENT côté serveur (logs) — jamais dans une réponse HTTP.
 */
export function getStripeConfigError(): string | null {
  const mode = lireMode();
  if (!lireVariable(nomCleSecrete(mode))) {
    return `${nomCleSecrete(mode)} manquante`;
  }
  if (!lireVariable(nomWhsec(mode))) {
    return `${nomWhsec(mode)} manquante`;
  }
  return null;
}

export type StripeClient = Stripe;