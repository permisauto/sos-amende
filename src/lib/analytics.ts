"use client";

/**
 * Chargement de Google Analytics 4, uniquement après consentement « mesure ».
 * L'identifiant est lu dans NEXT_PUBLIC_GA_MEASUREMENT_ID (public). Tant que la
 * variable est vide, aucun script ne se charge.
 *
 * Google Consent Mode v2 : on signale l'état du consentement à Google avant de
 * charger gtag, pour que les balises respectent le choix de l'utilisateur.
 */

import { consentementMesure, consentementPublicite } from "./consentement";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

let charge = false;

function injecterScript(src: string): void {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

/** Signale l'état du consentement à Google (Consent Mode v2). */
function signalerConsentement(): void {
  window.dataLayer = window.dataLayer || [];
  function gtag(...args: unknown[]) {
    window.dataLayer!.push(args);
  }
  window.gtag = gtag;
  gtag("consent", "default", {
    ad_storage: consentementPublicite() ? "granted" : "denied",
    analytics_storage: consentementMesure() ? "granted" : "denied",
    ad_user_data: consentementPublicite() ? "granted" : "denied",
    ad_personalization: consentementPublicite() ? "granted" : "denied",
  });
}

/** Charge GA4 si le consentement « mesure » est donné et l'ID renseigné. */
export function chargerAnalytics(): void {
  if (charge || !GA_ID) return;
  if (!consentementMesure()) return;
  charge = true;

  signalerConsentement();
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer!.push(args);
  };
  window.gtag("js", new Date());
  window.gtag("config", GA_ID, { anonymize_ip: true });

  injecterScript(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);
}

/** Événement de mesure (aucune donnée sensible : pas de nom, plaque, n° permis). */
export function suivreEvenement(
  nom: string,
  params?: Record<string, string | number | boolean>,
): void {
  if (!GA_ID || !consentementMesure()) return;
  if (typeof window.gtag !== "function") return;
  window.gtag("event", nom, params ?? {});
}

/**
 * Conversion « paiement confirmé » — côté client, sans secret ni appel serveur.
 * Dédupliquée par identifiant de paiement (sessionStorage) : un paiement validé
 * = une conversion, quel que soit le nombre de rechargements/onglets.
 */
export function suivrePaiementConfirme(
  paymentId: string,
  montant: number,
): void {
  if (!consentementMesure()) return;
  if (typeof window === "undefined") return;
  if (!Number.isFinite(montant) || montant <= 0) return;
  const cle = `rppv-conv-${paymentId}`;
  try {
    if (window.sessionStorage.getItem(cle)) return;
    window.sessionStorage.setItem(cle, "1");
  } catch {
    // stockage indisponible : on n'émet qu'une seule fois ce tour-ci.
  }
  suivreEvenement("purchase", { value: montant, currency: "EUR" });
}