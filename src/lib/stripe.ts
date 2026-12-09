/**
 * Client Stripe (serveur uniquement) — singleton paresseux.
 * Aucune clé n'est lue au chargement du module : `getStripe()` renvoie `null`
 * tant que STRIPE_SECRET_KEY est absente (dev sans carte, tests, preview), ce
 * qui permet aux routes d'échouer proprement au lieu de planter au boot.
 * Les secrets ne sortent jamais de ce module.
 */
import Stripe from "stripe";

let client: Stripe | null = null;

export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.replace(/^\uFEFF/, "").trim();
  if (!key) return null;
  if (!client) {
    client = new Stripe(key);
  }
  return client;
}

/** Secret de signature webhook (whsec_…), distinct de la clé API. */
export function getStripeWebhookSecret(): string | null {
  return process.env.STRIPE_WEBHOOK_SECRET?.replace(/^\uFEFF/, "").trim() ?? null;
}

export type StripeClient = Stripe;