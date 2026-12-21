/**
 * Vérification du dossier avant validation juriste — pure, sans dépendance.
 * Détecte les problèmes potentiels (variables vides, date dépassée, conflits…)
 * pour éviter les erreurs avant envoi.
 */

export type AlerteValidation = {
  type: "ok" | "warning" | "error";
  message: string;
  action?: string;
};

/**
 * Vérifie un dossier avant validation et retourne une liste d'alertes.
 * `lettre` = texte de la lettre générée, `dateLimite` = date limite du dossier,
 * `type` = AMENDE/SUSPENSION, `canal` = ANTAI/TELERECOURS/LRAR.
 */
export function verifierDossier(opts: {
  lettre?: string | null;
  dateLimite?: Date | null;
  type?: string;
  canal?: string | null;
  nbFaillesConfirmees?: number;
  nbFaillesCandidates?: number;
  contradictions?: string[];
}): AlerteValidation[] {
  const alertes: AlerteValidation[] = [];

  // 1. Faille confirmée
  if (!opts.nbFaillesConfirmees || opts.nbFaillesConfirmees === 0) {
    alertes.push({
      type: "error",
      message: "Aucune faille juridique confirmée. La lettre sera vide.",
      action: "Confirmez au moins une faille candidate.",
    });
  } else {
    alertes.push({
      type: "ok",
      message: `${opts.nbFaillesConfirmees} faille(s) confirmée(s).`,
    });
  }

  // 2. Lettre non vide
  if (!opts.lettre) {
    alertes.push({
      type: "error",
      message: "Aucune lettre générée.",
      action: "Confirmez une faille pour générer la lettre.",
    });
  } else {
    alertes.push({
      type: "ok",
      message: `Lettre générée (${opts.lettre.length} caractères).`,
    });

    // 3. Variables non remplies
    const varsVides = opts.lettre.match(/\{[a-zA-Z_]+\}/g);
    if (varsVides && varsVides.length > 0) {
      const uniques = [...new Set(varsVides)];
      alertes.push({
        type: "warning",
        message: `Variable(s) non remplie(s) : ${uniques.join(", ")}.`,
        action: "Vérifiez les données extraites du document.",
      });
    }
  }

  // 4. Date limite
  if (opts.dateLimite) {
    const restants = Math.floor(
      (opts.dateLimite.getTime() - Date.now()) / (24 * 3600 * 1000),
    );
    if (restants <= 0) {
      alertes.push({
        type: "error",
        message: "Date limite dépassée — le recours est forclos.",
        action: "Vérifiez si une exception s'applique.",
      });
    } else if (restants <= 3) {
      alertes.push({
        type: "warning",
        message: `Date limite dans ${restants} jour(s) — urgent.`,
        action: "Traitez ce dossier en priorité.",
      });
    } else {
      alertes.push({
        type: "ok",
        message: `${restants} jours restants avant la date limite.`,
      });
    }
  }

  // 5. Conflits
  if (opts.contradictions && opts.contradictions.length > 0) {
    for (const c of opts.contradictions) {
      alertes.push({
        type: "warning",
        message: `Conflit : ${c}`,
        action: "Vérifiez les faits déclarés par le client.",
      });
    }
  }

  // 6. Failles candidates non traitées
  if (
    opts.nbFaillesCandidates &&
    opts.nbFaillesCandidates > 0
  ) {
    alertes.push({
      type: "warning",
      message: `${opts.nbFaillesCandidates} faille(s) candidate(s) non traitée(s).`,
      action: "Confirmez ou écartez les failles restantes.",
    });
  }

  return alertes;
}