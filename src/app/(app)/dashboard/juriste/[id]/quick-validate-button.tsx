"use client";

import { useActionState } from "react";
import { validerDossier } from "../actions";

/**
 * Bouton de validation express 1-clic : valide le dossier avec la faille
 * principale et le canal par défaut (ANTAI pour amende, Télérecours pour
 * suspension), sans ouvrir la page détail.
 */
export function QuickValidateButton({
  dossierId,
  type,
  canal,
}: {
  dossierId: string;
  type: "AMENDE" | "SUSPENSION";
  canal?: string;
}) {
  const [state, action, pending] = useActionState(validerDossier, undefined);
  const canalDefaut = canal ?? (type === "SUSPENSION" ? "TELERECOURS" : "ANTAI");

  return (
    <form action={action} className="inline">
      <input type="hidden" name="dossierId" value={dossierId} />
      <input type="hidden" name="canal" value={canalDefaut} />
      <button
        type="submit"
        disabled={pending}
        title={`Valider avec ${canalDefaut}`}
        className="rounded-full border border-emerald-300 px-3 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "…" : "⚡ Valider"}
      </button>
      {state?.error && (
        <span className="ml-2 text-xs text-red-600">{state.error}</span>
      )}
    </form>
  );
}