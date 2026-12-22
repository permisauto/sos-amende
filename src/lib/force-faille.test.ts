import { describe, expect, it } from "vitest";
import { infererForceFaille } from "./force-faille";

describe("infererForceFaille", () => {
  it("seed → FORTE", () => {
    expect(
      infererForceFaille({ id: "faille-prescription-1-an", regle: "", source: "", jurisprudence: [] }),
    ).toBe("FORTE");
  });

  it("« à confirmer » dans la règle → FAIBLE", () => {
    expect(
      infererForceFaille({
        id: "faille-fps-06-carte-mobilite-inclusion",
        regle: "… ⚠️ arrêté local à confirmer par le juriste.",
        source: "Légifrance",
        jurisprudence: [],
      }),
    ).toBe("FAIBLE");
  });

  it("« fait à établir » dans la règle → MOYENNE", () => {
    expect(
      infererForceFaille({
        id: "faille-fps-09-horodateur-panne",
        regle: "… fait à établir.",
        source: "Légifrance",
        jurisprudence: [],
      }),
    ).toBe("MOYENNE");
  });

  it("jurisprudence vérifiée → FORTE", () => {
    expect(
      infererForceFaille({
        id: "faille-x",
        regle: "Règle quelconque.",
        source: "Légifrance",
        jurisprudence: [{ verifiee: true, reference: "CE 2021" }],
      }),
    ).toBe("FORTE");
  });

  it("jurisprudence non vérifiée → MOYENNE", () => {
    expect(
      infererForceFaille({
        id: "faille-y",
        regle: "Règle quelconque.",
        source: "Légifrance",
        jurisprudence: [{ verifiee: false, reference: "CE 2021" }],
      }),
    ).toBe("MOYENNE");
  });

  it("source « à confirmer » → FAIBLE", () => {
    expect(
      infererForceFaille({
        id: "faille-z",
        regle: "Règle.",
        source: "Légifrance (à confirmer)",
        jurisprudence: [],
      }),
    ).toBe("FAIBLE");
  });

  it("défaut → MOYENNE (neutre)", () => {
    expect(
      infererForceFaille({ id: "faille-w", regle: "Règle.", source: "Légifrance", jurisprudence: [] }),
    ).toBe("MOYENNE");
  });
});