import Link from "next/link";
import { DemoScan } from "@/components/demo-scan";
import { JsonLd } from "@/components/json-ld";
import {
  ORGANIZATION_JSONLD,
  WEBSITE_JSONLD,
  SOFTWARE_APPLICATION_JSONLD,
  FAQ_ACCUEIL_JSONLD,
} from "@/lib/json-ld";
import { PRIX_AMENDE, PRIX_SUSPENSION, PRIX_OPTION_LRAR } from "@/lib/tarifs";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-6">
      <JsonLd data={ORGANIZATION_JSONLD} />
      <JsonLd data={WEBSITE_JSONLD} />
      <JsonLd data={SOFTWARE_APPLICATION_JSONLD} />
      <JsonLd data={FAQ_ACCUEIL_JSONLD} />
      <section className="grid items-center gap-12 py-24 lg:grid-cols-2">
        <div className="text-center lg:text-left">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            Contestation d'amende assistée par logiciel
          </p>
          <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight md:text-5xl">
            Contester vos amendes et votre suspension de permis, simplement.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-zinc-600">
            Analysez votre dossier contre les motifs juridiques reconnus, obtenez
            votre courrier de recours prêt à envoyer et suivez vos délais — sans
            vous perdre dans la procédure.
          </p>
          <div className="mt-10">
            <Link
              href="/deposer?type=AMENDE"
              className="rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700"
            >
              Lancer mon analyse
            </Link>
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            Service privé, indépendant de toute administration publique (ANTAI,
            préfectures, tribunaux).
          </p>
        </div>
        <div className="mx-auto w-full max-w-md">
          <DemoScan />
        </div>
      </section>

      <section id="fonctionnement" className="py-20">
        <h2 className="text-center text-3xl font-bold">Comment ça marche</h2>
        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {[
            {
              step: "1",
              title: "Photographiez l'avis",
              text: "Envoyez une photo de votre avis de contravention ou de votre courrier de rétention.",
            },
            {
              step: "2",
              title: "Analysez vos motifs",
              text: "Notre moteur compare votre situation aux motifs juridiques valables en France.",
            },
            {
              step: "3",
              title: "Envoyez & suivez",
              text: "Votre courrier de recours est généré, prêt à poster. On vous rappelle chaque échéance.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-zinc-200 p-6"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-700">
                {item.step}
              </div>
              <h3 className="mt-4 text-lg font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm text-zinc-600">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="amendes" className="py-20">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold">Contestation d'amende</h2>
            <p className="mt-4 text-zinc-600">
              Requête en exonération auprès de l'officier du ministère public,
              dans le délai légal de 45 jours. Paiement, cession du véhicule,
              vol ou usurpation de plaque, erreur matérielle… nous identifions
              le fondement le plus solide pour votre dossier.
            </p>
            <Link
              href="/deposer?type=AMENDE"
              className="mt-6 inline-block rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700"
            >
              Contester une amende
            </Link>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-emerald-700">
              <Link href="/contester-amende-exces-vitesse-radar" className="hover:underline">
                Excès de vitesse
              </Link>
              <Link href="/contester-amende-usurpation-plaque" className="hover:underline">
                Usurpation de plaque
              </Link>
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-6">
            <p className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
              Délai clé
            </p>
            <p className="mt-2 text-4xl font-bold text-emerald-600">45 jours</p>
            <p className="mt-2 text-sm text-zinc-600">
              pour contester hors forfait, sinon l'amende est majorée. Notre
              système de rappels vous alerte à J-10, J-3 et J-0.
            </p>
          </div>
        </div>
      </section>

      <section id="permis" className="py-20">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-bold">
            Défense de votre permis de conduire
          </h2>
          <p className="mt-4 text-zinc-600">
            Recours gracieux ou hiérarchique, ou recours pour excès de pouvoir,
            selon votre situation — avec, si nécessaire, un référé-suspension
            devant le tribunal administratif.
          </p>
          <Link
            href="/deposer?type=SUSPENSION"
            className="mt-6 inline-block rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700"
          >
            Défendre mon permis
          </Link>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-emerald-700">
            <Link href="/contester-suspension-permis-prefet" className="hover:underline">
              Suspension par le préfet
            </Link>
            <Link href="/recours-lettre-48si-permis-invalide" className="hover:underline">
              Lettre 48SI
            </Link>
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="rounded-3xl bg-zinc-900 px-8 py-16 text-center text-white">
          <h2 className="text-3xl font-bold">
            Un délai passe vite. Saisissez la vôtre.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-zinc-400">
            La démo ci-dessus est <span className="font-semibold text-white">gratuite et sans stockage</span> — aucun fichier requis.
            Pour déposer votre vrai dossier (PV réel, lettre relue, corrigée et validée par nos juristes spécialistes en droit routier), le prix par dossier est de : {PRIX_AMENDE}&nbsp;€ par amende, {PRIX_SUSPENSION}&nbsp;€ par suspension (option envoi en lettre recommandée&nbsp;: +{PRIX_OPTION_LRAR}&nbsp;€). Paiement à l&apos;acte, sans abonnement.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/deposer?type=AMENDE"
              className="inline-block rounded-full bg-emerald-500 px-8 py-3 font-semibold text-white hover:bg-emerald-400"
            >
              Déposer ma contravention
            </Link>
            <Link
              href="/deposer?type=SUSPENSION"
              className="inline-block rounded-full border border-white/20 px-8 py-3 font-semibold text-white hover:bg-white/10"
            >
              Déposer ma lettre de suspension
            </Link>
          </div>
          <p className="mx-auto mt-4 max-w-xl text-xs text-zinc-500">
            Démo gratuite ≠ dossier réel. Aucun paiement n&apos;est prélevé lors de la démo.
          </p>
        </div>
      </section>
    </div>
  );
}
