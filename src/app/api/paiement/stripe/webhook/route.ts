import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe, getStripeWebhookSecret, getStripeConfigError } from "@/lib/stripe";
import { notifierPaiementCarte } from "@/lib/notifications";
import { marquerDossierPaye } from "@/lib/paiements";

export const maxDuration = 30;

/** Détecte une violation d'unicité (P2002) sans dépendre d'un export Prisma précis. */
function estViolationUnicite(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    (e as { code?: unknown }).code === "P2002"
  );
}

/** Consigne un évènement Stripe pour ne jamais le re-traiter (idempotence). */
async function consignerEvenement(id: string, type: string): Promise<void> {
  try {
    await prisma.stripeEvent.create({ data: { id, type } });
  } catch (e) {
    if (!estViolationUnicite(e)) throw e;
  }
}

function reponseOk() {
  return NextResponse.json({ ok: true });
}

/**
 * Webhook Stripe — seul point autorisé à marquer un dossier « payé » par carte.
 * Lit le corps brut (`req.text()`), vérifie la signature HMAC, puis traite
 * `checkout.session.completed` (encaissement) et `checkout.session.expired`
 * (abandon). Idempotent par id d'évènement : un rejeu est ignoré.
 */
export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = getStripeWebhookSecret();
  if (!stripe || !secret) {
    console.error(`Stripe config incomplète : ${getStripeConfigError()}`);
    return NextResponse.json(
      { error: "Paiement par carte non configuré." },
      { status: 503 },
    );
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Signature manquante." }, { status: 400 });
  }

  const corps = await req.text();

  let evenement: Stripe.Event;
  try {
    evenement = stripe.webhooks.constructEvent(corps, signature, secret);
  } catch {
    return NextResponse.json({ error: "Signature invalide." }, { status: 400 });
  }

  const session = evenement.data.object as Stripe.Checkout.Session;

  if (evenement.type === "checkout.session.completed") {
    return traiterSessionComplete(evenement.id, session);
  }
  if (evenement.type === "checkout.session.expired") {
    return traiterSessionExpiree(evenement.id, session);
  }

  // Type non géré : on consigne quand même l'évènement pour ne pas le rejouer.
  await consignerEvenement(evenement.id, evenement.type);
  return reponseOk();
}

async function traiterSessionExpiree(
  evenementId: string,
  session: Stripe.Checkout.Session,
): Promise<Response> {
  const paymentId = session.metadata?.paymentId ?? null;
  await consignerEvenement(evenementId, "checkout.session.expired");
  if (paymentId) {
    // L'abandon ne relance le dossier en virement qu'en laissant le statut
    // PENDING_CARTE inerte : on le marque ABANDONNE (plus jamais « en attente »).
    await prisma.payment
      .updateMany({
        where: { id: paymentId, status: "PENDING_CARTE" },
        data: { status: "ABANDONNE" },
      })
      .catch(() => {});
  }
  return reponseOk();
}

async function traiterSessionComplete(
  evenementId: string,
  session: Stripe.Checkout.Session,
): Promise<Response> {
  const paymentId = session.metadata?.paymentId ?? null;

  if (!paymentId) {
    // Session sans référence de dossier : on consigne et on ignore.
    await consignerEvenement(evenementId, "checkout.session.completed");
    return reponseOk();
  }

  const paymentIntent =
    typeof session.payment_intent === "string" ? session.payment_intent : null;

  let userId: string | null = null;
  let montantIncoherent = false;
  let paiementIntrouvable = false;

  try {
    // Une seule transaction : la consignation de l'évènement (idempotence) et
    // la transition paiement/dossier sont atomiques. Un rejeu échoue sur la
    // clé `StripeEvent.id` (P2002) et annule l'ensemble — aucun double débit.
    await prisma.$transaction(async (tx) => {
      await tx.stripeEvent.create({
        data: { id: evenementId, type: "checkout.session.completed" },
      });

      const payment = await tx.payment.findUnique({ where: { id: paymentId } });
      if (!payment) {
        paiementIntrouvable = true;
        return;
      }

      // Garde-fou montant : on ne marque jamais payé si le montant encaissé par
      // Stripe diffère du montant attendu en base (falsification / erreur de
      // config) — le dossier reste en attente, alerte manuelle requise.
      const attenduCents = Math.round(Number(payment.amount) * 100);
      if ((session.amount_total ?? 0) !== attenduCents) {
        montantIncoherent = true;
        return;
      }

      // Transition verrouillée PENDING_CARTE → PAID (idempotente par rejeu).
      const verrou = await tx.payment.updateMany({
        where: { id: paymentId, status: "PENDING_CARTE" },
        data: {
          status: "PAID",
          payeLe: new Date(),
          stripePaymentIntentId: paymentIntent,
        },
      });
      if (verrou.count === 0) return;

      userId = payment.userId;
      await marquerDossierPaye(tx, {
        dossierId: payment.dossierId,
        kind: payment.kind,
      });
    });
  } catch (e) {
    if (estViolationUnicite(e)) return reponseOk();
    console.error("stripe webhook: traitement completed échoué", e);
    return NextResponse.json({ error: "Traitement échoué." }, { status: 500 });
  }

  if (montantIncoherent) {
    console.error(
      `stripe webhook: montant incohérent evt=${evenementId} session=${session.id}`,
    );
  }
  if (paiementIntrouvable) {
    console.error(
      `stripe webhook: payment introuvable evt=${evenementId} paymentId=${paymentId}`,
    );
  }

  // Notification best-effort APRÈS la transaction (jamais bloquante).
  if (userId) {
    const u = await prisma.user
      .findUnique({ where: { id: userId }, select: { email: true, name: true } })
      .catch(() => null);
    if (u?.email) {
      await notifierPaiementCarte(u.email, u.name).catch(() => false);
    }
  }

  return reponseOk();
}