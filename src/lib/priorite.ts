const JOUR_MS = 24 * 60 * 60 * 1000;

/**
 * Score de priorité pour le tri du pipeline juriste.
 * Plus le score est élevé, plus le dossier est urgent.
 *
 * Règle :
 * - dateLimite proche ou dépassée → priorité maximale
 * - sans dateLimite → tri par ancienneté seule
 * - second critère : ancienneté dans la file (FIFO)
 */
export function scorePriorite(
  dateLimite: Date | null,
  createdAt: Date,
): number {
  const joursEnFile = Math.max(
    0,
    Math.floor((Date.now() - createdAt.getTime()) / JOUR_MS),
  );

  if (!dateLimite) {
    return joursEnFile;
  }

  const delai = dateLimite.getTime() - Date.now();
  const joursRestants = Math.ceil(delai / JOUR_MS);

  const scoreUrgence =
    joursRestants <= 0
      ? 1000 + Math.abs(joursRestants)
      : Math.max(0, 1000 - joursRestants * 10);

  return scoreUrgence + Math.min(joursEnFile, 99) / 100;
}

/**
 * Libellé de priorité pour l'affichage dans le tableau juriste.
 */
export function libellePriorite(
  dateLimite: Date | null,
): { label: string; color: "red" | "amber" | "green" | "zinc" } {
  if (!dateLimite) return { label: "—", color: "zinc" };

  const delai = dateLimite.getTime() - Date.now();
  const joursRestants = Math.ceil(delai / JOUR_MS);

  if (joursRestants <= 0) return { label: `Échu`, color: "red" };
  if (joursRestants <= 3) return { label: `J-${joursRestants}`, color: "red" };
  if (joursRestants <= 10)
    return { label: `J-${joursRestants}`, color: "amber" };
  if (joursRestants <= 30)
    return { label: `J-${joursRestants}`, color: "green" };
  return { label: `${joursRestants} j`, color: "zinc" };
}