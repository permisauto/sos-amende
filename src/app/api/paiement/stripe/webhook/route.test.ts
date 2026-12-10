import { describe, expect, it, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
}));

vi.mock("@/lib/stripe-webhook", () => ({
  verifierSignatureStripe: vi.fn(),
}));

vi.mock("@/lib/paiement-carte", () => ({
  traiterEvenement: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: m.userFindUnique } },
}));

vi.mock("@/lib/notifications", () => ({
  notifierPaiementCarte: vi.fn(),
  notifierPaiementCarteCredit: vi.fn(),
}));

import { verifierSignatureStripe } from "@/lib/stripe-webhook";
import { traiterEvenement } from "@/lib/paiement-carte";
import { notifierPaiementCarte, notifierPaiementCarteCredit } from "@/lib/notifications";
import { POST } from "./route";

const mockVerifier = verifierSignatureStripe as ReturnType<typeof vi.fn>;
const mockTraiter = traiterEvenement as ReturnType<typeof vi.fn>;
const mockNotifierCarte = notifierPaiementCarte as ReturnType<typeof vi.fn>;
const mockNotifierCarteCredit = notifierPaiementCarteCredit as ReturnType<typeof vi.fn>;

function requete(corps: string, signature: string | null = "t=1,v1=sig"): Request {
  return new Request("http://localhost/api/paiement/stripe/webhook", {
    method: "POST",
    headers: signature ? { "stripe-signature": signature } : {},
    body: corps,
  });
}

const corpsValide = JSON.stringify({
  id: "evt_1",
  type: "checkout.session.completed",
  data: { object: { id: "cs_1", client_reference_id: "d1" } },
});

beforeEach(() => {
  vi.clearAllMocks();
  mockVerifier.mockReturnValue({ ok: true });
  mockTraiter.mockResolvedValue({ statut: "paye", dossierId: "d1", userId: "u1" });
  m.userFindUnique.mockResolvedValue(null);
  mockNotifierCarte.mockResolvedValue(false);
  mockNotifierCarteCredit.mockResolvedValue(false);
});

describe("POST /api/paiement/stripe/webhook", () => {
  it("retourne 400 si la signature est invalide", async () => {
    mockVerifier.mockReturnValue({ ok: false, raison: "signature-invalide" });
    const res = await POST(requete(corpsValide));
    expect(res.status).toBe(400);
    expect(mockTraiter).not.toHaveBeenCalled();
  });

  it("retourne 500 si le secret est manquant (config serveur)", async () => {
    mockVerifier.mockReturnValue({ ok: false, raison: "secret-manquant" });
    const res = await POST(requete(corpsValide));
    expect(res.status).toBe(500);
    expect(mockTraiter).not.toHaveBeenCalled();
  });

  it("retourne 400 si le corps n'est pas du JSON valide", async () => {
    const res = await POST(requete("pas-du-json"));
    expect(res.status).toBe(400);
    expect(mockTraiter).not.toHaveBeenCalled();
  });

  it("retourne 400 si l'évènement est mal formé", async () => {
    const res = await POST(requete(JSON.stringify({ foo: "bar" })));
    expect(res.status).toBe(400);
    expect(mockTraiter).not.toHaveBeenCalled();
  });

  it("retourne 200 et délègue à traiterEvenement quand tout est valide", async () => {
    const res = await POST(requete(corpsValide));
    expect(res.status).toBe(200);
    expect(mockTraiter).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: "evt_1", type: "checkout.session.completed" }),
    );
  });

  it("retourne 200 même quand l'évènement est ignoré", async () => {
    mockTraiter.mockResolvedValue({ statut: "ignore", raison: "montant-incorrect" });
    const res = await POST(requete(corpsValide));
    expect(res.status).toBe(200);
  });

  it("retourne 500 en cas d'erreur interne", async () => {
    mockTraiter.mockRejectedValue(new Error("db down"));
    const res = await POST(requete(corpsValide));
    expect(res.status).toBe(500);
  });

  it("notifie le client (dossier) quand le dossier est marqué payé", async () => {
    m.userFindUnique.mockResolvedValue({
      email: "jean@test.local",
      name: "Jean DUPONT",
    });
    const res = await POST(requete(corpsValide));
    expect(res.status).toBe(200);
    expect(mockNotifierCarte).toHaveBeenCalledWith("jean@test.local", "Jean DUPONT");
    expect(mockNotifierCarteCredit).not.toHaveBeenCalled();
  });

  it("notifie le client (crédit) pour un top-up invité", async () => {
    mockTraiter.mockResolvedValue({ statut: "paye", dossierId: null, userId: "u1" });
    m.userFindUnique.mockResolvedValue({
      email: "jean@test.local",
      name: "Jean DUPONT",
    });
    const res = await POST(requete(corpsValide));
    expect(res.status).toBe(200);
    expect(mockNotifierCarteCredit).toHaveBeenCalledWith(
      "jean@test.local",
      "Jean DUPONT",
    );
    expect(mockNotifierCarte).not.toHaveBeenCalled();
  });
});