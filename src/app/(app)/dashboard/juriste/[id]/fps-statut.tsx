"use client";

import { useActionState } from "react";
import { avancerStatutFps, type FpsState } from "../actions";
import {
  LIBELLES_STATUT_FPS,
  lireStatutFps,
  transitionsFpsAutorisees,
} from "@/lib/fps";

/**
 * Pilotage de l'étape FPS par le juriste : affiche l'étape courante et propose
 * uniquement les transitions autorisées (`transitionsFpsAutorisees`).
 */
export function FpsStatut({
  dossierId,
  statutFps,
}: {
  dossierId: string;
  statutFps: string | null;
}) {
  const [state, action, pending] = useActionState<FpsState, FormData>(
    avancerStatutFps,
    undefined,
  );
  const actuel = lireStatutFps(statutFps);
  const suivants = actuel ? transitionsFpsAutorisees(actuel) : [];

  return (
    <div
      data-testid="fps-statut"
      className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 p-4"
    >
      <p className="text-sm font-semibold text-sky-900">
        Forfait de post-stationnement — étape actuelle :{" "}
        <span className="font-bold">
          {actuel ? LIBELLES_STATUT_FPS[actuel] : "Statut à préciser"}
        </span>
      </p>
      {suivants.length > 0 ? (
        <form action={action} className="mt-3 flex flex-wrap items-end gap-3">
          <input type="hidden" name="dossierId" value={dossierId} />
          <label className="flex flex-col gap-1 text-sm text-sky-900">
            Faire avancer l&apos;étape
            <select
              name="statutFps"
              defaultValue={suivants[0]}
              className="rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm"
            >
              {suivants.map((s) => (
                <option key={s} value={s}>
                  {LIBELLES_STATUT_FPS[s]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {pending ? "Mise à jour…" : "Mettre à jour l'étape"}
          </button>
          {state?.ok && (
            <span className="text-xs font-medium text-emerald-700">
              Étape mise à jour.
            </span>
          )}
          {state?.error && (
            <span className="text-xs font-medium text-red-600">
              {state.error}
            </span>
          )}
        </form>
      ) : (
        <p className="mt-1 text-xs text-sky-700">
          Aucune transition possible depuis cette étape.
        </p>
      )}
    </div>
  );
}