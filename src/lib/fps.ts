/**
 * Procédure « Forfait de post-stationnement » (FPS) — phase B.
 *
 * Le FPS n'est pas une amende ANTAI ni un contentieux contraventionnel : c'est
 * une procédure administrative locale en deux temps :
 *  1. RAPO (recours administratif préalable obligatoire) dans le mois suivant
 *     la notification — offre FPS_RAPO (29 €) ;
 *  2. recours devant la Commission du contentieux du stationnement payant
 *     (CCSP, Limoges) dans le mois suivant la décision de rejet (ou le silence
 *     d'un mois) — offre FPS_CCSP (29 €). Recours Permis PV ne fait que préparer le
 *     dossier, n'envoie rien par la poste pour cette étape.
 *
 * Module PUR : aucune dépendance, aucune valeur en dur hors les libellés de
 * statut. Aucun article de loi ni jurisprudence n'est inventé ici.
 */

/** Statuts de progression d'un dossier FPS (colonne `Dossier.statutFps`). */
export const STATUTS_FPS = [
  "A_ENVOYER",
  "RAPO_ENVOYE",
  "ATTENTE_REPONSE",
  "FAVORABLE",
  "REFUS_OU_SILENCE",
  "CCSP_PREPARE",
  "CLOS",
] as const;

export type StatutFps = (typeof STATUTS_FPS)[number];

/** Libellé court côté client/juriste, sans fondement juridique. */
export const LIBELLES_STATUT_FPS: Record<StatutFps, string> = {
  A_ENVOYER: "Recours à envoyer (RAPO)",
  RAPO_ENVOYE: "RAPO envoyé",
  ATTENTE_REPONSE: "En attente de réponse",
  FAVORABLE: "Réponse favorable",
  REFUS_OU_SILENCE: "Refus ou silence (étape TSP possible)",
  CCSP_PREPARE: "Recours TSP préparé",
  CLOS: "Dossier clôturé",
};

/** Ordre linéaire de progression (les retours ne sont pas prévus ici). */
const ORDRE: readonly StatutFps[] = STATUTS_FPS;

/** Statut suivant dans la progression, `null` si déjà au dernier. */
export function statutFpsSuivant(actuel: StatutFps): StatutFps | null {
  const i = ORDRE.indexOf(actuel);
  if (i < 0 || i >= ORDRE.length - 1) return null;
  return ORDRE[i + 1];
}

/**
 * Transitions autorisées depuis un statut FPS (branchement FAVORABLE /
 * REFUS_OU_SILENCE). Sert au juriste qui avance le dossier ; ne permet jamais
 * de sauter une étape ni de revenir en arrière.
 */
export function transitionsFpsAutorisees(actuel: StatutFps): StatutFps[] {
  switch (actuel) {
    case "A_ENVOYER":
      return ["RAPO_ENVOYE"];
    case "RAPO_ENVOYE":
      return ["ATTENTE_REPONSE"];
    case "ATTENTE_REPONSE":
      return ["FAVORABLE", "REFUS_OU_SILENCE"];
    case "FAVORABLE":
      return ["CLOS"];
    case "REFUS_OU_SILENCE":
      return ["CCSP_PREPARE", "CLOS"];
    case "CCSP_PREPARE":
      return ["CLOS"];
    case "CLOS":
      return [];
  }
}

/** Valide une valeur (formulaire) — jamais de statut hors liste. */
export function lireStatutFps(v: unknown): StatutFps | null {
  return typeof v === "string" && (STATUTS_FPS as readonly string[]).includes(v)
    ? (v as StatutFps)
    : null;
}

/** Libellé de progression d'un dossier FPS, repli neutre si absent. */
export function libelleStatutFps(v: string | null | undefined): string {
  if (v && (STATUTS_FPS as readonly string[]).includes(v)) {
    return LIBELLES_STATUT_FPS[v as StatutFps];
  }
  return "Statut à préciser";
}