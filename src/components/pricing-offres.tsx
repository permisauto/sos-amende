"use client";

import { useState } from "react";
import Link from "next/link";
import {
  PRIX_AMENDE,
  PRIX_CONTENTIEUX,
  PRIX_SUSP_REP,
  PRIX_SUSP_REP_REFERE,
  PRIX_FPS_RAPO,
  PRIX_FPS_CCSP,
  PRIX_OPTION_LRAR,
} from "@/lib/tarifs";
import { TEXTE_ENCADRE_FPS } from "@/lib/fps-encadre";

/** SVG en ligne pour les coches des listes. */
const Check = () => (
  <svg className="mt-[3px] h-4 w-4 shrink-0 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

/** Petit interrupteur (slider) pour activer/désactiver l'option LRAR (+10€). */
function ToggleLrar({ actif, onChange }: { actif: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm">
      <input
        type="checkbox"
        checked={actif}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span className="relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent bg-zinc-200 transition-colors duration-150 peer-checked:bg-emerald-600 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-emerald-600">
        <span className="inline-block h-5 w-5 translate-x-0 rounded-full bg-white shadow transition-transform duration-150 peer-checked:translate-x-5" />
      </span>
      <span className="font-medium text-zinc-700">
        Envoi en lettre recommandée (+{PRIX_OPTION_LRAR}&nbsp;€)
      </span>
    </label>
  );
}

/** Carte d'offre standard. */
function Carte({
  titre,
  publicCible,
  prixBase,
  optionLrar,
  liste,
  aSavoir,
  href,
  cta,
}: {
  titre: string;
  publicCible: string;
  prixBase: number;
  optionLrar: boolean;
  liste: string[];
  aSavoir?: string;
  href: string;
  cta: string;
}) {
  const montant = optionLrar ? prixBase + PRIX_OPTION_LRAR : prixBase;
  return (
    <div className="flex flex-col rounded-2xl border border-zinc-200 p-6 lg:p-8">
      <h3 className="text-lg font-semibold">{titre}</h3>
      <p className="mt-2 text-sm text-zinc-600">{publicCible}</p>
      <p className="mt-4 text-4xl font-bold">
        {montant}&nbsp;€
      </p>
      <p className="text-sm text-zinc-500">par dossier</p>
      <ul className="mt-5 flex-1 space-y-2 text-base sm:text-sm">
        {liste.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <Check />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      {aSavoir && (
        <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {aSavoir}
        </p>
      )}
      <Link
        href={href}
        className="mt-4 inline-block w-full min-h-11 rounded-full bg-emerald-700 px-6 py-3 text-center font-semibold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 focus-visible:outline-offset-2 transition-colors duration-150"
      >
        {cta}
      </Link>
    </div>
  );
}

/** Carte FPS — deux étapes, bloc « À savoir ». */
function CarteFps({ optionLrar }: { optionLrar: boolean }) {
  const lrar = optionLrar;
  return (
    <div className="flex flex-col rounded-2xl border border-zinc-200 p-6 lg:p-8">
      <h3 className="text-lg font-semibold">Forfait de post-stationnement (FPS)</h3>
      <p className="mt-2 text-sm text-zinc-600">
        Stationnement payant sur voirie. Deux étapes possibles.
      </p>

      <div className="mt-4 rounded-xl border border-zinc-200 p-4">
        <p className="text-sm font-semibold">
          Étape 1 — recours administratif préalable (RAPO)
        </p>
        <p className="text-sm text-zinc-600">
          Lettre prête à envoyer en recommandé.
        </p>
        <p className="mt-1 text-2xl font-bold">
          {lrar ? PRIX_FPS_RAPO + PRIX_OPTION_LRAR : PRIX_FPS_RAPO}&nbsp;€
        </p>
      </div>

      <div className="mt-3 rounded-xl border border-zinc-200 p-4">
        <p className="text-sm font-semibold">
          Étape 2 — recours devant le Tribunal du stationnement payant (TSP)
        </p>
        <p className="text-sm text-zinc-600">
          Dossier préparé en cas de refus ou de silence du RAPO. Vous le déposez vous-même.
        </p>
        <p className="mt-1 text-2xl font-bold">
          {PRIX_FPS_CCSP}&nbsp;€
        </p>
      </div>

      <p className="mt-4 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-900">
        {TEXTE_ENCADRE_FPS}
      </p>

      <Link
        href="/deposer?type=AMENDE&nature=FPS"
        className="mt-4 inline-block w-full min-h-11 rounded-full bg-emerald-700 px-6 py-3 text-center font-semibold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 focus-visible:outline-offset-2 transition-colors duration-150"
      >
        Contester mon FPS
      </Link>
    </div>
  );
}

/** Tableau comparatif REP seul / REP + référé (point 11). */
function TableauPermis() {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-zinc-200 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
            <th className="pb-2 pr-4">Recours en annulation</th>
            <th className="pb-2 pl-4">+ référé urgence</th>
          </tr>
        </thead>
        <tbody className="text-zinc-700">
          <tr className="border-b border-zinc-100">
            <td className="py-2 pr-4">Conteste la légalité de la décision</td>
            <td className="py-2 pl-4">Demande la suspension rapide de la décision</td>
          </tr>
          <tr className="border-b border-zinc-100">
            <td className="py-2 pr-4">Quand vous voulez faire annuler la décision</td>
            <td className="py-2 pl-4">Quand la perte du permis crée une urgence (travail, santé)</td>
          </tr>
          <tr className="border-b border-zinc-100">
            <td className="py-2 pr-4">Recours au fond préparé</td>
            <td className="py-2 pl-4">Recours au fond + référé-suspension préparés</td>
          </tr>
          <tr>
            <td className="py-2 pr-4 font-bold">{PRIX_SUSP_REP}&nbsp;€</td>
            <td className="py-2 pl-4 font-bold">{PRIX_SUSP_REP_REFERE}&nbsp;€</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-2 text-xs text-zinc-500">
        Le référé suppose un recours en annulation. Passer de l&apos;un à l&apos;autre
        avant la validation du juriste se paie à la différence ({PRIX_SUSP_REP_REFERE - PRIX_SUSP_REP}&nbsp;€).
      </p>
    </div>
  );
}

export function PricingOffres() {
  const [optionLrar, setOptionLrar] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-center">
        <ToggleLrar actif={optionLrar} onChange={setOptionLrar} />
      </div>

      <p className="text-center text-xs text-zinc-500">
        Recours Permis PV envoie votre contestation en lettre recommandée avec accusé de réception.
        Sans cette option, vous déposez vous-même sur le portail officiel (guide fourni).
      </p>

      <section id="amendes" className="pt-4">
        <h2 className="text-2xl font-bold">Amendes et stationnement</h2>
        <div className="mt-6 grid gap-6 sm:max-w-lg sm:mx-auto lg:max-w-none lg:grid-cols-3">
          <Carte
            titre="Amende forfaitaire"
            publicCible="Contravention de 1re à 3e classe (avis ANTAI)."
            prixBase={PRIX_AMENDE}
            optionLrar={optionLrar}
            liste={[
              "Analyse des motifs de contestation",
              "Lettre de contestation générée",
              "Relecture et validation par nos juristes",
              "Guide de dépôt sur le portail officiel",
            ]}
            href="/deposer?type=AMENDE"
            cta="Contester mon amende"
          />
          <Carte
            titre="Amende de 4e ou 5e classe"
            publicCible="Contentieux devant le tribunal de police. Consignation à verser par vous à l'administration."
            prixBase={PRIX_CONTENTIEUX}
            optionLrar={optionLrar}
            liste={[
              "Analyse des faits et de la procédure",
              "Requête pour le tribunal de police",
              "Relecture et validation par nos juristes",
              "Guide de dépôt et suivi",
            ]}
            aSavoir="La consignation est versée par vous à l'administration, pas à Recours Permis PV."
            href="/deposer?type=AMENDE&nature=CONTENTIEUX"
            cta="Analyser mon avis"
          />
          <CarteFps optionLrar={optionLrar} />
        </div>
      </section>

      <section id="permis" className="pt-8">
        <h2 className="text-2xl font-bold">Permis de conduire</h2>
        <p className="mt-2 text-sm text-zinc-600">
          Vous déposez votre décision de suspension. Nous l&apos;analysons et vous
          indiquons la formule adaptée. Vous choisissez librement.
        </p>
        <TableauPermis />
        <div className="mt-6 grid gap-6 sm:max-w-lg sm:mx-auto lg:max-w-4xl lg:mx-auto lg:grid-cols-2">
          <Carte
            titre="Recours en annulation"
            publicCible="Recours pour excès de pouvoir (REP) contre votre décision de suspension."
            prixBase={PRIX_SUSP_REP}
            optionLrar={optionLrar}
            liste={[
              "Analyse de la décision de suspension",
              "Recours en annulation généré",
              "Relecture et validation par nos juristes",
              "Guide de dépôt sur Télérecours",
            ]}
            href="/deposer?type=SUSPENSION"
            cta="Préparer mon recours"
          />
          <Carte
            titre="Recours en annulation + référé urgence"
            publicCible="REP + référé-suspension (art. L. 521-1 CJA). Urgence et doute sérieux requis."
            prixBase={PRIX_SUSP_REP_REFERE}
            optionLrar={optionLrar}
            liste={[
              "Analyse de la décision et de l'urgence",
              "Recours au fond + référé-suspension",
              "Relecture et validation par nos juristes",
              "Guide de dépôt sur Télérecours",
            ]}
            href="/deposer?type=SUSPENSION"
            cta="Préparer mon recours + référé"
          />
        </div>
      </section>
    </div>
  );
}