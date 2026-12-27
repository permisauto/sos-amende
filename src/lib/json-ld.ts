/**
 * Données structurées JSON-LD (Schema.org) — constantes contrôlées, jamais de
 * contenu utilisateur. Le nom de l'exploitant (DIXIT LLC) est à confirmer.
 */

const BASE_URL = "https://recours-permis-pv.com";

export const ORGANIZATION_JSONLD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Recours Permis PV",
  url: BASE_URL,
  logo: `${BASE_URL}/og-image.png`,
  email: "contact@recours-permis-pv.com",
  // Exploitant légal — à confirmer par le juriste.
  legalName: "DIXIT LLC",
};

export const WEBSITE_JSONLD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Recours Permis PV",
  url: BASE_URL,
  inLanguage: "fr-FR",
};

export const SOFTWARE_APPLICATION_JSONLD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Recours Permis PV",
  applicationCategory: "LegalService",
  operatingSystem: "Web",
  url: BASE_URL,
  description:
    "Logiciel d'aide à la contestation d'une amende forfaitaire ou d'une décision de suspension de permis : analyse des motifs, génération de la lettre de recours, suivi des délais.",
  offers: [
    {
      "@type": "Offer",
      price: "39",
      priceCurrency: "EUR",
      description: "Contestation d'une amende forfaitaire",
    },
    {
      "@type": "Offer",
      price: "199",
      priceCurrency: "EUR",
      description: "Contestation d'une suspension ou invalidation de permis",
    },
  ],
};

export const FAQ_ACCUEIL_JSONLD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Quel est le délai pour contester une amende forfaitaire ?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Vous disposez de 45 jours à compter de l'envoi de l'avis de contravention pour contester une amende forfaitaire hors forfait, conformément à l'article 529-2 du Code de procédure pénale.",
      },
    },
    {
      "@type": "Question",
      name: "Quelle est la différence entre une amende forfaitaire et une amende majorée ?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "L'amende forfaitaire est le montant de base. Si elle n'est pas payée ni contestée dans le délai, elle est majorée. L'amende majorée ne peut être recouvrée que si l'avis initial a été régulièrement notifié.",
      },
    },
    {
      "@type": "Question",
      name: "Comment contester une suspension de permis prononcée par le préfet ?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "La suspension administrative peut être contestée par recours gracieux ou hiérarchique, puis par recours pour excès de pouvoir devant le tribunal administratif, sur le fondement de l'article L. 224-2 du Code de la route.",
      },
    },
    {
      "@type": "Question",
      name: "Qu'est-ce qu'un référé-suspension devant le tribunal administratif ?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Le référé-suspension permet de demander au juge des référés la suspension de l'exécution d'une décision administrative lorsque l'urgence le justifie et qu'il existe un doute sérieux sur sa légalité (article L. 521-1 du Code de justice administrative).",
      },
    },
    {
      "@type": "Question",
      name: "Recours Permis PV est-il un service officiel de l'ANTAI ?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Non. Recours Permis PV est un service privé et indépendant de toute administration publique (ANTAI, préfectures, tribunaux). Il ne fournit pas de conseil juridique et ne se substitue pas à un avocat.",
      },
    },
  ],
};