import { describe, expect, it } from "vitest";
import {
  SEUILS_ORIENTATION,
  extraireDureeMois,
  orienterSuspension,
} from "./orientation-suspension";

describe("extraireDureeMois", () => {
  it("lit le structuré numérique en priorité", () => {
    expect(extraireDureeMois({ duree_retrait_permis_mois: 6, duree: "3 mois" })).toBe(6);
  });

  it("lit le texte « N mois » en secours", () => {
    expect(extraireDureeMois({ duree: "6 mois" })).toBe(6);
  });

  it("convertit les années", () => {
    expect(extraireDureeMois({ duree: "1 an" })).toBe(12);
  });

  it("duration illisible → null", () => {
    expect(extraireDureeMois({ duree: "indéterminée" })).toBeNull();
    expect(extraireDureeMois(null)).toBeNull();
    expect(extraireDureeMois({})).toBeNull();
  });
});

describe("orienterSuspension", () => {
  it("délai dépassé → AVOCAT (court-circuit, aucune vente)", () => {
    const r = orienterSuspension({
      delegationRecoursDepassee: true,
      motifCorrobore: true,
      urgence: true,
      dureeTotaleMois: 6,
    });
    expect(r.recommandation).toBe("AVOCAT");
  });

  it("aucun motif corroboré → aucune recommandation", () => {
    const r = orienterSuspension({
      delegationRecoursDepassee: false,
      motifCorrobore: false,
      urgence: true,
      dureeTotaleMois: 6,
    });
    expect(r.recommandation).toBe("AUCUNE_RECOMMANDATION");
  });

  it("motif + pas d'urgence → REP seul", () => {
    const r = orienterSuspension({
      delegationRecoursDepassee: false,
      motifCorrobore: true,
      urgence: false,
      dureeTotaleMois: 6,
    });
    expect(r.recommandation).toBe("REP_SEUL");
  });

  it("motif + urgence + suspension assez longue → REP + référé", () => {
    const r = orienterSuspension({
      delegationRecoursDepassee: false,
      motifCorrobore: true,
      urgence: true,
      dureeTotaleMois: 6,
      dureeEcouleeMois: 1,
    });
    expect(r.recommandation).toBe("REP_REFERE");
  });

  it("urgence mais suspension presque terminée (≤ seuil) → REP seul", () => {
    const r = orienterSuspension({
      delegationRecoursDepassee: false,
      motifCorrobore: true,
      urgence: true,
      dureeTotaleMois: 3,
      dureeEcouleeMois: 1.5, // restant 1.5 mois ≤ 2
    });
    expect(r.recommandation).toBe("REP_SEUL");
  });

  it("urges + durée restante exactement au seuil → REP seul (borne inclusive)", () => {
    const seuil = SEUILS_ORIENTATION.dureeRestanteMinimaleMois;
    const r = orienterSuspension({
      delegationRecoursDepassee: false,
      motifCorrobore: true,
      urgence: true,
      dureeTotaleMois: seuil,
      dureeEcouleeMois: 0,
    });
    expect(r.recommandation).toBe("REP_SEUL");
  });

  it("urgence + durée inconnue → REP + référé (conservateur : on ne présume pas une durée courte)", () => {
    const r = orienterSuspension({
      delegationRecoursDepassee: false,
      motifCorrobore: true,
      urgence: true,
      dureeTotaleMois: null,
    });
    expect(r.recommandation).toBe("REP_REFERE");
  });
});