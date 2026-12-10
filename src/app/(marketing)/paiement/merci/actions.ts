"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/dal";

/**
 * Relit le statut d'un dossier appartenant à l'utilisateur connecté — utilisé
 * par la page /paiement/merci pour confirmer visuellement que le webhook a bien
 * marqué le dossier « PAYE ». Lecture seule : ne marque JAMAIS payé.
 */
export async function relireStatutDossier(dossierId: string): Promise<string> {
  const user = await getCurrentUser();
  if (!user) return "inconnu";
  const dossier = await prisma.dossier.findFirst({
    where: { id: dossierId, userId: user.id },
    select: { statut: true },
  });
  return dossier?.statut ?? "inconnu";
}