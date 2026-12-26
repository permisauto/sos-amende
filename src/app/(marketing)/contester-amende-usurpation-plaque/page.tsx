import type { Metadata } from "next";
import { PagePilier } from "@/components/page-pilier";
import { JsonLd } from "@/components/json-ld";

export const metadata: Metadata = {
  title: "Contester une amende pour usurpation de plaque",
  description:
    "Usurpation de plaque d'immatriculation, véhicule vendu ou cédé : dépôt de plainte et requête en exonération. Démarches et pièces justificatives.",
  alternates: { canonical: "/contester-amende-usurpation-plaque" },
};

const FAQ = [
  {
    q: "Que faire si ma plaque a été usurpée ?",
    r: "Déposez plainte pour usurpation de plaque d'immatriculation. Le récépissé de plainte est la pièce justificative qui permet d'obtenir l'exonération de l'amende.",
  },
  {
    q: "Quel est le délai pour contester ?",
    r: "Vous disposez de 45 jours à compter de l'envoi de l'avis de contravention pour former une requête en exonération (article 529-2 du Code de procédure pénale).",
  },
  {
    q: "Quelles pièces fournir ?",
    r: "Le récépissé de plainte (usurpation ou vol), le certificat de cession (véhicule vendu) ou tout justificatif établissant que vous n'étiez pas le conducteur.",
  },
  {
    q: "L'usurpation de plaque est-elle un délit ?",
    r: "Oui. L'usurpation de plaque d'immatriculation est un délit prévu par l'article L. 317-4-1 du Code de la route.",
  },
];

export default function ContesterUsurpationPlaquePage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.r },
          })),
        }}
      />
      <PagePilier
        titre="Contester une amende pour usurpation de plaque"
        resume="Si votre plaque d'immatriculation a été usurpée, ou si votre véhicule a été volé ou cédé, vous n'êtes pas l'auteur de l'infraction. La requête en exonération est recevable avec les justificatifs appropriés (récépissé de plainte, certificat de cession)."
        sommaire={[
          "Le principe de l'exonération",
          "L'usurpation de plaque",
          "Le véhicule vendu ou cédé",
          "Les démarches à suivre",
        ]}
        ctaHref="/deposer?type=AMENDE"
        ctaLabel="Contester mon amende"
        misAJour="décembre 2026"
        sources={[
          "Article 529-10 du Code de procédure pénale",
          "Article L. 317-4-1 du Code de la route",
          "Article 530-1 du Code de procédure pénale",
        ]}
        faq={FAQ}
      >
        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Le principe de l&apos;exonération
          </h2>
          <p>
            Le titulaire du certificat d&apos;immatriculation peut obtenir
            l&apos;exonération de l&apos;amende en établissant qu&apos;il n&apos;était pas
            l&apos;auteur de l&apos;infraction, notamment en cas de vol, d&apos;usurpation de
            plaque ou de cession du véhicule (article 529-10 du Code de procédure
            pénale).
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            L&apos;usurpation de plaque
          </h2>
          <p>
            L&apos;usurpation de plaque d&apos;immatriculation est un délit prévu par
            l&apos;article L. 317-4-1 du Code de la route. Le dépôt de plainte et le
            récépissé correspondant justifient l&apos;exonération de l&apos;amende.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Le véhicule vendu ou cédé
          </h2>
          <p>
            Si le véhicule a été vendu ou cédé avant la date de l&apos;infraction, le
            certificat de cession permet d&apos;établir que vous n&apos;étiez plus le
            titulaire au moment des faits.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Les démarches à suivre
          </h2>
          <p>
            La première étape consiste à réunir les justificatifs (récépissé de
            plainte, certificat de cession) puis à former une requête en
            exonération dans le délai de 45 jours. Recours Permis PV vous aide à
            préparer cette requête.
          </p>
        </section>
      </PagePilier>
    </>
  );
}