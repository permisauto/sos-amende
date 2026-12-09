import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/dal";
import { getStripe, getStripeConfigError } from "@/lib/stripe";
import { prixDossier, kindPaiementAmende } from "@/lib/tarifs";
import { TEXTE_RENONCIATION_RETRACTATION } from "@/lib/consentements";

/**
 * Crée une Checkout Session Stripe (page hébergée par Stripe) pour régler un
 * dossier appartenant à l'utilisateur connecté, en attente de paiement.
 *
 * Sécurité :
 * - l'appartenance et le statut `EN_ATTENTE_PAIEMENT` sont vérifiés ;
 * - le montant est recalculé côté serveur (`prixDossier`) — le navigateur ne
 *   peut pas le falsifier (seule l'option LRAR, booléenne à prix fixe, vient
 *   du client) ;
 * - aucun numéro de carte ne transite par notre serveur : on ne renvoie au
 *   client que l'URL de la page Stripe.
 */
const schema = z.object({
  dossierId: z.string().min(1),
  optionLrar: z.boolean().optional().default(false),
  renonciationRetractation: z.boolean(),
});

export async function POST(req: Request) {
  const user = await requireUser();

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Champs requis manquants." }, { status: 400 });
  }
  const { dossierId, optionLrar, renonciationRetractation } = parsed.data;

  // Garde-fou CGV Art. 7 : sans renonciation expresse au droit de rétractation
  // (exécution immédiate), la commande ne peut pas être validée.
  if (!renonciationRetractation) {
    return NextResponse.json(
      { error: "La renonciation au droit de rétractation doit être acceptée pour continuer." },
      { status: 400 },
    );
  }

  const dossier = await prisma.dossier.findFirst({
    where: { id: dossierId, userId: user.id },
  });
  if (!dossier) {
    return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  }
  if (dossier.statut !== "EN_ATTENTE_PAIEMENT") {
    return NextResponse.json(
      { error: "Ce dossier n'est pas en attente de paiement." },
      { status: 400 },
    );
  }

  const stripe = getStripe();
  if (!stripe) {
    console.error(`Stripe config incomplète : ${getStripeConfigError()}`);
    return NextResponse.json(
      { error: "Le paiement par carte est momentanément indisponible." },
      { status: 503 },
    );
  }

  // Montant et nature de l'offre calculés côté serveur — jamais depuis le client.
  const montant = prixDossier(dossier.type, dossier.voieProcedure, optionLrar);
  const kind =
    dossier.type === "AMENDE" ? kindPaiementAmende(dossier.voieProcedure) : dossier.type;

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? new URL(req.url).origin;

  const intitule =
    kind === "CONTENTIEUX"
      ? "SOS Amende — contentieux contraventionnel"
      : dossier.type === "SUSPENSION"
        ? "SOS Amende — recours suspension & invalidation"
        : "SOS Amende — contestation d'amende";

  try {
    // Le Payment est créé AVANT la session pour porter la référence (metadata)
    // et la trace de consentement ; le webhook le basculera en PAID.
    const payment = await prisma.payment.create({
      data: {
        userId: user.id,
        dossierId: dossier.id,
        amount: montant,
        currency: "EUR",
        status: "PENDING_CARTE",
        kind,
        optionLrar,
        mode: "CARTE",
        renonciationRetractationLe: new Date(),
        renonciationRetractationTexte: TEXTE_RENONCIATION_RETRACTATION,
      },
    });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "eur",
            product_data: { name: intitule },
            unit_amount: Math.round(montant * 100),
          },
        },
      ],
      metadata: { paymentId: payment.id, dossierId: dossier.id },
      customer_email: user.email ?? undefined,
      success_url: `${baseUrl}/dashboard/paiement/${dossier.id}/succes`,
      cancel_url: `${baseUrl}/dashboard/paiement/${dossier.id}/annule`,
    });

    await prisma.payment.update({
      where: { id: payment.id },
      data: { stripeSessionId: session.id },
    });

    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("stripe checkout: création de session échouée", e);
    return NextResponse.json(
      { error: "Impossible d'initialiser le paiement par carte. Réessayez." },
      { status: 502 },
    );
  }
}