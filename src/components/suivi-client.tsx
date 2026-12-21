/**
 * Suivi client en langage humain — remplace les statuts techniques
 * par une liste d'étapes avec statut (✅ / ⏳ / ⬜) et délai estimé.
 * Pure, sans dépendance.
 */
const ETAPES_CLIENT = [
  { statutMin: "EN_ANALYSE", label: "Document reçu et analysé", delai: "Instantané" },
  { statutMin: "A_VERIFIER", label: "Motifs juridiques détectés", delai: "Instantané" },
  { statutMin: "EN_ATTENTE_VALIDATION", label: "Lettre en cours de validation par nos juristes", delai: "24 à 48 h" },
  { statutMin: "PRET", label: "Lettre prête à signer", delai: "Selon votre action" },
  { statutMin: "ENVOYE", label: "Dépôt transmis au portail officiel", delai: "Selon le portail" },
  { statutMin: "RESOLU", label: "Décision de l'administration", delai: "Variable" },
];

const STATUTS_CLOTURES = new Set(["REJETE", "ERREUR_TECHNIQUE", "ANNULE"]);

/** Index de la première étape atteinte pour un statut donné. */
function etapeAtteinte(statut: string): number {
  for (let i = ETAPES_CLIENT.length - 1; i >= 0; i--) {
    if (statut === ETAPES_CLIENT[i].statutMin || statut === "RESOLU" && i === ETAPES_CLIENT.length - 1) {
      return i;
    }
  }
  // Statuts intermédiaires : trouver la dernière étape dépassée
  for (let i = ETAPES_CLIENT.length - 1; i >= 0; i--) {
    const ordre = ["EN_ANALYSE", "A_VERIFIER", "EN_ATTENTE_VALIDATION", "PRET", "ENVOYE", "RESOLU"];
    const idxStatut = ordre.indexOf(statut);
    const idxEtape = ordre.indexOf(ETAPES_CLIENT[i].statutMin);
    if (idxStatut >= 0 && idxStatut >= idxEtape) return i;
  }
  return 0;
}

export function SuiviClient({ statut }: { statut: string }) {
  if (STATUTS_CLOTURES.has(statut)) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-5">
        <p className="text-sm font-semibold text-zinc-800">Dossier clôturé</p>
        <p className="mt-1 text-xs text-zinc-500">
          {statut === "REJETE"
            ? "Ce dossier a été rejeté. Le motif vous a été communiqué par e-mail."
            : "Ce dossier est clôturé. Contactez-nous si vous avez des questions."}
        </p>
      </div>
    );
  }

  const atteinte = etapeAtteinte(statut);
  // Statuts spéciaux : paiement en attente, avocat requis
  if (statut === "EN_ATTENTE_PAIEMENT") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
        <p className="text-sm font-semibold text-amber-900">Paiement en attente</p>
        <p className="mt-1 text-xs text-amber-700">
          Votre dossier a été analysé et des motifs ont été détectés. Finalisez votre paiement pour continuer.
        </p>
      </div>
    );
  }
  if (statut === "AVOCAT_REQUIS") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
        <p className="text-sm font-semibold text-red-900">Avocat requis</p>
        <p className="mt-1 text-xs text-red-700">
          Votre dossier relève d'une procédure nécessitant un avocat. Nous pouvons vous mettre en relation.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
      <p className="text-sm font-semibold text-emerald-900">Suivi de votre dossier</p>
      <ol className="mt-3 space-y-2">
        {ETAPES_CLIENT.map((etape, i) => {
          const passee = i <= atteinte;
          const enCours = i === atteinte + 1 || (atteinte + 1 >= ETAPES_CLIENT.length && i === atteinte);
          return (
            <li key={etape.statutMin} className="flex items-start gap-3 text-sm">
              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${passee ? "bg-emerald-600 text-white" : enCours ? "border-2 border-emerald-500 bg-white text-emerald-600" : "border-2 border-zinc-200 bg-white text-zinc-300"}`}>
                {passee ? "✓" : enCours ? "⏳" : i + 1}
              </span>
              <div>
                <span className={passee ? "font-medium text-emerald-800" : enCours ? "font-medium text-emerald-700" : "text-zinc-500"}>
                  {etape.label}
                </span>
                {enCours && (
                  <span className="ml-2 text-xs text-emerald-600">(~ {etape.delai})</span>
                )}
                {passee && (
                  <span className="ml-2 text-xs text-emerald-500">✓ Fait</span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}