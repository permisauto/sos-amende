import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { upsert: vi.fn() },
    payment: { create: vi.fn() },
    dossier: { create: vi.fn() },
    dossierEvent: { create: vi.fn() },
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
  dossier: { create: ReturnType<typeof vi.fn> };
  dossierEvent: { create: ReturnType<typeof vi.fn> };
};
const mockConsommerCreneau = consommerCreneau as ReturnType<typeof vi.fn>;

const VARS = [
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE_LRAR",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_CONTENTIEUX_LRAR",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_LRAR",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_REFERE",
  "NEXT_PUBLIC_STRIPE_PAYMENT_LINK_SUSP_REP_REFERE_LRAR",
];

function nettoyer() {
  for (const v of VARS) delete process.env[v];
}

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
  nettoyer();
  process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE = "https://buy.stripe.com/test_amen";
  mockConsommerCreneau.mockResolvedValue(30);
  mockPrisma.user.upsert.mockResolvedValue({ id: "u1" });
  mockPrisma.payment.create.mockResolvedValue({ id: "pay_1" });
});

afterEach(nettoyer);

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

  it("retourne 503 si le lien du tarif n'est pas configuré", async () => {
    delete process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE;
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

  it("crée le compte et renvoie l'URL du bon lien (amende)", async () => {
    const res = await POST(requete(bodyValide));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.url).toBe(
      "https://buy.stripe.com/test_amen?client_reference_id=pay_1&prefilled_email=jean%40test.local",
    );
    expect(mockPrisma.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "u1",
        amount: 39,
        status: "PENDING_CARTE",
        kind: "AMENDE",
        mode: "CARTE",
        optionLrar: false,
      }),
    });
  });

  it("utilise le lien LRAR quand l'option est cochée", async () => {
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK_AMENDE_LRAR = "https://buy.stripe.com/test_amenlr";
    const res = await POST(requete({ ...bodyValide, optionLrar: true }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.url).toBe(
      "https://buy.stripe.com/test_amenlr?client_reference_id=pay_1&prefilled_email=jean%40test.local",
    );
    expect(mockPrisma.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ amount: 49, optionLrar: true }),
    });
  });

  it("crée un dossier EN_ANALYSE pré-rempli quand des champs scannés sont fournis", async () => {
    mockPrisma.dossier.create.mockResolvedValue({ id: "dos_1" });
    const scan = { nom: "MARTIN Jean", plaque: "AB-123-CD", num_pv: "999", date: "2026-07-01" };
    const res = await POST(requete({ ...bodyValide, scan }));
    expect(res.status).toBe(200);

    expect(mockPrisma.dossier.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "u1",
        type: "AMENDE",
        statut: "EN_ANALYSE",
        prix: 39,
        extractedData: expect.objectContaining({
          nom: "MARTIN Jean",
          plaque: "AB-123-CD",
          num_pv: "999",
        }),
      }),
    });
    expect(mockPrisma.dossierEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ dossierId: "dos_1", type: "CREATION" }),
    });
    expect(mockPrisma.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ dossierId: "dos_1" }),
    });
  });

  it("ne crée pas de dossier quand aucun champ scanné n'est fourni", async () => {
    const res = await POST(requete(bodyValide));
    expect(res.status).toBe(200);
    expect(mockPrisma.dossier.create).not.toHaveBeenCalled();
    expect(mockPrisma.payment.create).toHaveBeenCalledWith({
      data: expect.not.objectContaining({ dossierId: expect.anything() }),
    });
  });
});