"use client";

import { useState, useEffect, useRef } from "react";
import { tierForce, LIBELLES_TIER } from "@/lib/moteur";

export type QuestionSuggestion = {
  champ: string;
  libelle: string;
  bonus: number;
};

type Props = {
  type: "AMENDE" | "SUSPENSION";
  pvTexte: string | null;
  /** Données du formulaire collectées par le parent. */
  data: Record<string, unknown> | null;
  /** Questions à suggérer (les plus impactantes) quand le score est bas. */
  questions: QuestionSuggestion[];
};

const SEUIL_SUGGESTION = 50;

const TIER_CLS: Record<string, string> = {
  fort: "bg-emerald-100 text-emerald-800",
  moyen: "bg-amber-100 text-amber-800",
  a_verifier: "bg-orange-100 text-orange-800",
};

/**
 * Score en direct : calcule (débounce 400 ms) le score de corroboration
 * via `/api/score/direct` quand `data` change. Aucune donnée stockée.
 * Quand le score est bas, suggère les questions non cochées les plus
 * impactantes pour aider le client à compléter son dossier.
 */
export function ScoreDirect({ type, pvTexte, data, questions }: Props) {
  const [score, setScore] = useState<number | null>(null);
  const [nbFailles, setNbFailles] = useState(0);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(null);
  const aborted = useRef(false);

  useEffect(() => {
    if (!data) return;
    if (timer.current) clearTimeout(timer.current);

    timer.current = setTimeout(async () => {
      if (aborted.current) return;
      setLoading(true);
      try {
        const res = await fetch("/api/score/direct", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type, data, pvTexte }),
        });
        if (!res.ok || aborted.current) return;
        const json = await res.json();
        setScore(json.scoreGlobal);
        setNbFailles(json.resultats?.length ?? 0);
      } catch {
        // silencieux — best-effort
      } finally {
        setLoading(false);
      }
    }, 400);

    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [data, type, pvTexte]);

  useEffect(() => {
    return () => {
      aborted.current = true;
    };
  }, []);

  if (score === null && !loading) return null;

  const suggestions =
    score !== null && score < SEUIL_SUGGESTION
      ? questions
          .filter((q) => data?.[q.champ] !== true)
          .sort((a, b) => b.bonus - a.bonus)
          .slice(0, 3)
      : [];

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
      <p className="font-semibold text-emerald-800">
        Score en direct
        {loading && (
          <span className="ml-2 inline-block h-3 w-3 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
        )}
      </p>
      {score !== null && (
        <>
          <p className="mt-1 text-3xl font-bold text-emerald-700">
            {score}%
          </p>
          <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${TIER_CLS[tierForce(score)]}`}>
            {LIBELLES_TIER[tierForce(score)]}
          </span>
        </>
      )}
      {nbFailles > 0 && (
        <p className="mt-1 text-xs text-emerald-600">
          {nbFailles} motif{nbFailles > 1 ? "s" : ""} détecté{nbFailles > 1 ? "s" : ""}
        </p>
      )}
      {suggestions.length > 0 && (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-white p-3">
          <p className="text-xs font-semibold text-emerald-800">
            Ces réponses pourraient renforcer votre dossier :
          </p>
          <ul className="mt-1.5 space-y-1">
            {suggestions.map((s) => (
              <li key={s.champ} className="flex items-start gap-1.5 text-xs text-zinc-600">
                <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                  +{s.bonus}
                </span>
                {s.libelle}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-2 text-[11px] text-emerald-700">
        Ce score reflète la concordance avec les motifs juridiques connus, sans garantie de résultat. Un juriste examine chaque dossier.
      </p>
    </div>
  );
}