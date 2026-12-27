import { describe, expect, it } from "vitest";
import { parseAttribution } from "./attribution";

describe("parseAttribution", () => {
  it("retient les clés UTM/gclid connues", () => {
    const r = parseAttribution(
      JSON.stringify({ utm_source: "google", utm_campaign: "printemps", gclid: "abc" }),
    );
    expect(r).toEqual({ utm_source: "google", utm_campaign: "printemps", gclid: "abc" });
  });

  it("écarte les clés inconnues et les valeurs non-chaînes", () => {
    const r = parseAttribution(
      JSON.stringify({ utm_source: "google", spam: "x", utm_medium: 42, num_pv: "secret" }),
    );
    expect(r).toEqual({ utm_source: "google" });
  });

  it("tronque à 200 caractères et ignore les valeurs vides", () => {
    const long = "a".repeat(500);
    const r = parseAttribution(
      JSON.stringify({ utm_source: long, utm_campaign: "   " }),
    );
    expect(r.utm_source).toHaveLength(200);
    expect(r.utm_campaign).toBeUndefined();
  });

  it("renvoie {} pour un JSON invalide, non-objet, null ou un File", () => {
    expect(parseAttribution("{pas du json")).toEqual({});
    expect(parseAttribution("42")).toEqual({});
    expect(parseAttribution(JSON.stringify([1, 2]))).toEqual({});
    expect(parseAttribution(null)).toEqual({});
    expect(parseAttribution(new File([""], "x.png"))).toEqual({});
  });
});
