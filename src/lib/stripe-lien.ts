/**
 * Construction de l'URL du Payment Link Stripe — module PUR, importable côté
 * client comme serveur (aucune dépendance DB, aucune clé secrète).
 *
 * Chaque offre a SON lien (un Payment Link = un montant fixe) :
 * - AMENDE (39 €) / CONTENTIEUX (149 €) / SUSP_REP (149 €) /
 *   SUSP_REP_REFERE (199 €) / FPS_RAPO (29 €) / FPS_CCSP (29 €)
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

/**
 * Offres vendues par carte Stripe. Les offres FPS (phase B) ont leur propre
 * Payment Link (étape 1 RAPO / étape 2 CCSP) — vendues par virement **et** carte.
 */
export type OffreLien =
  | "AMENDE"
  | "CONTENTIEUX"
  | "SUSP_REP"
  | "SUSP_REP_REFERE"
  | "FPS_RAPO"
  | "FPS_CCSP";

/**
 * Offre par défaut d'un dossier avant choix client :
 * - AMENDE → amende simple / contentieux / FPS selon la voie ;
 * - SUSPENSION → SUSP_REP_REFERE (l'offre la plus complète, 199 €) tant que le
 *   client n'a pas choisi REP seul au paywall.
 */
export function offreParDefaut(
  type: TypeCarte,
  voie: string | null | undefined,
): OffreLien {
  if (type === "SUSPENSION") return "SUSP_REP_REFERE";
  if (voie === "FPS") return "FPS_RAPO";
  return kindPaiementAmende(voie) === "CONTENTIEUX" ? "CONTENTIEUX" : "AMENDE";
}

/**
 * URL du Payment Link d'une offre. ACCÈS STATIQUE OBLIGATOIRE : Next.js
 * n'intègre dans le bundle navigateur que les accès `process.env.NEXT_PUBLIC_*`
 * littéraux — un `process.env[cléCalculée]` resterait indéfini côté client et
 * masquerait le bouton carte.
 */
function lienPour(offre: OffreLien, optionLrar: boolean): string | null {
  const v = (s: string | undefined) => s?.trim() || null;
  if (optionLrar) {
    switch (offre) {
      case "AMENDE":
        return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE_LRAR);
      case "CONTENTIEUX":
        return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX_LRAR);
      case "SUSP_REP":
        return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_LRAR);
      case "SUSP_REP_REFERE":
        return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_REFERE_LRAR);
      case "FPS_RAPO":
        return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_RAPO_LRAR);
      case "FPS_CCSP":
        return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_CCSP_LRAR);
    }
  }
  switch (offre) {
    case "AMENDE":
      return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE);
    case "CONTENTIEUX":
      return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX);
    case "SUSP_REP":
      return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP);
    case "SUSP_REP_REFERE":
      return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_REFERE);
    case "FPS_RAPO":
      return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_RAPO);
    case "FPS_CCSP":
      return v(process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_FPS_CCSP);
  }
}

/** Vrai si un lien Stripe est configuré pour cette offre. */
export function offreLienDisponible(
  offre: OffreLien,
  optionLrar: boolean,
): boolean {
  return Boolean(lienPour(offre, optionLrar));
}

/** Construit l'URL du lien d'une offre précise, ou "" si absent. */
export function construireLienOffre(
  reference: string,
  email: string | null | undefined,
  offre: OffreLien,
  optionLrar: boolean,
): string {
  const base = lienPour(offre, optionLrar);
  if (!base) return "";
  const separateur = base.includes("?") ? "&" : "?";
  const params = new URLSearchParams();
  params.set("client_reference_id", reference);
  if (email) params.set("prefilled_email", email);
  return `${base}${separateur}${params.toString()}`;
}

// ---------------------------------------------------------------------------
// Rétro-compat : l'ancienne API (type, voie, optionLrar) est conservée pour les
// appels existants (invite invité : amende/contentieux/suspension par voix).
// ---------------------------------------------------------------------------

/** Vrai si un lien est configuré pour le tarif d'un dossier (type/voie). */
export function tarifLienDisponible(
  type: TypeCarte,
  voie: string | null | undefined,
  optionLrar: boolean,
): boolean {
  return offreLienDisponible(offreParDefaut(type, voie), optionLrar);
}

/** Construit l'URL du lien du tarif d'un dossier, ou "" si absent. */
export function construireLienPaiementTarif(
  reference: string,
  email: string | null | undefined,
  type: TypeCarte,
  voie: string | null | undefined,
  optionLrar: boolean,
): string {
  return construireLienOffre(
    reference,
    email,
    offreParDefaut(type, voie),
    optionLrar,
  );
}