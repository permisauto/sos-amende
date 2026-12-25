/**
 * Tarifs V1 — source unique des prix (plus de 39/59/349 éparpillés dans le
 * code).
 *
 * Offres (codes internes → libellé affiché → prix) :
 * - **AMENDE → « Amende forfaitaire » (classes 1 à 3) → 39 €**
 * - **CONTENTIEUX → « Amende de 4e ou 5e classe » → 149 €** (la consignation est
 *   payée par le client à l'administration, pas à Recours Permis PV)
 * - **SUSP_REP → « Recours en annulation » (REP seul) → 149 €**
 * - **SUSP_REP_REFERE → « Recours en annulation + référé urgence »
 *   (REP + référé-suspension, art. L. 521-1 CJA) → 199 €**
 * - **FPS_RAPO → « Recours préalable (RAPO) — stationnement » → 29 €**
 * - **FPS_CCSP → « Recours CCSP — stationnement » → 29 €**
 *
 * Option « lettre recommandée » (LRAR) : +10 € sur toutes les offres.
 *
 * Les délits ne sont pas vendus (avocat obligatoire) — aucun débit.
 *
 * ⚠️ L'offre ne se déduit PLUS du montant (plusieurs offres partagent 149 €) :
 * c'est la colonne `Payment.offre` qui fait foi. Voir `estOffreSuspension` /
 * `estOffreContentieux` ci-dessous : elles lisent `offre`, jamais le montant.
 */

import { estContentieux } from "./procedure";

/** Codes internes des offres (champ `Payment.offre`). */
export type Offre =
  | "AMENDE"
  | "CONTENTIEUX"
  | "SUSP_REP"
  | "SUSP_REP_REFERE"
  | "FPS_RAPO"
  | "FPS_CCSP";

export const OFFRES: readonly Offre[] = [
  "AMENDE",
  "CONTENTIEUX",
  "SUSP_REP",
  "SUSP_REP_REFERE",
  "FPS_RAPO",
  "FPS_CCSP",
];

/** Libellé client exact de chaque offre (affiché au client, jamais en dur ailleurs). */
export const LIBELLES_OFFRE: Record<Offre, string> = {
  AMENDE: "Amende forfaitaire",
  CONTENTIEUX: "Amende de 4e ou 5e classe",
  SUSP_REP: "Recours en annulation",
  SUSP_REP_REFERE: "Recours en annulation + référé urgence",
  FPS_RAPO: "Recours préalable (RAPO) — stationnement",
  FPS_CCSP: "Recours TSP — stationnement",
};

export const PRIX_AMENDE = 39;
export const PRIX_CONTENTIEUX = 149;
export const PRIX_SUSP_REP = 149;
export const PRIX_SUSP_REP_REFERE = 199;
export const PRIX_FPS_RAPO = 29;
export const PRIX_FPS_CCSP = 29;
export const PRIX_OPTION_LRAR = 10;

// Rétro-compat : `PRIX_SUSPENSION` est conservé le temps que les appels à
// l'ancienne constante soient migrés (retrait au LOT A6). Il pointe sur l'offre
// complète (REP + référé), qui correspond à l'ancienne offre unique.
export const PRIX_SUSPENSION = PRIX_SUSP_REP_REFERE;

/** Prix de base d'une offre, hors option LRAR. */
export function prixOffreBase(offre: Offre): number {
  switch (offre) {
    case "AMENDE":
      return PRIX_AMENDE;
    case "CONTENTIEUX":
      return PRIX_CONTENTIEUX;
    case "SUSP_REP":
      return PRIX_SUSP_REP;
    case "SUSP_REP_REFERE":
      return PRIX_SUSP_REP_REFERE;
    case "FPS_RAPO":
      return PRIX_FPS_RAPO;
    case "FPS_CCSP":
      return PRIX_FPS_CCSP;
  }
}

/** Prix d'une offre, option LRAR incluse le cas échéant. */
export function prixOffre(offre: Offre, optionLrar = false): number {
  return prixOffreBase(offre) + (optionLrar ? PRIX_OPTION_LRAR : 0);
}

/** Libellé clair d'une offre (pour l'admin / les confirmations). */
export function libelleOffre(offre: string | null | undefined): string {
  if (offre && offre in LIBELLES_OFFRE) {
    return LIBELLES_OFFRE[offre as Offre];
  }
  return "Offre à préciser";
}

export type TypeInfraction = "AMENDE" | "SUSPENSION";
export type OffrePaiement = TypeInfraction | "CONTENTIEUX";

export function prixBase(type: TypeInfraction): number {
  return type === "SUSPENSION" ? PRIX_SUSP_REP_REFERE : PRIX_AMENDE;
}

export function montantAvecOption(
  type: TypeInfraction,
  optionLrar: boolean,
): number {
  return prixBase(type) + (optionLrar ? PRIX_OPTION_LRAR : 0);
}

/** Libellé compact « 39 € » / « 49 € » en fonction de l'option. */
export function libelleMontant(
  type: TypeInfraction,
  optionLrar = false,
): string {
  return `${montantAvecOption(type, optionLrar)} €`;
}

/** Libellé « 39,00 € » / « 49,00 € » (affichage RIB). */
export function libelleMontantCentimes(
  type: TypeInfraction,
  optionLrar = false,
): string {
  return `${montantAvecOption(type, optionLrar).toFixed(2).replace(".", ",")} €`;
}

/**
 * Un paiement porte-t-il une offre « suspension de permis » (REP seul ou
 * REP + référé) ? La colonne `Payment.offre` est la source de vérité — plus de
 * déduction par montant (deux offres valent 149 € : CONTENTIEUX et SUSP_REP).
 */
export function estOffreSuspension(offre: string | null | undefined): boolean {
  return offre === "SUSP_REP" || offre === "SUSP_REP_REFERE";
}

/** Ce paiement porte-t-il l'offre « Amende de 4e ou 5e classe » (149 €) ? */
export function estOffreContentieux(
  offre: string | null | undefined,
): boolean {
  return offre === "CONTENTIEUX";
}

/** Ce paiement porte-t-il une offre FPS (stationnement payant) ? */
export function estOffreFps(offre: string | null | undefined): boolean {
  return offre === "FPS_RAPO" || offre === "FPS_CCSP";
}

/**
 * Offre FPS à vendre selon l'étape du dossier : l'étape 1 (RAPO) par défaut,
 * l'étape 2 (CCSP) une fois le refus ou le silence constaté.
 */
export function offreFpsPourEtape(
  statutFps: string | null | undefined,
): "FPS_RAPO" | "FPS_CCSP" {
  return statutFps === "REFUS_OU_SILENCE" ? "FPS_CCSP" : "FPS_RAPO";
}

/** Prix de base d'un dossier d'amende selon sa voie de procédure. */
export function prixBaseAmende(
  voie: string | null | undefined,
  optionLrar = false,
): number {
  // FPS : étape 1 (RAPO) à 29 € — l'étape 2 (CCSP) est vendue via `offre`.
  if (voie === "FPS") {
    return PRIX_FPS_RAPO + (optionLrar ? PRIX_OPTION_LRAR : 0);
  }
  const base = estContentieux(voie) ? PRIX_CONTENTIEUX : PRIX_AMENDE;
  return base + (optionLrar ? PRIX_OPTION_LRAR : 0);
}

/**
 * Prix de base d'un dossier, toutes offres confondues. `voie` n'a de sens que
 * pour une amende ; une suspension garde son tarif le plus complet (REP+référé,
 * 199 €) car `offre` n'est pas encore posé au moment du dépôt/analyse — la
 * distinction REP seul / REP+référé se fera à la vente (LOT A5).
 */
export function prixDossier(
  type: TypeInfraction,
  voie: string | null | undefined,
  optionLrar = false,
): number {
  return type === "SUSPENSION"
    ? montantAvecOption("SUSPENSION", optionLrar)
    : prixBaseAmende(voie, optionLrar);
}

/** Libellé compact du prix d'un dossier (« 39 € », « 149 € », « 199 € »). */
export function libelleMontantDossier(
  type: TypeInfraction,
  voie: string | null | undefined,
  optionLrar = false,
): string {
  return `${prixDossier(type, voie, optionLrar)} €`;
}

/** Libellé RIB (« 149,00 € »). */
export function libelleMontantCentimesDossier(
  type: TypeInfraction,
  voie: string | null | undefined,
  optionLrar = false,
): string {
  return `${prixDossier(type, voie, optionLrar).toFixed(2).replace(".", ",")} €`;
}

/** Libellé d'un montant réellement encaissé (« 149 € », « 159,50 € »). */
export function libelleMontantEncaisse(montant: number): string {
  return `${Number.isInteger(montant) ? montant : montant.toFixed(2).replace(".", ",")} €`;
}

/** Nature du `Payment` à créer pour un dossier d'amende. */
export function kindPaiementAmende(
  voie: string | null | undefined,
): "AMENDE" | "CONTENTIEUX" {
  return estContentieux(voie) ? "CONTENTIEUX" : "AMENDE";
}

/**
 * Nature du document choisie par le client sur le parcours public `/deposer`
 * (AMENDE | CONTENTIEUX | FPS | SUSPENSION) → offre à vendre. Le `type` dérivé
 * (AMENDE/SUSPENSION) ne suffit pas : un contentieux (149 €) et un FPS (29 €)
 * sont tous deux des amendes. La nature est la source de vérité du prix public.
 */
export function offreDepuisNature(
  nature: string | null | undefined,
): Offre {
  switch (nature) {
    case "CONTENTIEUX":
      return "CONTENTIEUX";
    case "FPS":
      return "FPS_RAPO";
    case "SUSPENSION":
      return "SUSP_REP_REFERE";
    default:
      return "AMENDE";
  }
}