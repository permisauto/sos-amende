import { describe, expect, it, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  txStripeEventCreate: vi.fn(),
  txPaymentFindUnique: vi.fn(),
  txPaymentUpdateMany: vi.fn(),
  txDossierFindUnique: vi.fn(),
  txDossierUpdate: vi.fn(),
  txDossierEventCreate: vi.fn(),
  topStripeEventCreate: vi.fn(),
  topPaymentUpdateMany: vi.fn(),
  topUserFindUnique: vi.fn(),
  topTransaction: vi.fn(),
}));

const tx = {
  stripeEvent: { create: m.txStripeEventCreate },
  payment: { findUnique: m.txPaymentFindUnique, updateMany: m.txPaymentUpdateMany },
  dossier: { findUnique: m.txDossierFindUnique, update: m.txDossierUpdate },
  dossierEvent: { create: m.txDossierEventCreate },
};

vi.mock("@/lib/prisma", () => ({
  prisma: {
    stripeEvent: { create: m.topStripeEventCreate },
    payment: { updateMany: m.topPaymentUpdateMany },
    user: { findUnique: m.topUserFindUnique },
    $transaction: m.topTransaction,
  },
}));

vi.mock("@/lib/stripe", () => ({
  getStripe: vi.fn(),
  getStripeWebhookSecret: vi.fn(),
  getStripeConfigError: vi.fn(),
}));

vi.mock("@/lib/notifications", () => ({
  notifierPaiementCarte: vi.fn(),
}));

import { getStripe, getStripeWebhookSecret, getStripeConfigError } from "@/lib/stripe";
import { notifierPaiementCarte } from "@/lib/notifications";
import { POST } from "./route";

const mockGetStripe = getStripe as ReturnType<typeof vi.fn>;
const mockGetSecret = getStripeWebhookSecret as ReturnType<typeof vi.fn>;
const mockGetConfigError = getStripeConfigError as ReturnType<typeof vi.fn>;
const mockNotifierCarte = notifierPaiementCarte as ReturnType<typeof vi.fn>;
const constructEvent = vi.fn();

function requete(body: string, signature: string = "sig_ok"): Request {
  return new Request("http://localhost/api/paiement/stripe/webhook", {
    method: "POST",
    headers: { "stripe-signature": signature },
    body,
  });
}

function evenement(type: string, session: Record<string, unknown>) {
  return { id: "evt_1", type, data: { object: session } };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetSecret.mockReturnValue("whsec_test");
  mockGetStripe.mockReturnValue({ webhooks: { constructEvent } });
  mockGetConfigError.mockReturnValue("STRIPE_WEBHOOK_SECRET_TEST manquante");
  mockNotifierCarte.mockResolvedValue(false);
  m.topTransaction.mockImplementation(async (fn: (t: typeof tx) => unknown) => fn(tx));
  m.txPaymentUpdateMany.mockResolvedValue({ count: 0 });
  m.topPaymentUpdateMany.mockResolvedValue({ count: 0 });
  m.topUserFindUnique.mockResolvedValue({ email: "jean@test.local", name: "Jean DUPONT" });
});

describe("POST /api/paiement/stripe/webhook", () => {
  it("retourne 503 si Stripe n'est pas configuré", async () => {
    mockGetStripe.mockReturnValue(null);
    const res = await POST(requete("{}"));
    expect(res.status).toBe(503);
  });

  it("retourne 400 si la signature est absente", async () => {
    const res = await POST(requete("{}", ""));
    expect(res.status).toBe(400);
  });

  it("retourne 400 si la signature est invalide", async () => {
    constructEvent.mockImplementation(() => {
      throw new Error("No signatures found matching the expected signature");
    });
    const res = await POST(requete("{}"));
    expect(res.status).toBe(400);
    expect(m.topTransaction).not.toHaveBeenCalled();
  });

  it("marque payé et bascule le dossier sur checkout.session.completed", async () => {
    constructEvent.mockReturnValue(
      evenement("checkout.session.completed", {
        id: "cs_1",
        metadata: { paymentId: "pay-1", dossierId: "d1" },
        amount_total: 3900,
        payment_intent: "pi_1",
      }),
    );
    m.txStripeEventCreate.mockResolvedValue({});
    m.txPaymentFindUnique.mockResolvedValue({
      id: "pay-1",
      userId: "user-1",
      amount: 39,
      kind: "AMENDE",
      dossierId: "d1",
    });
    m.txPaymentUpdateMany.mockResolvedValue({ count: 1 });
    m.txDossierFindUnique.mockResolvedValue({ id: "d1", statut: "EN_ATTENTE_PAIEMENT" });
    m.txDossierUpdate.mockResolvedValue({});
    m.txDossierEventCreate.mockResolvedValue({});

    const res = await POST(requete(JSON.stringify({ id: "evt_1" })));

    expect(res.status).toBe(200);
    expect(m.txPaymentUpdateMany).toHaveBeenCalledWith({
      where: { id: "pay-1", status: "PENDING_CARTE" },
      data: {
        status: "PAID",
        payeLe: expect.any(Date),
        stripePaymentIntentId: "pi_1",
      },
    });
    expect(m.txDossierUpdate).toHaveBeenCalledWith({
      where: { id: "d1" },
      data: { statut: "PAYE", creditDebite: true },
    });
    expect(mockNotifierCarte).toHaveBeenCalledWith(
      "jean@test.local",
      "Jean DUPONT",
    );
  });

  it("ne marque pas payé si le montant encaissé ne correspond pas au montant attendu", async () => {
    constructEvent.mockReturnValue(
      evenement("checkout.session.completed", {
        id: "cs_1",
        metadata: { paymentId: "pay-1", dossierId: "d1" },
        amount_total: 1, // falsifié / incohérent
        payment_intent: "pi_1",
      }),
    );
    m.txStripeEventCreate.mockResolvedValue({});
    m.txPaymentFindUnique.mockResolvedValue({
      id: "pay-1",
      userId: "user-1",
      amount: 39,
      kind: "AMENDE",
      dossierId: "d1",
    });

    const res = await POST(requete(JSON.stringify({ id: "evt_1" })));

    expect(res.status).toBe(200);
    expect(m.txPaymentUpdateMany).not.toHaveBeenCalled();
    expect(mockNotifierCarte).not.toHaveBeenCalled();
  });

  it("ignore un évènement rejoué (P2002) sans double transition", async () => {
    constructEvent.mockReturnValue(
      evenement("checkout.session.completed", {
        id: "cs_1",
        metadata: { paymentId: "pay-1", dossierId: "d1" },
        amount_total: 3900,
      }),
    );
    m.txStripeEventCreate.mockRejectedValue({ code: "P2002" });

    const res = await POST(requete(JSON.stringify({ id: "evt_1" })));

    expect(res.status).toBe(200);
    expect(m.txPaymentUpdateMany).not.toHaveBeenCalled();
    expect(m.txDossierUpdate).not.toHaveBeenCalled();
  });

  it("marque ABANDONNE sur checkout.session.expired", async () => {
    constructEvent.mockReturnValue(
      evenement("checkout.session.expired", {
        id: "cs_1",
        metadata: { paymentId: "pay-1", dossierId: "d1" },
      }),
    );
    m.topStripeEventCreate.mockResolvedValue({});

    const res = await POST(requete(JSON.stringify({ id: "evt_1" })));

    expect(res.status).toBe(200);
    expect(m.topPaymentUpdateMany).toHaveBeenCalledWith({
      where: { id: "pay-1", status: "PENDING_CARTE" },
      data: { status: "ABANDONNE" },
    });
  });
});