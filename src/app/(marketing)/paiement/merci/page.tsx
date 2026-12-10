import { getCurrentUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { MerciClient } from "./merci-client";

export const dynamic = "force-dynamic";

/**
 * Page de retour après un paiement par Payment Link Stripe. Ne marque JAMAIS
 * le dossier payé : elle relit le statut (via le webhook) et l'affiche.
 * Sans utilisateur connecté, message générique sans aucune donnée de dossier.
 */
export default async function MerciPage() {
  const user = await getCurrentUser();

  if (!user) {
    return <MerciClient dossierId={null} statutInitial="" />;
  }

  const dossier = await prisma.dossier.findFirst({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    select: { id: true, statut: true },
  });

  return (
    <MerciClient
      dossierId={dossier?.id ?? null}
      statutInitial={dossier?.statut ?? ""}
    />
  );
}