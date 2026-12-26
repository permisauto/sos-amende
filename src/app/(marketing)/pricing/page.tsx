import type { Metadata } from "next";
import Link from "next/link";
import { PricingOffres } from "@/components/pricing-offres";
import { JsonLd } from "@/components/json-ld";

export const metadata: Metadata = {
  title: "Tarifs",
  description:
    "Tarifs de Recours Permis PV : contestation d'amende, forfait de post-stationnement (FPS) et suspension de permis. Paiement à l'acte, sans abonnement, mêmes prix pour tous.",
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "Tarifs · Recours Permis PV",
    description:
      "Amende forfaitaire 39 €, contentieux 149 €, FPS 29 €, suspension 149 € ou 199 €. Paiement à l'acte, sans abonnement.",
    locale: "fr_FR",
    type: "website",
  },
};

const FAQ = [
  {
    q: "Que comprend le paiement de ma contestation ?",
    r: "L'analyse de votre document, la détection des fondements juridiques, la génération de la lettre de recours et sa validation par nos juristes. Vous recevez un guide de dépôt (portail officiel ou Télérecours). L'option lettre recommandée (+10 €) inclut l'envoi par Recours Permis PV avec accusé de réception.",
  },
  {
    q: "Le prix change-t-il selon mes chances de succès ?",
    r: "Non. Le prix est fixe par dossier, quel que soit le motif ou la complexité. Les tarifs sont les mêmes pour tous.",
  },
  {
    q: "Que faire si je me suis trompé de formule ?",
    r: "Contactez-nous. Si le juriste n'a pas encore validé la lettre, vous pouvez changer de formule. Pour une suspension, passer du recours simple au référé se paie à la différence (50 €).",
  },
  {
    q: "Puis-je être remboursé ?",
    r: "Oui, dans les conditions de notre Politique de remboursement. Le droit de rétractation est de 14 jours avec renonciation au moment du paiement.",
  },
  {
    q: "Quels sont les modes de paiement ?",
    r: "Carte bancaire (paiement sécurisé Stripe, immédiat) ou virement bancaire (validé sous 24 h ouvrées).",
  },
  {
    q: "Dois-je payer mon forfait de post-stationnement pendant que je le conteste ?",
    r: "Contester un FPS ne suspend pas le délai de paiement. Vous disposez de 3 mois à compter de la notification pour le régler. Passé ce délai sans paiement, le montant est majoré de 20 % (50 € au minimum). Vous décidez de payer ou non pendant votre contestation. Recours Permis PV ne peut pas décider à votre place.",
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-20">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: { "@type": "Answer", text: item.r },
          })),
        }}
      />
      <div className="text-center">
        <h1 className="text-4xl font-bold">Des tarifs simples, sans surprise</h1>
        <p className="mx-auto mt-4 max-w-xl text-zinc-600">
          Paiement à l&apos;acte, sans abonnement, mêmes tarifs pour tous.
        </p>
        <p className="mx-auto mt-1 max-w-xl text-sm text-zinc-500">
          La démo d&apos;analyse sur la page d&apos;accueil est gratuite et ne stocke rien.
        </p>
      </div>

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link href="#amendes" className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors duration-150">
          Amende forfaitaire
        </Link>
        <Link href="#amendes" className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors duration-150">
          Amende de 4e ou 5e classe
        </Link>
        <Link href="#permis" className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors duration-150">
          Permis suspendu
        </Link>
        <Link href="#amendes" className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors duration-150">
          Forfait de post-stationnement
        </Link>
      </div>
      <p className="mt-2 text-center text-xs text-zinc-500">Quelle est votre situation ?</p>

      <div className="mt-14">
        <PricingOffres />
      </div>

      <div className="mx-auto mt-14 max-w-4xl">
        <h2 className="text-2xl font-bold">Questions fréquentes</h2>
        <div className="mt-6 space-y-3">
          {FAQ.map((item) => (
            <details key={item.q} className="group rounded-2xl border border-zinc-200">
              <summary className="flex cursor-pointer items-center justify-between px-6 py-4 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
                {item.q}
                <span className="ml-4 text-zinc-400 transition-transform duration-150 group-open:rotate-180" aria-hidden>
                  ▼
                </span>
              </summary>
              <p className="px-6 pb-4 text-sm text-zinc-600">{item.r}</p>
            </details>
          ))}
        </div>
      </div>

      <p className="mx-auto mt-12 max-w-2xl text-center text-sm text-zinc-500">
        Aucune garantie de résultat. Les recours ont des délais : déposez votre dossier
        dès réception du courrier. Recours Permis PV fournit un outil d&apos;assistance à la
        contestation. Il ne se substitue pas à un avocat pour les cas où la
        représentation est obligatoire. Consultez nos CGV pour le détail.
      </p>
    </div>
  );
}