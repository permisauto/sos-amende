/**
 * Orientation de la formule de recours pour une suspension de permis
 * (LOT A5). Module PUR : aucune dépendance réseau/DB, aucune valeur en dur.
 *
 * Deux formules vendues :
 * - SUSP_REP        — « Recours en annulation » (REP seul), 149 € ;
 * - SUSP_REP_REFERE — « Recours en annulation + référé urgence », 199 €.
 *
 * Le référé-suspension relève de l'art. **L. 521-1 du code de justice
 * administrative** (urgence + doute sérieux + un recours au fond). Il n'offre
 * **aucune** garantie d'issue : la recommandation est un **aiguillage**, jamais
 * une probabilité de succès.
 */

export const SEUILS_ORIENTATION = {
  /**
   * Suspension « presque terminée » : si la durée de suspension RESTANTE est
   * inférieure ou égale à ce seuil (en mois), le référé arrive trop tard pour
   * être utile → REP seul. Valeur à faire valider par un juriste.
   */
  dureeRestanteMinimaleMois: 2,
} as const;

export type RecommendationOrientation =
  | "AVOCAT"
  | "AUCUNE_RECOMMANDATION"
  | "REP_SEUL"
  | "REP_REFERE";

export type OrientationSuspension = {
  recommandation: RecommendationOrientation;
  /** Raison factuelle, sans pourcentage ni promesse de succès. */
  raison: string;
};

/** Durée totale de la suspension en mois, `null` si illisible. */
function lireDureeNumerique(brut: unknown): number | null {
  if (typeof brut === "number" && Number.isFinite(brut) && brut > 0) return brut;
  if (typeof brut !== "string") return null;
  const n = Number(brut.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Extrait la durée de suspension en mois depuis `extractedData`. Priorité au
 * structuré (`duree_retrait_permis_mois`), puis au texte (`duree` = "6 mois").
 * Rend `null` si la durée est absente ou illisible.
 */
export function extraireDureeMois(
  data: Record<string, unknown> | null | undefined,
): number | null {
  if (!data) return null;
  const numerique = lireDureeNumerique(data.duree_retrait_permis_mois);
  if (numerique !== null) return numerique;

  const brut = data.duree;
  if (typeof brut !== "string") return null;
  const m = /(\d+(?:[.,]\d+)?)\s*(mois?|an[s]?)/i.exec(brut);
  if (!m) return null;
  const valeur = Number(m[1].replace(",", "."));
  if (!Number.isFinite(valeur) || valeur <= 0) return null;
  return /an/i.test(m[2]) ? valeur * 12 : valeur;
}

export type EntreeOrientation = {
  /** Le délai légal de recours (2 mois) est dépassé → pas de vente. */
  delegationRecoursDepassee: boolean;
  /** Au moins une faille CONFIRMEE (décision juriste). */
  motifCorrobore: boolean;
  /** Urgence identifiée (urgencePro / urgenceSituation). */
  urgence: boolean;
  /** Durée totale de la suspension en mois (pour calculer la durée restante). */
  dureeTotaleMois: number | null;
  /** Durée déjà écoulée en mois depuis la notification (défaut 0 si inconnue). */
  dureeEcouleeMois?: number;
};

/**
 * Aiguille la formule proposée. Ordre strict (court-circuit) :
 * 1. délai dépassé → AVOCAT (pas de vente) ;
 * 2. aucun motif corroboré → AUCUNE_RECOMMANDATION (explication honnête) ;
 * 3. urgence + durée restante > seuil → REP_REFERE ;
 * 4. sinon → REP_SEUL (couvre « pas d'urgence » ET « urgence mais suspension
 *    presque terminée », durée inconnue comprise).
 */
export function orienterSuspension(
  entree: EntreeOrientation,
): OrientationSuspension {
  if (entree.delegationRecoursDepassee) {
    return {
      recommandation: "AVOCAT",
      raison:
        "Le délai de recours est dépassé : Recours Permis PV ne peut plus vous accompagner, un avocat est nécessaire.",
    };
  }

  if (!entree.motifCorrobore) {
    return {
      recommandation: "AUCUNE_RECOMMANDATION",
      raison:
        "Aucun motif de contestation n'a été corroboré à ce stade : aucune formule ne peut être recommandée.",
    };
  }

  if (entree.urgence) {
    const restante = entree.dureeTotaleMois === null
      ? null
      : entree.dureeTotaleMois - (entree.dureeEcouleeMois ?? 0);

    // Durée restante inconnue ou supérieure au seuil → le référé a encore une
    // utilité potentielle (l'exécution cause un préjudice sur une durée).
    if (restante === null || restante > SEUILS_ORIENTATION.dureeRestanteMinimaleMois) {
      return {
        recommandation: "REP_REFERE",
        raison:
          "Une urgence est identifiée et la suspension est encore longue : un recours en annulation complété d'un référé-suspension (art. L. 521-1 CJA) peut être envisagé.",
      };
    }

    return {
      recommandation: "REP_SEUL",
      raison:
        "La suspension est presque terminée : le référé arriverait trop tard. Un recours en annulation seul est proposé.",
    };
  }

  return {
    recommandation: "REP_SEUL",
    raison: "Aucune urgence identifiée : un recours en annulation est proposé.",
  };
}