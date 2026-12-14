import type { Metadata } from "next";
import Link from "next/link";
import {
  PRIX_AMENDE,
  PRIX_CONTENTIEUX,
  PRIX_SUSP_REP,
  PRIX_SUSP_REP_REFERE,
  PRIX_OPTION_LRAR,
  PRIX_FPS_RAPO,
} from "@/lib/tarifs";

export const metadata: Metadata = {
  title: "Tarifs",
};

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-20">
      <div className="text-center">
        <h1 className="text-4xl font-bold">Des tarifs simples, sans surprise</h1>
        <p className="mx-auto mt-4 max-w-xl text-zinc-600">
          La <span className="font-semibold">démo d&apos;analyse</span> sur la page d&apos;accueil est gratuite et ne stocke rien.
          Le dépôt d&apos;un <span className="font-semibold">vrai dossier</span> (téléversement de votre PV, génération de la lettre, validation par nos juristes spécialistes en droit routier) est facturé par dossier : {PRIX_AMENDE}&nbsp;€ / amende forfaitaire, {PRIX_CONTENTIEUX}&nbsp;€ / amende de 4e ou 5e classe, {PRIX_FPS_RAPO}&nbsp;€ / forfait de post-stationnement, {PRIX_SUSP_REP}&nbsp;€ / recours en annulation, {PRIX_SUSP_REP_REFERE}&nbsp;€ / recours en annulation + référé urgence. Paiement à l&apos;acte, sans abonnement.
        </p>
      </div>

      <div className="mx-auto mt-16 grid max-w-6xl gap-8 md:grid-cols-2 lg:grid-cols-5">
        <div className="flex flex-col rounded-2xl border-2 border-emerald-600 p-8">
          <h2 className="text-lg font-semibold text-emerald-700">
            Amende forfaitaire
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            Contravention de 1re à 3e classe : requête en exonération adressée à
            l&apos;officier du ministère public, prête à déposer sur le portail officiel.
          </p>
          <p className="mt-6 text-5xl font-bold">
            {PRIX_AMENDE} € TTC<span className="text-base font-normal text-zinc-500">/dossier</span>
          </p>
          <ul className="mt-6 flex-1 space-y-2 text-sm text-zinc-600">
            <li>Analyse des motifs de contestation</li>
            <li>Lettre de contestation générée dynamiquement</li>
            <li>Signature électronique</li>
            <li>Relue, corrigée et validée par nos juristes spécialistes en droit routier</li>
            <li>Guide de dépôt sur le portail officiel</li>
            <li>Suivi jusqu&apos;à la décision</li>
          </ul>
          <Link href="/deposer?type=AMENDE" className="mt-6 inline-block w-full rounded-full bg-emerald-600 px-6 py-3 text-center font-semibold text-white transition hover:bg-emerald-700">
            Contester mon amende
          </Link>
        </div>

        <div className="flex flex-col rounded-2xl border-2 border-zinc-300 p-8">
          <h2 className="text-lg font-semibold">Amende de 4e ou 5e classe</h2>
          <p className="mt-2 text-sm text-zinc-600">
            Contravention de 4e ou 5e classe (tribunal de police) : requête en
            contestation avec consignation préalable et suivi dédié.
          </p>
          <p className="mt-6 text-5xl font-bold">
            {PRIX_CONTENTIEUX} € TTC<span className="text-base font-normal text-zinc-500">/dossier</span>
          </p>
          <ul className="mt-6 flex-1 space-y-2 text-sm text-zinc-600">
            <li>Analyse des faits et de la procédure</li>
            <li>Requête pour le tribunal de police</li>
            <li>Guide de consignation (montant de votre avis)</li>
            <li>Signature électronique</li>
            <li>Relue, corrigée et validée par nos juristes spécialistes en droit routier</li>
            <li>Guide de dépôt et suivi de la décision</li>
          </ul>
          <Link href="/deposer?type=AMENDE" className="mt-6 inline-block w-full rounded-full bg-emerald-600 px-6 py-3 text-center font-semibold text-white transition hover:bg-emerald-700">
            Analyser mon avis
          </Link>
          <p className="mt-2 text-center text-xs text-zinc-500">
            La consignation est versée par vous à l&apos;administration, pas à SOS Amende
          </p>
        </div>

        <div className="flex flex-col rounded-2xl border-2 border-zinc-300 p-8">
          <h2 className="text-lg font-semibold">Forfait de post-stationnement (FPS)</h2>
          <p className="mt-2 text-sm text-zinc-600">
            Stationnement payant sur voirie : recours administratif préalable
            obligatoire (RAPO) puis saisine du Tribunal du stationnement payant
            (TSP) si rejet.
          </p>
          <p className="mt-6 text-5xl font-bold">
            {PRIX_FPS_RAPO} € TTC<span className="text-base font-normal text-zinc-500">/étape</span>
          </p>
          <ul className="mt-6 flex-1 space-y-2 text-sm text-zinc-600">
            <li>Analyse de l&apos;avis de FPS</li>
            <li>Étape 1 : RAPO prêt à envoyer en lettre recommandée</li>
            <li>Étape 2 : recours TSP préparé si rejet du RAPO</li>
            <li>Relue et validée par nos juristes spécialistes en droit routier</li>
            <li>Guide de dépôt et suivi de la décision</li>
          </ul>
          <Link href="/deposer?type=AMENDE&nature=FPS" className="mt-6 inline-block w-full rounded-full bg-emerald-600 px-6 py-3 text-center font-semibold text-white transition hover:bg-emerald-700">
            Contester mon FPS
          </Link>
        </div>

        <div className="flex flex-col rounded-2xl border-2 border-zinc-300 p-8">
          <h2 className="text-lg font-semibold">Recours en annulation</h2>
          <p className="mt-2 text-sm text-zinc-600">
            Recours pour excès de pouvoir (REP) contre la décision de suspension
            de permis, prêt à déposer sur Télérecours Citoyens.
          </p>
          <p className="mt-6 text-5xl font-bold">
            {PRIX_SUSP_REP} € TTC<span className="text-base font-normal text-zinc-500">/dossier</span>
          </p>
          <ul className="mt-6 flex-1 space-y-2 text-sm text-zinc-600">
            <li>Analyse de la décision de suspension</li>
            <li>Recours en annulation généré</li>
            <li>Signature électronique</li>
            <li>Relue, corrigée et validée par nos juristes spécialistes en droit routier</li>
            <li>Guide de dépôt sur Télérecours (vous déposez vous-même)</li>
          </ul>
          <Link href="/deposer?type=SUSPENSION" className="mt-6 inline-block w-full rounded-full bg-emerald-600 px-6 py-3 text-center font-semibold text-white transition hover:bg-emerald-700">
            Préparer mon recours
          </Link>
        </div>

        <div className="flex flex-col rounded-2xl border-2 border-emerald-600 p-8">
          <h2 className="text-lg font-semibold text-emerald-700">
            Recours en annulation + référé urgence
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            Recours pour excès de pouvoir complété d&apos;un référé-suspension
            (art. L. 521-1 du code de justice administrative) : urgence + doute
            sérieux sur la légalité.
          </p>
          <p className="mt-6 text-5xl font-bold">
            {PRIX_SUSP_REP_REFERE} € TTC<span className="text-base font-normal text-zinc-500">/dossier</span>
          </p>
          <ul className="mt-6 flex-1 space-y-2 text-sm text-zinc-600">
            <li>Analyse de la décision et de l&apos;urgence</li>
            <li>Recours en annulation + référé-suspension</li>
            <li>Signature électronique</li>
            <li>Relue, corrigée et validée par nos juristes spécialistes en droit routier</li>
            <li>Guide de dépôt sur Télérecours (vous déposez vous-même)</li>
          </ul>
          <Link href="/deposer?type=SUSPENSION" className="mt-6 inline-block w-full rounded-full bg-emerald-600 px-6 py-3 text-center font-semibold text-white transition hover:bg-emerald-700">
            Préparer mon recours + référé
          </Link>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-4xl rounded-2xl border border-emerald-200 bg-emerald-50 p-8">
        <h2 className="text-lg font-semibold text-emerald-800">
          Option — envoi en lettre recommandée (+{PRIX_OPTION_LRAR}&nbsp;€ TTC)
        </h2>
        <p className="mt-2 text-sm text-emerald-900">
          Si vous préférez ne pas déposer vous-même sur le portail officiel,
          SOS Amende envoie votre contestation en recommandé avec accusé de
          réception et vous remet la preuve d&apos;envoi. Cette option
          s&apos;ajoute au tarif de base ({PRIX_AMENDE}&nbsp;€ / {PRIX_CONTENTIEUX}&nbsp;€ / {PRIX_FPS_RAPO}&nbsp;€ / {PRIX_SUSP_REP}&nbsp;€ / {PRIX_SUSP_REP_REFERE}&nbsp;€)
          et vous est proposée au moment du paiement.
        </p>
      </div>

      <div className="mx-auto mt-10 max-w-4xl rounded-2xl border border-zinc-200 bg-zinc-50 p-6 text-sm text-zinc-600">
        <p>
          <strong>Paiement</strong> : par carte bancaire (paiement sécurisé
          Stripe, immédiat) ou par virement bancaire.{" "}
          <strong>Droit de rétractation</strong> : 14 jours (le service étant
          exécuté immédiatement, vous renoncez à ce droit en cochant la case
          prévue au moment du paiement).{" "}
          <strong>Remboursement</strong> : voir la{" "}
          <Link href="/remboursement" className="font-medium text-emerald-700 underline">
            Politique de remboursement
          </Link>{" "}
          et les{" "}
          <Link href="/cgv" className="font-medium text-emerald-700 underline">
            CGV
          </Link>
          .
        </p>
      </div>

      <p className="mx-auto mt-12 max-w-2xl text-center text-sm text-zinc-500">
        SOS Amende fournit un outil d'assistance à la contestation. Il ne se
        substitue pas à un avocat pour les cas où la représentation est
        obligatoire. Consultez nos CGV pour le détail.
      </p>
    </div>
  );
}