import { describe, expect, it } from "vitest";
import {
  CONFIG_FPS_DELAIS,
  calculerEcheancesFps,
  joursRestantsAvant,
  rappelsPaiementFps,
} from "./fps-delais";

describe("échéances FPS", () => {
  it("calcule RAPO +1 mois et paiement +3 mois à partir de la notification", () => {
    const r = calculerEcheancesFps({ dateNotification: "2026-01-15" });
    // RAPO : 15/02 est un dimanche → reporté lundi 16/02.
    expect(r.echeanceRapo?.toISOString().slice(0, 10)).toBe("2026-02-16");
    // Paiement : 15/04 est un mercredi ouvrable → pas de report.
    expect(r.dateLimitePaiement?.toISOString().slice(0, 10)).toBe("2026-04-15");
    // Sans rejet ni silence, pas d'échéance CCSP.
    expect(r.echeanceCcsp).toBeNull();
  });

  it("ouvre l'échéance CCSP +1 mois après un rejet explicite", () => {
    const r = calculerEcheancesFps({
      dateNotification: "2026-01-15",
      dateRejet: "2026-03-01",
    });
    expect(r.echeanceCcsp?.toISOString().slice(0, 10)).toBe("2026-04-01");
  });

  it("ouvre l'échéance CCSP +1 mois après le silence constaté", () => {
    const r = calculerEcheancesFps({
      dateNotification: "2026-01-15",
      silenceConstate: true,
    });
    expect(r.echeanceCcsp?.toISOString().slice(0, 10)).toBe("2026-02-16");
  });

  it("date invalide → échéances null", () => {
    const r = calculerEcheancesFps({ dateNotification: "n'importe quoi" });
    expect(r.echeanceRapo).toBeNull();
    expect(r.dateLimitePaiement).toBeNull();
  });

  it("les jours restants et les rappels J-15/J-3 découlent des échéances", () => {
    const r = calculerEcheancesFps({ dateNotification: "2026-01-15" });
    const rappels = rappelsPaiementFps(r.dateLimitePaiement);
    expect(rappels.map((x) => x.jours)).toEqual([15, 3]);
    expect(rappels[0].date.toISOString().slice(0, 10)).toBe("2026-03-31");
  });

  it("expose les seuils en configuration", () => {
    expect(CONFIG_FPS_DELAIS.rapoMois).toBe(1);
    expect(CONFIG_FPS_DELAIS.paiementMois).toBe(3);
    expect(CONFIG_FPS_DELAIS.rappelsJours).toEqual([15, 3]);
  });
});