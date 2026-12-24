import Link from "next/link";
import { requireJuriste } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { synchroniserCatalogue } from "@/lib/auto-alimentation";
import type { RegleDetection } from "@/lib/moteur";
import type { JurisprudenceRef } from "@/lib/catalogue-sources";
import { getMockFailles, getMockStats, getSuspensionActiveCount } from "@/lib/mock-failles";
import { rechercherFailles } from "@/lib/failles-recherche";
import { chargerHistoriqueFailles } from "@/lib/failles-historique";
import { failleComplete } from "@/lib/etat-faille";
import { FaillesAdmin, type FailleDto } from "../../admin/failles/failles-admin";
import { ProgressionRegeneration } from "../../admin/failles/failles-admin";
import { FaillesList } from "./FaillesList";

/** Libellé lisible d'une campagne d'auto-alimentation (`veille-dila:JADE`…). */
function libelleCampagne(campagne: string): string {
  if (campagne.startsWith("veille-dila:")) return `Veille DILA — ${campagne.slice(12)}`;
  const labels: Record<string, string> = {
    catalogue: "Catalogue des failles",
    "veille-jorf": "Veille JORF (éditions)",
    "veille-ta": "Veille TA (tribunaux administratifs)",
    "extraction-veille": "Extraction des propositions IA (veille)",
    "proposition-veille": "Propositions de failles (veille)",
    "auto-enrichissement": "Auto-enrichissement IA (post-OCR)",
  };
  return labels[campagne] ?? campagne;
}

const dateCourte = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short",
  timeStyle: "short",
});

export default async function BibliothequeFaillesPage(
  props: PageProps<"/dashboard/juriste/failles">,
) {
  const user = await requireJuriste();
  const isAdmin = user.role === "ADMIN";
  let syncFailed = false;
  if (isAdmin) {
    try {
      await synchroniserCatalogue();
    } catch (e) {
      syncFailed = true;
      console.error("bibliothèque: synchroniserCatalogue fail (DB down)", e);
    }
  }
  const { f, q, page: pageBrute } = await props.searchParams;
  const raw = typeof f === "string" ? f.toUpperCase() : "ALL";
  const filter = ["ACTIVE", "INACTIVE", "PROPOSEE", "ALL"].includes(raw)
    ? raw
    : "ALL";
  const recherche = (typeof q === "string" ? q : "").trim().slice(0, 100);
  const page = Math.max(
    1,
    Number.parseInt(typeof pageBrute === "string" ? pageBrute : "", 10) || 1,
  );
  const PAR_PAGE = 50;

  // `deLaVeille` signale l'origine : faille née d'une publication de la veille
  // (auto-proposition PROPOSEE), tracée via la relation `sources`.
  type FailleLigne = Awaited<ReturnType<typeof getMockFailles>>[number] & {
    deLaVeille?: boolean;
  };
  let failles: FailleLigne[];
  let stats: Array<{ statut: string; _count: number }>;
  let aSuspensionActive = false;

  try {
    const [rows, grouped, historique] = await Promise.all([
      prisma.failleJuridique.findMany({
        orderBy: [{ statut: "asc" }, { createdAt: "desc" }],
        include: { sources: { select: { id: true } } },
      }),
      prisma.failleJuridique.groupBy({
        by: ["statut"],
        _count: { _all: true },
      }),
      chargerHistoriqueFailles(),
    ]);
    const histoParId = new Map(historique.map((h) => [h.failleId, h]));
    failles = rows.map((r) => ({
      id: r.id,
      typeInfraction: r.typeInfraction as "AMENDE" | "SUSPENSION",
      titreFaille: r.titreFaille,
      articleLoi: r.articleLoi,
      regle: r.regle,
      templateLettre: r.templateLettre,
      source: r.source,
      statut: r.statut,
      reglesDetection: r.reglesDetection as RegleDetection[] | null,
      jurisprudence: r.jurisprudence as JurisprudenceRef[] | null,
      createdAt: r.createdAt,
      deLaVeille: r.sources.length > 0,
      historique: histoParId.get(r.id)
        ? {
            gagnes: histoParId.get(r.id)!.gagnes,
            perdus: histoParId.get(r.id)!.perdus,
          }
        : undefined,
    }));
    stats = ["ACTIVE", "PROPOSEE", "INACTIVE"].map((s) => ({
      statut: s,
      _count:
        grouped.find((g) => g.statut === s)?._count._all ?? 0,
    }));
    aSuspensionActive = rows.some(
      (r) => r.typeInfraction === "SUSPENSION" && r.statut === "ACTIVE",
    );
  } catch (e) {
    console.error("bibliothèque: DB indisponible, fallback mock", e);
    failles = getMockFailles("ALL");
    stats = getMockStats();
    aSuspensionActive = getSuspensionActiveCount() > 0;
  }

  // Transparence de l'auto-alimentation : publications en attente de relecture
  // + dernières campagnes (cron ou manuelles). Masqués si la DB est en rade —
  // la bibliothèque reste consultable.
  let nbSourcesNouvelles = 0;
  let campagnes: Array<{
    id: string;
    campagne: string;
    statut: string;
    traitees: number;
    nouvelles: number;
    detail: string | null;
    createdAt: Date;
  }> = [];
  try {
    const [n, traces] = await Promise.all([
      prisma.sourceJuridique.count({ where: { statut: "NOUVEAU" } }),
      prisma.autoAlimentationTrace.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);
    nbSourcesNouvelles = n;
    campagnes = traces;
  } catch {
    // Rien à afficher : le bandeau et l'encart disparaissent.
  }
  // Compteurs « à traiter » (avant filtrage) : propositions complètes à
  // valider + failles incomplètes à compléter.
  const nbAValider = failles.filter(
    (f) => f.statut === "PROPOSEE" && failleComplete(f),
  ).length;
  const nbACompleter = failles.filter(
    (f) =>
      (f.statut === "PROPOSEE" || f.statut === "ACTIVE") &&
      !failleComplete(f),
  ).length;

  if (filter !== "ALL") {
    failles = failles.filter((f) => f.statut === filter);
  }
  const nbTotalRecherche = failles.length;
  if (recherche) {
    failles = rechercherFailles(failles, recherche);
  }

  // Pagination : on découpe APRÈS le filtre statut + la recherche, pour que le
  // compteur de résultats reste juste et que les liens Précédent/Suivant
  // préservent `f` et `q`.
  const nbResultats = failles.length;
  const nbPages = Math.max(1, Math.ceil(nbResultats / PAR_PAGE));
  const debut = (page - 1) * PAR_PAGE;
  const faillesPage = failles.slice(debut, debut + PAR_PAGE);

  const nbActives = stats.find((x) => x.statut === "ACTIVE")?._count ?? 0;
  const nbProposees = stats.find((x) => x.statut === "PROPOSEE")?._count ?? 0;
  // Dernière synchronisation du catalogue (badge vert/rouge).
  let derniereSync: Date | null = null;
  try {
    const derniere = await prisma.autoAlimentationTrace.findFirst({
      where: { campagne: "catalogue", statut: "OK" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    derniereSync = derniere?.createdAt ?? null;
  } catch { /* silencieux */ }
  const heuresDepuisSync = derniereSync
    // eslint-disable-next-line react-hooks/purity
    ? Math.round((Date.now() - derniereSync.getTime()) / 3600_000)
    : null;
  const syncBadge = !derniereSync
    ? { label: "Jamais synchronisé", cls: "bg-red-100 text-red-700" }
    : heuresDepuisSync !== null && heuresDepuisSync > 48
      ? { label: `Synchronisé il y a ${heuresDepuisSync}h`, cls: "bg-red-100 text-red-700" }
      : heuresDepuisSync !== null && heuresDepuisSync > 24
        ? { label: `Synchronisé il y a ${heuresDepuisSync}h`, cls: "bg-amber-100 text-amber-700" }
        : { label: `Synchronisé il y a ${heuresDepuisSync ?? "?"}h`, cls: "bg-emerald-100 text-emerald-700" };

  const dto: FailleDto[] = faillesPage.map((f) => ({
    id: f.id,
    typeInfraction: f.typeInfraction,
    titreFaille: f.titreFaille,
    articleLoi: f.articleLoi,
    regle: f.regle,
    templateLettre: f.templateLettre,
    source: f.source,
    statut: f.statut,
    reglesDetection: f.reglesDetection as RegleDetection[] | null,
    jurisprudence: f.jurisprudence as JurisprudenceRef[] | null,
    deLaVeille: f.deLaVeille,
  }));

  return (
    <div className="mx-auto max-w-5xl">
      {nbSourcesNouvelles > 0 && (
        <div
          data-testid="bandeau-veille"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4"
        >
          <div>
            <p className="text-sm font-semibold text-sky-900">
              Veille : {nbSourcesNouvelles} nouvelle
              {nbSourcesNouvelles > 1 ? "s" : ""} source
              {nbSourcesNouvelles > 1 ? "s" : ""} à examiner
            </p>
            <p className="mt-0.5 text-xs text-sky-700">
              Publications retenues par la veille quotidienne, en attente de
              votre relecture.
            </p>
          </div>
          <Link
            href="/dashboard/juriste/veille"
            className="rounded-full bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700"
          >
            Ouvrir la veille
          </Link>
        </div>
      )}

      {(nbAValider > 0 || nbACompleter > 0) && (
        <div
          data-testid="bandeau-a-traiter"
          className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4"
        >
          <p className="text-sm font-semibold text-zinc-800">À traiter :</p>
          {nbAValider > 0 && (
            <Link
              href="/dashboard/juriste/failles?f=PROPOSEE"
              className="rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-800 hover:bg-sky-200"
            >
              {nbAValider} à valider
            </Link>
          )}
          {nbACompleter > 0 && (
            <Link
              href="/dashboard/juriste/failles?f=ALL"
              className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-800 hover:bg-amber-200"
            >
              {nbACompleter} à compléter
            </Link>
          )}
        </div>
      )}

      {isAdmin && (
        <ProgressionRegeneration campagnes={campagnes} />
      )}

      {isAdmin && campagnes.length > 0 && (
        <section
          data-testid="campagnes-veille"
          className="mt-4 rounded-2xl border border-zinc-200 bg-white p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-800">
              Dernières campagnes d&apos;auto-alimentation
            </h2>
            <span className="text-xs text-zinc-500">
              Cron quotidiennes et actions manuelles
            </span>
          </div>
          <ul className="mt-3 divide-y divide-zinc-100">
            {campagnes.map((c) => (
              <li key={c.id} className="py-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="font-medium text-zinc-800">
                    {libelleCampagne(c.campagne)}
                  </span>
                  <span
                    className={
                      c.statut === "OK"
                        ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                        : "rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800"
                    }
                  >
                    {c.statut === "OK" ? "OK" : "Échec"}
                  </span>
                  <span className="text-zinc-600">
                    {c.traitees} traitée{c.traitees > 1 ? "s" : ""} →{" "}
                    {c.nouvelles} retenue{c.nouvelles > 1 ? "s" : ""}
                  </span>
                  <span className="ml-auto text-xs text-zinc-400">
                    {dateCourte.format(c.createdAt)}
                  </span>
                </div>
                {c.detail && (
                  <p className="mt-0.5 truncate text-xs text-zinc-500" title={c.detail}>
                    {c.detail}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {isAdmin ? (
        <div>
          <h1 className="text-2xl font-bold">Bibliothèque juridique</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Base unifiée des failles juridiques (base juridique + bibliothèque).
            La base s&apos;auto-alimente par synchronisation : les propositions
            (PROPOSEE) doivent être validées avant toute utilisation par le
            moteur.
          </p>

          {/* Statistiques */}
          <section className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <p className="text-sm font-medium text-emerald-700">Actives</p>
              <p className="mt-1 text-3xl font-bold text-emerald-900">
                {nbActives}
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                Utilisées par le moteur de détection
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <p className="text-sm font-medium text-amber-700">
                Propositions à valider
              </p>
              <p className="mt-1 text-3xl font-bold text-amber-900">
                {nbProposees}
              </p>
              <p className="mt-1 text-xs text-amber-700">
                À lire en détail avant activation
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <p className="text-sm font-medium text-zinc-500">Inactives</p>
              <p className="mt-1 text-3xl font-bold">{stats.find((s) => s.statut === "INACTIVE")?._count ?? 0}</p>
              <p className="mt-1 text-xs text-zinc-500">
                Écartées ou désactivées
              </p>
            </div>
          </section>

          {nbProposees > 0 && (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    {nbProposees} proposition{nbProposees > 1 ? "s" : ""} en attente
                    de validation
                  </p>
                  <p className="mt-1 text-sm text-amber-800">
                    Ouvrez « Lire en détail » pour examiner la base légale, le
                    template de lettre et les références de jurisprudence avant de
                    valider ou d&apos;écarter.
                  </p>
                </div>
                <Link
                  href="/dashboard/juriste/failles?f=PROPOSEE"
                  className="rounded-full bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
                >
                  Voir les propositions
                </Link>
              </div>
            </div>
          )}
          {!aSuspensionActive && (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <p className="text-sm font-semibold text-amber-900">
                Flux « Suspension de permis » : base juridique à compléter
              </p>
              <p className="mt-1 text-sm text-amber-800">
                Le parcours suspension est fonctionnel côté produit, mais aucun
                fondement juridique n&apos;est encore validé pour ce type. Faites
                saisir les motifs par un juriste (typeInfraction : SUSPENSION)
                avant de l&apos;activer — garde-fou : aucun article ne doit être
                inventé.
              </p>
            </div>
          )}
          {syncFailed && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <strong>Avertissement :</strong> La synchronisation du catalogue
              juridique a échoué (base de données indisponible). La bibliothèque
              affichée peut ne pas refléter le catalogue le plus récent.
              Consultez le journal d&apos;erreurs du serveur pour le détail.
            </div>
          )}
          <div className="mt-4 flex items-center gap-2">
                <span className="text-xs text-zinc-500">État auto-alimentation :</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${syncBadge.cls}`}>
                  {syncBadge.label}
                </span>
              </div>
          <div className="mt-6">
            <FaillesAdmin
              failles={dto}
              filter={filter}
              q={recherche}
              nb={nbResultats}
              nbTotal={nbTotalRecherche}
              page={page}
              nbPages={nbPages}
              stats={stats}
            />
          </div>
        </div>
      ) : (
        <FaillesList
          failles={faillesPage}
          filter={filter}
          q={recherche}
          nb={nbResultats}
          nbTotal={nbTotalRecherche}
          page={page}
          nbPages={nbPages}
          stats={stats}
        />
      )}
    </div>
  );
}