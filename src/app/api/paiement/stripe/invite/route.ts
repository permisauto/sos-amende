import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { storageWrite } from "@/lib/storage";
import { consommerCreneau } from "@/lib/rate-limit";
import { montantAvecOption } from "@/lib/tarifs";
import { TEXTE_RENONCIATION_RETRACTATION } from "@/lib/consentements";
import {
  construireLienPaiementTarif,
  tarifLienDisponible,
} from "@/lib/stripe-lien";

/**
 * Paiement par carte pour un INVITÉ (aucun compte, aucune session) : même flux
 * que le virement public, mais la commande sera validée automatiquement par le
 * webhook Stripe (au lieu de l'admin). Crée le compte par email (upsert, non
 * destructif), enregistre une commande `Payment` `PENDING_CARTE`, puis renvoie
 * l'URL du Payment Link avec `client_reference_id = payment.id`.
 */
const schema = z.object({
  type: z.enum(["AMENDE", "SUSPENSION"]),
  nom: z.string().min(1),
  prenom: z.string().min(1),
  email: z.string().email(),
  whatsapp: z.string().min(6),
  optionLrar: z.boolean().optional().default(false),
  renonciationRetractation: z.boolean(),
  signature: z.string().optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Champs requis manquants." }, { status: 400 });
  }
  const { type, nom, prenom, email, whatsapp, optionLrar, renonciationRetractation, signature } =
    parsed.data;

  // Garde-fou CGV Art. 7 — exécution immédiate nécessite la renonciation.
  if (renonciationRetractation !== true) {
    return NextResponse.json(
      { error: "La renonciation au droit de rétractation doit être acceptée pour continuer." },
      { status: 400 },
    );
  }

  // Lien de paiement non configuré pour ce tarif : on refuse avant de créer quoi que ce soit.
  if (!tarifLienDisponible(type, null, optionLrar)) {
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

  const montant = montantAvecOption(type, optionLrar);

  try {
    const user = await prisma.user.upsert({
      where: { email },
      // Non destructif : on ne réécrit jamais le nom/téléphone d'un compte existant.
      update: {},
      create: { email, name: `${prenom} ${nom}`, telephone: whatsapp, credits: 0 },
    });

    // Signature capturée au paiement : stockée sur le profil (réutilisée pour chaque lettre).
    if (signature?.startsWith("data:image/png;base64,")) {
      try {
        const png = Buffer.from(signature.split(",")[1], "base64");
        if (png.length > 0) {
          const url = await storageWrite(`signatures/sig-${user.id}-${Date.now()}.png`, png);
          await prisma.user.update({ where: { id: user.id }, data: { signatureUrl: url } });
        }
      } catch { /* ignore */ }
    }

    const payment = await prisma.payment.create({
      data: {
        userId: user.id,
        amount: montant,
        currency: "EUR",
        status: "PENDING_CARTE",
        kind: type,
        mode: "CARTE",
        offre: type === "SUSPENSION" ? "SUSP_REP_REFERE" : "AMENDE",
        optionLrar,
        renonciationRetractationLe: new Date(),
        renonciationRetractationTexte: TEXTE_RENONCIATION_RETRACTATION,
      },
    });

    const url = construireLienPaiementTarif(payment.id, email, type, null, optionLrar);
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