"use client";

import { useActionState, useEffect, useState } from "react";
import { payerParVirement, payerParCarte } from "./actions";
import { PreuveVirementUpload } from "@/components/preuve-virement-upload";
import {
  libelleMontantDossier,
  libelleMontantCentimesDossier,
  prixOffre,
  PRIX_OPTION_LRAR,
  type Offre,
} from "@/lib/tarifs";
import { RIB } from "@/lib/rib";
import { TEXTE_RENONCIATION_RETRACTATION } from "@/lib/consentements";
import { tarifLienDisponible, offreLienDisponible } from "@/lib/stripe-lien";

export function PaiementForm({
  dossierId,
  type,
  voie,
  offreFps,
  defaultEmail,
  defaultName,
  defaultTelephone,
  recommandation,
  raisonOrientation,
}: {
  dossierId: string;
  type: "AMENDE" | "SUSPENSION";
  voie?: string | null;
  /** FPS : offre imposée par l'étape (RAPO ou CCSP) — pas de sélecteur. */
  offreFps?: "FPS_RAPO" | "FPS_CCSP";
  defaultEmail: string;
  defaultName: string;
  defaultTelephone?: string;
  recommandation?: string;
  raisonOrientation?: string;
}) {
  const [virementState, virementAction, virementPending] = useActionState(payerParVirement, undefined);
  const [carteState, carteAction, cartePending] = useActionState(payerParCarte, undefined);

  useEffect(() => {
    if (carteState?.url) {
      // Redirection vers la page hébergée par Stripe (aucune donnée de carte
      // ne transite par notre site). Le webhook marquera le dossier payé.
      window.location.assign(carteState.url);
    }
  }, [carteState?.url]);

  const [nom, setNom] = useState(defaultName.split(" ").slice(1).join(" ") || "");
  const [prenom, setPrenom] = useState(defaultName.split(" ")[0] || "");
  const [email, setEmail] = useState(defaultEmail);
  const [whatsapp, setWhatsapp] = useState(defaultTelephone ?? "");
  const [optionLrar, setOptionLrar] = useState(false);
  const [renonciation, setRenonciation] = useState(false);
  const [offre, setOffre] = useState<Offre>(
    offreFps
      ? offreFps
      : type === "SUSPENSION"
        ? recommandation === "REP_SEUL"
          ? "SUSP_REP"
          : "SUSP_REP_REFERE"
        : "AMENDE",
  );

  const [virementConfirme, setVirementConfirme] = useState(false);
  const RIB_IBAN = RIB.iban;
  const RIB_BIC = RIB.bic;
  const RIB_TITULAIRE = RIB.titulaire;

  // Prix affiché : pour une suspension, l'offre choisie (REP seul vs REP+référé)
  // fixe le montant ; pour une amende, le catalogue conserve le calcul 39/149.
  const libelleMontantAffiche =
    offreFps
      ? `${prixOffre(offreFps, optionLrar)} €`
      : type === "SUSPENSION"
        ? `${prixOffre(offre, optionLrar)} €`
        : libelleMontantDossier(type, voie, optionLrar);

  const libelleMontantCentimesAffiche =
    offreFps
      ? `${prixOffre(offreFps, optionLrar).toFixed(2).replace(".", ",")} €`
      : type === "SUSPENSION"
        ? `${prixOffre(offre, optionLrar).toFixed(2).replace(".", ",")} €`
        : libelleMontantCentimesDossier(type, voie, optionLrar);

  if (virementState?.ok) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
        <h3 className="font-semibold text-emerald-900">Demande de virement enregistrée — voici le RIB à utiliser</h3>
        <p className="mt-2 text-sm text-emerald-800">
          Merci {prenom} — votre demande pour {libelleMontantAffiche} (réf. {dossierId.slice(0, 8).toUpperCase()}) est enregistrée. Copiez le RIB ci-dessous dans votre banque :
        </p>
        <div className="mt-4 rounded-xl bg-white p-4 text-sm border-2 border-emerald-200">
          <div className="flex items-center justify-between"><span className="font-semibold">IBAN</span><button type="button" onClick={() => navigator.clipboard.writeText(RIB_IBAN.replace(/\s/g, ""))} className="text-xs text-emerald-700 hover:underline">Copier</button></div>
          <p className="font-mono text-sm">{RIB_IBAN}</p>
          <div className="mt-2 flex items-center justify-between"><span className="font-semibold">BIC</span><button type="button" onClick={() => navigator.clipboard.writeText(RIB_BIC)} className="text-xs text-emerald-700 hover:underline">Copier</button></div>
          <p className="font-mono text-sm">{RIB_BIC}</p>
          <p className="mt-2"><span className="font-semibold">Titulaire :</span> {RIB_TITULAIRE}</p>
          <p className="mt-2"><span className="font-semibold">Montant :</span> {libelleMontantCentimesAffiche}{optionLrar ? " — option lettre recommandée incluse" : ""}</p>
          <p className="mt-2 font-mono text-sm bg-amber-50 px-2 py-1 rounded">Référence obligatoire : {dossierId.slice(0, 8).toUpperCase()} — {prenom} {nom}</p>
        </div>
        {!virementConfirme ? (
          <>
            <button type="button" onClick={() => setVirementConfirme(true)} className="mt-4 w-full rounded-full bg-zinc-900 px-6 py-3 font-semibold text-white hover:bg-black">
              J'ai effectué le virement
            </button>
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">Dès que le virement est effectué, téléversez la preuve (capture d'écran ou PDF) ci-dessous. Un juriste validera votre paiement sous 24 h ouvrées.</p>
          </>
        ) : (
          <div className="mt-4">
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">✓ Merci — virement signalé. Téléversez votre preuve de virement pour accélérer la validation.</p>
            {virementState?.paymentId ? (
              <PreuveVirementUpload paymentId={virementState.paymentId} />
            ) : (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">La preuve ne peut pas être téléversée pour le moment — envoyez-la par email à contact@recours-permis-pv.com.</p>
            )}
          </div>
        )}
        <p className="mt-3 text-xs text-emerald-700">Un juriste validera votre paiement et débloquera la lettre (sous 24h ouvrées). Vous serez notifié par email ou WhatsApp.</p>
      </div>
    );
  }

  const carteDisponible = offreFps
    ? offreLienDisponible(offreFps, optionLrar)
    : tarifLienDisponible(type, voie, optionLrar);

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h3 className="font-semibold">Vos coordonnées</h3>
        <p className="mt-1 text-xs text-zinc-500">Requises pour la facture et le suivi de votre dossier.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Prénom *</span>
            <input value={prenom} onChange={(e) => setPrenom(e.target.value)} required className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Nom *</span>
            <input value={nom} onChange={(e) => setNom(e.target.value)} required className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Email *</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Téléphone (joignable par WhatsApp) *</span>
            <input type="tel" placeholder="+33 6 12 34 56 78" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} required className="rounded-xl border border-zinc-300 px-3 py-2.5 text-sm" />
          </label>
        </div>
      </div>

      {type === "SUSPENSION" ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6">
          <h3 className="font-semibold">Votre formule</h3>
          {recommandation && recommandation !== "AVOCAT" && recommandation !== "AUCUNE_RECOMMANDATION" && (
            <p className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              Formule proposée :{" "}
              <strong>{recommandation === "REP_SEUL" ? "Recours en annulation" : "Recours en annulation + référé urgence"}</strong>
              {raisonOrientation ? <span className="block text-xs text-emerald-700">{raisonOrientation}</span> : null}
            </p>
          )}
          <div className="mt-3 flex flex-col gap-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-3">
              <input type="radio" name="offre" value="SUSP_REP" checked={offre === "SUSP_REP"} onChange={() => setOffre("SUSP_REP")} className="mt-0.5 h-4 w-4" />
              <span className="text-sm">
                <span className="font-semibold">Recours en annulation (REP seul)</span>
                <span className="block text-xs text-zinc-600">149 € — recours pour excès de pouvoir devant le tribunal administratif.</span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-3">
              <input type="radio" name="offre" value="SUSP_REP_REFERE" checked={offre === "SUSP_REP_REFERE"} onChange={() => setOffre("SUSP_REP_REFERE")} className="mt-0.5 h-4 w-4" />
              <span className="text-sm">
                <span className="font-semibold">Recours en annulation + référé urgence</span>
                <span className="block text-xs text-zinc-600">199 € — REP + référé-suspension (art. L. 521-1 CJA) : urgence et doute sérieux.</span>
              </span>
            </label>
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h3 className="font-semibold">Options et consentement</h3>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
          <input type="checkbox" checked={optionLrar} onChange={(e) => setOptionLrar(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-emerald-600" />
          <span className="text-sm">
            <span className="font-semibold text-emerald-800">Option « lettre recommandée » (+{PRIX_OPTION_LRAR} €)</span>
            <span className="mt-0.5 block text-xs text-emerald-700">Recours Permis PV envoie votre contestation en recommandé avec accusé de réception. Sans cette option, l'envoi se fait en ligne sur le portail officiel.</span>
          </span>
        </label>
        <p className="mt-4 text-2xl font-bold">{libelleMontantAffiche}</p>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-amber-50/60 p-3">
          <input type="checkbox" checked={renonciation} onChange={(e) => setRenonciation(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-amber-600" />
          <span className="text-sm text-amber-900">
            <span className="font-semibold">Renonciation au droit de rétractation (obligatoire)</span>
            <span className="mt-0.5 block text-xs text-amber-800">{TEXTE_RENONCIATION_RETRACTATION}</span>
          </span>
        </label>
      </div>

      {carteDisponible ? (
        <div className="rounded-2xl border-2 border-emerald-600 bg-white p-6">
          <h4 className="font-semibold text-emerald-700">Payer par carte bancaire (immédiat)</h4>
          <p className="mt-1 text-sm text-zinc-600">
            Paiement sécurisé hébergé par Stripe — votre lettre est débloquée dès
            confirmation (aucune donnée de carte n&apos;est traitée par Recours Permis PV).
          </p>
          <form action={carteAction} className="mt-4">
            <input type="hidden" name="dossierId" value={dossierId} />
            <input type="hidden" name="offre" value={offre} />
            <input type="hidden" name="optionLrar" value={optionLrar ? "1" : "0"} />
            <input type="hidden" name="renonciationRetractation" value={renonciation ? "1" : "0"} />
            <button
              type="submit"
              disabled={cartePending || !renonciation}
              className="w-full rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {cartePending ? "Redirection vers le paiement sécurisé…" : `Payer ${libelleMontantAffiche} par carte`}
            </button>
          </form>
          {carteState?.error && <p className="mt-2 text-xs text-red-600">{carteState.error}</p>}
          {!renonciation && (
            <p className="mt-2 text-center text-xs text-zinc-400">Cochez la renonciation au droit de rétractation ci-dessus pour payer par carte.</p>
          )}
          <p className="mt-3 text-center text-xs text-zinc-400">Vous pouvez aussi régler par virement bancaire ci-dessous.</p>
        </div>
      ) : null}

      <div className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h4 className="font-semibold">Payer par virement bancaire</h4>
        <p className="mt-1 text-sm text-zinc-600">Copiez le RIB ci-dessous dans votre banque. Montant à virer : {libelleMontantAffiche}.</p>
        {RIB.placeholder && (
          <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            RIB provisoire de démonstration — à remplacer par les coordonnées bancaires définitives avant mise en production.
          </p>
        )}
        <div className="mt-3 rounded-xl bg-zinc-50 p-3 text-sm border border-emerald-200">
          <div className="flex items-center justify-between"><span className="font-semibold">IBAN</span><button type="button" onClick={() => navigator.clipboard.writeText(RIB_IBAN.replace(/\s/g, ""))} className="text-xs text-emerald-700 hover:underline">Copier</button></div>
          <p className="font-mono">{RIB_IBAN}</p>
          <p className="mt-1 flex items-center gap-2"><span className="font-semibold">BIC</span> {RIB_BIC} <button type="button" onClick={() => navigator.clipboard.writeText(RIB_BIC)} className="text-xs text-emerald-700 hover:underline">Copier</button></p>
          <p className="mt-1"><span className="font-semibold">Titulaire :</span> {RIB_TITULAIRE}</p>
          <p className="mt-1 font-mono bg-amber-50 px-1 rounded">Référence obligatoire : {dossierId.slice(0, 8).toUpperCase()} — {prenom || "Prénom"} {nom || "Nom"}</p>
          <p className="mt-2 text-xs text-zinc-500">Dès que le virement est effectué, envoyez la référence par email <span className="font-semibold">contact@recours-permis-pv.com</span> avec capture d'écran.</p>
        </div>
        <form action={virementAction} className="mt-4">
          <input type="hidden" name="dossierId" value={dossierId} />
          <input type="hidden" name="nom" value={nom} />
          <input type="hidden" name="prenom" value={prenom} />
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="whatsapp" value={whatsapp} />
          <input type="hidden" name="offre" value={offre} />
          <input type="hidden" name="optionLrar" value={optionLrar ? "1" : "0"} />
          <input type="hidden" name="renonciationRetractation" value={renonciation ? "1" : "0"} />
          <button disabled={virementPending || !renonciation} className="w-full rounded-full bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
            {virementPending ? "Enregistrement…" : `Valider et recevoir le RIB (${libelleMontantAffiche})`}
          </button>
          {virementState?.error && <p className="mt-2 text-xs text-red-600">{virementState.error}</p>}
        </form>
        <p className="mt-3 text-center text-xs text-zinc-400">Le virement est validé par nos juristes spécialistes en droit routier sous 24 h ouvrées.</p>
      </div>
    </div>
  );
}