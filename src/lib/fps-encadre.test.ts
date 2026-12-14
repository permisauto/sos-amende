import { describe, expect, it } from "vitest";
import {
  CONFIG_FPS,
  ETAPES_ENCADRE_FPS,
  TEXTE_ENCADRE_FPS,
  estEtapeFpsEncadree,
} from "./fps-encadre";

describe("encadré FPS", () => {
  it("expose les valeurs de configuration (pas de dur dans le texte)", () => {
    expect(CONFIG_FPS.delaiPaiementMois).toBe(3);
    expect(CONFIG_FPS.majorationPourcent).toBe(20);
    expect(CONFIG_FPS.majorationMinimumEuros).toBe(50);
    // Le texte reflète bien les valeurs de config (interpolation).
    expect(TEXTE_ENCADRE_FPS).toContain("3 mois");
    expect(TEXTE_ENCADRE_FPS).toContain("20 %");
    expect(TEXTE_ENCADRE_FPS).toContain("50 €");
    expect(TEXTE_ENCADRE_FPS).toContain("ne suspend pas le délai de paiement");
  });

  it("liste exactement les 5 étapes d'affichage", () => {
    expect(ETAPES_ENCADRE_FPS).toEqual([
      "information",
      "avant-paiement-etape-1",
      "lettre-rapo",
      "rappels",
      "proposition-etape-2",
    ]);
  });

  it("estEtapeFpsEncadree : vrai pour les 5 étapes, faux sinon", () => {
    for (const e of ETAPES_ENCADRE_FPS) expect(estEtapeFpsEncadree(e)).toBe(true);
    expect(estEtapeFpsEncadree("autre")).toBe(false);
    expect(estEtapeFpsEncadree(null)).toBe(false);
    expect(estEtapeFpsEncadree(undefined)).toBe(false);
  });
});