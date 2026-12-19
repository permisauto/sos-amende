"use client";

import type { GroupeQuestions, QuestionCiblee } from "@/lib/questions";
import { libellePreuve } from "@/lib/preuve-labels";

type BonusFn = (champ: string) => number | null;

/**
 * Rendu partagé des questions complémentaires ciblées (registre `questions.ts`).
 * Utilisé par la fiche dossier (formulaire d'analyse, soumis en natif) et la
 * page d'accueil `/deposer`. Rend les cases, radios et champs texte, avec les
 * pièces suggérées — jamais un fondement (capteur de fait uniquement).
 *
 * `prefill` sert au pré-remplissage des réponses déjà enregistrées.
 * `onChange` (optionnel) permet de piloter un état contrôlé.
 * `incompatibles` (optionnel) grise les cases incompatibles.
 * `bonus` (optionnel) affiche le poids +N de chaque question.
 */
export function QuestionsSupplementaires({
  groupes,
  prefill,
  onToggle,
  incompatibles,
  bonus,
}: {
  groupes: GroupeQuestions[];
  prefill?: Record<string, unknown>;
  onToggle?: (cle: string, valeur: boolean | string) => void;
  incompatibles?: Set<string>;
  bonus?: BonusFn;
}) {
  async function onChange(cle: string, valeur: boolean | string) {
    onToggle?.(cle, valeur);
  }

  if (!groupes.length) return null;

  return (
    <div className="rounded-2xl border border-zinc-200 p-4">
      <p className="text-sm font-semibold text-zinc-700">
        Questions sur votre situation
      </p>
      <p className="mt-0.5 text-xs text-zinc-500">
        Les groupes affichés dépendent de la nature du document scanné : ils
        apportent un contexte que le juriste vérifie. Aucune case cochée ne
        fabrique un motif de contestation automatique.
      </p>
      {groupes.map((groupe) => (
        <div key={groupe.groupe} className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {groupe.groupe}
          </p>
          <div className="mt-2 flex flex-col gap-2.5">
            {groupe.questions.map((q) => {
              const prefillQ = prefill?.[q.champ];
              const incompatible = incompatibles?.has(q.champ) ?? false;
              const bonusQ = bonus?.(q.champ) ?? null;
              return (
                <Question
                  key={q.cle}
                  q={q}
                  prefillQ={prefillQ}
                  onChange={onChange}
                  incompatible={incompatible}
                  bonusQ={bonusQ}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Question({
  q,
  prefillQ,
  onChange,
  incompatible,
  bonusQ,
}: {
  q: QuestionCiblee;
  prefillQ: unknown;
  onChange: (cle: string, valeur: boolean | string) => void;
  incompatible?: boolean;
  bonusQ?: number | null;
}) {
  return (
    <div className="group">
      {q.typeChamp === "texte" ? (
        <label className="flex flex-col gap-1.5 text-sm text-zinc-700">
          {q.libelle}
          <input
            type="text"
            name={q.cle}
            defaultValue={typeof prefillQ === "string" ? prefillQ : undefined}
            onChange={(e) => onChange(q.cle, e.target.value)}
            className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
          />
        </label>
      ) : q.typeChamp === "radio" ? (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-sm text-zinc-700">{q.libelle}</legend>
          {(q.options ?? []).map((opt) => {
            const pieces = q.preuvesOption?.[opt.valeur] ?? [];
            return (
              <div key={opt.valeur}>
                <label className="flex items-start gap-2 text-sm text-zinc-700">
                  <input
                    type="radio"
                    name={q.cle}
                    value={opt.valeur}
                    defaultChecked={prefillQ === opt.valeur}
                    onChange={() => onChange(q.cle, opt.valeur)}
                    className="mt-0.5 h-4 w-4 border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  {opt.libelle}
                </label>
                {pieces.length > 0 && (
                  <p className="ml-6 mt-1 text-xs text-amber-700">
                    Pour étayer cette situation :{" "}
                    <strong>{pieces.map((p) => libellePreuve(p)).join(", ")}</strong>{" "}
                    — à joindre après l&apos;analyse (facultatif).
                  </p>
                )}
              </div>
            );
          })}
        </fieldset>
      ) : (
        <label className={`flex items-start gap-2 text-sm ${incompatible ? "text-zinc-400" : "text-zinc-700"}`}>
          <input
            type="checkbox"
            name={q.cle}
            defaultChecked={Boolean(prefillQ)}
            disabled={incompatible}
            onChange={(e) => onChange(q.cle, e.target.checked)}
            className={`mt-0.5 h-4 w-4 rounded focus:ring-emerald-500 ${incompatible ? "border-zinc-200 text-zinc-300 cursor-not-allowed" : "border-zinc-300 text-emerald-600"}`}
          />
          {q.libelle}
          {bonusQ !== null && bonusQ !== undefined && (
            <span className="ml-1 shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
              +{bonusQ}
            </span>
          )}
          {incompatible && (
            <span className="text-[11px] text-amber-600">
              — incompatible avec une réponse cochée
            </span>
          )}
        </label>
      )}
      {q.preuveClient && (
        <p className="ml-6 mt-1 text-xs text-amber-700">
          {q.notePreuve ? (
            <>{q.notePreuve} </>
          ) : (
            <>Cette réponse appelle un document : </>
          )}
          <strong>{libellePreuve(q.preuveClient)}</strong> — vous pourrez le
          joindre juste après l&apos;analyse (facultatif).
        </p>
      )}
    </div>
  );
}