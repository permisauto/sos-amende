import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { consommerCreneau } from "@/lib/rate-limit";
import { offreDepuisNature, prixOffre, prixBase } from "@/lib/tarifs";
import { TEXTE_RENONCIATION_RETRACTATION } from "@/lib/consentements";
import {
  construireLienOffre,
  offreLienDisponible,
} from "@/lib/stripe-lien";

/**
 * Paiement par carte pour un INVITÉ (aucun compte, aucune session) : même flux
 * que le virement public, mais la commande sera validée automatiquement par le
 * webhook Stripe (au lieu de l'admin). Crée le compte par email (upsert, non
 * destructif), enregistre une commande `Payment` `PENDING_CARTE`, puis renvoie
 * l'URL du Payment Link avec `client_reference_id = payment.id`.
 *
 * Garde-fou : cette route est NON authentifiée — elle ne doit jamais écrire de
 * donnée sensible sur un compte existant (nom, téléphone, signature de profil).
 * La signature est capturée uniquement côté espace client authentifié.
 */
// Whitelist stricte des champs scannés transmis par `/deposer` (sessionStorage).
const scanSchema = z.object({
  nom: z.string().trim().max(120).optional(),
  plaque: z.string().trim().max(30).optional(),
  num_pv: z.string().trim().max(40).optional(),
  date: z.string().trim().max(10).optional(),
  montant: z.string().trim().max(40).optional(),
  heure: z.string().trim().max(10).optional(),
  adresse: z.string().trim().max(200).optional(),
  lieu: z.string().trim().max(200).optional(),
  prefecture: z.string().trim().max(120).optional(),
  duree: z.string().trim().max(60).optional(),
  motif: z.string().trim().max(120).optional(),
});

const schema = z.object({
  type: z.enum(["AMENDE", "SUSPENSION"]),
  nature: z.enum(["AMENDE", "CONTENTIEUX", "FPS", "SUSPENSION"]).optional(),
  nom: z.string().min(1),
  prenom: z.string().min(1),
  email: z.string().email(),
  whatsapp: z.string().min(6),
  optionLrar: z.boolean().optional().default(false),
  renonciationRetractation: z.boolean(),
  scan: scanSchema.optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Champs requis manquants." }, { status: 400 });
  }
  const { type, nature, nom, prenom, email, whatsapp, optionLrar, renonciationRetractation, scan } =
    parsed.data;

  // Garde-fou CGV Art. 7 — exécution immédiate nécessite la renonciation.
  if (renonciationRetractation !== true) {
    return NextResponse.json(
      { error: "La renonciation au droit de rétractation doit être acceptée pour continuer." },
      { status: 400 },
    );
  }

  // Offre et montant calculés CÔTÉ SERVEUR depuis la nature du document.
  const offre = offreDepuisNature(nature);
  const montant = prixOffre(offre, optionLrar);

  // Lien de paiement non configuré pour ce tarif : on refuse avant de créer quoi que ce soit.
  if (!offreLienDisponible(offre, optionLrar)) {
    return NextResponse.json(
      { error: "Le paiement par carte est momentanément indisponible pour ce tarif." },
      { status: 503 },
    );
  }

  // Route non authentifiée qui crée un compte → rate-limit par IP et par email.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "inconnue";
  const essaisIp = await consommerCreneau(`carte-invite-ip:${ip}`, 20, 15 * 60 * 1000);
  const essaisEmail = await consommerCreneau(
    `carte-invite-email:${email.toLowerCase()}`,
    3,
    15 * 60 * 1000,
  );
  if (essaisIp <= 0 || essaisEmail <= 0) {
    return NextResponse.json(
      { error: "Trop de demandes. Attendez quelques minutes avant de réessayer." },
      { status: 429 },
    );
  }

  try {
    const user = await prisma.user.upsert({
      where: { email },
      // Non destructif : on ne réécrit jamais le nom/téléphone d'un compte existant.
      update: {},
      create: { email, name: `${prenom} ${nom}`, telephone: whatsapp, credits: 0 },
    });

    // B5 — dépôt public `/deposer` : créer le dossier pré-rempli si des champs
    // scannés sont transmis (sans fichier : re-téléversement dans l'espace).
    let dossierLieId: string | null = null;
    if (scan && Object.keys(scan).length > 0) {
      const champs = Object.fromEntries(
        Object.entries(scan).filter(([, v]) => v !== undefined),
      );
      const dossier = await prisma.dossier.create({
        data: {
          userId: user.id,
          type,
          statut: "EN_ANALYSE",
          prix: prixBase(type),
          extractedData: {
            ...champs,
            natureDocument: nature ?? (type === "SUSPENSION" ? "SUSPENSION" : "AMENDE"),
            contactNom: nom,
            contactPrenom: prenom,
            contactEmail: email,
            contactWhatsapp: whatsapp,
          } as object,
        },
      });
      await prisma.dossierEvent.create({
        data: { dossierId: dossier.id, type: "CREATION" },
      });
      dossierLieId = dossier.id;
    }

    const payment = await prisma.payment.create({
      data: {
        userId: user.id,
        amount: montant,
        currency: "EUR",
        status: "PENDING_CARTE",
        kind: type,
        mode: "CARTE",
        offre,
        optionLrar,
        ...(dossierLieId ? { dossierId: dossierLieId } : {}),
        renonciationRetractationLe: new Date(),
        renonciationRetractationTexte: TEXTE_RENONCIATION_RETRACTATION,
      },
    });

    const url = construireLienOffre(payment.id, email, offre, optionLrar);
    if (!url) {
      return NextResponse.json(
        { error: "Le paiement par carte est momentanément indisponible." },
        { status: 503 },
      );
    }

    return NextResponse.json({ url });
  } catch (e) {
    console.error("stripe invite: échec de création de commande", e);
    return NextResponse.json(
      { error: "Service temporairement indisponible. Réessayez dans quelques minutes." },
      { status: 503 },
    );
  }
}