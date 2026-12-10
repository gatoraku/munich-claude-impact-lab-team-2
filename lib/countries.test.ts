/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { AskJson } from "./claude";
import { rulesAbroad as coachRules } from "./coach";
import { abroadOf, COUNTRIES, countryOf, dataFor, infoFor } from "./countries";
import { firstLook } from "./first-look";
import { previousRounds } from "./history";
import { checkTender, shortlist } from "./match";
import { partnerMessage } from "./outreach";
import { applicationPack } from "./pack";
import { candidatesAbroad } from "./pipeline";
import { readCountry } from "./requests";
import { searchEnglish } from "./search-en";
import { competitionAbroad } from "./awards-en";
import type { Award, Profile, Tender } from "./types";

const today = "2026-12-10";
const uk = await dataFor("UK");
const GERMAN = /[äöüß]|Eignungsleihe|Bietergemeinschaft|Mindestanforderung|\bGerman/i;
const profile: Profile = {
  companyName: "Example Ltd", website: null, summary: "", services: ["Office cleaning"], technologies: [], city: "Leeds", country: "UK", size: "small",
  references: [], certifications: [], languages: [], openQuestions: [],
};
const tender = (extra: Partial<Tender> = {}): Tender => ({
  id: "uk-fts-1", title: "Office Cleaning Services", titleEn: null, buyer: "Test Council", buyerCity: "Leeds", publishedAt: "2026-12-01", deadline: "2027-01-10", cpv: ["90919200"],
  descriptions: ["Daily cleaning of two council offices in Leeds."], selectionCriteria: ["Bidders must have three years of experience."], awardCriteria: [], estimatedValueEur: null, url: "https://example.org", ...extra,
});
function fake(reply: unknown) {
  const calls: Parameters<AskJson>[0][] = [];
  const ask: AskJson = async (args) => { calls.push(args); return reply as never; };
  return { ask, calls };
}

test("the country comes from the request or the id, and Germany is the default", () => {
  expect(readCountry({})).toBe("DE");
  expect(readCountry({ country: "UK" })).toBe("UK");
  expect(() => readCountry({ country: "FR" })).toThrow();
  expect(countryOf("uk-fts-1")).toBe("UK");
  for (const id of ["858213-2026", "fdb-bund-x", "eu-horizon-1", ""]) expect(abroadOf(id)).toBeNull();
});

describe("saved data", () => {
  for (const code of Object.keys(COUNTRIES) as (keyof typeof COUNTRIES)[]) test(`${code}: ids, currency, no contact details`, async () => {
    const { tenders, awards, grants } = await dataFor(code);
    const info = infoFor(code), prefix = `${code.toLowerCase()}-`;
    expect([...tenders, ...awards, ...grants].every((x) => x.id.startsWith(prefix))).toBe(true);
    for (const t of tenders) {
      expect(t.estimatedValueEur).toBeNull();
      if (t.estimatedValue) expect(t.estimatedValue.currency).toBe(info.currency);
    }
    expect(JSON.stringify([tenders, awards])).not.toMatch(/[\w.+-]+@[\w-]+\.\w/);
    expect(new Set(tenders.map((t) => t.id)).size).toBe(tenders.length);
  });
  test("UK: nothing that closed on the day of the download, no length of one month for lists that stay open", () => {
    for (const t of uk.tenders) {
      expect(t.deadline > "2026-12-10").toBe(true);
      if (Date.parse(t.deadline) - Date.parse(t.publishedAt) > 300 * 86_400_000) expect(t.durationMonths).toBeNull();
    }
  });
});

describe("searchEnglish", () => {
  const titles = (purpose: string) => searchEnglish(purpose, uk.tenders, { today, limit: 5 }).map((h) => h.tender.title);
  test.each([
    ["cyber security", /cyber/i], ["penetration testing", /cyber|testing/i], ["office cleaning", /clean/i], ["Gebäudereinigung", /clean/i], ["landscaping", /grounds|grass|landscap|tree/i],
    ["staff training", /train|course/i], ["school catering", /cater/i],
  ])("%p finds fitting titles", (purpose, title) => {
    expect(titles(purpose).length).toBeGreaterThan(0);
    for (const t of titles(purpose)) expect(t).toMatch(title);
  });
  test("finds nothing rather than something unrelated", () => {
    expect(titles("submarine periscope polishing")).toEqual([]);
    expect(searchEnglish("app", [tender({ title: "Strategic approach to appliances", descriptions: [] })], { today })).toEqual([]);
  });
  test("a closed notice is never shown", () => expect(searchEnglish("cleaning", [tender({ deadline: today })], { today })).toEqual([]));
  test("candidates for Claude hold no other trades", () => {
    const list = candidatesAbroad(profile, { purpose: "office cleaning", durationMonths: null }, uk.tenders, today);
    expect(list.length).toBeGreaterThan(15);
    expect(list.filter((t) => /clean|909/i.test(`${t.title} ${t.cpv.join()} ${t.descriptions.join()}`)).length).toBe(list.length);
  });
});

test("winners are named only for the same kind of work", () => {
  const award = (id: string, title: string, cpv: string, name: string): Award => ({ id, title, buyer: "Other Council", publishedAt: "2026-11-01", cpv: [cpv], winners: [{ name, size: "unknown", city: null }], bidCounts: [3], url: "" });
  const c = competitionAbroad(tender(), [award("uk-a", "Cleaning Services", "90919200", "Clean Ltd"), award("uk-b", "Office Furniture", "39130000", "Desk Ltd"), award("uk-c", "Management Services", "90919200", "Vague Ltd")]);
  expect(c.competitors.map((x) => x.name)).toEqual(["Clean Ltd"]);
  const codes = competitionAbroad(tender({ title: "FSCS586 Legal Advice" }), [award("uk-d", "FSCS580", "90919200", "Wrong Ltd")]);
  expect(codes.competitors).toEqual([]);
  expect(c.typicalBids).toBeNull();
  expect(c.basis).not.toContain("German");
});

describe("no German rules or euros for a UK tender", () => {
  const priced = tender({ estimatedValue: { amount: 120_000, currency: "GBP" } });
  test("check: English rules, pounds, and the quote must be in the notice", async () => {
    const mark = { requirement: "Experience", mandatory: true, evidence: "x", status: "ask" };
    const { ask, calls } = fake({ fit: "strong", summary: "", tips: [], marks: [{ ...mark, quote: "must have three years of experience" }, { ...mark, quote: "must have five years of experience" }] });
    const { marks } = await checkTender(profile, priced, { ask });
    expect(marks.map((m) => m.quote)).toEqual(["must have three years of experience"]);
    expect(calls[0]!.system).not.toMatch(GERMAN);
    expect(calls[0]!.user).toContain("£120,000");
    expect(calls[0]!.user).not.toContain("EUR");
    await checkTender(profile, tender({ id: "1-2026" }), { ask });
    expect(calls[1]!.system).toContain("German public tender");
    expect(calls[1]!.user).toContain("Estimated value in EUR: not stated");
  });
  test("shortlist may return fewer", async () => {
    const { ask, calls } = fake({ ids: [] });
    expect(await shortlist(profile, [priced], { ask, today, abroad: infoFor("UK").name })).toEqual([]);
    expect(calls[0]!.system).not.toMatch(GERMAN);
    expect(calls[0]!.system).toContain("Return fewer ids");
    expect(calls[0]!.system).not.toContain("at most two with");
  });
  test("coach rules, pack, message and history", async () => {
    expect(coachRules("the United Kingdom")).not.toMatch(/Eignungsleihe|Bietergemeinschaft|[äöüß]|a German public/);
    const competition = competitionAbroad(priced, []);
    const mark = { requirement: "Experience", quote: "must have three years of experience", evidence: "", mandatory: true, status: "missing" as const };
    const pack = applicationPack({ profile, match: { tender: priced, summary: "s", marks: [mark], tips: [], competition } }, today);
    expect(pack).toContain("£120,000");
    expect(pack).not.toMatch(/euro|ESPD|Entwurf/i);
    const message = partnerMessage({ profile, match: { tender: priced, marks: [mark] }, partner: { name: "Clean Ltd", mayHelpWith: [{ requirement: "Experience", why: "w" }], proof: [{ title: "Cleaning", buyer: "B", publishedAt: "2026-11-01", url: "https://example.org" }] } })!;
    expect(message.german).toBe(message.english);
    const offline = (() => { throw new Error("no call expected"); }) as unknown as typeof fetch;
    expect(await previousRounds(priced, { fetchImpl: offline })).toMatchObject({ rounds: [], note: expect.stringContaining("United Kingdom") });
  });
  test("first look: UK notices, pounds, credit, and no German questions", async () => {
    const look = await firstLook({ companyName: "Example Ltd", purpose: "office cleaning", durationMonths: null, city: "Leeds" }, { country: "UK", today, check: async () => ({ facts: [], manualChecks: [], note: "" }) });
    expect(look.tenders).toHaveLength(5);
    expect(look.tenders.every((t) => t.tender.id.startsWith("uk-"))).toBe(true);
    expect(look.grants.every((g) => g.grant.id.startsWith("uk-"))).toBe(true);
    expect(look.credit).toContain("Open Government Licence");
    expect(JSON.stringify(look.detailsNeeded)).not.toMatch(/EUR|minimis|German|BSI/);
    expect(look.company.manualChecks.map((c) => c.label)).toEqual(["Companies House"]);
  });
});
