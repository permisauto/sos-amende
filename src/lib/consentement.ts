"use client";

/**
 * Consentement aux cookies (CNIL) — stockage local, sans dépendance.
 *
 * Finalités :
 *  - "mesure" : mesure d'audience (Google Analytics 4).
 *  - "publicite" : publicité / conversion (Google Ads).
 *
 * Aucun script de mesure ni de publicité ne se charge tant que le
 * consentement correspondant n'a pas été donné. Le choix est mémorisé dans
 * localStorage et modifiable à tout moment.
 */

const CLE = "rppv-consentement";

export type Finalites = { mesure: boolean; publicite: boolean };

export type Consentement = {
  statut: "accepte" | "refuse" | "partiel";
  finalites: Finalites;
  date: string;
};

const DEFAUT: Consentement = {
  statut: "refuse",
  finalites: { mesure: false, publicite: false },
  date: "",
};

export function lireConsentement(): Consentement | null {
  if (typeof window === "undefined") return null;
  try {
    const brut = window.localStorage.getItem(CLE);
    if (!brut) return null;
    const parsed = JSON.parse(brut) as Consentement;
    if (
      typeof parsed.statut === "string" &&
      parsed.finalites &&
      typeof parsed.finalites.mesure === "boolean" &&
      typeof parsed.finalites.publicite === "boolean"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function enregistrerConsentement(c: Consentement): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CLE, JSON.stringify(c));
  } catch {
    // stockage indisponible : on ignore (le bandeau se réaffichera).
  }
}

export function consentementMesure(): boolean {
  return lireConsentement()?.finalites.mesure === true;
}

export function consentementPublicite(): boolean {
  return lireConsentement()?.finalites.publicite === true;
}

export { DEFAUT };