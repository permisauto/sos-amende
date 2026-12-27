import type { Metadata } from "next";
import { PagePilier } from "@/components/page-pilier";
import { JsonLd } from "@/components/json-ld";

export const metadata: Metadata = {
  title: "Contester un PV d'excès de vitesse (radar)",
  description:
    "Contestation d'un PV d'excès de vitesse (radar automatique ou avec interception) : marge technique, certificat d'étalonnage, requête en exonération sous 45 jours.",
  alternates: { canonical: "/contester-amende-exces-vitesse-radar" },
};

const FAQ = [
  {
    q: "Quel est le délai pour contester un PV d'excès de vitesse ?",
    r: "Vous disposez de 45 jours à compter de l'envoi de l'avis de contravention pour contester une amende forfaitaire hors forfait (article 529-2 du Code de procédure pénale).",
  },
  {
    q: "Qu'est-ce que la marge technique d'un radar ?",
    r: "La vitesse retenue par l'administration est la vitesse mesurée diminuée d'une marge technique : 5 km/h sous 100 km/h, et 5 % au-delà. Si cette marge n'a pas été déduite, la contravention peut être contestée.",
  },
  {
    q: "Puis-je demander le certificat d'étalonnage du radar ?",
    r: "Oui. Le cinémomètre doit être soumis à une vérification périodique. Vous pouvez demander la communication du certificat d'étalonnage valable à la date de l'infraction.",
  },
  {
    q: "Quelle est la différence entre amende forfaitaire et amende majorée ?",
    r: "L'amende forfaitaire est le montant de base. Si elle n'est ni payée ni contestée dans le délai, elle est majorée. L'amende majorée ne peut être recouvrée que si l'avis initial a été régulièrement notifié.",
  },
];

export default function ContesterExcesVitessePage() {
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
        titre="Contester un PV d'excès de vitesse (radar)"
        resume="L'excès de vitesse est constaté par un cinémomètre, automatique ou avec interception. La contestation se fait par requête en exonération dans les 45 jours. Plusieurs fondements peuvent être invoqués : marge technique non déduite, défaut d'étalonnage ou d'homologation de l'appareil, cliché inexploitable."
        sommaire={[
          "Le cadre de la contestation",
          "La marge technique du cinémomètre",
          "L'étalonnage et l'homologation du radar",
          "Le cliché inexploitable",
        ]}
        ctaHref="/deposer?type=AMENDE"
        ctaLabel="Contester mon PV"
        misAJour="décembre 2026"
        sources={[
          "Article 529-2 du Code de procédure pénale",
          "Article L. 130-3 du Code de la route",
          "Arrêté du 4 juin 2009 (articles 14 et 15)",
        ]}
        faq={FAQ}
      >
        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Le cadre de la contestation
          </h2>
          <p>
            La contestation d&apos;un avis de contravention pour excès de vitesse
            s&apos;effectue par requête en exonération adressée à l&apos;officier du
            ministère public, dans le délai de 45 jours à compter de l&apos;envoi de
            l&apos;avis (article 529-2 du Code de procédure pénale).
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            La marge technique du cinémomètre
          </h2>
          <p>
            La vitesse retenue par l&apos;administration est la vitesse mesurée
            diminuée d&apos;une marge technique destinée à tenir compte de
            l&apos;incertitude de mesure : 5 km/h pour une vitesse inférieure ou égale
            à 100 km/h, et 5 % au-delà (arrêté du 4 juin 2009, articles 14 et 15).
            Si cette marge n&apos;a pas été déduite, la contravention peut être
            contestée.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            L&apos;étalonnage et l&apos;homologation du radar
          </h2>
          <p>
            Le cinémomètre doit être homologué et soumis à une vérification
            périodique par un organisme agréé (article L. 130-3 du Code de la
            route, décret n° 2001-387, arrêté du 4 juin 2009). Vous pouvez
            demander la communication du certificat d&apos;étalonnage valable à la
            date de l&apos;infraction.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Le cliché inexploitable
          </h2>
          <p>
            La photographie annexée à l&apos;avis doit permettre d&apos;identifier le
            véhicule. Un cliché flou, tronqué ou ne permettant pas de lire la
            plaque peut fonder une contestation (article L. 121-3 du Code de la
            route et article 537 du Code de procédure pénale).
          </p>
        </section>
      </PagePilier>
    </>
  );
}