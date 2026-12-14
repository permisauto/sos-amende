import { beforeEach, describe, expect, it, vi } from "vitest";
import { traiterEvenement } from "./paiement-carte";

type Dep = Parameters<typeof traiterEvenement>[0];

function session(partiel: Record<string, unknown> = {}) {
  return {
    id: "cs_1",
    client_reference_id: "pay_1",
    amount_total: 3900,
    currency: "eur",
    payment_status: "paid",
    payment_intent: "pi_1",
    ...partiel,
  };
}

function evenement(type: string, partiel: Record<string, unknown> = {}) {
  return { id: "evt_1", type, data: { object: session(partiel) } };
}

describe("traiterEvenement", () => {
  let tx: {
    stripeEvent: { create: ReturnType<typeof vi.fn> };
    payment: { findUnique: ReturnType<typeof vi.fn>; updateMany: ReturnType<typeof vi.fn> };
    user: { update: ReturnType<typeof vi.fn> };
    dossier: { findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
    dossierEvent: { create: ReturnType<typeof vi.fn> };
  };
  let dep: Dep;

  beforeEach(() => {
    tx = {
      stripeEvent: { create: vi.fn() },
      payment: { findUnique: vi.fn(), updateMany: vi.fn() },
      user: { update: vi.fn() },
      dossier: { findUnique: vi.fn(), update: vi.fn() },
      dossierEvent: { create: vi.fn() },
    };
    dep = {
      $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as Dep;
  });

  it("ignore un type non traité", async () => {
    const res = await traiterEvenement(dep, evenement("checkout.session.expired"));
    expect(res).toEqual({ statut: "ignore", raison: "type-non-traite" });
    expect(dep.$transaction).not.toHaveBeenCalled();
  });

  it("ignore un payment_status non payé", async () => {
    const res = await traiterEvenement(dep, evenement("checkout.session.completed", { payment_status: "unpaid" }));
    expect(res).toEqual({ statut: "ignore", raison: "payment-status-non-paye" });
  });

  it("ignore une commande introuvable", async () => {
    tx.payment.findUnique.mockResolvedValue(null);
    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));
    expect(res).toEqual({ statut: "ignore", raison: "commande-introuvable" });
    expect(tx.stripeEvent.create).not.toHaveBeenCalled();
  });

  it("ignore une commande non en attente (déjà payé)", async () => {
    tx.payment.findUnique.mockResolvedValue({ id: "pay_1", status: "PAID" });
    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));
    expect(res).toEqual({ statut: "ignore", raison: "commande-non-attendue" });
  });

  it("ignore un montant incorrect", async () => {
    tx.payment.findUnique.mockResolvedValue({ id: "pay_1", userId: "u1", amount: 39, status: "PENDING_CARTE", dossierId: null, kind: "AMENDE" });
    const res = await traiterEvenement(dep, evenement("checkout.session.completed", { amount_total: 5000 }));
    expect(res).toEqual({ statut: "ignore", raison: "montant-incorrect" });
  });

  it("ignore une devise incorrecte", async () => {
    tx.payment.findUnique.mockResolvedValue({ id: "pay_1", userId: "u1", amount: 39, status: "PENDING_CARTE", dossierId: null, kind: "AMENDE" });
    const res = await traiterEvenement(dep, evenement("checkout.session.completed", { currency: "usd" }));
    expect(res).toEqual({ statut: "ignore", raison: "devise-incorrecte" });
  });

  it("ignore un évènement rejoué (P2002)", async () => {
    tx.payment.findUnique.mockResolvedValue({ id: "pay_1", userId: "u1", amount: 39, status: "PENDING_CARTE", dossierId: null, kind: "AMENDE" });
    tx.stripeEvent.create.mockRejectedValue({ code: "P2002" });
    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));
    expect(res).toEqual({ statut: "ignore", raison: "evenement-deja-traite" });
  });

  it("marque payée une commande liée à un dossier", async () => {
    tx.payment.findUnique.mockResolvedValue({
      id: "pay_1",
      userId: "u1",
      amount: 39,
      status: "PENDING_CARTE",
      dossierId: "d1",
      kind: "AMENDE",
    });
    tx.stripeEvent.create.mockResolvedValue({});
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    tx.dossier.findUnique.mockResolvedValue({ id: "d1", statut: "EN_ATTENTE_PAIEMENT" });
    tx.dossier.update.mockResolvedValue({});
    tx.dossierEvent.create.mockResolvedValue({});

    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));

    expect(res).toEqual({ statut: "paye", dossierId: "d1", userId: "u1" });
    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: { id: "pay_1", status: "PENDING_CARTE" },
      data: expect.objectContaining({
        status: "PAID",
        stripeSessionId: "cs_1",
        stripePaymentIntentId: "pi_1",
        payeLe: expect.any(Date),
      }),
    });
    expect(tx.dossier.update).toHaveBeenCalledWith({
      where: { id: "d1" },
      data: { statut: "PAYE", creditDebite: true },
    });
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("crédite le compte pour un top-up (aucun dossier)", async () => {
    tx.payment.findUnique.mockResolvedValue({
      id: "pay_1",
      userId: "u1",
      amount: 39,
      status: "PENDING_CARTE",
      dossierId: null,
      kind: "AMENDE",
    });
    tx.stripeEvent.create.mockResolvedValue({});
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    tx.user.update.mockResolvedValue({});

    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));

    expect(res).toEqual({ statut: "paye", dossierId: null, userId: "u1" });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { credits: { increment: 1 } },
    });
    expect(tx.dossier.update).not.toHaveBeenCalled();
  });

  it("FPS CCSP (carte) : prépare le CCSP, aucun crédit", async () => {
    tx.payment.findUnique.mockResolvedValue({
      id: "pay_ccsp",
      userId: "u1",
      amount: 29,
      status: "PENDING_CARTE",
      dossierId: "d1",
      kind: "AMENDE",
      offre: "FPS_CCSP",
    });
    tx.stripeEvent.create.mockResolvedValue({});
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    tx.dossier.findUnique.mockResolvedValue({
      id: "d1",
      statut: "ENVOYE",
      statutFps: "REFUS_OU_SILENCE",
    });
    tx.dossier.update.mockResolvedValue({});
    tx.dossierEvent.create.mockResolvedValue({});

    const res = await traiterEvenement(
      dep,
      evenement("checkout.session.completed", { client_reference_id: "pay_ccsp", amount_total: 2900 }),
    );

    expect(res).toEqual({ statut: "paye", dossierId: "d1", userId: "u1" });
    expect(tx.dossier.update).toHaveBeenCalledWith({
      where: { id: "d1" },
      data: { statutFps: "CCSP_PREPARE" },
    });
    expect(tx.user.update).not.toHaveBeenCalled();
  });
});