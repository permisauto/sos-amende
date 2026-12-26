import type { Metadata } from "next";
import { PagePilier } from "@/components/page-pilier";
import { JsonLd } from "@/components/json-ld";

export const metadata: Metadata = {
  title: "Recours contre une lettre 48SI (invalidation du permis)",
  description:
    "Lettre 48SI et solde de points nul : recours hiérarchique et contentieux pour contester l'invalidation du permis. Défaut d'information, plafond de 8 points, stage.",
  alternates: { canonical: "/recours-lettre-48si-permis-invalide" },
};

const FAQ = [
  {
    q: "Qu'est-ce qu'une lettre 48SI ?",
    r: "La lettre 48SI est la notification officielle de l'invalidation du permis de conduire pour solde de points nul. Elle récapitule les retraits de points ayant conduit à ce solde nul.",
  },
  {
    q: "Quel est le délai pour contester une lettre 48SI ?",
    r: "Le recours hiérarchique puis contentieux doit être formé dans un délai de deux mois à compter de la notification de la décision d'invalidation.",
  },
  {
    q: "Puis-je récupérer des points avec un stage ?",
    r: "Un stage de sensibilisation à la sécurité routière permet de récupérer jusqu'à 4 points. S'il a été suivi avant la notification de l'invalidation, les points auraient dû être recrédités.",
  },
  {
    q: "Le plafond de 8 points s'applique-t-il ?",
    r: "Oui. Lorsque plusieurs infractions entraînant retrait de points sont commises simultanément, les retraits se cumulent dans la limite de 8 points (articles L. 223-2 et R. 223-2 du Code de la route).",
  },
];

export default function RecoursLettre48siPage() {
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
        titre="Recours contre une lettre 48SI (invalidation du permis)"
        resume="La lettre 48SI notifie l'invalidation du permis de conduire pour solde de points nul. Cette décision peut être contestée par recours hiérarchique puis contentieux, notamment en cas de défaut d'information, de dépassement du plafond de 8 points ou de stage non pris en compte."
        sommaire={[
          "Qu'est-ce que l'invalidation du permis ?",
          "Le défaut d'information",
          "Le plafond de 8 points",
          "Le stage de sensibilisation",
        ]}
        ctaHref="/deposer?type=SUSPENSION"
        ctaLabel="Analyser ma lettre 48SI"
        misAJour="décembre 2026"
        sources={[
          "Article L. 223-3 du Code de la route",
          "Articles L. 223-2 et R. 223-2 du Code de la route",
          "Article L. 223-6 du Code de la route",
        ]}
        faq={FAQ}
      >
        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Qu&apos;est-ce que l&apos;invalidation du permis ?
          </h2>
          <p>
            L&apos;invalidation du permis de conduire intervient lorsque le solde de
            points atteint zéro. Elle est notifiée par la lettre 48SI, qui
            récapitule les retraits de points ayant conduit à ce solde nul et
            enjoint de restituer le permis.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Le défaut d&apos;information
          </h2>
          <p>
            La décision d&apos;invalidation doit récapituler les précédents retraits
            de points ayant concouru au solde nul, afin de permettre au titulaire
            de contrôler le calcul (article L. 223-3 du Code de la route). Une
            décision qui ne détaille pas ces retraits peut être contestée.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Le plafond de 8 points
          </h2>
          <p>
            Lorsque plusieurs infractions entraînant retrait de points sont
            commises simultanément, les retraits se cumulent dans la limite de 8
            points (articles L. 223-2 et R. 223-2 du Code de la route). Un
            dépassement de ce plafond peut fonder une contestation.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Le stage de sensibilisation
          </h2>
          <p>
            Un stage de sensibilisation à la sécurité routière ouvre droit à la
            récupération de 4 points (article L. 223-6 du Code de la route). S&apos;il
            a été suivi avant la notification de l&apos;invalidation, les points
            auraient dû être recrédités avant la constatation du solde nul.
          </p>
        </section>
      </PagePilier>
    </>
  );
}