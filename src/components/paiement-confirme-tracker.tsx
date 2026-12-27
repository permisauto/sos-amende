"use client";

import { useEffect } from "react";
import { suivrePaiementConfirme } from "@/lib/analytics";

/**
 * Émet la conversion « paiement confirmé » côté client quand l'utilisateur
 * voit son paiement validé (bandeau vert). Dédupliqué par identifiant de
 * paiement dans `suivrePaiementConfirme` — le montage (même sur deux pages)
 * ne peut donc pas re-compter la même conversion. Ne rend aucun DOM.
 */
export function PaiementConfirmeTracker({
  paymentId,
  montant,
}: {
  paymentId: string;
  montant: number;
}) {
  useEffect(() => {
    suivrePaiementConfirme(paymentId, montant);
  }, [paymentId, montant]);

  return null;
}
