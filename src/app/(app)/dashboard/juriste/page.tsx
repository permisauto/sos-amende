import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireJuriste } from "@/lib/dal";
import { scorePriorite, libellePriorite } from "@/lib/priorite";
import { Avancement } from "@/components/avancement";
import { PrendreEnChargeButton } from "./ligne-actions";

const JOUR_MS = 24 * 60 * 60 * 1000;

function joursDepuis(date: Date): number {
  return Math.max(0, Math.floor((Date.now() - date.getTime()) / JOUR_MS));
}

const statusLabels: Record<string, string> = {
  BROUILLON: "Brouillon",
  EN_ANALYSE: "En analyse",
  EN_ATTENTE_PAIEMENT: "En attente de paiement",
  PAYE: "Payé — à prendre en charge",
  EN_ATTENTE_VALIDATION: "À valider par le juriste",
  EN_ATTENTE_PRE_SIGNATURE: "En attente de signature client",
  A_VERIFIER: "À vérifier",
  PRET: "Prêt",
  ENVOYE: "Envoyé",
  AVOCAT_REQUIS: "Délit — avocat requis",
  REJETE: "Rejeté",
  ERREUR_TECHNIQUE: "Erreur technique",
  RESOLU: "Résolu",
  ANNULE: "Annulé",
};

const statusValues = [
  "BROUILLON",
  "EN_ANALYSE",
  "EN_ATTENTE_PAIEMENT",
  "PAYE",
  "EN_ATTENTE_VALIDATION",
  "EN_ATTENTE_PRE_SIGNATURE",
  "A_VERIFIER",
  "PRET",
  "ENVOYE",
  "AVOCAT_REQUIS",
  "REJETE",
  "ERREUR_TECHNIQUE",
  "RESOLU",
  "ANNULE",
] as const;
type Statut = (typeof statusValues)[number];

// Onglets rangés dans l'ordre du flux de traitement. Chaque onglet regroupe
// les statuts qui appellent la même action du juriste (un seul niveau de
// navigation, plus lisible que les anciennes sections empilées).
const ONGLETS = [
  { value: "ALL", label: "Tous", statuts: "ALL" as const },
  { value: "EN_ANALYSE", label: "À analyser", statuts: ["EN_ANALYSE"] as const },
  {
    value: "EN_ATTENTE_PAIEMENT",
    label: "En attente de paiement",
    statuts: ["EN_ATTENTE_PAIEMENT", "BROUILLON"] as const,
  },
  { value: "PAYE", label: "À prendre en charge", statuts: ["PAYE"] as const },
  {
    value: "EN_ATTENTE_VALIDATION",
    label: "À valider",
    statuts: ["EN_ATTENTE_VALIDATION", "A_VERIFIER", "PRET"] as const,
  },
  {
    value: "EN_ATTENTE_PRE_SIGNATURE",
    label: "En attente de signature",
    statuts: ["EN_ATTENTE_PRE_SIGNATURE"] as const,
  },
  { value: "ENVOYE", label: "Envoyés", statuts: ["ENVOYE"] as const },
] as const;
type OngletValue = (typeof ONGLETS)[number]["value"];

const statutBadge: Record<string, string> = {
  EN_ATTENTE_VALIDATION: "bg-amber-100 text-amber-800",
  EN_ATTENTE_PRE_SIGNATURE: "bg-indigo-100 text-indigo-800",
  EN_ATTENTE_PAIEMENT: "bg-zinc-100 text-zinc-600",
  PAYE: "bg-emerald-100 text-emerald-800",
  PRET: "bg-amber-100 text-amber-800",
  A_VERIFIER: "bg-indigo-100 text-indigo-800",
  ENVOYE: "bg-emerald-100 text-emerald-800",
  AVOCAT_REQUIS: "bg-orange-100 text-orange-800",
  REJETE: "bg-red-100 text-red-800",
  RESOLU: "bg-emerald-100 text-emerald-800",
};

const PRIORITE_BADGE: Record<string, string> = {
  red: "bg-red-100 text-red-800",
  amber: "bg-amber-100 text-amber-800",
  green: "bg-emerald-100 text-emerald-800",
  zinc: "bg-zinc-100 text-zinc-600",
};

export default async function JuristePage(
  props: PageProps<"/dashboard/juriste">,
) {
  const juriste = await requireJuriste();
  const { f, q } = await props.searchParams;
  const raw = typeof f === "string" ? f.toUpperCase() : "ALL";
  const onglet =
    ONGLETS.find((o) => o.value === raw) ?? ONGLETS[0];
  const recherche = (typeof q === "string" ? q : "").trim().slice(0, 80);

  // Regroupement des statuts affichés par l'onglet courant.
  const selection = onglet.statuts;
  const whereStatut = selection === "ALL" ? undefined : { statut: { in: [...selection] } };

  let dossiers: Array<{
    id: string;
    type: "AMENDE" | "SUSPENSION";
    statut: string;
    extractedData: unknown;
    createdAt: Date;
    dateLimite: Date | null;
    decisionAttendueLe: Date | null;
    decisionRecupereeLe: Date | null;
    user: { name: string | null; email: string | null };
    failleJuridique: { titreFaille: string } | null;
  }> = [];
  let stats: Array<{ statut: string; _count: number }> = [];
  let nonLus = new Map<string, number>();
  let nonLusEquipe = new Map<string, number>();
  try {
    // Le filtre « recherche » porte d'abord sur le nom/email côté base, puis on
    // complète en mémoire sur la plaque et le n° de PV (extraits du PV).
    const [found, grouped, messages, messagesEquipe] = await Promise.all([
      prisma.dossier.findMany({
        where: {
          ...whereStatut,
          ...(recherche
            ? {
                user: {
                  OR: [
                    { name: { contains: recherche, mode: "insensitive" as const } },
                    { email: { contains: recherche, mode: "insensitive" as const } },
                  ],
                },
              }
            : {}),
        },
        orderBy: [{ dateLimite: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
        take: 200,
        select: {
          id: true,
          type: true,
          statut: true,
          createdAt: true,
          dateLimite: true,
          decisionAttendueLe: true,
          decisionRecupereeLe: true,
          extractedData: true,
          user: { select: { name: true, email: true } },
          failleJuridique: { select: { titreFaille: true } },
        },
      }),
      prisma.dossier.groupBy({ by: ["statut"], _count: true }),
      prisma.message.groupBy({
        by: ["dossierId"],
        where: { lu: false, auteurId: { not: juriste.id } },
        _count: { _all: true },
      }),
      prisma.messageInterne.groupBy({
        by: ["dossierId"],
        where: { lu: false, expediteurId: { not: juriste.id } },
        _count: { _all: true },
      }),
    ]);
    dossiers = found;
    stats = grouped as Array<{ statut: string; _count: number }>;
    nonLus = new Map(messages.map((g) => [g.dossierId, g._count._all]));
    nonLusEquipe = new Map(messagesEquipe.map((g) => [g.dossierId, g._count._all]));
  } catch (e) {
    console.error("juriste dashboard: DB indisponible", e);
  }

  // Recherche en mémoire sur la plaque / n° de PV (hors nom/email déjà filtrés).
  const liste = recherche
    ? dossiers.filter((d) => {
        const data = d.extractedData as { plaque?: string; num_pv?: string } | null;
        const cible = `${data?.plaque ?? ""} ${data?.num_pv ?? ""}`.toLowerCase();
        return cible.includes(recherche.toLowerCase());
      })
    : dossiers;

  // Priorisation : urgence (date limite) d'abord, puis ancienneté dans la file.
  const tries = [...liste].sort(
    (a, b) =>
      scorePriorite(b.dateLimite, b.createdAt) -
      scorePriorite(a.dateLimite, a.createdAt),
  );

  const countStatuts = (statuts: readonly string[] | "ALL") =>
    statuts === "ALL"
      ? stats.reduce((s, x) => s + x._count, 0)
      : statuts.reduce((s, st) => s + (stats.find((x) => x.statut === st)?._count ?? 0), 0);

  const hrefOnglet = (v: OngletValue) => {
    const base = v === "ALL" ? "/dashboard/juriste" : `/dashboard/juriste?f=${v}`;
    return base + (recherche ? `${base.includes("?") ? "&" : "?"}q=${encodeURIComponent(recherche)}` : "");
  };

  const renderLigne = (item: (typeof dossiers)[number]) => {
    const data = item.extractedData as { num_pv?: string; plaque?: string } | null;
    const priorite = libellePriorite(item.dateLimite);
    return (
      <tr key={item.id} className="hover:bg-zinc-50">
        <td className="px-4 py-3">
          <p className="font-medium text-zinc-900">
            {item.user.name ?? item.user.email}
          </p>
          <p className="text-xs text-zinc-500">{item.user.email}</p>
          {(nonLus.get(item.id) ?? 0) > 0 && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
              {(nonLus.get(item.id) ?? 0) > 1
                ? `${nonLus.get(item.id)} nouveaux`
                : "Nouveau"}
            </span>
          )}
          {(nonLusEquipe.get(item.id) ?? 0) > 0 && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-600" />
              Équipe : {nonLusEquipe.get(item.id)} nouveau
              {nonLusEquipe.get(item.id)! > 1 ? "x" : ""}
            </span>
          )}
        </td>
        <td className="px-4 py-3 text-zinc-600">
          {data?.num_pv ?? "—"}
          <p className="text-xs text-zinc-500">
            {data?.plaque ?? ""}
            {data?.plaque ? " · " : ""}
            {item.type === "AMENDE" ? "Amende" : "Suspension"}
          </p>
        </td>
        <td className="px-4 py-3">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${PRIORITE_BADGE[priorite.color]}`}
          >
            {priorite.label}
          </span>
        </td>
        <td className="px-4 py-3">
          <Avancement statut={item.statut} variante="badge" />
          {item.statut === "ENVOYE" &&
            item.decisionAttendueLe &&
            !item.decisionRecupereeLe && (
              <span className="mt-1 flex text-[11px] font-medium text-emerald-600">
                Décision attendue depuis {joursDepuis(item.decisionAttendueLe)} j
              </span>
            )}
        </td>
        <td className="px-4 py-3">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              statutBadge[item.statut] ?? "bg-zinc-100 text-zinc-700"
            }`}
          >
            {statusLabels[item.statut] ?? item.statut}
          </span>
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-2">
            {item.statut === "PAYE" && (
              <PrendreEnChargeButton dossierId={item.id} />
            )}
            <Link
              href={`/dashboard/juriste/${item.id}`}
              className="whitespace-nowrap rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
            >
              Ouvrir →
            </Link>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">File de traitement</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Validez les lettres, suivez les envois et renseignez les décisions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/juriste/relecture"
            className="rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-700"
          >
            Contenu à relire
          </Link>
          <Link
            href="/dashboard/juriste/failles"
            className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            Bibliothèque juridique
          </Link>
        </div>
      </div>

      {/* Recherche */}
      <form method="get" action="/dashboard/juriste" className="mt-6">
        {onglet.value !== "ALL" && (
          <input type="hidden" name="f" value={onglet.value} />
        )}
        <div className="flex gap-2">
          <input
            type="text"
            name="q"
            defaultValue={recherche}
            placeholder="Rechercher un client, un email, une plaque, un n° de PV…"
            className="w-full rounded-full border border-zinc-300 px-4 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            aria-label="Rechercher un dossier"
          />
          <button
            type="submit"
            className="whitespace-nowrap rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-700"
          >
            Rechercher
          </button>
          {recherche && (
            <Link
              href={hrefOnglet(onglet.value).split("&q=")[0]}
              className="whitespace-nowrap rounded-full border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-50"
            >
              Effacer
            </Link>
          )}
        </div>
      </form>

      {/* Onglets */}
      <nav className="mt-6 flex flex-wrap gap-1 border-b border-zinc-200">
        {ONGLETS.map((o) => {
          const actif = onglet.value === o.value;
          const n = countStatuts(o.statuts);
          return (
            <Link
              key={o.value}
              href={hrefOnglet(o.value)}
              className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                actif
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"
              }`}
            >
              {o.label}
              <span
                aria-hidden="true"
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  actif ? "bg-emerald-100 text-emerald-800" : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {n}
              </span>
            </Link>
          );
        })}
      </nav>

      {tries.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 p-12 text-center">
          <p className="text-zinc-600">
            {recherche
              ? "Aucun dossier ne correspond à cette recherche."
              : "Aucun dossier dans cette catégorie."}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Dossier</th>
                <th className="px-4 py-3 font-medium">Priorité</th>
                <th className="px-4 py-3 font-medium">Avancement</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {tries.map(renderLigne)}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}