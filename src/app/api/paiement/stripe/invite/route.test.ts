import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { upsert: vi.fn() },
    payment: { create: vi.fn() },
  },
}));

vi.mock("@/lib/rate-limit", () => ({
  consommerCreneau: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { consommerCreneau } from "@/lib/rate-limit";
import { POST } from "./route";

const mockPrisma = prisma as unknown as {
  user: { upsert: ReturnType<typeof vi.fn> };
  payment: { create: ReturnType<typeof vi.fn> };
};
const mockConsommerCreneau = consommerCreneau as ReturnType<typeof vi.fn>;

function requete(body: unknown): Request {
  return new Request("http://localhost/api/paiement/stripe/invite", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "1.2.3.4" },
    body: JSON.stringify(body),
  });
}

const bodyValide = {
  type: "AMENDE",
  nom: "DUPONT",
  prenom: "Jean",
  email: "jean@test.local",
  whatsapp: "+33612345678",
  optionLrar: false,
  renonciationRetractation: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK = "https://buy.stripe.com/test_abc";
  mockConsommerCreneau.mockResolvedValue(30);
  mockPrisma.user.upsert.mockResolvedValue({ id: "u1" });
  mockPrisma.payment.create.mockResolvedValue({ id: "pay_1" });
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK;
});

describe("POST /api/paiement/stripe/invite", () => {
  it("retourne 400 si la renonciation est absente", async () => {
    const res = await POST(requete({ ...bodyValide, renonciationRetractation: false }));
    expect(res.status).toBe(400);
    expect(mockPrisma.user.upsert).not.toHaveBeenCalled();
  });

  it("retourne 400 si un champ requis manque", async () => {
    const res = await POST(requete({ ...bodyValide, email: "" }));
    expect(res.status).toBe(400);
  });

  it("retourne 503 si le lien de paiement n'est pas configuré", async () => {
    delete process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK;
    const res = await POST(requete(bodyValide));
    expect(res.status).toBe(503);
    expect(mockPrisma.user.upsert).not.toHaveBeenCalled();
  });

  it("retourne 429 quand le rate-limit est épuisé", async () => {
    mockConsommerCreneau.mockResolvedValue(0);
    const res = await POST(requete(bodyValide));
    expect(res.status).toBe(429);
    expect(mockPrisma.user.upsert).not.toHaveBeenCalled();
  });

  it("crée le compte et la commande carte, puis renvoie l'URL du lien", async () => {
    const res = await POST(requete(bodyValide));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.url).toBe(
      "https://buy.stripe.com/test_abc?client_reference_id=pay_1&prefilled_email=jean%40test.local",
    );

    expect(mockPrisma.user.upsert).toHaveBeenCalledWith({
      where: { email: "jean@test.local" },
      update: {},
      create: {
        email: "jean@test.local",
        name: "Jean DUPONT",
        telephone: "+33612345678",
        credits: 0,
      },
    });
    expect(mockPrisma.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "u1",
        amount: 39,
        status: "PENDING_CARTE",
        kind: "AMENDE",
        mode: "CARTE",
        optionLrar: false,
        renonciationRetractationLe: expect.any(Date),
      }),
    });
  });
});