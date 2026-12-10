-- Traçabilité : relie l'évènement webhook Stripe au dossier concerné
-- (client_reference_id reçu dans la Checkout Session du Payment Link).
ALTER TABLE "StripeEvent" ADD COLUMN "dossierId" TEXT;