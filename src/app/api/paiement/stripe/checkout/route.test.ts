import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/lib/dal", () => ({
  requireUser: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    dossier: { findFirst: vi.fn() },
    payment: { create: vi.fn(), update: vi.fn() },
  },
}));

vi.mock("@/lib/stripe", () => ({
  getStripe: vi.fn(),
  getStripeConfigError: vi.fn(),
}));

import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { getStripe, getStripeConfigError } from "@/lib/stripe";
import { POST } from "./route";

const mockRequireUser = requireUser as ReturnType<typeof vi.fn>;
const mockPrisma = prisma as unknown as {
  dossier: { findFirst: ReturnType<typeof vi.fn> };
  payment: { create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
};
const mockGetStripe = getStripe as ReturnType<typeof vi.fn>;
const mockGetStripeConfigError = getStripeConfigError as ReturnType<typeof vi.fn>;

function requete(body: unknown): Request {
  return new Request("http://localhost/api/paiement/stripe/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const createSession = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({
    id: "user-1",
    email: "jean@test.local",
    name: "Jean DUPONT",
    role: "CLIENT",
    credits: 0,
  });
  mockGetStripe.mockReturnValue({
    checkout: { sessions: { create: createSession } },
    webhooks: {},
  });
  mockGetStripeConfigError.mockReturnValue("STRIPE_SECRET_KEY_TEST manquante");
  createSession.mockResolvedValue({
    id: "cs_1",
    url: "https://checkout.stripe.com/pay/cs_1",
  });
  mockPrisma.payment.create.mockResolvedValue({ id: "pay-1" });
  mockPrisma.payment.update.mockResolvedValue({});
});

const dossierEnAttente = {
  id: "d1",
  userId: "user-1",
  statut: "EN_ATTENTE_PAIEMENT",
  type: "AMENDE",
  voieProcedure: "AMENDE_FORFAITAIRE",
};

describe("POST /api/paiement/stripe/checkout", () => {
  it("retourne 400 si la renonciation au droit de rétractation est absente", async () => {
    mockPrisma.dossier.findFirst.mockResolvedValue(dossierEnAttente);
    const res = await POST(requete({ dossierId: "d1", renonciationRetractation: false }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("renonciation");
    expect(mockGetStripe).not.toHaveBeenCalled();
  });

  it("retourne 404 si le dossier appartient à un autre utilisateur", async () => {
    mockPrisma.dossier.findFirst.mockResolvedValue(null);
    const res = await POST(requete({ dossierId: "d1", renonciationRetractation: true }));
    expect(res.status).toBe(404);
    expect(mockPrisma.payment.create).not.toHaveBeenCalled();
  });

  it("retourne 400 si le dossier n'est pas en attente de paiement (déjà payé)", async () => {
    mockPrisma.dossier.findFirst.mockResolvedValue({
      ...dossierEnAttente,
      statut: "PAYE",
    });
    const res = await POST(requete({ dossierId: "d1", renonciationRetractation: true }));
    expect(res.status).toBe(400);
    expect(mockPrisma.payment.create).not.toHaveBeenCalled();
  });

  it("retourne 503 quand Stripe n'est pas configuré", async () => {
    mockGetStripe.mockReturnValue(null);
    mockPrisma.dossier.findFirst.mockResolvedValue(dossierEnAttente);
    const res = await POST(requete({ dossierId: "d1", renonciationRetractation: true }));
    expect(res.status).toBe(503);
  });

  it("calcule le montant côté serveur (ignorant toute valeur du client) et crée la session", async () => {
    mockPrisma.dossier.findFirst.mockResolvedValue(dossierEnAttente);
    // Un montant `amount` forgé par le client est ignoré : le schéma ne le lit pas.
    const res = await POST(
      requete({
        dossierId: "d1",
        amount: 1,
        renonciationRetractation: true,
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: "https://checkout.stripe.com/pay/cs_1" });

    // 39 € (amende forfaitaire) → 3900 cents, jamais le montant client.
    expect(mockPrisma.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user-1",
        dossierId: "d1",
        amount: 39,
        currency: "EUR",
        status: "PENDING_CARTE",
        kind: "AMENDE",
        mode: "CARTE",
        optionLrar: false,
        renonciationRetractationLe: expect.any(Date),
      }),
    });
    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "payment",
        line_items: [
          expect.objectContaining({
            price_data: expect.objectContaining({ unit_amount: 3900 }),
          }),
        ],
        metadata: { paymentId: "pay-1", dossierId: "d1" },
      }),
    );
    expect(mockPrisma.payment.update).toHaveBeenCalledWith({
      where: { id: "pay-1" },
      data: { stripeSessionId: "cs_1" },
    });
  });
});