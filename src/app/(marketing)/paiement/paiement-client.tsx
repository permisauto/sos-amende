"use client";

import { useRef, useState } from "react";
import SignatureCanvas from "react-signature-canvas";
import { PreuveVirementUpload } from "@/components/preuve-virement-upload";
import {
  libelleMontant,
  libelleMontantCentimes,
  PRIX_OPTION_LRAR,
} from "@/lib/tarifs";
import { RIB } from "@/lib/rib";
import { TEXTE_RENONCIATION_RETRACTATION } from "@/lib/consentements";
import { tarifLienDisponible } from "@/lib/stripe-lien";

export function PaiementPublicClient({
  initialType,
}: {
  initialType: "AMENDE" | "SUSPENSION";
}) {
  const [type, setType] = useState<"AMENDE" | "SUSPENSION">(() => {
    try {
      const raw = sessionStorage.getItem("deposer_data");
      if (raw) {
        const parsed = JSON.parse(raw) as { type?: string };
        if (parsed.type === "SUSPENSION" || parsed.type === "AMENDE") return parsed.type;
      }
    } catch {}
    return initialType;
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

  const RIB_IBAN = RIB.iban;
  const RIB_BIC = RIB.bic;
  const RIB_TITULAIRE = RIB.titulaire;

  const carteDisponible = tarifLienDisponible(type, null, optionLrar);

  function validerChamps(): string | null {
    if (!nom || !prenom || !email || !whatsapp) {
      return "Nom, prénom, email et WhatsApp requis.";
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
        body: JSON.stringify({ type, nom, prenom, email, whatsapp, optionLrar, renonciationRetractation: true, signature }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erreur");
      setPaymentId(data.paymentId ?? null);
      setMessage(`Virement enregistré — Réf ${data.ref ?? ""}. Copiez le RIB ci-dessous et effectuez le virement.`);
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
        body: JSON.stringify({ type, nom, prenom, email, whatsapp, optionLrar, renonciationRetractation: true, signature }),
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
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1"><span className="text-sm font-medium">Prénom *</span><input value={prenom} onChange={(e) => setPrenom(e.target.value)} className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" /></label>
          <label className="flex flex-col gap-1"><span className="text-sm font-medium">Nom *</span><input value={nom} onChange={(e) => setNom(e.target.value)} className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" /></label>
          <label className="flex flex-col gap-1"><span className="text-sm font-medium">Email *</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" /></label>
          <label className="flex flex-col gap-1"><span className="text-sm font-medium">Téléphone (joignable par WhatsApp) *</span><input type="tel" placeholder="+33 6 12 34 56 78" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" /></label>
        </div>
        <label className="mt-4 flex flex-col gap-1"><span className="text-sm font-medium">Type</span>
          <select value={type} onChange={(e) => setType(e.target.value as never)} className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm">
            <option value="AMENDE">Amende — {libelleMontant("AMENDE", false)}</option>
            <option value="SUSPENSION">Suspension — {libelleMontant("SUSPENSION", false)}</option>
          </select>
        </label>
        {type === "SUSPENSION" && (
          <div className="sm:col-span-2">
            <span className="text-sm font-medium">Offre</span>
            <div className="mt-2 flex flex-col gap-2">
              <div className="rounded-xl border border-emerald-600 bg-emerald-50/60 p-3">
                <span className="text-sm">
                  <span className="font-semibold">
                    Suspension &amp; Invalidation — {libelleMontant("SUSPENSION", false)}
                  </span>
                  <span className="mt-0.5 block text-xs text-zinc-600">
                    Offre unique : requête au fond, référé-suspension (art. L. 521-1 du
                    code de justice administrative) et bordereau des pièces, prêts à
                    être déposés par vous sur Télérecours Citoyens — pour les arrêtés de suspension
                    (3F) et les invalidations du permis pour solde de points nul (48SI).
                  </span>
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {message && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}

      <fieldset className="rounded-2xl border border-zinc-200 bg-white p-4">
        <legend className="px-2 text-sm font-medium text-zinc-700">Votre signature</legend>
        <p className="text-xs text-zinc-500">
          Capturée une fois, apposée automatiquement sur chaque lettre de contestation.
        </p>
        <div className="mt-2 rounded-xl border border-zinc-300 bg-white p-2">
          <SignatureCanvas
            ref={padRef}
            onEnd={() => setSignature(padRef.current?.toDataURL("image/png") ?? null)}
            canvasProps={{ className: "h-32 w-full rounded-lg cursor-crosshair", height: 128 }}
            backgroundColor="white"
          />
        </div>
        {signature && (
          <button type="button" onClick={() => { padRef.current?.clear(); setSignature(null); }} className="mt-2 rounded-full border border-zinc-300 px-4 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50">
            Effacer ma signature
          </button>
        )}
      </fieldset>

      <div className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h3 className="font-semibold">Options et consentement</h3>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
          <input type="checkbox" checked={optionLrar} onChange={(e) => setOptionLrar(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-emerald-600" />
          <span className="text-sm">
            <span className="font-semibold text-emerald-800">Option « lettre recommandée » (+{PRIX_OPTION_LRAR} €)</span>
            <span className="mt-0.5 block text-xs text-emerald-700">SOS Amende envoie votre contestation en recommandé avec accusé de réception. Sans cette option, l'envoi se fait en ligne sur le portail officiel.</span>
          </span>
        </label>
        <p className="mt-3 text-2xl font-bold">{libelleMontant(type, optionLrar)}</p>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-amber-50/60 p-3">
          <input type="checkbox" checked={renonciation} onChange={(e) => setRenonciation(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-amber-600" />
          <span className="text-sm text-amber-900">
            <span className="font-semibold">Renonciation au droit de rétractation (obligatoire)</span>
            <span className="mt-0.5 block text-xs text-amber-800">{TEXTE_RENONCIATION_RETRACTATION}</span>
          </span>
        </label>
      </div>

      {carteDisponible && (
        <div className="rounded-2xl border-2 border-emerald-600 bg-white p-6">
          <p className="font-semibold text-emerald-700">Payer par carte bancaire (immédiat)</p>
          <p className="mt-1 text-sm text-zinc-600">
            Paiement sécurisé hébergé par Stripe — aucune donnée de carte n&apos;est
            traitée par SOS Amende.
          </p>
          <button
            type="button"
            onClick={handleCarte}
            disabled={cartePending || !renonciation}
            className="mt-4 w-full rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {cartePending ? "Redirection vers le paiement sécurisé…" : `Payer ${libelleMontant(type, optionLrar)} par carte`}
          </button>
          {!renonciation && (
            <p className="mt-2 text-center text-xs text-zinc-400">Cochez la renonciation au droit de rétractation ci-dessus pour payer par carte.</p>
          )}
          <p className="mt-3 text-center text-xs text-zinc-400">Vous pouvez aussi régler par virement bancaire ci-dessous.</p>
        </div>
      )}

      <div className="rounded-2xl border border-zinc-200 bg-white p-6">
        <p className="font-semibold">Payer par virement bancaire</p>
        <p className="mt-1 text-sm text-zinc-600">Copiez le RIB ci-dessous dans votre banque — virement unique.</p>
        {RIB.placeholder && (
          <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            RIB provisoire de démonstration — à remplacer par les coordonnées bancaires définitives avant mise en production.
          </p>
        )}
        <div className="mt-3 rounded-xl bg-zinc-50 p-3 text-sm">
          <div className="flex items-center justify-between"><span className="font-semibold">IBAN</span><button type="button" onClick={() => navigator.clipboard.writeText(RIB_IBAN.replace(/\s/g, ""))} className="text-xs text-emerald-700 hover:underline">Copier</button></div>
          <p className="font-mono">{RIB_IBAN}</p>
          <p className="mt-1 flex items-center gap-2"><span className="font-semibold">BIC</span> {RIB_BIC} <button type="button" onClick={() => navigator.clipboard.writeText(RIB_BIC)} className="text-xs text-emerald-700 hover:underline">Copier</button></p>
          <p className="mt-1"><span className="font-semibold">Titulaire :</span> {RIB_TITULAIRE}</p>
          <p className="mt-2 font-mono bg-amber-50 px-2 py-1 rounded text-xs">Référence : {prenom || "Prénom"} {nom || "Nom"} — {email || "email"}</p>
          <p className="mt-1 text-xs text-zinc-500">Montant : {libelleMontantCentimes(type, optionLrar)}{optionLrar ? " — option lettre recommandée incluse" : ""}{type === "SUSPENSION" ? " — offre Suspension & Invalidation (pack REP + référé inclus)" : ""}</p>
        </div>
        <button onClick={handleVirement} disabled={pending || !renonciation} className="mt-4 w-full rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
          {pending ? "Enregistrement…" : `Valider et recevoir le RIB (${libelleMontant(type, optionLrar)})`}
        </button>
        {!renonciation && (
          <p className="mt-2 text-center text-xs text-zinc-400">Cochez la renonciation au droit de rétractation ci-dessus pour continuer.</p>
        )}
        {message && !virementDone && (
          <button type="button" onClick={() => setVirementDone(true)} className="mt-3 w-full rounded-full bg-zinc-900 px-6 py-3 font-semibold text-white hover:bg-black">
            J'ai effectué le virement
          </button>
        )}
        {virementDone && (
          <>
            <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">✓ Merci — virement signalé. Téléversez ci-dessous la preuve de votre virement. Dès réception, un juriste validera et débloquera votre dossier. Vous serez notifié par email.</p>
            {paymentId ? (
              <PreuveVirementUpload paymentId={paymentId} />
            ) : (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">Preuve non disponible : retrouvez-la dans votre espace dès votre première connexion.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}