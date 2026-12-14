import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/dal";
import { BandeauPaiement } from "@/components/bandeau-paiement";
import { PaiementForm } from "./paiement-form";

export default async function PaiementPage(props: PageProps<"/dashboard/paiement/[id]">) {
  const user = await requireUser();
  const params = await props.params;
  const id = params.id;
  const [dossier, profil] = await Promise.all([
    prisma.dossier.findFirst({
      where: { id, userId: user.id },
      include: { failleJuridique: true, faillesRetenues: { include: { faille: true } } },
    }),
    prisma.user.findUnique({
      where: { id: user.id },
      select: { telephone: true },
    }),
  ]);
  if (!dossier) notFound();
  const etapeCcsp =
    dossier.voieProcedure === "FPS" && dossier.statutFps === "REFUS_OU_SILENCE";
  const eligible = dossier.statut === "EN_ATTENTE_PAIEMENT" || etapeCcsp;
  // Étape 1 : la lettre doit exister. Étape 2 CCSP : pas de nouvelle lettre
  // exigée pour régler le second recours.
  if (
    !eligible ||
    (dossier.statut === "EN_ATTENTE_PAIEMENT" && !dossier.lettreGeneree)
  ) {
    redirect(`/dashboard/cases/${id}`);
  }

  const orientation = (
    dossier.extractedData as Record<string, unknown> | null
  )?.orientation as
    | { recommandation?: string; raison?: string }
    | undefined;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/dashboard/cases/${id}`} className="text-sm text-zinc-500 hover:text-zinc-900">← Retour au dossier</Link>
      <h1 className="mt-2 text-2xl font-bold">Finaliser — {dossier.type === "AMENDE" ? (dossier.voieProcedure === "FPS" ? (etapeCcsp ? "Forfait post-stationnement — étape 2 (CCSP)" : "Forfait post-stationnement — étape 1 (RAPO)") : dossier.voieProcedure === "CONTENTIEUX_CONTRAVENTION" ? "Contentieux contraventionnel" : "Contestation d'amende") : "Recours suspension"}</h1>
      <div className="mt-4">
        <BandeauPaiement userId={user.id} />
      </div>
      <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
        <p className="text-sm font-semibold text-emerald-900">✓ Faille détectée : {dossier.failleJuridique?.titreFaille ?? `${dossier.faillesRetenues.length} faille(s) candidate(s)`}</p>
        <p className="mt-1 text-sm text-emerald-800">Le scan et la détection des failles sont gratuits. La génération et la validation de la lettre sont payantes.</p>
        <p className="mt-1 text-xs text-emerald-700">Article {dossier.failleJuridique?.articleLoi ?? "—"} — lettre prête à être débloquée après paiement.</p>
      </div>
      {dossier.voieProcedure === "CONTENTIEUX_CONTRAVENTION" && (
        <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Contentieux contraventionnel (4e/5e classe)</p>
          <p className="mt-1">
            Votre avis relève du tribunal de police : une <strong>consignation</strong> de{" "}
            {dossier.consignationMontant
              ? `${Number(dossier.consignationMontant)} €`
              : "votre amende"}
            {" "}est à effectuer avant le dépôt de la contestation. Vérifiez le montant exact sur votre avis.
          </p>
          <p className="mt-1 text-xs">
            Vous consignez vous-même sur <strong>amendes.gouv.fr</strong> (« Payer ou consigner ») puis joignez la preuve à votre dossier. La consignation n&apos;est pas une reconnaissance : elle est restituée si la contestation aboutit.
          </p>
        </div>
      )}
      <div className="mt-6">
        <PaiementForm dossierId={dossier.id} type={dossier.type} voie={dossier.voieProcedure} offreFps={dossier.voieProcedure === "FPS" ? (etapeCcsp ? "FPS_CCSP" : "FPS_RAPO") : undefined} defaultEmail={user.email ?? ""} defaultName={user.name ?? ""} defaultTelephone={profil?.telephone ?? ""} recommandation={orientation?.recommandation} raisonOrientation={orientation?.raison} />
      </div>
      <p className="mt-6 text-center text-xs text-zinc-500">Paiement sécurisé par carte bancaire (Stripe) ou virement bancaire. Paiement par carte immédiat ; virement validé sous 24 h ouvrées.</p>
    </div>
  );
}
