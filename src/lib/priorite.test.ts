import { describe, it, expect } from "vitest";
import { scorePriorite, libellePriorite } from "./priorite";

const JOUR_MS = 24 * 60 * 60 * 1000;
const demain = new Date(Date.now() + JOUR_MS);
const dans30jours = new Date(Date.now() + 30 * JOUR_MS);
const hier = new Date(Date.now() - JOUR_MS);
const ilY10jours = new Date(Date.now() - 10 * JOUR_MS);

describe("scorePriorite", () => {
  it("classe un dossier échu avant un dossier à J-1", () => {
    const sEchu = scorePriorite(hier, demain);
    const sJ1 = scorePriorite(demain, demain);
    expect(sEchu).toBeGreaterThan(sJ1);
  });

  it("classe un dossier à J-1 avant un dossier à J-30", () => {
    const sJ1 = scorePriorite(demain, demain);
    const sJ30 = scorePriorite(dans30jours, demain);
    expect(sJ1).toBeGreaterThan(sJ30);
  });

  it("classe un dossier plus ancien avant un plus récent (même urgence)", () => {
    const ancien = new Date(Date.now() - 10 * JOUR_MS);
    const recent = new Date(Date.now() - 1 * JOUR_MS);
    const sAncien = scorePriorite(dans30jours, ancien);
    const sRecent = scorePriorite(dans30jours, recent);
    expect(sAncien).toBeGreaterThan(sRecent);
  });

  it("sans dateLimite, utilise uniquement l'ancienneté", () => {
    const ancien = new Date(Date.now() - 20 * JOUR_MS);
    const recent = new Date(Date.now());
    expect(scorePriorite(null, ancien)).toBeGreaterThan(
      scorePriorite(null, recent),
    );
  });

  it("un dossier sans dateLimite est moins prioritaire qu'un dossier urgent", () => {
    const sSans = scorePriorite(null, ilY10jours);
    const sUrgent = scorePriorite(demain, demain);
    expect(sUrgent).toBeGreaterThan(sSans);
  });

  it("un dossier échu depuis 10j est plus urgent qu'un échu depuis 1j", () => {
    const s10 = scorePriorite(ilY10jours, demain);
    const s1 = scorePriorite(hier, demain);
    expect(s10).toBeGreaterThan(s1);
  });

  it("score minimal = 0 pour un dossier créé à l'instant sans dateLimite", () => {
    expect(scorePriorite(null, new Date())).toBe(0);
  });
});

describe("libellePriorite", () => {
  it("retourne 'Échu' en rouge pour une date dépassée", () => {
    const r = libellePriorite(hier);
    expect(r.label).toBe("Échu");
    expect(r.color).toBe("red");
  });

  it("retourne J-1 en rouge", () => {
    const r = libellePriorite(demain);
    expect(r.label).toBe("J-1");
    expect(r.color).toBe("red");
  });

  it("retourne J-7 en ambre", () => {
    const d = new Date(Date.now() + 7 * JOUR_MS);
    const r = libellePriorite(d);
    expect(r.label).toBe("J-7");
    expect(r.color).toBe("amber");
  });

  it("retourne J-15 en vert", () => {
    const d = new Date(Date.now() + 15 * JOUR_MS);
    const r = libellePriorite(d);
    expect(r.label).toBe("J-15");
    expect(r.color).toBe("green");
  });

  it("retourne '—' sans dateLimite", () => {
    const r = libellePriorite(null);
    expect(r.label).toBe("—");
    expect(r.color).toBe("zinc");
  });
});