"use client";

import { useEffect, useState } from "react";
import { relireStatutDossier } from "./actions";

const INTERVALLE_MS = 3000;
const MAX_ESSAIS = 10; // 30 secondes maximum

export function MerciClient({
  dossierId,
  statutInitial,
}: {
  dossierId: string | null;
  statutInitial: string;
}) {
  const [statut, setStatut] = useState(statutInitial);

  useEffect(() => {
    if (!dossierId || statutInitial !== "EN_ATTENTE_PAIEMENT") return;

    let essais = 0;
    const timer = setInterval(async () => {
      essais += 1;
      try {
        const s = await relireStatutDossier(dossierId);
        if (s === "PAYE") {
          setStatut("PAYE");
          clearInterval(timer);
          return;
        }
      } catch {
        // On continue de poller sans planter : le statut sera relu au prochain tick.
      }
      if (essais >= MAX_ESSAIS) clearInterval(timer);
    }, INTERVALLE_MS);

    return () => clearInterval(timer);
  }, [dossierId, statutInitial]);

  if (!dossierId) {
    return (
      <div className="mx-auto max-w-xl px-6 py-16 text-center">
        <h1 className="text-2xl font-bold">Paiement reçu</h1>
        <p className="mt-3 text-sm text-zinc-600">
          Merci. Vous serez notifié par email une fois votre paiement confirmé.
        </p>
      </div>
    );
  }

  if (statut === "PAYE") {
    return (
      <div className="mx-auto max-w-xl px-6 py-16 text-center">
        <h1 className="text-2xl font-bold">Paiement confirmé</h1>
        <p className="mt-3 text-sm text-zinc-600">
          Votre dossier est débloqué — notre équipe prend le relais pour valider
          votre lettre. Vous recevrez un email de confirmation.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-16 text-center">
      <h1 className="text-2xl font-bold">Paiement reçu, confirmation en cours…</h1>
      <p className="mt-3 text-sm text-zinc-600">
        Nous confirmons votre paiement auprès de notre prestataire. Si cette page
        reste inchangée, vous serez notifié par email dès confirmation.
      </p>
    </div>
  );
}