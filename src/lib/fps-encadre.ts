/**
 * Encadré « À savoir avant de contester » — procédure FPS (phase B).
 *
 * Affiche, à des étapes précises, un rappel factuel : contester un FPS ne
 * suspend pas le délai de paiement. Les valeurs (délai, majoration, minimum)
 * viennent de la CONFIGURATION ci-dessous — jamais écrites en dur dans le
 * texte visible. Aucun conseil de payer ou non : Recours Permis PV ne décide pas à
 * la place du client.
 *
 * Texte validé avant mise en ligne par le juriste. Module PUR.
 */

export const CONFIG_FPS = {
  /** Délai de paiement du FPS, en mois, à compter de la notification. */
  delaiPaiementMois: 3,
  /** Majoration appliquée à défaut de paiement dans le délai, en %. */
  majorationPourcent: 20,
  /** Montant minimum de la majoration, en euros. */
  majorationMinimumEuros: 50,
} as const;

export const TEXTE_ENCADRE_FPS = `À savoir avant de contester. Contester un FPS ne suspend pas le délai de paiement. Vous disposez de ${CONFIG_FPS.delaiPaiementMois} mois à compter de la notification pour le régler. Passé ce délai sans paiement, le montant est majoré de ${CONFIG_FPS.majorationPourcent} % (${CONFIG_FPS.majorationMinimumEuros} € au minimum). Vous décidez de payer ou non pendant votre contestation. Recours Permis PV ne peut pas décider à votre place.`;

/** Étapes du parcours FPS où l'encadré doit être affiché. */
export const ETAPES_ENCADRE_FPS = [
  "information",
  "avant-paiement-etape-1",
  "lettre-rapo",
  "rappels",
  "proposition-etape-2",
] as const;

export type EtapeFps = (typeof ETAPES_ENCADRE_FPS)[number];

/** Vrai si l'étape passée doit afficher l'encadré « À savoir avant de contester ». */
export function estEtapeFpsEncadree(etape: string | null | undefined): boolean {
  return !!etape && (ETAPES_ENCADRE_FPS as readonly string[]).includes(etape);
}