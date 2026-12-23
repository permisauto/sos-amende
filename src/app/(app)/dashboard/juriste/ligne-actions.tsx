"use client";

import { useActionState } from "react";
import { prendreEnChargeDossier } from "./actions";

export function PrendreEnChargeButton({
  dossierId,
}: {
  dossierId: string;
}) {
  const [state, formAction, pending] = useActionState(
    prendreEnChargeDossier,
    undefined,
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={dossierId} />
      <button
        type="submit"
        disabled={pending}
        data-testid="prendre-en-charge-liste"
        className="rounded-full bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "..." : "Prendre en charge"}
      </button>
      {state?.error && (
        <p className="mt-1 text-[11px] text-red-600">{state.error}</p>
      )}
    </form>
  );
}