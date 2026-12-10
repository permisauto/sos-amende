import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifierSignatureStripe } from "@/lib/stripe-webhook";
import { traiterEvenement, type EvenementStripeCarte } from "@/lib/paiement-carte";
import {
  notifierPaiementCarte,
  notifierPaiementCarteCredit,
} from "@/lib/notifications";

/** Notification best-effort APRÈS la transaction : ne bloque jamais le webhook. */
async function notifierPaiement(userId: string, estDossier: boolean): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true },
    });
    if (!user?.email) return;
    if (estDossier) {
      await notifierPaiementCarte(user.email, user.name);
    } else {
      await notifierPaiementCarteCredit(user.email, user.name);
    }
  } catch {
    // La notification ne doit jamais faire échouer le webhook (Stripe réessaierait).
  }
}

// La signature est vérifiée en node:crypto (aucun SDK Stripe) — le secret
// STRIPE_WEBHOOK_SECRET n'est jamais renvoyé ni journalisé.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Webhook Stripe (Payment Link). Seul point autorisé à marquer un dossier payé.
 * Lit le corps brut (`await req.text()`, jamais `req.json()`), vérifie la
 * signature HMAC, puis délègue la logique métier à `traiterEvenement`.
 * Réponses : 400 signature/corps invalides, 500 erreur interne, 200 sinon
 * (traité ou ignoré — Stripe ne réessaie que sur non-2xx).
 */
export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature");
  const corps = await req.text();

  const verif = verifierSignatureStripe(corps, signature);
  if (!verif.ok) {
    if (verif.raison === "secret-manquant") {
      console.error("stripe webhook: STRIPE_WEBHOOK_SECRET manquante");
      return NextResponse.json(
        { error: "Paiement par carte non configuré." },
        { status: 500 },
      );
    }
    return NextResponse.json({ error: "Signature invalide." }, { status: 400 });
  }

  let evt: EvenementStripeCarte;
  try {
    evt = JSON.parse(corps) as EvenementStripeCarte;
  } catch {
    return NextResponse.json({ error: "Corps illisible." }, { status: 400 });
  }
  if (
    !evt ||
    typeof evt !== "object" ||
    typeof evt.id !== "string" ||
    typeof evt.type !== "string"
  ) {
    return NextResponse.json({ error: "Corps illisible." }, { status: 400 });
  }

  try {
    const resultat = await traiterEvenement(prisma, evt);
    if (resultat.statut === "paye") {
      await notifierPaiement(resultat.userId, resultat.dossierId !== null);
    } else if (resultat.statut === "ignore") {
      // La raison est une valeur contrôlée (type, montant, devise…) — aucune
      // donnée personnelle ni valeur de secret n'est journalisée.
      console.log(`stripe webhook: évènement ignoré (${resultat.raison})`, {
        evt: evt.id,
        type: evt.type,
      });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("stripe webhook: échec interne", e);
    return NextResponse.json({ error: "Erreur interne." }, { status: 500 });
  }
}