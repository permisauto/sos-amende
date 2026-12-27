import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Politique de confidentialité de Recours Permis PV : données collectées, finalités, hébergement et droits RGPD (accès, rectification, effacement, portabilité).",
};

export default function ConfidentialitePage() {
  return (
    <LegalPage title="Politique de confidentialité" updatedAt="9 novembre 2026">
      <h2 className="text-lg font-semibold text-zinc-900">1. Responsable du traitement</h2>
      <p>
        Recours Permis PV est un service édité par DIXIT LLC (30 N Gould St, Ste N,
        Sheridan, WY 82801, États-Unis), qui agit en qualité de responsable de
        traitement des données personnelles collectées dans le cadre du Service,
        conformément au Règlement (UE) 2016/679 (« RGPD ») et à la loi
        Informatique et Libertés.
      </p>

      <h2 className="text-lg font-semibold text-zinc-900">2. Données collectées</h2>
      <p>
        Le Service collecte les données strictement nécessaires au traitement des
        Dossiers : identité et coordonnées (nom, prénom, e-mail, adresse),
        numéro de téléphone (facultatif), le contenu de l'avis de contravention ou
        de la décision transmis (numéro de PV, plaque d'immatriculation, date,
        montant), les pièces jointes versées au Dossier, ainsi que la preuve de
        virement téléversée lors d&apos;un paiement par virement (conservée 10 ans au
        titre des obligations comptables). Aucune donnée de carte bancaire
        n&apos;est traitée ni conservée par Recours Permis PV : le paiement par carte est
        intégralement géré par le prestataire Stripe.
      </p>
      <p>
        Ces données revêtent un caractère sensible et font l'objet de mesures de
        sécurité renforcées (chiffrement des échanges, accès restreint aux
        équipes autorisées).
      </p>

      <h2 className="text-lg font-semibold text-zinc-900">3. Finalités de la collecte</h2>
      <p>
        Vos données sont utilisées pour : la gestion et le suivi de vos Dossiers,
        la génération des courriers, le calcul des délais légaux de contestation,
        la facturation, la lutte contre la fraude, et l'amélioration du Service.
        Elles ne sont jamais revendues ni cédées à des tiers à des fins
        commerciales. Une demande de mise en relation avec un avocat extérieur
        n'implique la transmission de vos coordonnées qu'avec votre accord
        explicite.
      </p>

      <h2 className="text-lg font-semibold text-zinc-900">4. Conservation des données</h2>
      <p className="font-medium">Vos données sont conservées pendant les durées suivantes :</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Données d&apos;identification : 3 ans à compter de la dernière connexion ;</li>
        <li>Dossiers : pendant la durée de la procédure, puis 12 mois après la clôture, avant suppression ou anonymisation ; l&apos;effacement peut être demandé à tout moment (droit d&apos;effacement) ;</li>
        <li>Preuves de paiement et pièces comptables : 10 ans (obligations comptables et fiscales) ;</li>
        <li>Journaux de connexion (logs) : 1 an ;</li>
        <li>Formulaire de contact : les informations saisies sont utilisées pour répondre à votre demande et conservées 12 mois ;</li>
        <li>Cookies : 13 mois maximum.</li>
      </ul>
      <p>
        À l'issue de ces durées, les données sont, si nécessaire, archivées dans
        la limite des délais de prescription légale, puis détruites.
      </p>

      <h2 className="text-lg font-semibold text-zinc-900">5. Vos droits</h2>
      <p>
        Vous disposez d'un droit d'accès, de rectification, d'effacement, de
        limitation, d'opposition et de portabilité de vos données, ainsi que du
        droit de définir des directives post-mortem. Vous pouvez les exercer à
        tout moment à l'adresse <span className="font-medium">contact@recours-permis-pv.com</span>{" "}
        en joignant toute pièce justifiant votre identité. Vous disposez
        également d'un droit de réclamation auprès de la CNIL.
      </p>

      <h2 className="text-lg font-semibold text-zinc-900">6. Sous-traitants</h2>
      <p>
        Certaines données sont traitées par des sous-traitants, dans les stricts
        besoins de leur mission :
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Hébergement de l'application : Vercel ;</li>
        <li>Base de données (comptes, dossiers, paiements) : Supabase
          (PostgreSQL, hébergement Union européenne) ;</li>
        <li>Envoi des e-mails (liens de connexion, notifications) : Resend ;</li>
        <li>Fichiers des pièces (PV, signatures, PDF, preuves de virement) :
          stockage S3-compatible hébergé dans l'Union européenne ;</li>
        <li>Lecture automatique du document transmis (OCR, uniquement si
          activée) : Google Gemini (lecture automatique du document — OCR) ;</li>
        <li>Géolocalisation de l&apos;adresse d&apos;infraction (pièces externes) :
          API Adresse de l&apos;État français (BAN) ;</li>
        <li>Relevés météo des pièces (coordonnées du lieu) : Open-Meteo ;</li>
        <li>Veille juridique (Journal officiel uniquement, données publiques,
          aucune donnée personnelle) : Groq (analyse de texte sur données
          publiques) ;</li>
        <li>Paiement par carte bancaire : Stripe.</li>
      </ul>
      <p>
        Conformément au RGPD, ces sous-traitants font l'objet d'accords encadrant
        le traitement des données et respectent les garanties prévues par le
        règlement. Certains sont établis hors de l'Union européenne : les
        transferts correspondants sont encadrés par les clauses contractuelles
        types de la Commission européenne.
      </p>

      <h2 className="text-lg font-semibold text-zinc-900">7. Délégué à la protection des données</h2>
      <p>
        Pour toute information complémentaire relative à l'utilisation de vos
        données, vous pouvez contacter notre délégué à la protection des données
        (DPO) à l'adresse <span className="font-medium">contact@recours-permis-pv.com</span>.
        En cas de difficulté non résolue, vous pouvez saisir la CNIL.
      </p>

      <h2 className="text-lg font-semibold text-zinc-900">8. Cookies</h2>
      <p>
        Les cookies sont de petits fichiers qu'un site peut enregistrer sur votre
        terminal (ordinateur, tablette, smartphone). Le Service utilise
        uniquement des cookies techniques strictement nécessaires au
        fonctionnement (session, sécurité) et, le cas échéant, des cookies de
        mesure d'audience anonymisés. Aucun cookie publicitaire ni traceur de
        réseaux sociaux n'est déposé.
      </p>
      <p>
        Vous pouvez modifier les paramètres de votre navigateur pour refuser les
        cookies ; certaines fonctionnalités du Service pourraient alors ne pas
        fonctionner normalement.
      </p>
    </LegalPage>
  );
}