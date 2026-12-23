import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";

export default async function AdminPage() {
  const user = await requireAdmin();

  const stats = {
    dossiersEnCours: 0,
    aValider: 0,
    envoyes: 0,
    resolus: 0,
    revenusMois: 0,
    topFailles: [] as { titreFaille: string; nbDossiers: number; tauxSucces: number }[],
  };

  try {
    const [parStatut, paiements, topFaillesRaw] = await Promise.all([
      prisma.dossier.groupBy({ by: ["statut"], _count: true }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: {
          status: "PAID",
          updatedAt: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
        },
      }),
      prisma.dossierFaille.groupBy({
        by: ["failleId"],
        _count: true,
        orderBy: { _count: { failleId: "desc" } },
        take: 5,
      }),
    ]);

    const statutMap = new Map(parStatut.map((s) => [s.statut, s._count]));
    stats.dossiersEnCours = [...statutMap.entries()]
      .filter(([s]) => !["REJETE", "ERREUR_TECHNIQUE", "ANNULE", "RESOLU"].includes(s))
      .reduce((s, [, c]) => s + c, 0);
    stats.aValider = (statutMap.get("EN_ATTENTE_VALIDATION") ?? 0) + (statutMap.get("A_VERIFIER") ?? 0);
    stats.envoyes = statutMap.get("ENVOYE") ?? 0;
    stats.resolus = statutMap.get("RESOLU") ?? 0;
    stats.revenusMois = Math.round(Number(paiements._sum.amount ?? 0));

    if (topFaillesRaw.length > 0) {
      const failleIds = topFaillesRaw.map((f) => f.failleId);
      const faillesDb = await prisma.failleJuridique.findMany({
        where: { id: { in: failleIds } },
        select: { id: true, titreFaille: true },
      });
      const titreMap = new Map(faillesDb.map((f) => [f.id, f.titreFaille]));

      for (const f of topFaillesRaw) {
        const dossiers = await prisma.dossier.findMany({
          where: {
            faillesRetenues: { some: { failleId: f.failleId, statut: "CONFIRMEE" } },
            decisionOmp: { not: null },
          },
          select: { decisionOmp: true },
          take: 50,
        });
        const acceptes = dossiers.filter((d) => d.decisionOmp === "ACCEPTE").length;
        stats.topFailles.push({
          titreFaille: titreMap.get(f.failleId) ?? f.failleId,
          nbDossiers: f._count ?? 0,
          tauxSucces: dossiers.length > 0 ? Math.round((acceptes / dossiers.length) * 100) : 0,
        });
      }
    }
  } catch {
    // DB indisponible — affichage vide
  }

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-bold">Tableau de bord administrateur</h1>
      <p className="mt-1 text-sm text-zinc-600">
        Vue d&apos;ensemble de l&apos;activité SAP.
      </p>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPI label="Dossiers en cours" value={stats.dossiersEnCours} detail={stats.aValider ? `dont ${stats.aValider} à valider` : undefined} />
        <KPI label="Dossiers envoyés" value={stats.envoyes} />
        <KPI label="Dossiers résolus" value={stats.resolus} />
        <KPI label="Revenus du mois" value={`${stats.revenusMois} €`} />
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Failles les plus utilisées</h2>
        {stats.topFailles.length > 0 ? (
          <div className="mt-3 overflow-hidden rounded-2xl border border-zinc-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Faille</th>
                  <th className="px-4 py-3 font-medium">Dossiers</th>
                  <th className="px-4 py-3 font-medium">Taux succès OMP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {stats.topFailles.map((f, i) => (
                  <tr key={i} className="hover:bg-zinc-50">
                    <td className="px-4 py-3 font-medium text-zinc-800">{f.titreFaille}</td>
                    <td className="px-4 py-3 text-zinc-600">{f.nbDossiers}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${f.tauxSucces >= 50 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                        {f.tauxSucces}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-sm text-zinc-500">Aucune donnée disponible.</p>
        )}
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link
          href="/dashboard/admin/paiements"
          className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-emerald-300"
        >
          <p className="font-semibold text-zinc-800">Paiements</p>
          <p className="mt-1 text-xs text-zinc-500">Valider ou refuser les virements bancaires.</p>
        </Link>
        <Link
          href="/dashboard/admin/dossiers"
          className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-emerald-300"
        >
          <p className="font-semibold text-zinc-800">Suivi des dossiers</p>
          <p className="mt-1 text-xs text-zinc-500">Consulter l&apos;état d&apos;avancement de chaque dossier.</p>
        </Link>
        <Link
          href="/dashboard/juriste/failles"
          className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-emerald-300"
        >
          <p className="font-semibold text-zinc-800">Bibliothèque juridique</p>
          <p className="mt-1 text-xs text-zinc-500">Gérer les failles juridiques et l&apos;auto-alimentation.</p>
        </Link>
        <Link
          href="/dashboard/admin/radars"
          className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-emerald-300"
        >
          <p className="font-semibold text-zinc-800">Radars calibrés</p>
          <p className="mt-1 text-xs text-zinc-500">Gérer les certificats d&apos;étalonnage des radars.</p>
        </Link>
      </section>
    </div>
  );
}

function KPI({ label, value, detail }: { label: string; value: string | number; detail?: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5">
      <p className="text-sm font-medium text-zinc-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-zinc-900">{value}</p>
      {detail && <p className="mt-1 text-xs text-zinc-500">{detail}</p>}
    </div>
  );
}