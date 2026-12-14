import {
  calculerEcheancesFps,
  joursRestantsAvant,
  rappelsPaiementFps,
} from "@/lib/fps-delais";
import { TEXTE_ENCADRE_FPS } from "@/lib/fps-encadre";

const MOIS_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
] as const;

/** Rend une Date en « 15 février 2026 » (calcul UTC, sans dépendance lourde). */
function formatDate(date: Date | null): string | null {
  if (!date) return null;
  return `${date.getUTCDate()} ${MOIS_FR[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function CarteEcheance({
  titre,
  date,
  note,
}: {
  titre: string;
  date: Date | null;
  note: string;
}) {
  const restants = joursRestantsAvant(date);
  const couleur =
    date === null
      ? "border-zinc-200 bg-zinc-50 text-zinc-500"
      : restants < 0
        ? "border-red-200 bg-red-50 text-red-800"
        : restants <= 10
          ? "border-amber-200 bg-amber-50 text-amber-900"
          : "border-emerald-200 bg-emerald-50 text-emerald-900";
  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm ${couleur}`}
      data-testid="echeance-fps"
    >
      <p className="font-semibold">{titre}</p>
      <p className="mt-1 text-base font-bold">
        {formatDate(date) ?? "Non calculable (date de notification manquante)"}
      </p>
      {date !== null && (
        <p className="mt-0.5 text-xs">
          {restants >= 0 ? `J-${restants}` : `Dépassée de ${-restants} j`}
        </p>
      )}
      <p className="mt-1 text-xs opacity-80">{note}</p>
    </div>
  );
}

/**
 * Échéances du forfait de post-stationnement (phase B) — affichage factuel
 * calculé à partir de la date de notification. Aucun conseil de payer ou non :
 * l'encadré rappelle seulement que contester n'interrompt pas le délai de
 * paiement (texte porté par `fps-encadre.ts`).
 */
export function EcheancesFps({
  dateNotification,
  dateRejet,
  silenceConstate,
}: {
  dateNotification?: string | null;
  dateRejet?: string | null;
  silenceConstate?: boolean;
}) {
  const e = calculerEcheancesFps({
    dateNotification,
    dateRejet,
    silenceConstate,
  });
  const rappels = rappelsPaiementFps(e.dateLimitePaiement);

  return (
    <div
      className="mt-6 rounded-2xl border border-zinc-200 p-5"
      data-testid="echeances-fps"
    >
      <h2 className="text-lg font-semibold">
        Échéances de votre forfait de post-stationnement
      </h2>
      <p className="mt-1 text-xs text-zinc-500">
        Dates calculées à partir de la date de notification figurant sur votre
        avis. Le juriste vérifie ces échéances avant tout envoi.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <CarteEcheance
          titre="Recours RAPO"
          date={e.echeanceRapo}
          note="Recours administratif préalable obligatoire."
        />
        <CarteEcheance
          titre="Recours CCSP"
          date={e.echeanceCcsp}
          note="Ouvert après le rejet (ou le silence d'un mois) du RAPO."
        />
        <CarteEcheance
          titre="Date limite de paiement"
          date={e.dateLimitePaiement}
          note="Au-delà, le montant est majoré."
        />
      </div>
      {rappels.length > 0 && (
        <p className="mt-3 text-xs text-zinc-500">
          Rappels envoyés avant la date limite de paiement :{" "}
          {rappels
            .map((r) => `${r.jours} j (${formatDate(r.date)})`)
            .join(", ")}{" "}
          — rappel factuel, aucun conseil de payer ou non.
        </p>
      )}
      <p className="mt-4 rounded-xl bg-sky-50 px-4 py-3 text-xs text-sky-900">
        {TEXTE_ENCADRE_FPS}
      </p>
    </div>
  );
}