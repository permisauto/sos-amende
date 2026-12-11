/**
 * Construction de l'URL du Payment Link Stripe — module PUR, importable côté
 * client comme serveur (aucune dépendance DB, aucune clé secrète).
 *
 * Chaque tarif a SON lien (un Payment Link = un montant fixe) :
 * - AMENDE (39 €) / CONTENTIEUX (149 €) / SUSPENSION (199 €)
 * - variantes `_LRAR` (+10 €).
 * Les variables sont `NEXT_PUBLIC_STRIPE_PAYMENT_LINK_<offre>[__LRAR]`, jamais
 * lues en dur dans le code.
 *
 * `client_reference_id` porte une référence opaque (cuid) — identifiant du
 * dossier (paiement d'un dossier) ou d'une commande (top-up invité) ; AUCUNE
 * donnée personnelle. C'est ce que Stripe renverra dans le webhook.
 */
import { kindPaiementAmende } from "@/lib/tarifs";

export type TypeCarte = "AMENDE" | "SUSPENSION";

const VARIABLES_PAR_OFFRE: Record<string, string> = {
  AMENDE: "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE",
  CONTENTIEUX: "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX",
  SUSPENSION: "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSPENSION",
};

function nomVariable(
  type: TypeCarte,
  voie: string | null | undefined,
  optionLrar: boolean,
): string {
  const offre = type === "SUSPENSION" ? "SUSPENSION" : kindPaiementAmende(voie);
  const base = VARIABLES_PAR_OFFRE[offre];
  return optionLrar ? `${base}_LRAR` : base;
}

/** Vrai si un lien Stripe est configuré pour ce tarif (on masque sinon). */
export function tarifLienDisponible(
  type: TypeCarte,
  voie: string | null | undefined,
  optionLrar: boolean,
): boolean {
  return Boolean(process.env[nomVariable(type, voie, optionLrar)]?.trim());
}

/** Construit l'URL du lien du tarif choisi, ou "" si le lien manque. */
export function construireLienPaiementTarif(
  reference: string,
  email: string | null | undefined,
  type: TypeCarte,
  voie: string | null | undefined,
  optionLrar: boolean,
): string {
  const base = process.env[nomVariable(type, voie, optionLrar)]?.trim();
  if (!base) return "";
  const separateur = base.includes("?") ? "&" : "?";
  const params = new URLSearchParams();
  params.set("client_reference_id", reference);
  if (email) params.set("prefilled_email", email);
  return `${base}${separateur}${params.toString()}`;
}