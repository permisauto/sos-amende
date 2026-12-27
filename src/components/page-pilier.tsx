import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Gabarit de page « pilier » SEO : titre, résumé, sommaire, contenu, FAQ,
 * auteur, date de mise à jour, sources et appel à l'action. Réutilisable pour
 * les pages d'offres et les futurs guides. Le contenu juridique est fourni par
 * l'appelant (à valider par le juriste).
 */

export type FaqItem = { q: string; r: string };

export function PagePilier({
  titre,
  resume,
  sommaire,
  children,
  faq,
  ctaHref,
  ctaLabel,
  misAJour,
  sources,
}: {
  titre: string;
  resume: string;
  sommaire: string[];
  children: ReactNode;
  faq: FaqItem[];
  ctaHref: string;
  ctaLabel: string;
  misAJour: string;
  sources: string[];
}) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <nav aria-label="Fil d'Ariane" className="text-xs text-zinc-500">
        <Link href="/" className="hover:text-zinc-900">
          Accueil
        </Link>
        <span className="mx-1">/</span>
        <span className="text-zinc-700">{titre}</span>
      </nav>

      <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight md:text-4xl">
        {titre}
      </h1>

      <p className="mt-4 text-lg text-zinc-600">{resume}</p>

      <div className="mt-6 rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
        <p className="text-sm font-semibold text-zinc-800">Sommaire</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-zinc-600">
          {sommaire.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>

      <div className="mt-8 space-y-6 text-zinc-700">{children}</div>

      <div className="mt-10 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <p className="text-lg font-semibold text-emerald-900">
          Analysez votre dossier gratuitement
        </p>
        <p className="mt-1 text-sm text-emerald-800">
          Détection des motifs de contestation, lettre de recours générée en
          quelques minutes, relue par un juriste.
        </p>
        <Link
          href={ctaHref}
          className="mt-4 inline-block rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700"
        >
          {ctaLabel}
        </Link>
        <p className="mt-2 text-xs text-emerald-700">
          Aucune garantie de résultat. Service privé, indépendant de l&apos;ANTAI,
          des préfectures et des tribunaux.
        </p>
      </div>

      {faq.length > 0 && (
        <div className="mt-10">
          <h2 className="text-2xl font-bold">Questions fréquentes</h2>
          <div className="mt-4 space-y-3">
            {faq.map((item) => (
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
      )}

      <div className="mt-10 border-t border-zinc-200 pt-6 text-xs text-zinc-500">
        <p>Dernière mise à jour : {misAJour}.</p>
        {sources.length > 0 && (
          <p className="mt-1">
            Sources : {sources.join(" ; ")}. Contenu informatif, à faire valider
            par un professionnel du droit.
          </p>
        )}
      </div>
    </div>
  );
}