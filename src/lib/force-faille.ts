import { FAILLE_IDS } from "@/lib/moteur";

/**
 * Force juridique d'une faille — qualité de l'argument, appréciée par le
 * juriste à la relecture, mais **pré-classée automatiquement** par des signaux
 * objectifs du contenu (règle, source, jurisprudence).
 *
 * Le juriste garde le dernier mot : sa valeur (posée dans le dashboard)
 * écrase cette inférence.
 */

export type ForceFaille = "FORTE" | "MOYENNE" | "FAIBLE";

export const FORCES: readonly ForceFaille[] = ["FORTE", "MOYENNE", "FAIBLE"];

/** Libellé affiché dans le dashboard. */
export const LIBELLE_FORCE: Record<ForceFaille, string> = {
  FORTE: "Forte",
  MOYENNE: "Moyenne",
  FAIBLE: "Faible",
};

/**
 * Infère la force d'une faille à partir de signaux objectifs, dans l'ordre de
 * priorité (le premier signal qui matche gagne) :
 *  1. faille seed (base légale limpide) → FORTE
 *  2. règle marquée « à confirmer » (base légale non confirmée) → FAIBLE
 *  3. règle marquée « fait à établir » (pièce requise) → MOYENNE
 *  4. jurisprudence avec `verifiee: true` → FORTE
 *  5. jurisprudence non vide sans vérification → MOYENNE
 *  6. source marquée « à confirmer » → FAIBLE
 *  7. défaut → MOYENNE (neutre)
 *
 * Pure, sans effet de bord.
 */
export function infererForceFaille(opts: {
  id: string;
  regle?: string | null;
  source?: string | null;
  jurisprudence?: unknown;
}): ForceFaille {
  const regle = (opts.regle ?? "").toLowerCase();
  const source = (opts.source ?? "").toLowerCase();

  // 1. Faille seed — base légale limpide, calibrée produit.
  if (Object.values(FAILLE_IDS).includes(opts.id as (typeof FAILLE_IDS)[keyof typeof FAILLE_IDS])) {
    return "FORTE";
  }

  // 2. Base légale non confirmée (arrêté local à confirmer…).
  if (/\u00e0\s*confirmer/i.test(regle) || /confirm/i.test(regle) && /arr[e\u00ea]t[e\u00e9]/i.test(regle)) {
    return "FAIBLE";
  }

  // 3. Fait à établir (pièce probante requise).
  if (/fait\s*\u00e0\s*[e\u00e9]tablir/i.test(regle)) {
    return "MOYENNE";
  }

  // 4/5. Jurisprudence : vérifiée → FORTE, non vérifiée mais présente → MOYENNE.
  const juri = Array.isArray(opts.jurisprudence)
    ? (opts.jurisprudence as Array<{ verifiee?: boolean }>)
    : [];
  if (juri.length > 0) {
    return juri.some((j) => j.verifiee === true) ? "FORTE" : "MOYENNE";
  }

  // 6. Source marquée « à confirmer ».
  if (/\(?\u00e0\s*confirmer\)?/i.test(source)) {
    return "FAIBLE";
  }

  // 7. Défaut : neutre.
  return "MOYENNE";
}

/** Nombre de pièces/conditions probantes — pour la pastille « preuve requise ». */
export function preuveRequis(regle?: string | null): boolean {
  return /fait\s*\u00e0\s*[e\u00e9]tablir/i.test((regle ?? "").toLowerCase());
}