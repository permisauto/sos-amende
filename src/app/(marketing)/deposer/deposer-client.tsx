"use client";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { compresserImage } from "@/lib/compress-image";
import { PvSurligne } from "@/components/pv-surligne";
import { lireCategorie, typeInfractionPourCategorie } from "@/lib/doc-v2";
import type { GroupeQuestions } from "@/lib/questions";
import { QUESTIONS_CIBLEES } from "@/lib/questions";
import { bonusaQuestion } from "@/lib/moteur";
import { QuestionsSupplementaires } from "@/components/questions-supplementaires";

const NATURE_TO_TYPE: Record<string, "AMENDE" | "SUSPENSION"> = {
  AMENDE: "AMENDE",
  CONTENTIEUX: "AMENDE",
  FPS: "AMENDE",
  SUSPENSION: "SUSPENSION",
};
type NatureDoc = "AMENDE" | "CONTENTIEUX" | "FPS" | "SUSPENSION";
// Sous-nature de l'infraction (amende uniquement) : force l'affichage des
// questions spécifiques même si l'OCR ne détecte pas les mots-clés.
type NatureInfraction = "" | "stationnement" | "radar" | "travaux" | "visibilite";

type Resultat = { titreFaille: string | null; articleLoi: string | null; score: number; proposition: boolean };
type Preuves = { radar: { checked: boolean; found: boolean; expired: boolean | null; preuveUrl: string | null }; meteo: { checked: boolean; value: string | null; source: string | null }; travaux: { checked: boolean; value: boolean | null }; dureeMs: number };
type Reponse = { scoreGlobal?: number; resultats?: Resultat[]; data?: Record<string, unknown>; texte?: string; erreur?: string; preuves?: Preuves; types?: string; groupes?: GroupeQuestions[] };

export function DeposerClient({
  initialType,
  defaultNature,
}: {
  initialType: "AMENDE" | "SUSPENSION";
  defaultNature?: string | null;
}) {
  const [nature, setNature] = useState<NatureDoc>(
    (typeof defaultNature === "string" &&
    ["AMENDE", "CONTENTIEUX", "FPS", "SUSPENSION"].includes(defaultNature)
      ? defaultNature
      : initialType === "SUSPENSION"
        ? "SUSPENSION"
        : "AMENDE") as NatureDoc,
  );
  const type = NATURE_TO_TYPE[nature] ?? "AMENDE";
  const [natureInfraction, setNatureInfraction] = useState<NatureInfraction>("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [infos, setInfos] = useState({ nom: "", plaque: "", num_pv: "", date: "", montant: "", heure: "", adresse: "", lieu: "", prefecture: "", duree: "", motif: "" });
  const [loading, setLoading] = useState(false);
  const [autoFilling, setAutoFilling] = useState(false);
  const [reponse, setReponse] = useState<Reponse | null>(null);
  const [reponses, setReponses] = useState<Record<string, boolean | string>>({});
  const [scanningDebounce, setScanningDebounce] = useState(false);
  const [dragging, setDragging] = useState(false);
  // Incompatibilités : cases cochées grisent leurs opposées.
  const incompatiblesActifs = new Set<string>();
  for (const q of QUESTIONS_CIBLEES) {
    if (reponses[q.champ] === true && q.incompatibleAvec) {
      for (const c of q.incompatibleAvec) incompatiblesActifs.add(c);
    }
  }
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Re-scan automatique quand les réponses changent (debounce 800 ms).
  useEffect(() => {
    if (Object.keys(reponses).length === 0) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    const id = setTimeout(() => setScanningDebounce(true), 100);
    timerRef.current = setTimeout(async () => {
      clearTimeout(id);
      await handleScan(true);
      setScanningDebounce(false);
    }, 800);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      clearTimeout(id);
    };
  }, [reponses]);

  // Re-scan quand le type de document change dans le menu (nature modifiée)
  // ou quand la sous-nature de l'infraction change (questions spécifiques).
  useEffect(() => {
    if (file && reponse) handleScan();
  }, [nature, natureInfraction]);

  async function handleFileChange(f: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(f);
    if (f?.type.startsWith("image/")) setPreviewUrl(URL.createObjectURL(f));
    else setPreviewUrl(null);
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) {
      setReponse({ erreur: "Fichier trop volumineux (8 Mo max). Réduisez la qualité photo dans les réglages de l'appareil." });
      return;
    }
    setAutoFilling(true);
    setReponse(null);
    try {
    const compresse = await compresserImage(f).catch(() => f);
    setFile(compresse);
    const fd = new FormData();
    fd.set("type", type);
    fd.set("natureDocument", nature);
    if (natureInfraction) fd.set("natureInfraction", natureInfraction);
    fd.set("pv", compresse);
    const res = await fetch("/api/demo/analyse", { method: "POST", body: fd });
      const body = (await res.json()) as Reponse & { data?: Record<string, string> };
      if (body.data) {
        setInfos((prev) => ({
          nom: (body.data?.nom as string) || prev.nom,
          plaque: (body.data?.plaque as string) || prev.plaque,
          num_pv: (body.data?.num_pv as string) || prev.num_pv,
          date: (body.data?.date as string) || prev.date,
          montant: (body.data?.montant as string) || prev.montant,
          heure: (body.data?.heure as string) || prev.heure,
          adresse: (body.data?.adresse as string) || prev.adresse,
          lieu: (body.data?.lieu as string) || prev.lieu,
          prefecture: (body.data?.prefecture as string) || prev.prefecture,
          duree: (body.data?.duree as string) || prev.duree,
          motif: (body.data?.motif as string) || prev.motif,
        }));
      }
      if (body.scoreGlobal !== undefined || body.resultats) {
        setReponse(body);
        const cat = lireCategorie(body.data?.categorie as string | undefined);
        const typeCorrige = typeInfractionPourCategorie(cat);
        const typeFinal = typeCorrige ?? type;
        if (typeCorrige && typeCorrige !== type) setNature(typeCorrige as NatureDoc);
        if (body.data) sessionStorage.setItem("deposer_data", JSON.stringify({ type: typeFinal, data: body.data, scoreGlobal: body.scoreGlobal, resultats: body.resultats }));
      }
    } catch {}
    finally { setAutoFilling(false); }
  }

  async function handleScan(isAuto = false) {
    if (!isAuto) setLoading(true);
    else setScanningDebounce(true);
    if (!isAuto) setReponse(null);
    try {
      const fd = new FormData();
      fd.set("type", type);
      fd.set("natureDocument", nature);
      if (natureInfraction) fd.set("natureInfraction", natureInfraction);
      if (file) fd.set("pv", file);
      Object.entries(infos).forEach(([k, v]) => v && fd.set(k, v));
      for (const [cle, valeur] of Object.entries(reponses)) {
        if (typeof valeur === "boolean" && valeur) fd.set(cle, "on");
        else if (typeof valeur === "string" && valeur) fd.set(cle, valeur);
      }
      const res = await fetch("/api/demo/analyse", { method: "POST", body: fd });
      const body = (await res.json()) as Reponse;
      setReponse(body);
      if (body.data) {
        sessionStorage.setItem("deposer_data", JSON.stringify({ type, data: body.data, scoreGlobal: body.scoreGlobal, resultats: body.resultats }));
      }
    } catch {
      if (!isAuto) setReponse({ erreur: "Erreur lors du scan." });
    } finally {
      setLoading(false);
      setScanningDebounce(false);
    }
  }

  const hasResult = reponse && (reponse.scoreGlobal !== undefined || reponse.resultats);

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Type de document</span>
          <select value={nature} onChange={(e) => setNature(e.target.value as NatureDoc)} className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm">
            <option value="AMENDE">Amende (contravention)</option>
            <option value="CONTENTIEUX">Contentieux contraventionnel (4e ou 5e classe)</option>
            <option value="FPS">Forfait de post-stationnement (FPS)</option>
            <option value="SUSPENSION">Suspension de permis</option>
          </select>
          <input type="hidden" name="type" value={type} />
        </label>

        {type === "AMENDE" && (
          <label className="mt-3 flex flex-col gap-1.5">
            <span className="text-sm font-medium">Nature de l&apos;infraction</span>
            <select
              value={natureInfraction}
              onChange={(e) => setNatureInfraction(e.target.value as NatureInfraction)}
              className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm"
            >
              <option value="">Non précisé</option>
              <option value="stationnement">Stationnement</option>
              <option value="radar">Excès de vitesse (radar)</option>
              <option value="travaux">Travaux / signalisation</option>
              <option value="visibilite">Visibilité réduite</option>
            </select>
          </label>
        )}

        <div className="mt-4">
          <p className="text-sm font-medium">Téléverser avec votre smartphone — scan auto</p>
          <p className="text-xs text-zinc-500">Cadrez bien le PV, lumière uniforme, évitez le flou. Le formulaire se pré-remplit seul.</p>
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") inputRef.current?.click(); }}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); handleFileChange(e.dataTransfer.files[0] ?? null); }}
            className={`mt-3 flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition ${autoFilling ? "border-emerald-400 bg-emerald-50" : dragging ? "border-emerald-500 bg-emerald-50" : "border-zinc-300 bg-zinc-50 hover:border-emerald-400"}`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/*,application/pdf"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
            />
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Aperçu PV" className="max-h-48 rounded-xl object-contain shadow" />
            ) : (
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-2xl text-white" aria-hidden>📷</span>
            )}
            {file ? (
              <>
                <p className="text-sm font-medium text-zinc-800">{file.name} — {(file.size / 1024).toFixed(0)} Ko</p>
                <button type="button" onClick={(e) => { e.stopPropagation(); handleFileChange(null); }} className="text-xs font-medium text-emerald-700 hover:underline">Changer de photo</button>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-zinc-700">Appuyez pour scanner avec votre smartphone</p>
                <p className="text-xs text-zinc-500">Photo ou PDF — JPEG/PNG/WebP/PDF, 8 Mo max. La numérisation sécurisée capte les infos dès l'upload.</p>
              </>
            )}
            {autoFilling && (
              <span className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" /> Numérisation en cours — pré-remplissage…
              </span>
            )}
          </div>
        </div>

        <div className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
          La numérisation sécurisée extrait les données dès le téléversement et lance le scan. Vérifiez les champs pré-remplis ci-dessous, corrigez si besoin, puis validez.
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 sm:col-span-2"><span className="text-xs font-medium">Nom {infos.nom && <span className="text-emerald-600">✓ pré-rempli</span>}</span><input value={infos.nom} onChange={(e) => setInfos({ ...infos, nom: e.target.value })} placeholder="Prénom NOM" className={`rounded-xl border px-3 py-2 text-sm ${infos.nom ? "border-emerald-300 bg-emerald-50" : "border-zinc-300"}`} /></label>
          <label className="flex flex-col gap-1 sm:col-span-2"><span className="text-xs font-medium">Adresse {type === "SUSPENSION" ? "(titulaire / préfecture)" : "(titulaire)"} — vérifiable {infos.adresse && <span className="text-emerald-600">✓ pré-rempli</span>}</span><input value={infos.adresse} onChange={(e) => setInfos({ ...infos, adresse: e.target.value })} placeholder="12 rue de Paris, 75001 Paris" className={`rounded-xl border px-3 py-2 text-sm ${infos.adresse ? "border-emerald-300 bg-emerald-50" : "border-zinc-300"}`} /></label>
          <label className="flex flex-col gap-1"><span className="text-xs font-medium">Lieu {type === "SUSPENSION" ? "de la rétention" : "de l'infraction"} {infos.lieu && <span className="text-emerald-600">✓ pré-rempli</span>}</span><input value={infos.lieu} onChange={(e) => setInfos({ ...infos, lieu: e.target.value })} placeholder={type === "SUSPENSION" ? "Route, préfecture" : "Avenue, ville"} className={`rounded-xl border px-3 py-2 text-sm ${infos.lieu ? "border-emerald-300 bg-emerald-50" : "border-zinc-300"}`} /></label>
          <label className="flex flex-col gap-1"><span className="text-xs font-medium">Plaque {type === "SUSPENSION" ? "(si mentionnée)" : ""} {infos.plaque && <span className="text-emerald-600">✓ pré-rempli</span>}</span><input value={infos.plaque} onChange={(e) => setInfos({ ...infos, plaque: e.target.value })} placeholder="AB-123-CD" className={`rounded-xl border px-3 py-2 text-sm ${infos.plaque ? "border-emerald-300 bg-emerald-50" : "border-zinc-300"}`} /></label>
          <label className="flex flex-col gap-1"><span className="text-xs font-medium">N° PV / décision {infos.num_pv && <span className="text-emerald-600">✓ pré-rempli</span>}</span><input value={infos.num_pv} onChange={(e) => setInfos({ ...infos, num_pv: e.target.value })} className={`rounded-xl border px-3 py-2 text-sm ${infos.num_pv ? "border-emerald-300 bg-emerald-50" : "border-zinc-300"}`} /></label>
          <label className="flex flex-col gap-1"><span className="text-xs font-medium">Date {infos.date && <span className="text-emerald-600">✓ pré-rempli</span>}</span><input type="date" value={infos.date} onChange={(e) => setInfos({ ...infos, date: e.target.value })} className={`rounded-xl border px-3 py-2 text-sm ${infos.date ? "border-emerald-300 bg-emerald-50" : "border-zinc-300"}`} /></label>
          {type === "AMENDE" ? (
            <label className="flex flex-col gap-1"><span className="text-xs font-medium">Montant / Heure {infos.montant && <span className="text-emerald-600">✓ pré-rempli</span>}</span><input value={infos.montant} onChange={(e) => setInfos({ ...infos, montant: e.target.value })} placeholder="135 € ou 14h32" className={`rounded-xl border px-3 py-2 text-sm ${infos.montant ? "border-emerald-300 bg-emerald-50" : "border-zinc-300"}`} /></label>
          ) : (
            <>
              <label className="flex flex-col gap-1"><span className="text-xs font-medium">Préfecture {infos.prefecture && <span className="text-emerald-600">✓ pré-rempli</span>}</span><input value={infos.prefecture} onChange={(e) => setInfos({ ...infos, prefecture: e.target.value })} placeholder="Préfecture de…" className={`rounded-xl border px-3 py-2 text-sm ${infos.prefecture ? "border-emerald-300 bg-emerald-50" : "border-zinc-300"}`} /></label>
              <label className="flex flex-col gap-1"><span className="text-xs font-medium">Durée / Motif {infos.duree && <span className="text-emerald-600">✓ pré-rempli</span>}</span><input value={infos.duree || infos.motif} onChange={(e) => setInfos({ ...infos, duree: e.target.value })} placeholder="6 mois, alcool" className="rounded-xl border border-zinc-300 px-3 py-2 text-sm" /></label>
            </>
          )}
        </div>

        {reponse?.texte && (
          <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Document téléversé (copiez-collez si besoin)
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">
              Les valeurs <mark className="rounded bg-emerald-200 px-0.5">en vert</mark> sont reconnues ; les libellés <mark className="rounded bg-amber-200 px-0.5">en ambre</mark> indiquent les champs à copier-coller ou compléter.
            </p>
            <pre className="mt-2 max-h-[70vh] overflow-auto whitespace-pre-wrap rounded-xl bg-white p-3 text-xs leading-relaxed text-zinc-700">
              <PvSurligne texte={reponse.texte} valeurs={(reponse.data ?? {})} />
            </pre>
          </div>
        )}

        {/* Questions + scoring côte à côte sur desktop */}
        {(reponse?.groupes && reponse.groupes.length > 0) || hasResult ? (
          <div className="mt-4 grid gap-4 lg:grid-cols-2 lg:items-start">
            {reponse?.groupes && reponse.groupes.length > 0 && (
              <div className="rounded-2xl border border-zinc-200 p-4">
                <p className="text-sm font-semibold text-zinc-700">
                  Questions sur votre situation
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Les groupes affichés dépendent du document téléversé. Aucune case cochée ne fabrique un motif de contestation automatique.
                </p>
                <div className="mt-3">
                  <QuestionsSupplementaires
                    groupes={reponse.groupes}
                    prefill={reponses}
                    onToggle={(cle, valeur) =>
                      setReponses((prev) => ({ ...prev, [cle]: valeur }))
                    }
                    incompatibles={incompatiblesActifs}
                    bonus={bonusaQuestion}
                  />
                </div>
                {scanningDebounce && (
                  <p className="mt-2 text-center text-xs text-zinc-400">
                    <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-emerald-400 border-t-emerald-600 mr-1" />
                    Mise à jour du score…
                  </p>
                )}{!scanningDebounce && reponse && (
                  <p className="mt-2 text-center text-xs text-zinc-400">
                    Mise à jour automatique
                  </p>
                )}
              </div>
            )}
            {hasResult && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <h3 className="flex items-center gap-2 font-semibold text-emerald-900 text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-xs text-white">✓</span>
                  Scoring vérifié
                </h3>
                {typeof reponse?.scoreGlobal === "number" && (
                  <>
                    <p className="mt-2 text-3xl font-bold text-emerald-700">{reponse.scoreGlobal}%</p>
                    <p className="text-xs font-semibold text-emerald-800">Indice de corroboration des motifs</p>
                    <p className="mt-1 text-[11px] text-emerald-700">Ce score reflète la concordance avec les motifs juridiques connus, sans garantie de résultat. Un juriste examine chaque dossier.</p>
                  </>
                )}
                {reponse?.resultats && reponse.resultats.length > 0 ? (
                  <ul className="mt-2 space-y-1">
                    {reponse.resultats.map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs">
                        <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${r.score >= 50 ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}`}>✓</span>
                        <span><span className="font-medium">{r.titreFaille}</span> <span className="text-zinc-500">({r.articleLoi})</span> — <span className="font-bold">{r.score}%</span>{r.proposition && <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px]">proposition</span>}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  reponse?.resultats ? <p className="mt-2 text-xs text-zinc-600">Aucune faille auto détectée — relecture juriste prévue.</p> : null
                )}
                <p className="mt-2 text-[11px] text-zinc-500">{reponse?.preuves?.dureeMs ? `Scan ${reponse?.preuves?.dureeMs}ms.` : ""}</p>
              </div>
            )}
          </div>
        ) : null}

        {!hasResult && (
          <button onClick={() => handleScan()} disabled={loading || autoFilling} className="mt-6 w-full rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
            {loading ? "Numérisation en cours…" : autoFilling ? "Numérisation en cours…" : "Lancer l'analyse"}
          </button>
        )}
        {hasResult && (
          <>
            {reponse.resultats && reponse.resultats.length > 0 && (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
                <p className="text-sm font-bold uppercase tracking-wide text-emerald-900">
                  Conclusion de l&apos;analyse
                </p>
                <p className="mt-2 text-xs font-medium text-zinc-700">
                  {reponse.resultats.length} motif{reponse.resultats.length > 1 ? "s" : ""} juridique{reponse.resultats.length > 1 ? "s" : ""} détecté{reponse.resultats.length > 1 ? "s" : ""} ({reponse.scoreGlobal}% de corroboration). Votre lettre sera relue par un juriste avant envoi.
                </p>
              </div>
            )}
            <Link
              href={`/paiement?type=${type}&nature=${nature}`}
              onClick={() => {
                try {
                  sessionStorage.setItem("deposer_infos", JSON.stringify(infos));
                  sessionStorage.setItem("deposer_reponses", JSON.stringify(reponses));
                  sessionStorage.setItem("deposer_type", type);
                } catch { /* silencieux */ }
              }}
              className="mt-4 inline-block w-full rounded-full bg-zinc-900 px-6 py-3 text-center font-semibold text-white hover:bg-black"
            >
              Continuer vers le paiement
            </Link>
          </>
        )}
        <p className="mt-2 text-center text-xs text-zinc-500">
          {hasResult
            ? "Vous y renseignerez nom, prénom, email, téléphone et choisirez virement ou carte."
            : "Le scan se lance automatiquement à l'upload. Aucun email demandé — analyse gratuite."}
        </p>
      </div>
      {reponse?.erreur && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{reponse.erreur}</p>}
    </div>
  );
}