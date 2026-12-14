import type { PrismaClient } from "@/prisma/generated-client";

/**
 * Bascule le dossier lié à un paiement en « PAYE » quand il est encore en
 * attente de paiement (EN_ATTENTE_PAIEMENT), et marque le débit du crédit.
 * Logique partagée entre la validation admin d'un virement (`validerVirement`)
 * et le webhook Stripe (paiement par carte encaissé automatiquement) : les deux
 * chemins doivent produire exactement la même transition, sans divergence.
 *
 * - Dossier en EN_ATTENTE_PAIEMENT → statut `PAYE` (+ `creditDebite: true`),
 *   sauf contentieux (149 € = paiement rattaché, jamais un crédit).
 * - Sinon (top-up générique ou dossier pas en attente) : aucune bascule ; le
 *   crédit est géré par l'appelant. Contentieux orphelin : aucun crédit.
 *
 * `dep` accepte prisma ou une transaction Prisma. Renvoie l'id du dossier qui
 * vient d'être payé (null sinon) pour que l'appelant notifie le client.
 */
export async function marquerDossierPaye(
  dep: Pick<PrismaClient, "dossier" | "dossierEvent">,
  payment: { dossierId: string | null; kind: string; offre?: string | null },
): Promise<string | null> {
  if (!payment.dossierId) return null;

  const dossierLie = await dep.dossier.findUnique({
    where: { id: payment.dossierId },
    select: { id: true, statut: true, statutFps: true },
  });
  if (!dossierLie) return null;

  // Étape 2 FPS (CCSP) : le dossier a déjà été payé à l'étape 1. On prépare le
  // recours CCSP — jamais de bascule du statut principal ni de crédit générique.
  if (payment.offre === "FPS_CCSP") {
    if (
      dossierLie.statutFps !== "CCSP_PREPARE" &&
      dossierLie.statutFps !== "CLOS"
    ) {
      await dep.dossier.update({
        where: { id: dossierLie.id },
        data: { statutFps: "CCSP_PREPARE" },
      });
      await dep.dossierEvent.create({
        data: {
          dossierId: dossierLie.id,
          type: "EN_ATTENTE",
          detail: "Paiement étape 2 CCSP validé — recours en préparation (29 €)",
        },
      });
    }
    return null;
  }

  if (dossierLie.statut !== "EN_ATTENTE_PAIEMENT") {
    return null;
  }

  const estContentieux = payment.kind === "CONTENTIEUX";
  await dep.dossier.update({
    where: { id: dossierLie.id },
    // Le client a réellement payé : on marque le débit pour qu'un rejet
    // ultérieur rende bien le crédit (rejeterDossier). Un contentieux est payé
    // 149 € : aucun crédit débité — le remboursement éventuel est manuel.
    data: {
      statut: "PAYE",
      ...(estContentieux ? {} : { creditDebite: true }),
    },
  });
  await dep.dossierEvent.create({
    data: {
      dossierId: dossierLie.id,
      type: "EN_ATTENTE",
      detail: estContentieux
        ? "Paiement contentieux validé (149 €) — dossier payé, en attente de prise en charge"
        : "Paiement validé — dossier payé, en attente de prise en charge par le juriste",
    },
  });

  return dossierLie.id;
}