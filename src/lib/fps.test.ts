import { describe, expect, it } from "vitest";
import {
  STATUTS_FPS,
  libelleStatutFps,
  lireStatutFps,
  statutFpsSuivant,
  transitionsFpsAutorisees,
} from "./fps";

describe("statuts FPS", () => {
  it("expose exactement les 7 statuts du cahier des charges", () => {
    expect(STATUTS_FPS).toEqual([
      "A_ENVOYER",
      "RAPO_ENVOYE",
      "ATTENTE_REPONSE",
      "FAVORABLE",
      "REFUS_OU_SILENCE",
      "CCSP_PREPARE",
      "CLOS",
    ]);
  });

  it("progression linéaire", () => {
    expect(statutFpsSuivant("A_ENVOYER")).toBe("RAPO_ENVOYE");
    expect(statutFpsSuivant("RAPO_ENVOYE")).toBe("ATTENTE_REPONSE");
    expect(statutFpsSuivant("CLOS")).toBeNull();
  });

  it("valide ou rejette les valeurs (jamais hors liste)", () => {
    expect(lireStatutFps("A_ENVOYER")).toBe("A_ENVOYER");
    expect(lireStatutFps("INCONNU")).toBeNull();
    expect(lireStatutFps(null)).toBeNull();
  });

  it("libellé ou repli neutre", () => {
    expect(libelleStatutFps("RAPO_ENVOYE")).toBe("RAPO envoyé");
    expect(libelleStatutFps(undefined)).toBe("Statut à préciser");
  });
});

describe("transitionsFpsAutorisees", () => {
  it("suit le parcours et branche sur la réponse", () => {
    expect(transitionsFpsAutorisees("A_ENVOYER")).toEqual(["RAPO_ENVOYE"]);
    expect(transitionsFpsAutorisees("RAPO_ENVOYE")).toEqual(["ATTENTE_REPONSE"]);
    expect(transitionsFpsAutorisees("ATTENTE_REPONSE")).toEqual([
      "FAVORABLE",
      "REFUS_OU_SILENCE",
    ]);
    expect(transitionsFpsAutorisees("REFUS_OU_SILENCE")).toEqual([
      "CCSP_PREPARE",
      "CLOS",
    ]);
    expect(transitionsFpsAutorisees("CLOS")).toEqual([]);
  });
});