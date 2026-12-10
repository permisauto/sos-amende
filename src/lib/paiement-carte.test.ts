import { beforeEach, describe, expect, it, vi } from "vitest";
import { traiterEvenement } from "./paiement-carte";

type Dep = Parameters<typeof traiterEvenement>[0];

function session(partiel: Record<string, unknown> = {}) {
  return {
    id: "cs_1",
    client_reference_id: "d1",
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

const dossierEnAttente = {
  id: "d1",
  type: "AMENDE",
  voieProcedure: "AMENDE_FORFAITAIRE",
  userId: "u1",
  statut: "EN_ATTENTE_PAIEMENT",
};

const commandeEnAttente = {
  id: "cmd_1",
  userId: "u1",
  amount: 39,
  status: "PENDING_CARTE",
};

describe("traiterEvenement", () => {
  let tx: {
    stripeEvent: { create: ReturnType<typeof vi.fn> };
    payment: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    dossier: { findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
    dossierEvent: { create: ReturnType<typeof vi.fn> };
    user: { update: ReturnType<typeof vi.fn> };
  };
  let dep: Dep;

  beforeEach(() => {
    tx = {
      stripeEvent: { create: vi.fn() },
      payment: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
      dossier: { findUnique: vi.fn(), update: vi.fn() },
      dossierEvent: { create: vi.fn() },
      user: { update: vi.fn() },
    };
    // `$transaction` exécute le callback avec notre `tx` mocké.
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
    const evt = evenement("checkout.session.completed", { payment_status: "unpaid" });
    const res = await traiterEvenement(dep, evt);
    expect(res).toEqual({ statut: "ignore", raison: "payment-status-non-paye" });
  });

  // —— Flux dossier ——

  it("ignore un dossier non en attente de paiement (déjà payé)", async () => {
    tx.dossier.findUnique.mockResolvedValue({ ...dossierEnAttente, statut: "PAYE" });
    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));
    expect(res).toEqual({ statut: "ignore", raison: "dossier-non-attendu" });
  });

  it("ignore un montant incorrect (dossier)", async () => {
    tx.dossier.findUnique.mockResolvedValue(dossierEnAttente);
    const evt = evenement("checkout.session.completed", { amount_total: 5000 });
    const res = await traiterEvenement(dep, evt);
    expect(res).toEqual({ statut: "ignore", raison: "montant-incorrect" });
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it("ignore une devise incorrecte (dossier)", async () => {
    tx.dossier.findUnique.mockResolvedValue(dossierEnAttente);
    const evt = evenement("checkout.session.completed", { currency: "usd" });
    const res = await traiterEvenement(dep, evt);
    expect(res).toEqual({ statut: "ignore", raison: "devise-incorrecte" });
  });

  it("ignore un évènement rejoué (P2002) sans double transition", async () => {
    tx.dossier.findUnique.mockResolvedValue(dossierEnAttente);
    tx.stripeEvent.create.mockRejectedValue({ code: "P2002" });
    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));
    expect(res).toEqual({ statut: "ignore", raison: "evenement-deja-traite" });
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it("marque payé un dossier, crée le paiement et consigne l'évènement", async () => {
    tx.dossier.findUnique.mockResolvedValue(dossierEnAttente);
    tx.stripeEvent.create.mockResolvedValue({});
    tx.payment.create.mockResolvedValue({});
    tx.dossier.update.mockResolvedValue({});
    tx.dossierEvent.create.mockResolvedValue({});

    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));

    expect(res).toEqual({ statut: "paye", dossierId: "d1", userId: "u1" });
    expect(tx.stripeEvent.create).toHaveBeenCalledWith({
      data: { id: "evt_1", type: "checkout.session.completed", dossierId: "d1" },
    });
    expect(tx.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "u1",
        dossierId: "d1",
        status: "PAID",
        kind: "AMENDE",
        mode: "CARTE",
        stripeSessionId: "cs_1",
        stripePaymentIntentId: "pi_1",
        amount: 39,
      }),
    });
    expect(tx.dossier.update).toHaveBeenCalledWith({
      where: { id: "d1" },
      data: { statut: "PAYE", creditDebite: true },
    });
  });

  // —— Flux top-up invité (pas de dossier) ——

  function evenementTopUp(partiel: Record<string, unknown> = {}) {
    return evenement("checkout.session.completed", {
      client_reference_id: "cmd_1",
      ...partiel,
    });
  }

  it("ignore une référence sans dossier ni commande", async () => {
    tx.dossier.findUnique.mockResolvedValue(null);
    tx.payment.findUnique.mockResolvedValue(null);
    const res = await traiterEvenement(dep, evenementTopUp());
    expect(res).toEqual({ statut: "ignore", raison: "commande-introuvable" });
  });

  it("ignore une commande déjà payée (top-up)", async () => {
    tx.dossier.findUnique.mockResolvedValue(null);
    tx.payment.findUnique.mockResolvedValue({ ...commandeEnAttente, status: "PAID" });
    const res = await traiterEvenement(dep, evenementTopUp());
    expect(res).toEqual({ statut: "ignore", raison: "commande-non-attendue" });
  });

  it("ignore un montant incorrect (top-up)", async () => {
    tx.dossier.findUnique.mockResolvedValue(null);
    tx.payment.findUnique.mockResolvedValue(commandeEnAttente);
    const res = await traiterEvenement(dep, evenementTopUp({ amount_total: 5000 }));
    expect(res).toEqual({ statut: "ignore", raison: "montant-incorrect" });
  });

  it("marque payé une commande top-up et crédite le compte", async () => {
    tx.dossier.findUnique.mockResolvedValue(null);
    tx.payment.findUnique.mockResolvedValue(commandeEnAttente);
    tx.stripeEvent.create.mockResolvedValue({});
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    tx.user.update.mockResolvedValue({});

    const res = await traiterEvenement(dep, evenementTopUp());

    expect(res).toEqual({ statut: "paye", dossierId: null, userId: "u1" });
    expect(tx.stripeEvent.create).toHaveBeenCalledWith({
      data: { id: "evt_1", type: "checkout.session.completed", dossierId: null },
    });
    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: { id: "cmd_1", status: "PENDING_CARTE" },
      data: expect.objectContaining({
        status: "PAID",
        stripeSessionId: "cs_1",
        stripePaymentIntentId: "pi_1",
        payeLe: expect.any(Date),
      }),
    });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { credits: { increment: 1 } },
    });
  });
});