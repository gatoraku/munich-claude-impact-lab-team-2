/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { goesLast, isOpenCompetition, restrictionMark, restrictionOf } from "./access";
import type { AskJson } from "./claude";
import { dataFor, infoFor } from "./countries";
import { firstLook } from "./first-look";
import { matchGrants, matchProfile } from "./pipeline";
import type { Profile, Tender } from "./types";

const today = "2026-12-10";
const us = await dataFor("US"), ca = await dataFor("CA");
const tender = (extra: Partial<Tender>): Tender => ({
  id: "us-1", title: "Janitorial Services", titleEn: null, buyer: "Test Agency", buyerCity: null, publishedAt: "2026-12-01", deadline: "2027-01-10", cpv: [], descriptions: ["Daily cleaning."], selectionCriteria: [], awardCriteria: [], estimatedValueEur: null, url: "https://example.org", ...extra,
});
const profile = (country: string | null): Profile => ({
  companyName: "Example Company", website: null, summary: "", services: ["Office cleaning"], technologies: [], city: null, country, size: "small", references: [], certifications: [], languages: [], openQuestions: [],
});
const texts = (t: Tender) => [...t.selectionCriteria, ...t.descriptions, t.title];

describe("who may bid", () => {
  test("a set-aside is missing for a company from elsewhere and open for one from the USA", () => {
    const t = tender({ selectionCriteria: ["Set-aside: Small Business Set Aside - Total"] }), r = restrictionOf(t)!;
    expect(restrictionMark(r, t.id, "Germany")).toMatchObject({ status: "missing", mandatory: true, quote: "Set-aside: Small Business Set Aside - Total", evidence: "The profile says the company is based in Germany." });
    expect(restrictionMark(r, t.id, "United States").status).toBe("ask");
    expect(restrictionMark(r, t.id, null).status).toBe("ask");
    expect([goesLast(t, "Germany"), goesLast(t, null), goesLast(t, "USA")]).toEqual([true, true, false]);
  });
  test.each(["Set-aside: None. Response due in January.", "Set-aside: This acquisition will not be set aside.", "This acquisition is not set-aside for small business concerns.", "Set-Aside: Full and Open Competition."])("%p is no restriction", (text) =>
    expect(restrictionOf(tender({ descriptions: [text] }))).toBeNull());
  test("a partial set-aside is shown but not moved down", () => {
    const t = tender({ selectionCriteria: ["Set-aside: Small Business Set Aside - Partial"] });
    expect(restrictionOf(t)!.warning).toContain("Part of this contract");
    expect(goesLast(t, "Germany")).toBe(false);
  });
  test("Canada: trading partners may include other countries, so nothing is called missing", () => {
    const t = tender({ id: "ca-1", descriptions: ["This solicitation is open only to Canadian suppliers and to Suppliers of an applicable trading partner."] });
    expect(restrictionMark(restrictionOf(t)!, t.id, "Germany").status).toBe("ask");
    expect(goesLast(t, "Germany")).toBe(false);
    expect(restrictionOf(tender({ id: "ca-2", selectionCriteria: ["Procurement method: Competitive - Selective tendering"] }))!.warning).toContain("already qualified or invited");
    expect(restrictionOf(tender({ id: "ca-3", descriptions: ["Set-aside under the Procurement Strategy for Indigenous Business: This procurement is not subject to any set-asides."] }))).toBeNull();
  });
  test("only US and Canadian notices are read this way", () => expect(restrictionOf(tender({ id: "uk-1", selectionCriteria: ["Set-aside: Small Business Set Aside - Total"] }))).toBeNull());
  test("every quote stands word for word in its notice", () => {
    for (const t of [...us.tenders, ...ca.tenders]) { const r = restrictionOf(t); if (r) expect(texts(t).some((x) => x.includes(r.quote))).toBe(true); }
  });
  test("sole source and requests for information are left out", () => {
    expect(isOpenCompetition(tender({ title: "Pump, sole source" }))).toBe(false);
    expect(isOpenCompetition(tender({ descriptions: ["The agency intends to award a sole source contract to one company."] }))).toBe(false);
    expect(isOpenCompetition(tender({}))).toBe(true);
  });
});

describe("USA and Canada through the whole check", () => {
  const ask: AskJson = (async ({ system }: { system: string }) => (system.includes("<tenders>") ? { ids: [] } : { fit: "partial", summary: "Fits.", marks: [], tips: [] })) as AskJson;
  const goal = { purpose: "office cleaning", durationMonths: null };
  test("a German company sees open tenders first, and a warning on the others", async () => {
    const out = await matchProfile(profile("Germany"), goal, 5, { country: "US", ask, today });
    expect(out).toMatchObject({ country: "US", live: false, partial: false });
    expect(out.matches).toHaveLength(5);
    const last = out.matches.map((m) => goesLast(m.tender, "Germany"));
    expect(last).toEqual([...last].sort());
    expect(last[0]).toBe(false);
    expect(out.matches.every((m) => m.tender.estimatedValueEur === null && !m.tender.estimatedValue)).toBe(true);
  });
  test("a restricted tender starts with that requirement and is probably not a fit from abroad", async () => {
    const out = await matchProfile(profile("Germany"), { purpose: "landscaping", durationMonths: null }, 7, { country: "US", ask, today });
    const kept = out.matches.filter((m) => goesLast(m.tender, "Germany"));
    expect(kept.length).toBeGreaterThan(0);
    for (const m of kept) { expect(m.marks[0]!.status).toBe("missing"); expect(m.eligibility.level).toBe("unlikely"); expect(m.warning).toBeTruthy(); }
  });
  test("Canada has no grants, says so, and asks Claude nothing", async () => {
    const out = await matchGrants(profile("Germany"), goal, 5, { country: "CA" });
    expect(out).toMatchObject({ grants: [], partial: false, country: "CA" });
    expect(out.note).toContain("no list of open funding programmes in Canada");
  });
  test.each(["US", "CA"] as const)("%s first look: own currency, credit, no euros", async (country) => {
    const look = await firstLook({ companyName: "Example Company", purpose: "office cleaning", durationMonths: null }, { country, today, check: async () => ({ facts: [], manualChecks: [], note: "" }) });
    expect(look.tenders).toHaveLength(5);
    expect(look.credit).toBe(infoFor(country).credit);
    expect(JSON.stringify([look.detailsNeeded, look.note])).not.toMatch(/EUR|€|German/);
    expect(JSON.stringify(look.detailsNeeded)).toContain(infoFor(country).currency);
  });
});
