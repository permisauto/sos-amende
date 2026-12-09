import Link from "next/link";

/**
 * Page de retour après un paiement par carte (Stripe Checkout). N'indique
 * JAMAIS que le dossier est « payé » : la confirmation se fait par le webhook
 * Stripe, de façon asynchrone. Aucune donnée sensible n'est affichée ici.
 */
export default async function PaiementSuccesPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  return (
    <div className="mx-auto max-w-xl px-6 py-16 text-center">
      <h1 className="text-2xl font-bold">Paiement enregistré</h1>
      <p className="mt-3 text-sm text-zinc-600">
        Votre paiement par carte a bien été transmis. Votre dossier sera débloqué
        dès la confirmation bancaire (quelques instants) et vous recevrez un
        email de confirmation.
      </p>
      <Link
        href={`/dashboard/cases/${id}`}
        className="mt-6 inline-block rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700"
      >
        Retour à mon dossier
      </Link>
    </div>
  );
}