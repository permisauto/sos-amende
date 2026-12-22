/**
 * État synthétique d'une faille pour l'affichage — un seul badge clair au lieu
 * de multiples pastilles techniques. Pur, partagé juriste/admin.
 */

export type EtatFaille = "active" | "a_valider" | "a_completer" | "inactive";

export type BadgeEtat = {
  etat: EtatFaille;
  label: string;
  cls: string;
  /** Raison courte « à compléter » (règle / lettre / détection manquante). */
  detail?: string;
};

/** Une faille est « prête » si règle + lettre rédigées (et non placeholder). */
export function failleComplete(f: {
  regle?: string | null;
  templateLettre?: string | null;
}): boolean {
  const regle = (f.regle ?? "").trim();
  const lettre = (f.templateLettre ?? "").trim();
  // Une « règle » réduite au marqueur du secours local (`extraction locale`)
  // est considérée absente (incident 2026-10-19).
  const regleVide = !regle || /extraction locale \(sans ia\)/i.test(regle);
  return !regleVide && !!lettre;
}

function detailIncomplet(f: {
  regle?: string | null;
  templateLettre?: string | null;
  reglesDetection?: unknown;
}): string {
  const regle = (f.regle ?? "").trim();
  const lettre = (f.templateLettre ?? "").trim();
  const manquants: string[] = [];
  if (!regle || /extraction locale \(sans ia\)/i.test(regle)) {
    manquants.push("règle");
  }
  if (!lettre) manquants.push("lettre");
  if (!Array.isArray(f.reglesDetection) || f.reglesDetection.length === 0) {
    manquants.push("détection");
  }
  return manquants.length > 0
    ? `à compléter : ${manquants.join(" + ")}`
    : "à compléter";
}

/**
 * Badge unique résumant l'état d'action d'une faille.
 * Priorité : inactive > à compléter > à valider > active.
 */
export function badgeEtatFaille(f: {
  statut: string;
  regle?: string | null;
  templateLettre?: string | null;
  reglesDetection?: unknown;
}): BadgeEtat {
  if (f.statut === "INACTIVE") {
    return { etat: "inactive", label: "Inactive", cls: "bg-zinc-100 text-zinc-500" };
  }
  if (!failleComplete(f)) {
    return {
      etat: "a_completer",
      label: "À compléter",
      cls: "bg-amber-100 text-amber-800",
      detail: detailIncomplet(f),
    };
  }
  if (f.statut === "PROPOSEE") {
    return { etat: "a_valider", label: "À valider", cls: "bg-sky-100 text-sky-800" };
  }
  return { etat: "active", label: "Active", cls: "bg-emerald-100 text-emerald-800" };
}