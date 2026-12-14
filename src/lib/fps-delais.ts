/**
 * Échéances de la procédure FPS (phase B) — module PUR. Réutilise les jours
 * francs et le report au jour ouvrable de `delais.ts`, et n'invente aucun
 * délai : les seuils sont dans la CONFIGURATION ci-dessous, à faire valider
 * par un juriste (le FPS n'est pas une amende ANTAI ni un contentieux).
 *
 * Trois dates d'un dossier FPS :
 *  - échéance RAPO (recours administratif préalable obligatoire) ;
 *  - échéance CCSP (recours devant la Commission du contentieux du stationnement
 *    payant), calculée à partir de la décision de rejet ou du silence d'un mois ;
 *  - date limite de paiement du FPS (majoration au-delà).
 *
 * Les rappels (J-15 / J-3) sont portés séparément (`rappels.ts`) : ici, on ne
 * fait qu'exposer les dates et compter les jours restants. Aucun conseil de
 * payer ou non n'est produit.
 */

import {
  ajouterJoursFrances,
  ajouterMoisFrancs,
  reporterJourOuvrable,
} from "./delais";

export const CONFIG_FPS_DELAIS = {
  /** Délai du RAPO, en mois, à compter de la notification. */
  rapoMois: 1,
  /** Délai du recours CCSP, en mois, à compter du rejet (ou du silence). */
  ccspMois: 1,
  /** Silence de l'administration après lequel le recours CCSP est ouvert, en mois. */
  silenceMois: 1,
  /** Délai de paiement du FPS, en mois, à compter de la notification. */
  paiementMois: 3,
  /** Rappels avant la date limite de paiement, en jours. */
  rappelsJours: [15, 3],
} as const;

export type EcheancesFps = {
  /** Date limite du RAPO (reportée au jour ouvrable). */
  echeanceRapo: Date | null;
  /** Date limite du recours CCSP (reportée au jour ouvrable), null tant que la
   * décision de rejet / le silence n'est pas consommé. */
  echeanceCcsp: Date | null;
  /** Date limite de paiement (reportée au jour ouvrable). */
  dateLimitePaiement: Date | null;
};

function versDate(brut: string | null | undefined): Date | null {
  if (!brut) return null;
  const d = new Date(`${brut.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Calcule les échéances d'un dossier FPS à partir de la date de notification
 * et, éventuellement, de la date de décision de rejet (ou du silence constaté).
 * Toutes les dates sont reportées au premier jour ouvrable suivant.
 */
export function calculerEcheancesFps(opts: {
  dateNotification: string | null | undefined;
  dateRejet?: string | null | undefined;
  silenceConstate?: boolean;
}): EcheancesFps {
  const notif = versDate(opts.dateNotification);
  const base = notif ?? null;

  // Le silence (rejet implicite d'un mois) ou une date de rejet explicite ouvre
  // le recours CCSP.
  const rejet = versDate(opts.dateRejet);
  const ouvertureCcsp = rejet ?? (opts.silenceConstate && notif ? notif : null);

  return {
    echeanceRapo: base
      ? reporterJourOuvrable(ajouterMoisFrancs(base, CONFIG_FPS_DELAIS.rapoMois))
      : null,
    echeanceCcsp: ouvertureCcsp
      ? reporterJourOuvrable(ajouterMoisFrancs(ouvertureCcsp, CONFIG_FPS_DELAIS.ccspMois))
      : null,
    dateLimitePaiement: base
      ? reporterJourOuvrable(
          ajouterMoisFrancs(base, CONFIG_FPS_DELAIS.paiementMois),
        )
      : null,
  };
}

/** Jours restants avant une échéance (négatif si dépassée), 0 si nulle. */
export function joursRestantsAvant(date: Date | null, ref: Date = new Date()): number {
  if (!date) return 0;
  return Math.floor((date.getTime() - ref.getTime()) / (24 * 3600 * 1000));
}

/** Dates de rappel (J-15, J-3) avant la date limite de paiement, passées ou non. */
export function rappelsPaiementFps(
  dateLimite: Date | null,
): { jours: number; date: Date }[] {
  if (!dateLimite) return [];
  return CONFIG_FPS_DELAIS.rappelsJours.map((j) => ({
    jours: j,
    date: ajouterJoursFrances(dateLimite, -j),
  }));
}