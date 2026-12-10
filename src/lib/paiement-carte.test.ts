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

describe("traiterEvenement", () => {
  let tx: {
    stripeEvent: { create: ReturnType<typeof vi.fn> };
    payment: { create: ReturnType<typeof vi.fn> };
    dossier: { findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
    dossierEvent: { create: ReturnType<typeof vi.fn> };
  };
  let dep: Dep;

  beforeEach(() => {
    tx = {
      stripeEvent: { create: vi.fn() },
      payment: { create: vi.fn() },
      dossier: { findUnique: vi.fn(), update: vi.fn() },
      dossierEvent: { create: vi.fn() },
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

  it("ignore un dossier introuvable", async () => {
    tx.dossier.findUnique.mockResolvedValue(null);
    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));
    expect(res).toEqual({ statut: "ignore", raison: "dossier-introuvable" });
    expect(tx.stripeEvent.create).not.toHaveBeenCalled();
  });

  it("ignore un dossier non en attente de paiement (déjà payé)", async () => {
    tx.dossier.findUnique.mockResolvedValue({ ...dossierEnAttente, statut: "PAYE" });
    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));
    expect(res).toEqual({ statut: "ignore", raison: "dossier-non-attendu" });
  });

  it("ignore un montant incorrect", async () => {
    tx.dossier.findUnique.mockResolvedValue(dossierEnAttente);
    const evt = evenement("checkout.session.completed", { amount_total: 5000 });
    const res = await traiterEvenement(dep, evt);
    expect(res).toEqual({ statut: "ignore", raison: "montant-incorrect" });
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it("ignore une devise incorrecte", async () => {
    tx.dossier.findUnique.mockResolvedValue(dossierEnAttente);
    const evt = evenement("checkout.session.completed", { currency: "usd" });
    const res = await traiterEvenement(dep, evt);
    expect(res).toEqual({ statut: "ignore", raison: "devise-incorrecte" });
  });

  it("ignore un évènement rejoué (violation d'unicité)", async () => {
    tx.dossier.findUnique.mockResolvedValue(dossierEnAttente);
    tx.stripeEvent.create.mockRejectedValue({ code: "P2002" });
    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));
    expect(res).toEqual({ statut: "ignore", raison: "evenement-deja-traite" });
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it("marque payé, crée le paiement et consigne l'évènement", async () => {
    tx.dossier.findUnique.mockResolvedValue(dossierEnAttente);
    tx.stripeEvent.create.mockResolvedValue({});
    tx.payment.create.mockResolvedValue({});
    tx.dossier.update.mockResolvedValue({});
    tx.dossierEvent.create.mockResolvedValue({});

    const res = await traiterEvenement(dep, evenement("checkout.session.completed"));

    expect(res).toEqual({ statut: "paye", dossierId: "d1" });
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
});