import { expect, test } from "bun:test";
import { detailsNeeded, durationFits, firstLook } from "./first-look";
import { FACT_TOPICS } from "./funding";
import { grantWarning } from "./grants";
import type { Award, Grant, Tender } from "./types";

const tender = (id: string, extra: Partial<Tender> = {}): Tender => ({
  id, title: "Betrieb einer Kubernetes Cloudplattform", titleEn: null, buyer: "Stadt Test", buyerCity: null, publishedAt: "2026-12-01",
  deadline: "2027-01-10", cpv: ["72222300"], descriptions: ["Betrieb einer Kubernetes Cloudplattform"], selectionCriteria: [], awardCriteria: [],
  estimatedValueEur: null, url: "", ...extra,
});
const check = async () => ({ facts: [], manualChecks: [], note: "" });

test("always asks the expert's questions first, then only what the tenders mention, most common first", () => {
  const needed = detailsNeeded([
    tender("1", { selectionCriteria: ["Mindestens zwei Referenzen", "ISO 27001 Zertifikat", "Umsatz der letzten drei Jahre"] }),
    tender("2", { selectionCriteria: ["Drei Referenzprojekte der letzten drei Jahre"] }),
  ]);
  expect(needed.map((n) => [n.topic, n.askedBy])).toEqual([
    ["Purpose", 0], ["Project start", 0], ["Staff", 0], ["Yearly turnover", 1], ["Linked companies", 0], ["Earlier public funding", 0],
    ["References", 2], ["Certificates", 1],
  ]);
});

test("contract length: fits, does not fit, unknown", () => {
  expect(durationFits(tender("1", { durationMonths: 24 }), 24)).toBe(true);
  expect(durationFits(tender("1", { durationMonths: 48 }), 12)).toBe(false);
  expect(durationFits(tender("1", { durationMonths: null }), 12)).toBeNull();
  expect(durationFits(tender("1", { durationMonths: 12 }), null)).toBeNull();
});

test("says 'strong' only with a past win, and puts the wrong length last", async () => {
  const awards: Award[] = [{ id: "a", title: "Betrieb einer Kubernetes Cloudplattform", buyer: "Land Test", publishedAt: "2026-01-01", cpv: ["72222300"],
    winners: [{ name: "Muster Cloud GmbH", size: "small", city: null }], bidCounts: [2], url: "" }];
  const search = async () => [tender("long", { durationMonths: 96 }), tender("good", { durationMonths: 24, title: "Kubernetes Cloudplattform für Schulen" })];
  const ask = (companyName: string) => firstLook({ companyName, purpose: "Kubernetes cloud platform", durationMonths: 24 }, { check, search, awards, grants: [], saved: [] });

  const unknown = await ask("Andere Firma GmbH");
  expect(unknown.tenders.map((t) => [t.tender.id, t.view])).toEqual([["good", "possible"], ["long", "possible"]]);
  const winner = await ask("Muster Cloud GmbH");
  expect(winner.tenders.every((t) => t.view === "strong")).toBe(true);
  expect(winner.tenders[0].competition.competitors.map((c) => c.name)).not.toContain("Muster Cloud GmbH");
});

test("project facts for grants are asked only when grants are shown", () => {
  const topics = (grants: Grant[]) => detailsNeeded([], grants).map((n) => n.topic);
  expect(topics([{ id: "fdb-1" } as Grant])).toContain("Research and development");
  expect(topics([])).not.toContain("Research and development");
});

test("a paused programme carries a warning", () => {
  expect(grantWarning({ title: "FuE-Einzelprojekte aus dem Zentralen Innovationsprogramm Mittelstand (ZIM)" })).toContain("7 July 2026");
  expect(grantWarning({ title: "Digitalbonus Bayern" })).toBeNull();
});

test("every fact the funding rules read is asked under exactly that topic name", () => {
  const programme = { id: "g", title: "Förderung", funder: "", level: "federal", regions: [], fundingTypes: ["grant"], summary: "", description: "", requirements: "", deadline: null, deadlineNote: "", keywords: [], applyBeforeStart: true, url: "", source: "" } as Grant;
  const asked = detailsNeeded([], [programme]).map((q) => q.topic);
  for (const topic of FACT_TOPICS) expect(asked).toContain(topic);
});
