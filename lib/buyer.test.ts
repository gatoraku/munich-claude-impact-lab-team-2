import { describe, expect, test } from "bun:test";
import { checkTenderForBuyer, findOpenTenders, readBuyerRequest } from "./buyer";
import type { Award, Tender } from "./types";

const turnoverQuote = "ein jährlicher Mindestumsatz von 1.500.000 Euro ist nachzuweisen";
const staffQuote = "Der Bieter beschäftigt mindestens 50 Mitarbeitende im Jahresdurchschnitt";
const ageQuote = "Referenzen wurden innerhalb der letzten drei Jahre erbracht";
const sectorQuote = "Referenzen für einen Auftraggeber im öffentlichen Sektor sind vorzulegen";
const tender: Tender = {
  id: "1", title: "Pflege der Webseite", titleEn: null, buyer: "Stadt Beispiel", buyerCity: null, publishedAt: "2026-12-01", deadline: "2027-01-10", cpv: ["72000000"],
  descriptions: ["Pflege der Webseite der Stadt."], selectionCriteria: [`Es gilt: ${turnoverQuote}.`, `${staffQuote}.`, `${ageQuote}.`, `${sectorQuote}.`], awardCriteria: [], estimatedValueEur: 500_000, url: "https://example.org",
};
const hurdle = (over: object) => ({ requirement: "r", quote: turnoverQuote, kind: "turnover", effect: "low", why: "w", suggestion: "s", wordingDe: "d", minimumTurnoverEur: null, lawTopic: "none", ...over });
const run = (hurdles: object[], { awards = [], good = [], of = tender }: { awards?: Award[]; good?: object[]; of?: Tender } = {}) =>
  checkTenderForBuyer(of, { ask: (async () => ({ isIt: false, summary: "An eligible firm.", hurdles, alreadyGood: good })) as never, awards });

describe("checkTenderForBuyer", () => {
  test("drops rules and good points that are not in the tender, and puts the biggest effect first", async () => {
    const r = await run([hurdle({}), hurdle({ kind: "staff", quote: staffQuote, effect: "high" }), hurdle({ quote: "Zertifizierung nach ISO 27001 zwingend erforderlich" })], { good: [{ point: "Lots", quote: "Aufteilung in mehrere kleine Lose vorgesehen" }] });
    expect(r.hurdles.map((h) => [h.kind, h.effect])).toEqual([["staff", "high"], ["turnover", "low"]]);
    expect(r.alreadyGood).toEqual([]);
  });

  test("works out turnover against contract value only from a number that is in the quote", async () => {
    expect((await run([hurdle({ minimumTurnoverEur: 1_500_000 })])).hurdles[0]!.turnoverTimesValue).toBe(3);
    expect((await run([hurdle({ minimumTurnoverEur: 9_000_000 })])).hurdles[0]!.turnoverTimesValue).toBeNull();
    expect((await run([hurdle({ minimumTurnoverEur: 1_500_000 })], { of: { ...tender, estimatedValueEur: null } })).hurdles[0]!.turnoverTimesValue).toBeNull();
  });

  test("ignores filler contract values, rates ranking lower, and needs a stated period for a deadline", async () => {
    const turnover = hurdle({ minimumTurnoverEur: 1_500_000, effect: "high" });
    const filler = await run([turnover], { of: { ...tender, estimatedValueEur: 1000 } });
    expect([filler.hurdles[0]!.turnoverTimesValue, filler.tender.estimatedValueEur]).toEqual([null, null]);
    expect((await run([turnover], { of: { ...tender, estimatedValueEur: 1_000_000 } })).hurdles[0]).toMatchObject({ turnoverTimesValue: 1.5, effect: "medium" });
    const ranking = "Abschichtungskriterium ist die Anzahl der Referenzen", period = "Angebote sind binnen 10 Kalendertagen einzureichen";
    const of = { ...tender, selectionCriteria: [ranking, period, staffQuote] };
    const r = await run([hurdle({ kind: "references", quote: ranking, effect: "high" }), hurdle({ kind: "time", quote: period }), hurdle({ kind: "time", quote: staffQuote })], { of });
    expect(r.hurdles.map((h) => [h.quote, h.effect])).toEqual([[ranking, "low"], [period, "low"]]);
  });

  test("compares a draft with past IT contracts only if it is about IT", async () => {
    const draft = { ...tender, cpv: [], title: "Pflege der Grünanlagen und Webseite" };
    const awards: Award[] = [{ id: "a", title: "Pflege der Webseite", buyer: "Stadt", publishedAt: "2026-01-01", cpv: [], bidCounts: [2], url: "", winners: [{ name: "Klein GmbH", size: "small", city: null }] }];
    const small = async (isIt: boolean) => (await checkTenderForBuyer(draft, { awards, ask: (async () => ({ isIt, summary: "", hurdles: [], alreadyGood: [] })) as never })).market.winners.small;
    expect([await small(true), await small(false)]).toEqual([1, 0]);
  });

  test("adds a law only when the rule is about that law's own topic", async () => {
    const law = async (over: object) => (await run([hurdle(over)])).hurdles[0]!.law?.name ?? null;
    expect(await law({ lawTopic: "minimum-turnover", minimumTurnoverEur: 1_500_000 })).toBe("§ 45 (2) VgV");
    expect(await law({ lawTopic: "reference-age", kind: "references", quote: ageQuote })).toBe("§ 46 (3) no. 1 VgV");
    expect(await law({ lawTopic: "lots", kind: "size", quote: sectorQuote })).toBe("§ 97a (1) and (2) GWB");
    // The client's sector is not the age of references, whatever Claude calls it.
    expect(await law({ lawTopic: "none", kind: "references", quote: sectorQuote })).toBeNull();
    expect(await law({ lawTopic: "reference-age", kind: "references", quote: sectorQuote })).toBeNull();
    expect(await law({ lawTopic: "reference-age", kind: "staff", quote: ageQuote })).toBeNull();
    expect(await law({ lawTopic: "minimum-turnover", minimumTurnoverEur: 9_000_000 })).toBeNull();
    expect(await law({ lawTopic: "none", kind: "staff", quote: staffQuote })).toBeNull();
  });

  test("lists winners of similar contracts once, small and medium ones first, without private people", async () => {
    const award = (id: string, publishedAt: string, winners: Award["winners"]): Award =>
      ({ id, title: `Pflege der Webseite ${id}`, buyer: `Stadt Muster ${id}`, publishedAt, cpv: ["72000000"], bidCounts: [], url: `https://example.org/${id}`, winners });
    const r = await run([], { awards: [
      award("a", "2026-03-01", [{ name: "Groß AG", size: "large", city: "Bonn" }, { name: "Petra Müller", size: "micro", city: "Ulm" }, { name: "Stadt Muster", size: "unknown", city: null }, { name: "Wird nicht veröffentlicht", size: "unknown", city: null }]),
      award("b", "2026-02-01", [{ name: "Bieter 3 - Klein GmbH", size: "small", city: "Jena" }]),
      award("c", "2026-01-01", [{ name: "KLEIN GmbH", size: "medium", city: "Gera" }]),
      award("d", "2025-12-01", [{ name: "Klein GmbH", size: "small", city: "Jena" }]), // most notices say small
    ] });
    expect(r.companies.map((c) => [c.name, c.size, c.city])).toEqual([["Klein GmbH", "small", "Jena"], ["Groß AG", "large", "Bonn"]]);
    expect(r.companies[0]!.contract.url).toBe("https://example.org/b");
    expect(r.market.winners).toEqual({ small: 1, medium: 0, large: 1 });
    expect((await run([])).companies).toEqual([]);
  });

  test("shows the office's own history only from ten lots on", async () => {
    const award = (bidCounts: number[]): Award => ({ id: "a", title: "Server", buyer: "STADT BEISPIEL", publishedAt: "2026-01-01", cpv: ["48000000"], bidCounts, url: "", winners: [] });
    expect((await run([], { awards: [award([1, 1, 1, 2])] })).market.ownHistory).toBeNull();
    expect((await run([], { awards: [award([1, 1, 1, 1, 2, 2, 2, 2, 2, 2])] })).market.ownHistory).toEqual({ lots: 10, singleBidShare: 0.4 });
  });
});

test("accepts a known tender or a long enough draft, nothing else", () => {
  const [first] = findOpenTenders("software");
  expect(readBuyerRequest({ tenderId: first!.id }).id).toBe(first!.id);
  expect(readBuyerRequest({ title: "Neue Webseite", text: "x".repeat(200) }).id).toBe("draft");
  for (const bad of [{}, { tenderId: "nope" }, { title: "Neue Webseite", text: "short" }]) expect(() => readBuyerRequest(bad)).toThrow();
});
