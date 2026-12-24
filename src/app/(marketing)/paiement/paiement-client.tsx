"use client";

import { useRef, useState } from "react";
import SignatureCanvas from "react-signature-canvas";
import { PreuveVirementUpload } from "@/components/preuve-virement-upload";
import {
  offreDepuisNature,
  prixOffre,
  PRIX_OPTION_LRAR,
} from "@/lib/tarifs";
import { RIB } from "@/lib/rib";
import { TEXTE_RENONCIATION_RETRACTATION } from "@/lib/consentements";
import { tarifLienDisponible } from "@/lib/stripe-lien";

export function PaiementPublicClient({
  initialType,
  initialNature,
}: {
  initialType: "AMENDE" | "SUSPENSION";
  initialNature?: string | null;
}) {
  const [type, _setType] = useState<"AMENDE" | "SUSPENSION">(() => {
    try {
      const raw = sessionStorage.getItem("deposer_data");
      if (raw) {
        const parsed = JSON.parse(raw) as { type?: string };
        if (parsed.type === "SUSPENSION" || parsed.type === "AMENDE") return parsed.type;
      }
    } catch {}
    return initialType;
  });
  // Nature du document (AMENDE | CONTENTIEUX | FPS | SUSPENSION) : source de
  // vérité du prix public (un contentieux 149 € et un FPS 29 € sont des amendes).
  const [nature, _setNature] = useState<string>(() => {
    if (initialNature) return initialNature;
    try {
      const raw = sessionStorage.getItem("deposer_data");
      if (raw) {
        const parsed = JSON.parse(raw) as { nature?: string };
        if (parsed.nature) return parsed.nature;
      }
    } catch {}
    return type === "SUSPENSION" ? "SUSPENSION" : "AMENDE";
  });
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [optionLrar, setOptionLrar] = useState(false);
  const [renonciation, setRenonciation] = useState(false);
  const [pending, setPending] = useState(false);
  const [cartePending, setCartePending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [virementDone, setVirementDone] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const padRef = useRef<SignatureCanvas>(null);

  // Champs scannés/corrigés sur `/deposer` (sessionStorage) : transmis au
  // paiement pour créer le dossier (B5) — le client retrouve un dossier déjà
  // pré-rempli, il ne re-téléverse le PV que dans son espace.
  const [scan] = useState<Record<string, string> | null>(() => {
    try {
      const raw = sessionStorage.getItem("deposer_infos");
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const champs: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string" && v.trim()) champs[k] = v.trim();
      }
      return Object.keys(champs).length > 0 ? champs : null;
    } catch {
      return null;
    }
  });

  const RIB_IBAN = RIB.iban;
  const RIB_BIC = RIB.bic;
  const RIB_TITULAIRE = RIB.titulaire;
  const offre = offreDepuisNature(nature);
  const carteDisponible = tarifLienDisponible(type, null, optionLrar);
  const total = `${prixOffre(offre, optionLrar)} €`;
  const totalCentimes = `${prixOffre(offre, optionLrar).toFixed(2).replace(".", ",")} €`;
  const typeBadge = type === "SUSPENSION" ? "Suspension de permis" : "Amende / Stationnement";

  function validerChamps(): string | null {
    if (!nom || !prenom || !email || !whatsapp) {
      return "Nom, prénom, email et téléphone requis.";
    }
    if (!renonciation) {
      return "Vous devez accepter la renonciation au droit de rétractation pour continuer.";
    }
    return null;
  }

  async function handleVirement() {
    const erreur = validerChamps();
    if (erreur) return setMessage(erreur);
    setPending(true);
    setMessage(null);
    try {
      const res = await fetch("/api/paiement/virement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          nature,
          nom,
          prenom,
          email,
          whatsapp,
          optionLrar,
          renonciationRetractation: true,
          signature,
          ...(scan ? { scan } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erreur");
      setPaymentId(data.paymentId ?? null);
      setMessage("Virement enregistré. Copiez le RIB ci-dessous et effectuez le virement.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erreur");
    } finally {
      setPending(false);
    }
  }

  async function handleCarte() {
    const erreur = validerChamps();
    if (erreur) return setMessage(erreur);
    setCartePending(true);
    setMessage(null);
    try {
      const res = await fetch("/api/paiement/stripe/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          nature,
          nom,
          prenom,
          email,
          whatsapp,
          optionLrar,
          renonciationRetractation: true,
          signature,
          ...(scan ? { scan } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erreur");
      if (typeof data.url === "string" && data.url.startsWith("https://")) {
        window.location.assign(data.url);
        return;
      }
      throw new Error("Réponse inattendue du serveur de paiement.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Erreur");
      setCartePending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Bloc coordonnées + options + total */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600">{typeBadge}</span>
          <p className="text-xl font-bold">{total}</p>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Prénom *" className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" />
          <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom *" className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email *" className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" />
          <input type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="Téléphone WhatsApp *" className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={optionLrar} onChange={(e) => setOptionLrar(e.target.checked)} className="h-4 w-4 rounded border-zinc-300 text-emerald-600" />
            <span>Lettre recommandée (+{PRIX_OPTION_LRAR}&thinsp;€)</span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-amber-50/60 p-3">
            <input type="checkbox" checked={renonciation} onChange={(e) => setRenonciation(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-amber-600" />
            <span className="text-sm text-amber-900">
              <span className="font-semibold">Renonciation au droit de rétractation (obligatoire)</span>
              <span className="mt-0.5 block text-xs text-amber-800">{TEXTE_RENONCIATION_RETRACTATION}</span>
            </span>
          </label>
        </div>
        {!renonciation && (
          <p className="mt-1 text-xs text-zinc-400">Cochez la renonciation pour pouvoir payer.</p>
        )}
      </div>

      {/* Signature (dépliable) */}
      <details className="group rounded-2xl border border-zinc-200 bg-white">
        <summary className="flex cursor-pointer items-center gap-2 px-5 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50">
          <span className="text-zinc-400 transition-transform duration-150 group-open:rotate-90" aria-hidden>▶</span>
          Votre signature (facultatif)
          {signature && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] text-emerald-700">signée</span>}
        </summary>
        <div className="px-5 pb-4">
          <p className="text-xs text-zinc-500">Capturée une fois, apposée sur chaque lettre.</p>
          <div className="mt-2 rounded-xl border border-zinc-300 bg-white p-2">
            <SignatureCanvas
              ref={padRef}
              onEnd={() => setSignature(padRef.current?.toDataURL("image/png") ?? null)}
              canvasProps={{ className: "h-32 w-full rounded-lg cursor-crosshair", height: 128 }}
              backgroundColor="white"
            />
          </div>
          {signature && (
            <button type="button" onClick={() => { padRef.current?.clear(); setSignature(null); }} className="mt-2 rounded-full border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
              Effacer
            </button>
          )}
        </div>
      </details>

      {message && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{message}</p>}

      {/* Carte + Virement côte à côte */}
      <div className="grid gap-4 lg:grid-cols-2">
        {carteDisponible ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-5">
            <p className="font-semibold text-emerald-800">Payer par carte bancaire</p>
            <p className="mt-1 text-xs text-zinc-600">Paiement sécurisé Stripe — immédiat.</p>
            <button
              type="button"
              onClick={handleCarte}
              disabled={cartePending || !renonciation}
              className="mt-3 w-full rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {cartePending ? "Redirection…" : `Payer ${total} par carte`}
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
            <p className="font-semibold text-zinc-600">Payer par carte bancaire</p>
            <p className="mt-1 text-xs text-zinc-500">Paiement par carte momentanément indisponible.</p>
          </div>
        )}

        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <p className="font-semibold">Payer par virement bancaire</p>
          <p className="mt-1 text-xs text-zinc-600">Virement validé sous 24 h ouvrées.</p>
          {RIB.placeholder && (
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-800">RIB de démonstration</p>
          )}
          <div className="mt-2 rounded-lg bg-zinc-50 p-2 text-xs">
            <div className="flex items-center justify-between"><span className="font-medium">IBAN</span><button type="button" onClick={() => navigator.clipboard.writeText(RIB_IBAN.replace(/\s/g, ""))} className="text-emerald-700 hover:underline">Copier</button></div>
            <p className="font-mono text-[11px]">{RIB_IBAN}</p>
            <p className="mt-1"><span className="font-medium">BIC</span> {RIB_BIC}</p>
            <p className="mt-0.5"><span className="font-medium">Titulaire :</span> {RIB_TITULAIRE}</p>
            <p className="mt-1 rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[11px]">Réf : {prenom || "?"} {nom || "?"} — {totalCentimes}</p>
          </div>
          {!virementDone ? (
            <button onClick={handleVirement} disabled={pending || !renonciation} className="mt-3 w-full rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
              {pending ? "Enregistrement…" : `Valider et recevoir le RIB (${total})`}
            </button>
          ) : (
            <>
              <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">✓ Virement signalé. Téléversez la preuve ci-dessous.</p>
              {paymentId ? (
                <PreuveVirementUpload paymentId={paymentId} />
              ) : (
                <p className="mt-2 text-xs text-amber-700">Preuve indisponible — envoyez-la par email.</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}