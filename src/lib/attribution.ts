/**
 * Attribution de la source du visiteur (UTM, gclid) — minimale, uniquement
 * après consentement « mesure ». Stockée en sessionStorage, puis rattachée au
 * dossier à la création du compte ou au paiement. Aucune donnée sensible.
 *
 * Les helpers de capture/lire utilisent `window` mais sont gardés
 * (`typeof window === "undefined"`) : le module est importable côté serveur
 * (parseAttribution, pur) comme côté client (capturer/lire).
 */

const CLE = "rppv-attribution";

export type Attribution = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  gclid?: string;
};

const PARAMS: Array<[keyof Attribution, string]> = [
  ["utm_source", "utm_source"],
  ["utm_medium", "utm_medium"],
  ["utm_campaign", "utm_campaign"],
  ["utm_term", "utm_term"],
  ["utm_content", "utm_content"],
  ["gclid", "gclid"],
];

/** Capture les paramètres UTM/gclid de l'URL courante (après consentement). */
export function capturerAttribution(): Attribution | null {
  if (typeof window === "undefined") return null;
  const url = new URL(window.location.href);
  const out: Attribution = {};
  for (const [cle, param] of PARAMS) {
    const v = url.searchParams.get(param);
    if (v) out[cle] = v;
  }
  if (Object.keys(out).length === 0) return null;
  try {
    window.sessionStorage.setItem(CLE, JSON.stringify(out));
  } catch {
    // stockage indisponible : on ignore.
  }
  return out;
}

/** Lit l'attribution mémorisée (pour la rattacher au dossier). */
export function lireAttribution(): Attribution | null {
  if (typeof window === "undefined") return null;
  try {
    const brut = window.sessionStorage.getItem(CLE);
    if (!brut) return null;
    return parseAttribution(brut);
  } catch {
    return null;
  }
}

/**
 * Parse l'attribution reçue côté serveur (champ caché du formulaire de dépôt).
 * Purement whitelist : seules les clés connues sont retenues, tronquées à une
 * longueur raisonnable, valeurs non-chaînes écartées. Renvoie `{}` (jamais
 * null) si rien de valide — le champ est optionnel et sans effet sur le flux.
 */
export function parseAttribution(brut: FormDataEntryValue | string | null): Attribution {
  const out: Attribution = {};
  if (typeof brut !== "string" || !brut.trim()) return out;
  let objet: unknown;
  try {
    objet = JSON.parse(brut);
  } catch {
    return out;
  }
  if (typeof objet !== "object" || objet === null) return out;
  const source = objet as Record<string, unknown>;
  for (const cle of Object.keys(source)) {
    if (!PARAMS.some(([c]) => c === cle)) continue;
    const v = source[cle];
    if (typeof v !== "string") continue;
    const valeur = v.trim().slice(0, 200);
    if (!valeur) continue;
    out[cle as keyof Attribution] = valeur;
  }
  return out;
}