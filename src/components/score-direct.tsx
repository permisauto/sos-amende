"use client";

import { useState, useEffect, useRef } from "react";

type Props = {
  type: "AMENDE" | "SUSPENSION";
  pvTexte: string | null;
  /** Données du formulaire collectées par le parent. */
  data: Record<string, unknown> | null;
};

/**
 * Score en direct : calcule (débounce 400 ms) le score de corroboration
 * via `/api/score/direct` quand `data` change. Aucune donnée stockée.
 */
export function ScoreDirect({ type, pvTexte, data }: Props) {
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

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
      <p className="font-semibold text-emerald-800">
        Score en direct
        {loading && (
          <span className="ml-2 inline-block h-3 w-3 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
        )}
      </p>
      {score !== null && (
        <p className="mt-1 text-3xl font-bold text-emerald-700">
          {score}%
        </p>
      )}
      {nbFailles > 0 && (
        <p className="mt-1 text-xs text-emerald-600">
          {nbFailles} motif{nbFailles > 1 ? "s" : ""} détecté{nbFailles > 1 ? "s" : ""}
        </p>
      )}
      <p className="mt-1 text-[11px] text-emerald-700">
        Ce score reflète la concordance avec les motifs juridiques connus, sans garantie de résultat. Un juriste examine chaque dossier.
      </p>
    </div>
  );
}