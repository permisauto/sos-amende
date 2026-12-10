/**
 * Logique métier du paiement par carte via un Payment Link Stripe.
 *
 * Côté serveur : recevoir un évènement webhook signé et marquer le dossier
 * payé (jamais depuis le navigateur). L'URL du lien se construit dans
 * `src/lib/stripe-lien.ts` (module pur, importable côté client).
 *
 * client_reference_id porte l'identifiant opaque du dossier (cuid) : aucune
 * donnée personnelle (nom, email, n° de PV) n'y figure.
 */
import type { PrismaClient } from "@/prisma/generated-client";
import { marquerDossierPaye } from "@/lib/paiements";
import { kindPaiementAmende, prixDossier } from "@/lib/tarifs";

export type ResultatCarte =
  | { statut: "paye"; dossierId: string }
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
 * que si tout est réuni : type traité, `payment_status === "paid"`, dossier
 * retrouvé par `client_reference_id` et encore EN_ATTENTE_PAIEMENT, montant et
 * devise conformes au prix attendu CÔTÉ SERVEUR. Idempotent par id d'évènement.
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

  const dossierId = session.client_reference_id;
  if (!dossierId) return { statut: "ignore", raison: "reference-absente" };

  try {
    return await dep.$transaction(async (tx) => {
      const dossier = await tx.dossier.findUnique({
        where: { id: dossierId },
        select: { id: true, type: true, voieProcedure: true, userId: true, statut: true },
      });
      if (!dossier) return { statut: "ignore", raison: "dossier-introuvable" };
      if (dossier.statut !== "EN_ATTENTE_PAIEMENT") {
        return { statut: "ignore", raison: "dossier-non-attendu" };
      }

      // Montant attendu recalculé côté serveur (jamais depuis le navigateur).
      const attenduCents = Math.round(
        prixDossier(dossier.type, dossier.voieProcedure, false) * 100,
      );
      if ((session.amount_total ?? 0) !== attenduCents) {
        return { statut: "ignore", raison: "montant-incorrect" };
      }
      if ((session.currency ?? "").toLowerCase() !== "eur") {
        return { statut: "ignore", raison: "devise-incorrecte" };
      }

      const kind =
        dossier.type === "AMENDE"
          ? kindPaiementAmende(dossier.voieProcedure)
          : dossier.type;

      // Idempotence : l'insertion de l'id d'évènement (unique) est dans la même
      // transaction que la bascule du dossier ; un rejeu lève P2002 → ignoré.
      await tx.stripeEvent.create({
        data: { id: evt.id, type: evt.type, dossierId },
      });

      // Trace comptable (visible dans /dashboard/admin/paiements) : montant,
      // session et payment_intent (cf. lot 1, décision : conserver ce champ).
      await tx.payment.create({
        data: {
          userId: dossier.userId,
          dossierId,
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

      await marquerDossierPaye(tx, { dossierId, kind });

      return { statut: "paye", dossierId };
    });
  } catch (e) {
    if (estViolationUnicite(e)) {
      return { statut: "ignore", raison: "evenement-deja-traite" };
    }
    throw e;
  }
}