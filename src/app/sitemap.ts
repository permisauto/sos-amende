import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "https://recours-permis-pv.com";
  const now = new Date();

  // Pages publiques indexables. Les pages privées/transactionnelles
  // (/dashboard, /paiement, /login, /api, /mock-antai, /acces-pro) sont
  // exclues : elles sont en noindex et/ou bloquées dans robots.txt.
  const routes: Array<{
    route: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { route: "", changeFrequency: "weekly", priority: 1 },
    { route: "/pricing", changeFrequency: "monthly", priority: 0.9 },
    { route: "/faq", changeFrequency: "monthly", priority: 0.7 },
    { route: "/deposer", changeFrequency: "monthly", priority: 0.8 },
    { route: "/contact", changeFrequency: "monthly", priority: 0.5 },
    { route: "/cgv", changeFrequency: "yearly", priority: 0.3 },
    { route: "/confidentialite", changeFrequency: "yearly", priority: 0.3 },
    { route: "/mentions-legales", changeFrequency: "yearly", priority: 0.3 },
    { route: "/remboursement", changeFrequency: "yearly", priority: 0.3 },
    // Pages longue traîne (offres) — forte intention d'achat.
    { route: "/contester-suspension-permis-prefet", changeFrequency: "monthly", priority: 0.8 },
    { route: "/contester-amende-exces-vitesse-radar", changeFrequency: "monthly", priority: 0.8 },
    { route: "/recours-lettre-48si-permis-invalide", changeFrequency: "monthly", priority: 0.8 },
    { route: "/contester-amende-usurpation-plaque", changeFrequency: "monthly", priority: 0.8 },
  ];

  return routes.map(({ route, changeFrequency, priority }) => ({
    url: `${base}${route}`,
    lastModified: now,
    changeFrequency,
    priority,
  }));
}
