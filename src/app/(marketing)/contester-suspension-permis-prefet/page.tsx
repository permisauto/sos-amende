import type { Metadata } from "next";
import { PagePilier } from "@/components/page-pilier";
import { JsonLd } from "@/components/json-ld";

export const metadata: Metadata = {
  title: "Contester une suspension de permis prononcée par le préfet",
  description:
    "Suspension administrative de permis (arrêté préfectoral) : recours gracieux, recours pour excès de pouvoir et référé-suspension. Délais, fondements et démarches.",
  alternates: { canonical: "/contester-suspension-permis-prefet" },
};

const FAQ = [
  {
    q: "Quel est le délai pour contester une suspension de permis ?",
    r: "Le recours gracieux ou hiérarchique doit être formé dans un délai de deux mois à compter de la notification de la décision. Le recours contentieux devant le tribunal administratif suit le même délai de deux mois.",
  },
  {
    q: "Quelle est la différence entre recours gracieux et recours contentieux ?",
    r: "Le recours gracieux s'adresse à l'auteur de la décision (le préfet) ; le recours hiérarchique à son supérieur. Le recours contentieux est porté devant le tribunal administratif. Le recours gracieux ou hiérarchique interrompt le délai de recours contentieux.",
  },
  {
    q: "Qu'est-ce qu'un référé-suspension ?",
    r: "Le référé-suspension permet de demander au juge des référés la suspension de l'exécution de la décision lorsque l'urgence le justifie et qu'il existe un doute sérieux sur sa légalité (article L. 521-1 du Code de justice administrative).",
  },
  {
    q: "La suspension de permis est-elle définitive ?",
    r: "Non. Une suspension administrative est une mesure temporaire. Elle peut être contestée et, le cas échéant, annulée ou réduite par le juge administratif.",
  },
];

export default function ContesterSuspensionPrefetPage() {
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
        titre="Contester une suspension de permis prononcée par le préfet"
        resume="La suspension administrative de permis est une décision individuelle défavorable prise par le préfet. Elle peut être contestée par recours gracieux ou hiérarchique, puis par recours pour excès de pouvoir devant le tribunal administratif, avec, si l'urgence le justifie, un référé-suspension."
        sommaire={[
          "Qu'est-ce qu'une suspension administrative de permis ?",
          "Les fondements de contestation",
          "Le référé-suspension",
          "Les démarches à suivre",
        ]}
        ctaHref="/deposer?type=SUSPENSION"
        ctaLabel="Analyser ma décision de suspension"
        misAJour="décembre 2026"
        sources={[
          "Article L. 224-2 du Code de la route",
          "Articles L. 121-1 et L. 211-2 du Code des relations entre le public et l'administration",
          "Article L. 521-1 du Code de justice administrative",
        ]}
        faq={FAQ}
      >
        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Qu&apos;est-ce qu&apos;une suspension administrative de permis ?
          </h2>
          <p>
            La suspension administrative de permis est une mesure prononcée par
            le préfet, le plus souvent à la suite d&apos;un contrôle routier
            (alcoolémie, stupéfiants, excès de vitesse). Elle se distingue de la
            suspension judiciaire, prononcée par un juge. Elle est matérialisée
            par un arrêté préfectoral, parfois désigné « 3F ».
          </p>
          <p>
            Cette décision est une décision individuelle défavorable prise en
            considération de la personne : elle doit respecter des règles de
            forme et de fond, dont le non-respect peut justifier son annulation.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Les fondements de contestation
          </h2>
          <p>
            Plusieurs moyens peuvent être invoqués pour contester un arrêté de
            suspension :
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Le non-respect du délai de 72 heures (ou 120 heures).</strong>{" "}
              La suspension d&apos;urgence doit être prononcée dans les 72 heures
              suivant la rétention du permis, porté à 120 heures lorsque des
              vérifications (alcool, stupéfiants) sont effectuées. À défaut, le
              permis doit être remis à disposition (article L. 224-2 du Code de
              la route).
            </li>
            <li>
              <strong>L&apos;absence de procédure contradictoire.</strong> Avant de
              prononcer la suspension, l&apos;administration doit mettre
              l&apos;intéressé en mesure de présenter ses observations, sauf urgence
              caractérisée (articles L. 121-1 et L. 211-2 du Code des relations
              entre le public et l&apos;administration).
            </li>
            <li>
              <strong>L&apos;insuffisance de motivation.</strong> L&apos;arrêté doit
              énoncer les considérations de fait et de droit qui le fondent
              (articles L. 211-2 et L. 211-5 du Code des relations entre le
              public et l&apos;administration).
            </li>
            <li>
              <strong>La durée disproportionnée.</strong> La durée de la
              suspension est encadrée (six mois, portée à un an dans certains
              cas) et peut être contestée en cas d&apos;erreur manifeste
              d&apos;appréciation (articles L. 224-2 et L. 224-8 du Code de la route).
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Le référé-suspension
          </h2>
          <p>
            Lorsque l&apos;exécution de la décision cause un préjudice grave et
            immédiat, il est possible de saisir le juge des référés d&apos;une demande
            de suspension de l&apos;exécution de la décision. Le référé-suspension
            suppose deux conditions : l&apos;urgence et l&apos;existence d&apos;un doute
            sérieux sur la légalité de la décision (article L. 521-1 du Code de
            justice administrative).
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-zinc-900">
            Les démarches à suivre
          </h2>
          <p>
            La première étape consiste à analyser la décision pour identifier les
            fondements de contestation. Recours Permis PV vous aide à détecter
            ces fondements et à générer votre lettre de recours, relue par un
            juriste avant envoi.
          </p>
        </section>
      </PagePilier>
    </>
  );
}