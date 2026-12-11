/**
 * Construction de l'URL du Payment Link Stripe — module PUR, importable côté
 * client comme serveur (aucune dépendance DB, aucune clé secrète).
 *
 * Chaque tarif a SON lien (un Payment Link = un montant fixe) :
 * - AMENDE (39 €) / CONTENTIEUX (149 €) / SUSPENSION (199 €)
 * - variantes `_LRAR` (+10 €).
 *
 * IMPORTANT : les variables `NEXT_PUBLIC_STRIPE_PAYMENT_LINK_*` sont lues via
 * un accès STATIQUE (`process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE`,
 * etc.) — jamais `process.env[chaineCalculée]`. Next.js n'intègre dans le
 * bundle navigateur QUE les accès statiques `NEXT_PUBLIC_*` ; un accès
 * dynamique resterait `undefined` côté client et masquerait le bouton carte.
 *
 * `client_reference_id` porte une référence opaque (cuid) — identifiant du
 * dossier (paiement d'un dossier) ou d'une commande (top-up invité) ; AUCUNE
 * donnée personnelle. C'est ce que Stripe renverra dans le webhook.
 */
import { kindPaiementAmende } from "@/lib/tarifs";

export type TypeCarte = "AMENDE" | "SUSPENSION";

type Offre = "AMENDE" | "CONTENTIEUX" | "SUSPENSION";

function offrePour(type: TypeCarte, voie: string | null | undefined): Offre {
  return type === "SUSPENSION" ? "SUSPENSION" : kindPaiementAmende(voie);
}

function lienPour(offre: Offre, optionLrar: boolean): string | null {
  switch (offre) {
    case "AMENDE":
      return optionLrar
        ? process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE_LRAR ?? null
        : process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE ?? null;
    case "CONTENTIEUX":
      return optionLrar
        ? process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX_LRAR ?? null
        : process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX ?? null;
    case "SUSPENSION":
      return optionLrar
        ? process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSPENSION_LRAR ?? null
        : process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSPENSION ?? null;
    default:
      return null;
  }
}

/** Vrai si un lien Stripe est configuré pour ce tarif (on masque sinon). */
export function tarifLienDisponible(
  type: TypeCarte,
  voie: string | null | undefined,
  optionLrar: boolean,
): boolean {
  return Boolean(lienPour(offrePour(type, voie), optionLrar)?.trim());
}

/** Construit l'URL du lien du tarif choisi, ou "" si le lien manque. */
export function construireLienPaiementTarif(
  reference: string,
  email: string | null | undefined,
  type: TypeCarte,
  voie: string | null | undefined,
  optionLrar: boolean,
): string {
  const base = lienPour(offrePour(type, voie), optionLrar)?.trim();
  if (!base) return "";
  const separateur = base.includes("?") ? "&" : "?";
  const params = new URLSearchParams();
  params.set("client_reference_id", reference);
  if (email) params.set("prefilled_email", email);
  return `${base}${separateur}${params.toString()}`;
}