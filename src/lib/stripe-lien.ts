/**
 * Construction de l'URL du Payment Link Stripe — module PUR, importable côté
 * client comme serveur (aucune dépendance DB, aucune clé secrète).
 *
 * Le lien vient de NEXT_PUBLIC_STRIPE_PAYMENT_LINK (jamais en dur). On ajoute :
 * - `client_reference_id` = référence opaque (cuid) — identifiant du dossier
 *   (paiement d'un dossier) ou d'une commande (top-up invité) ; AUCUNE donnée
 *   personnelle. C'est ce que Stripe renverra dans le webhook ;
 * - `prefilled_email` (facultatif, encodé) pour pré-remplir l'email.
 */
export function construireLienPaiement(
  reference: string,
  email?: string | null,
): string {
  const base = process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK?.trim();
  if (!base) return "";
  const separateur = base.includes("?") ? "&" : "?";
  const params = new URLSearchParams();
  params.set("client_reference_id", reference);
  if (email) params.set("prefilled_email", email);
  return `${base}${separateur}${params.toString()}`;
}