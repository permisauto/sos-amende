/**
 * Logique métier du paiement par carte via un Payment Link Stripe.
 *
 * Côté serveur : recevoir un évènement webhook signé et, selon la référence
 * `client_reference_id`, marquer payé soit un **dossier** (le client possédait
 * un compte + dossier en attente), soit une **commande top-up invité** (l'achat
 * crée le compte et débloque un crédit, comme la validation d'un virement).
 *
 * client_reference_id porte une référence opaque (cuid), jamais de donnée
 * personnelle (nom, email, n° de PV).
 */
import type { PrismaClient } from "@/prisma/generated-client";
import { marquerDossierPaye } from "@/lib/paiements";
import { kindPaiementAmende, prixDossier } from "@/lib/tarifs";

export type ResultatCarte =
  | { statut: "paye"; dossierId: string | null; userId: string }
  | { statut: "ignore"; raison: string };

/** Sous-ensemble des champs de la Checkout Session qui nous intéressent. */
export interface SessionCheckoutStripe {
  id: string;
  client_reference_id?: string | null;
  amount_total?: number | null;
  currency?: string | null;
  payment_status?: string | null;
  payment_intent?: string | null;
}

export interface EvenementStripeCarte {
  id: string; // evt_… (clé d'idempotence)
  type: string;
  data: { object: SessionCheckoutStripe };
}

const TYPES_TRAITES = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
]);

function estViolationUnicite(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    (e as { code?: unknown }).code === "P2002"
  );
}

function deviseOk(session: SessionCheckoutStripe): boolean {
  return (session.currency ?? "").toLowerCase() === "eur";
}

/**
 * Traite un évènement webhook Stripe de type Checkout Session. Ne marque payé
 * que si tout est réuni : type traité, `payment_status === "paid"`, montant et
 * devise conformes au prix attendu CÔTÉ SERVEUR. Idempotent par id d'évènement.
 *
 * Deux cas, selon `client_reference_id` :
 * 1. un **dossier** (encore EN_ATTENTE_PAIEMENT) → dossier → PAYE (+ débit) ;
 * 2. à défaut, une **commande top-up invité** (`Payment` `PENDING_CARTE`) →
 *    paiement → PAID + `credits +1` (même suite que la validation d'un virement).
 *
 * `dep` accepte prisma (envoyé par la route) — les tests passent un mock.
 */
export async function traiterEvenement(
  dep: Pick<PrismaClient, "$transaction">,
  evt: EvenementStripeCarte,
): Promise<ResultatCarte> {
  if (!TYPES_TRAITES.has(evt.type)) {
    return { statut: "ignore", raison: "type-non-traite" };
  }

  const session = evt.data?.object;
  if (!session) return { statut: "ignore", raison: "objet-absent" };

  if (session.payment_status !== "paid") {
    return { statut: "ignore", raison: "payment-status-non-paye" };
  }

  const reference = session.client_reference_id;
  if (!reference) return { statut: "ignore", raison: "reference-absente" };

  try {
    return await dep.$transaction(async (tx) => {
      // 1) Flux dossier : la référence pointe sur un dossier en attente.
      const dossier = await tx.dossier.findUnique({
        where: { id: reference },
        select: { id: true, type: true, voieProcedure: true, userId: true, statut: true },
      });
      if (dossier) {
        if (dossier.statut !== "EN_ATTENTE_PAIEMENT") {
          return { statut: "ignore", raison: "dossier-non-attendu" };
        }

        const attenduCents = Math.round(
          prixDossier(dossier.type, dossier.voieProcedure, false) * 100,
        );
        if ((session.amount_total ?? 0) !== attenduCents) {
          return { statut: "ignore", raison: "montant-incorrect" };
        }
        if (!deviseOk(session)) {
          return { statut: "ignore", raison: "devise-incorrecte" };
        }

        const kind =
          dossier.type === "AMENDE"
            ? kindPaiementAmende(dossier.voieProcedure)
            : dossier.type;

        // Idempotence : l'insertion de l'id d'évènement (unique) est dans la
        // même transaction que la bascule ; un rejeu lève P2002 → ignoré.
        await tx.stripeEvent.create({
          data: { id: evt.id, type: evt.type, dossierId: dossier.id },
        });
        await tx.payment.create({
          data: {
            userId: dossier.userId,
            dossierId: dossier.id,
            amount: Number(((session.amount_total ?? 0) / 100).toFixed(2)),
            currency: "EUR",
            status: "PAID",
            kind,
            mode: "CARTE",
            stripeSessionId: session.id,
            stripePaymentIntentId: session.payment_intent ?? null,
            payeLe: new Date(),
          },
        });
        await marquerDossierPaye(tx, { dossierId: dossier.id, kind });
        return { statut: "paye", dossierId: dossier.id, userId: dossier.userId };
      }

      // 2) Flux top-up invité : la référence pointe sur une commande en attente.
      const commande = await tx.payment.findUnique({ where: { id: reference } });
      if (!commande) {
        return { statut: "ignore", raison: "commande-introuvable" };
      }
      if (commande.status !== "PENDING_CARTE") {
        return { statut: "ignore", raison: "commande-non-attendue" };
      }

      const attenduCents = Math.round(Number(commande.amount) * 100);
      if ((session.amount_total ?? 0) !== attenduCents) {
        return { statut: "ignore", raison: "montant-incorrect" };
      }
      if (!deviseOk(session)) {
        return { statut: "ignore", raison: "devise-incorrecte" };
      }

      await tx.stripeEvent.create({
        data: { id: evt.id, type: evt.type, dossierId: null },
      });
      const verrou = await tx.payment.updateMany({
        where: { id: reference, status: "PENDING_CARTE" },
        data: {
          status: "PAID",
          payeLe: new Date(),
          stripeSessionId: session.id,
          stripePaymentIntentId: session.payment_intent ?? null,
        },
      });
      if (verrou.count === 0) {
        return { statut: "ignore", raison: "commande-deja-payee" };
      }
      await tx.user.update({
        where: { id: commande.userId },
        data: { credits: { increment: 1 } },
      });

      return { statut: "paye", dossierId: null, userId: commande.userId };
    });
  } catch (e) {
    if (estViolationUnicite(e)) {
      return { statut: "ignore", raison: "evenement-deja-traite" };
    }
    throw e;
  }
}