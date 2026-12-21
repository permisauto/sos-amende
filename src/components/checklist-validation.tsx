"use client";

import type { AlerteValidation } from "@/lib/verif-dossier";

const ICONES: Record<string, string> = {
  ok: "✅",
  warning: "⚠️",
  error: "❌",
};

const COULEURS: Record<string, string> = {
  ok: "border-emerald-200 bg-emerald-50",
  warning: "border-amber-200 bg-amber-50",
  error: "border-red-200 bg-red-50",
};

export function ChecklistValidation({ alertes }: { alertes: AlerteValidation[] }) {
  if (alertes.length === 0) return null;
  const nbErreurs = alertes.filter((a) => a.type === "error").length;
  const nbWarnings = alertes.filter((a) => a.type === "warning").length;

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4">
      <p className="text-sm font-semibold text-zinc-800">
        Vérifications avant validation
      </p>
      {nbErreurs > 0 && (
        <p className="mt-1 text-xs text-red-600">
          {nbErreurs} erreur{nbErreurs > 1 ? "s" : ""} bloquante{nbErreurs > 1 ? "s" : ""}
          {nbWarnings > 0 ? `, ${nbWarnings} avertissement${nbWarnings > 1 ? "s" : ""}` : ""}
        </p>
      )}
      {nbErreurs === 0 && nbWarnings > 0 && (
        <p className="mt-1 text-xs text-amber-600">
          {nbWarnings} avertissement{nbWarnings > 1 ? "s" : ""} à vérifier
        </p>
      )}
      {nbErreurs === 0 && nbWarnings === 0 && (
        <p className="mt-1 text-xs text-emerald-600">Tout est OK</p>
      )}
      <ul className="mt-2 space-y-1.5">
        {alertes.map((a, i) => (
          <li key={i} className={`rounded-xl border px-3 py-2 text-xs ${COULEURS[a.type]}`}>
            <span className="mr-1">{ICONES[a.type]}</span>
            {a.message}
            {a.action && (
              <span className="ml-1 text-zinc-500">— {a.action}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}