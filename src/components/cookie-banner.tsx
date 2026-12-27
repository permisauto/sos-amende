"use client";

import { useEffect, useState } from "react";
import {
  lireConsentement,
  enregistrerConsentement,
  type Consentement,
} from "@/lib/consentement";
import { chargerAnalytics } from "@/lib/analytics";
import { capturerAttribution } from "@/lib/attribution";

/**
 * Bandeau de consentement aux cookies (CNIL) — maison, sans dépendance.
 * Refuser est aussi simple qu'accepter ; choix par finalité ; mémorisation ;
 * lien pour modifier le choix.
 */
export function CookieBanner() {
  // Composant monté uniquement côté client (dynamic `ssr: false`) : la lecture
  // initiale de localStorage est donc fiable et stable — pas d'hydration.
  const [visible, setVisible] = useState<boolean>(
    () => lireConsentement() === null,
  );
  const [mesure, setMesure] = useState(false);
  const [publicite, setPublicite] = useState(false);

  useEffect(() => {
    // Consentement déjà donné : on charge le suivi si autorisé (effet externe,
    // aucun setState — la visibilité est déduite de l'état initial).
    const existant = lireConsentement();
    if (existant) {
      chargerAnalytics();
      if (existant.finalites.mesure) capturerAttribution();
    }
  }, []);

  function appliquer(statut: Consentement["statut"], finalites: Consentement["finalites"]) {
    enregistrerConsentement({
      statut,
      finalites,
      date: new Date().toISOString(),
    });
    setVisible(false);
    chargerAnalytics();
    if (finalites.mesure) capturerAttribution();
  }

  function toutAccepter() {
    appliquer("accepte", { mesure: true, publicite: true });
  }

  function toutRefuser() {
    appliquer("refuse", { mesure: false, publicite: false });
  }

  function validerChoix() {
    appliquer("partiel", { mesure, publicite });
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Consentement aux cookies"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-zinc-200 bg-white p-4 shadow-lg"
    >
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold text-zinc-900">
          Votre vie privée
        </p>
        <p className="mt-1 text-sm text-zinc-600">
          Nous utilisons des cookies pour mesurer l&apos;audience et, avec votre
          accord, pour la publicité. Vous pouvez accepter, refuser ou choisir
          par finalité. Votre choix est mémorisé et modifiable à tout moment.
        </p>

        <div className="mt-3 flex flex-col gap-2 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={mesure}
              onChange={(e) => setMesure(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-emerald-600"
            />
            Mesure d&apos;audience (Google Analytics)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={publicite}
              onChange={(e) => setPublicite(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-emerald-600"
            />
            Publicité et conversion (Google Ads)
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={toutAccepter}
            className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Tout accepter
          </button>
          <button
            type="button"
            onClick={toutRefuser}
            className="rounded-full border border-zinc-300 px-5 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            Tout refuser
          </button>
          <button
            type="button"
            onClick={validerChoix}
            className="rounded-full border border-zinc-300 px-5 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            Valider mon choix
          </button>
        </div>

        <p className="mt-2 text-xs text-zinc-500">
          Consultez notre{" "}
          <a href="/confidentialite" className="text-emerald-700 underline">
            politique de confidentialité
          </a>
          .
        </p>
      </div>
    </div>
  );
}