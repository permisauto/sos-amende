// Libellés et badges partagés des interfaces admin (suivi des dossiers +
// paiements) — source unique pour garantir l'unité visuelle des tableaux.
export const statusLabels: Record<string, string> = {
  BROUILLON: "Brouillon",
  EN_ANALYSE: "En analyse",
  EN_ATTENTE_PAIEMENT: "En attente de paiement",
  PAYE: "Payé",
  EN_ATTENTE_VALIDATION: "À valider par le juriste",
  EN_ATTENTE_PRE_SIGNATURE: "En attente de signature client",
  A_VERIFIER: "À vérifier",
  PRET: "Prêt",
  ENVOYE: "Envoyé",
  AVOCAT_REQUIS: "Délit — avocat requis",
  REJETE: "Rejeté",
  ERREUR_TECHNIQUE: "Erreur technique",
  RESOLU: "Résolu",
  ANNULE: "Annulé",
};

export const statutBadge: Record<string, string> = {
  EN_ATTENTE_VALIDATION: "bg-amber-100 text-amber-800",
  EN_ATTENTE_PRE_SIGNATURE: "bg-indigo-100 text-indigo-800",
  EN_ATTENTE_PAIEMENT: "bg-zinc-100 text-zinc-600",
  PAYE: "bg-emerald-100 text-emerald-800",
  PRET: "bg-amber-100 text-amber-800",
  A_VERIFIER: "bg-indigo-100 text-indigo-800",
  ENVOYE: "bg-emerald-100 text-emerald-800",
  AVOCAT_REQUIS: "bg-orange-100 text-orange-800",
  REJETE: "bg-red-100 text-red-800",
  RESOLU: "bg-emerald-100 text-emerald-800",
  ERREUR_TECHNIQUE: "bg-red-100 text-red-700",
  ANNULE: "bg-zinc-100 text-zinc-500",
  EN_ANALYSE: "bg-zinc-100 text-zinc-600",
  BROUILLON: "bg-zinc-100 text-zinc-600",
};

export const BADGES_PAIEMENT: Record<
  string,
  { label: string; classe: string }
> = {
  PENDING_VIREMENT: {
    label: "En attente",
    classe: "bg-amber-100 text-amber-800",
  },
  PENDING_CARTE: {
    label: "Carte en cours",
    classe: "bg-sky-100 text-sky-800",
  },
  PAID: { label: "Validé", classe: "bg-emerald-100 text-emerald-800" },
  REFUSED: { label: "Refusé", classe: "bg-red-100 text-red-800" },
  ABANDONNE: { label: "Abandonné", classe: "bg-zinc-100 text-zinc-600" },
  REFUND_DUE: {
    label: "Remboursement à faire",
    classe: "bg-orange-100 text-orange-800",
  },
  REFUNDED: { label: "Remboursé", classe: "bg-zinc-100 text-zinc-600" },
};

/** Libellé du mode de paiement (VIREMENT | CARTE) pour les tableaux admin. */
export const LIBELLES_MODE_PAIEMENT: Record<string, string> = {
  VIREMENT: "Virement",
  CARTE: "Carte",
};
