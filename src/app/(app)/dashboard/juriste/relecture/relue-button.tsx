"use client";

import { useState } from "react";
import { useActionState } from "react";
import { marquerFailleRelue, type RelectureState } from "./actions";
import { FORCES, LIBELLE_FORCE } from "@/lib/force-faille";

export function RelueButton({
  failleId,
  forceInitiale,
}: {
  failleId: string;
  forceInitiale?: string | null;
}) {
  const [state, action, pending] = useActionState<RelectureState, FormData>(
    marquerFailleRelue,
    undefined,
  );
  const [force, setForce] = useState(forceInitiale ?? "MOYENNE");

  return (
    <form action={action} className="flex flex-col items-end gap-2">
      <input type="hidden" name="id" value={failleId} />
      <label className="flex items-center gap-2 text-xs text-zinc-600">
        <span>Force :</span>
        <select
          name="force"
          value={force}
          onChange={(e) => setForce(e.target.value)}
          className="rounded-lg border border-zinc-300 px-2 py-1 text-xs focus:border-emerald-500 focus:outline-none"
        >
          {FORCES.map((f) => (
            <option key={f} value={f}>
              {LIBELLE_FORCE[f]}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={pending}
        data-testid="marquer-relue"
        className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-700 disabled:opacity-50"
      >
        {pending ? "Enregistrement…" : "Marquer comme relue"}
      </button>
      {state?.error && (
        <p className="mt-1 text-xs text-red-700">{state.error}</p>
      )}
    </form>
  );
}
