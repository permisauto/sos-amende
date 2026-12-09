-- Paiement par carte (Stripe Checkout) : colonnes de rapprochement + journal
-- d'idempotence des webhooks. Aucune donnée de carte n'est stockée — seule la
-- référence de session Stripe est conservée pour rapprocher le paiement.
ALTER TABLE "Payment" ADD COLUMN     "mode" TEXT,
ADD COLUMN     "stripeSessionId" TEXT,
ADD COLUMN     "stripePaymentIntentId" TEXT,
ADD COLUMN     "payeLe" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_stripeSessionId_key" ON "Payment"("stripeSessionId");

-- Journal d'idempotence des webhooks Stripe : clé = id d'évènement (rejeu rejeté).
CREATE TABLE "StripeEvent" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "traiteLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StripeEvent_pkey" PRIMARY KEY ("id")
);
