import Link from "next/link";

/**
 * Page de retour après annulation du paiement par carte (Stripe Checkout).
 * Aucun débit : le dossier reste en attente de paiement, le client peut
 * réessayer (carte ou virement).
 */
export default async function PaiementAnnulePage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  return (
    <div className="mx-auto max-w-xl px-6 py-16 text-center">
      <h1 className="text-2xl font-bold">Paiement annulé</h1>
      <p className="mt-3 text-sm text-zinc-600">
        Aucun montant n&apos;a été débité. Votre dossier reste en attente de
        paiement — vous pouvez réessayer par carte ou opter pour le virement
        bancaire.
      </p>
      <Link
        href={`/dashboard/paiement/${id}`}
        className="mt-6 inline-block rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700"
      >
        Réessayer le paiement
      </Link>
    </div>
  );
}