"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/dal";
import { AuditLogger } from "@/lib/services/audit";
import { Resend } from "resend";
import {
  libelleOffre,
  kindPaiementAmende,
  prixOffre,
  type Offre,
} from "@/lib/tarifs";
import { RIB } from "@/lib/rib";
import { TEXTE_RENONCIATION_RETRACTATION } from "@/lib/consentements";
import {
  construireLienOffre,
  offreLienDisponible,
  type OffreLien,
} from "@/lib/stripe-lien";

export type VirementState = { ok?: boolean; error?: string; paymentId?: string } | undefined;

export type CarteState = { url?: string; error?: string } | undefined;

/**
 * Offre à vendre pour un dossier. AMENDE/CONTENTIEUX sont fixes (déduits de la
 * voie) ; SUSPENSION propose REP seul (SUSP_REP, 149 €) ou REP+référé
 * (SUSP_REP_REFERE, 199 €) — le choix du client est lu dans le formulaire,
 * borné aux deux valeurs, jamais forgé.
 */
function offrePourDossier(
  type: "AMENDE" | "SUSPENSION",
  voie: string | null | undefined,
  choixSusp: string | null,
  statutFps: string | null | undefined,
): Offre {
  if (type === "SUSPENSION") {
    return choixSusp === "SUSP_REP" ? "SUSP_REP" : "SUSP_REP_REFERE";
  }
  if (voie === "FPS") {
    return statutFps === "REFUS_OU_SILENCE" ? "FPS_CCSP" : "FPS_RAPO";
  }
  return kindPaiementAmende(voie) === "CONTENTIEUX" ? "CONTENTIEUX" : "AMENDE";
}

function offreLienPour(offre: Offre): OffreLien {
  return offre as OffreLien;
}

export async function payerParVirement(_prev: VirementState, formData: FormData): Promise<VirementState> {
  const user = await requireUser();
  const dossierId = String(formData.get("dossierId") ?? "");
  const nom = String(formData.get("nom") ?? "").trim();
  const prenom = String(formData.get("prenom") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const whatsapp = String(formData.get("whatsapp") ?? "").trim();
  const optionLrar = formData.get("optionLrar") === "1";
  const renonciationRetractation = formData.get("renonciationRetractation") === "1";
  const choixSusp = String(formData.get("offre") ?? "");

  if (!nom || !prenom || !email) return { error: "Nom, prénom et email requis." };
  if (!whatsapp) return { error: "Numéro WhatsApp requis." };
  if (!renonciationRetractation) {
    return { error: "Vous devez accepter la renonciation au droit de rétractation pour continuer." };
  }

  const dossier = await prisma.dossier.findFirst({ where: { id: dossierId, userId: user.id } });
  if (!dossier) return { error: "Dossier introuvable." };
  // Étape 2 FPS (CCSP) : le dossier a déjà été payé et traité à l'étape 1 ; il
  // n'est donc plus EN_ATTENTE_PAIEMENT mais reste payable pour ce second recours.
  const etapeCcsp =
    dossier.voieProcedure === "FPS" && dossier.statutFps === "REFUS_OU_SILENCE";
  if (dossier.statut !== "EN_ATTENTE_PAIEMENT" && !etapeCcsp) {
    return { error: "Ce dossier n'est pas en attente de paiement." };
  }

  // Offre et montant calculés CÔTÉ SERVEUR — jamais depuis le navigateur.
  const offre = offrePourDossier(
    dossier.type,
    dossier.voieProcedure,
    choixSusp,
    dossier.statutFps,
  );
  const montant = prixOffre(offre, optionLrar);
  const kind = dossier.type === "AMENDE" ? kindPaiementAmende(dossier.voieProcedure) : dossier.type;

  // Anti double-clic : un paiement en attente pour ce dossier existe déjà ?
  const dejaEnAttente = await prisma.payment.findFirst({
    where: { dossierId: dossier.id, status: "PENDING_VIREMENT" },
    select: { id: true },
  });
  if (dejaEnAttente) {
    return { error: "Un paiement est déjà en cours pour ce dossier. Vérifiez votre espace client." };
  }

  // Sauvegarde contact dans extractedData (offre figée à la commande)
  const data = (dossier.extractedData as Record<string, unknown> | null) ?? {};
  const [payment] = await prisma.$transaction([
    prisma.payment.create({
      data: {
        userId: user.id,
        dossierId: dossier.id,
        amount: montant,
        currency: "EUR",
        status: "PENDING_VIREMENT",
        kind,
        offre,
        optionLrar,
        renonciationRetractationLe: new Date(),
        renonciationRetractationTexte: TEXTE_RENONCIATION_RETRACTATION,
      },
    }),
    prisma.dossier.update({
      where: { id: dossier.id },
      data: { extractedData: { ...data, contactNom: nom, contactPrenom: prenom, contactEmail: email, contactWhatsapp: whatsapp, offre } as object },
    }),
    prisma.user.update({ where: { id: user.id }, data: { name: `${prenom} ${nom}`, telephone: whatsapp } }),
    prisma.dossierEvent.create({ data: { dossierId: dossier.id, type: "EN_ATTENTE", detail: `Virement demandé — ${prenom} ${nom} / ${whatsapp} / ${libelleOffre(offre)}${optionLrar ? " (+ LRAR)" : ""}` } }),
  ]);

  revalidatePath(`/dashboard/paiement/${dossierId}`);

  // Trace d'audit (best-effort) : paiement par virement demandé.
  await AuditLogger.logCreate(user.id, "Payment", payment.id, {
    amount: montant,
    kind,
    offre,
  });

  // Email confirmation d'inscription (défensif)
  try {
    const key = process.env.AUTH_RESEND_KEY?.replace(/^\uFEFF/, "").trim();
    if (key) {
      const resend = new Resend(key);
      const from = process.env.EMAIL_FROM ?? "Recours Permis PV <onboarding@resend.dev>";
      const libelle = `${prixOffre(offre, optionLrar)} €`;
      await resend.emails.send({
        from,
        to: email,
        subject: "Recours Permis PV — votre compte est créé, virement en attente",
        html: `<p>Bonjour ${prenom},</p><p>Votre dossier ${dossier.type} est en attente de virement ${libelle} (${libelleOffre(offre)})${optionLrar ? " (+ lettre recommandée)" : ""}.</p><p><strong>RIB :</strong> ${RIB.iban} / BIC ${RIB.bic} / Titulaire ${RIB.titulaire}</p><p><strong>Référence :</strong> ${dossier.id.slice(0, 8).toUpperCase()} — ${prenom} ${nom}</p><p>Dès que le virement est effectué, envoyez la référence + capture par email à contact@recours-permis-pv.com. Un juriste validera sous 24h.</p>`,
      }, { signal: AbortSignal.timeout(8_000) });
    }
  } catch (e) {
    console.error("virement email fail", e);
  }

  return { ok: true, paymentId: payment.id };
}

export async function payerParCarte(_prev: CarteState, formData: FormData): Promise<CarteState> {
  const user = await requireUser();
  const dossierId = String(formData.get("dossierId") ?? "");
  const optionLrar = formData.get("optionLrar") === "1";
  const renonciationRetractation = formData.get("renonciationRetractation") === "1";
  const choixSusp = String(formData.get("offre") ?? "");

  // Garde-fou CGV Art. 7.
  if (!renonciationRetractation) {
    return { error: "Vous devez accepter la renonciation au droit de rétractation pour continuer." };
  }

  const dossier = await prisma.dossier.findFirst({ where: { id: dossierId, userId: user.id } });
  if (!dossier) return { error: "Dossier introuvable." };
  const etapeCcsp =
    dossier.voieProcedure === "FPS" && dossier.statutFps === "REFUS_OU_SILENCE";
  if (dossier.statut !== "EN_ATTENTE_PAIEMENT" && !etapeCcsp) {
    return { error: "Ce dossier n'est pas en attente de paiement." };
  }

  const offre = offrePourDossier(
    dossier.type,
    dossier.voieProcedure,
    choixSusp,
    dossier.statutFps,
  );
  const montant = prixOffre(offre, optionLrar);
  const kind = dossier.type === "AMENDE" ? kindPaiementAmende(dossier.voieProcedure) : dossier.type;

  // Si le lien du tarif n'est pas configuré, on refuse AVANT de créer la commande.
  if (!offreLienDisponible(offreLienPour(offre), optionLrar)) {
    return { error: "Le paiement par carte n'est pas disponible pour ce tarif." };
  }

  const payment = await prisma.payment.create({
    data: {
      userId: user.id,
      dossierId: dossier.id,
      amount: montant,
      currency: "EUR",
      status: "PENDING_CARTE",
      kind,
      offre,
      mode: "CARTE",
      optionLrar,
      renonciationRetractationLe: new Date(),
      renonciationRetractationTexte: TEXTE_RENONCIATION_RETRACTATION,
    },
  });

  const url = construireLienOffre(
    payment.id,
    user.email,
    offreLienPour(offre),
    optionLrar,
  );
  if (!url) {
    return { error: "Le paiement par carte est momentanément indisponible." };
  }

  return { url };
}
