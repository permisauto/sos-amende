import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/dal", () => ({ requireUser: vi.fn() }));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    dossier: { findFirst: vi.fn() },
    payment: { create: vi.fn() },
  },
}));

vi.mock("@/lib/stripe-lien", () => ({
  offreLienDisponible: vi.fn(),
  construireLienOffre: vi.fn(),
}));

import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { offreLienDisponible, construireLienOffre } from "@/lib/stripe-lien";
import { payerParCarte } from "./actions";

const mockRequireUser = requireUser as ReturnType<typeof vi.fn>;
const mockPrisma = prisma as unknown as {
  dossier: { findFirst: ReturnType<typeof vi.fn> };
  payment: { create: ReturnType<typeof vi.fn> };
};
const mockTarifDispo = offreLienDisponible as ReturnType<typeof vi.fn>;
const mockConstruire = construireLienOffre as ReturnType<typeof vi.fn>;

function formulaire(data: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(data)) fd.set(k, v);
  return fd;
}

const dossier = {
  id: "d1",
  type: "AMENDE",
  voieProcedure: "AMENDE_FORFAITAIRE",
  statut: "EN_ATTENTE_PAIEMENT",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireUser.mockResolvedValue({ id: "u1", email: "jean@test.local" });
  mockPrisma.dossier.findFirst.mockResolvedValue(dossier);
  mockTarifDispo.mockReturnValue(true);
  mockConstruire.mockReturnValue("https://buy.stripe.com/test_amen?client_reference_id=pay_1");
  mockPrisma.payment.create.mockResolvedValue({ id: "pay_1" });
});

describe("payerParCarte", () => {
  it("exige la renonciation au droit de rétractation", async () => {
    const res = await payerParCarte(
      undefined,
      formulaire({ dossierId: "d1", optionLrar: "0", renonciationRetractation: "0" }),
    );
    expect(res?.error).toContain("renonciation");
    expect(mockPrisma.payment.create).not.toHaveBeenCalled();
  });

  it("refuse un dossier qui n'est pas en attente de paiement", async () => {
    mockPrisma.dossier.findFirst.mockResolvedValue({ ...dossier, statut: "PAYE" });
    const res = await payerParCarte(
      undefined,
      formulaire({ dossierId: "d1", optionLrar: "0", renonciationRetractation: "1" }),
    );
    expect(res?.error).toContain("attente de paiement");
  });

  it("refuse si le lien du tarif n'est pas configuré", async () => {
    mockTarifDispo.mockReturnValue(false);
    const res = await payerParCarte(
      undefined,
      formulaire({ dossierId: "d1", optionLrar: "0", renonciationRetractation: "1" }),
    );
    expect(res?.error).toContain("pas disponible");
    expect(mockPrisma.payment.create).not.toHaveBeenCalled();
  });

  it("crée la commande carte et renvoie l'URL", async () => {
    const res = await payerParCarte(
      undefined,
      formulaire({ dossierId: "d1", optionLrar: "0", renonciationRetractation: "1" }),
    );
    expect(res).toEqual({
      url: "https://buy.stripe.com/test_amen?client_reference_id=pay_1",
    });
    expect(mockPrisma.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "u1",
        dossierId: "d1",
        amount: 39,
        status: "PENDING_CARTE",
        kind: "AMENDE",
        mode: "CARTE",
        offre: "AMENDE",
        optionLrar: false,
      }),
    });
  });

  it("suspension + choix REP seul → facturé 149 € et offre SUSP_REP", async () => {
    mockPrisma.dossier.findFirst.mockResolvedValue({
      id: "d1",
      type: "SUSPENSION",
      voieProcedure: null,
      statut: "EN_ATTENTE_PAIEMENT",
    });
    const res = await payerParCarte(
      undefined,
      formulaire({
        dossierId: "d1",
        offre: "SUSP_REP",
        optionLrar: "0",
        renonciationRetractation: "1",
      }),
    );
    expect(res?.url).toBe("https://buy.stripe.com/test_amen?client_reference_id=pay_1");
    expect(mockPrisma.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        amount: 149,
        offre: "SUSP_REP",
        kind: "SUSPENSION",
      }),
    });
    expect(mockConstruire).toHaveBeenCalledWith(
      "pay_1",
      "jean@test.local",
      "SUSP_REP",
      false,
    );
  });

  it("suspension sans choix → SUSP_REP_REFERE (199 €), par défaut", async () => {
    mockPrisma.dossier.findFirst.mockResolvedValue({
      id: "d1",
      type: "SUSPENSION",
      voieProcedure: null,
      statut: "EN_ATTENTE_PAIEMENT",
    });
    await payerParCarte(
      undefined,
      formulaire({ dossierId: "d1", optionLrar: "0", renonciationRetractation: "1" }),
    );
    expect(mockPrisma.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        amount: 199,
        offre: "SUSP_REP_REFERE",
      }),
    });
  });
});