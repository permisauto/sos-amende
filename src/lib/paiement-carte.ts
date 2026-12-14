/**
 * Logique métier du paiement par carte via un Payment Link Stripe.
 *
 * Côté serveur : recevoir un évènement webhook signé et, selon la référence
 * `client_reference_id`, retrouver la commande `Payment` préalablement créée
 * (au clic) puis :
 * - si la commande est liée à un dossier → dossier → PAYE (+ débit) ;
 * - sinon (top-up invité) → paiement → PAID + crédit +1.
 *
 * `client_reference_id` porte une référence opaque (cuid), jamais de donnée
 * personnelle (nom, email, n° de PV).
 */
import type { PrismaClient } from "@/prisma/generated-client";
import { marquerDossierPaye } from "@/lib/paiements";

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

/**
 * Traite un évènement webhook Stripe de type Checkout Session. Ne marque payé
 * que si tout est réuni : type traité, `payment_status === "paid"`, commande
 * `Payment` `PENDING_CARTE` retrouvée par `client_reference_id` (dont le montant
 * et la devise correspondent à ce qui a été fixé CÔTÉ SERVEUR à la création).
 * Idempotent par id d'évènement.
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
      const commande = await tx.payment.findUnique({ where: { id: reference } });
      if (!commande) {
        return { statut: "ignore", raison: "commande-introuvable" };
      }
      if (commande.status !== "PENDING_CARTE") {
        return { statut: "ignore", raison: "commande-non-attendue" };
      }

      // Montant/ devise attendus : ceux fixés côté serveur à la création.
      const attenduCents = Math.round(Number(commande.amount) * 100);
      if ((session.amount_total ?? 0) !== attenduCents) {
        return { statut: "ignore", raison: "montant-incorrect" };
      }
      if ((session.currency ?? "").toLowerCase() !== "eur") {
        return { statut: "ignore", raison: "devise-incorrecte" };
      }

      // Idempotence : l'insertion de l'id d'évènement (unique) est dans la
      // même transaction que la bascule ; un rejeu lève P2002 → ignoré.
      await tx.stripeEvent.create({
        data: { id: evt.id, type: evt.type, dossierId: commande.dossierId ?? null },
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

      if (commande.dossierId) {
        // Paiement d'un dossier : bascule dossier → PAYE (même suite que le virement).
        await marquerDossierPaye(tx, {
          dossierId: commande.dossierId,
          kind: commande.kind,
          offre: commande.offre,
        });
        return { statut: "paye", dossierId: commande.dossierId, userId: commande.userId };
      }

      // Top-up invité : débloque un crédit.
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