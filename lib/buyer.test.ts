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
  checkTenderForBuyer(of, { ask: (async () => ({ isIt: false, headline: "Fairly open", summary: "An eligible firm.", hurdles, alreadyGood: good })) as never, awards });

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

  test("compares a draft only with past contracts of its own field, and says when there are too few", async () => {
    const draft = { ...tender, cpv: [], title: "Unterhaltsreinigung und Glasreinigung im Rathaus", descriptions: ["Reinigung"] };
    const award = (i: number, cpv: string): Award => ({ id: `${cpv}${i}`, title: "Unterhaltsreinigung und Glasreinigung Verwaltungsgebäude", buyer: `Stadt ${i}`, publishedAt: "2026-01-01", cpv: [cpv], bidCounts: [4], url: "", winners: [{ name: `Firma ${cpv} ${i} GmbH`, size: "small", city: null }] });
    const filler = Array.from({ length: 40 }, (_, i) => ({ ...award(i, "90500000"), id: `f${i}`, title: `Entsorgung Thema${i}` }));
    const check = async (productCode: string, awards: Award[]) => (await checkTenderForBuyer(draft, { awards, ask: (async () => ({ isIt: false, productCode, headline: "", summary: "", hurdles: [], alreadyGood: [] })) as never }));
    const cleaning = [...filler, ...Array.from({ length: 10 }, (_, i) => award(i, "90910000"))], it = Array.from({ length: 10 }, (_, i) => award(i, "72000000"));
    const enough = await check("90911200", [...cleaning, ...it]);
    expect(enough.market.typicalBids).toBe(4);
    expect(enough.note).toContain("in the same field");
    for (const none of [await check("90911200", it), await check("", [...cleaning, ...it])]) {
      expect(none.market).toMatchObject({ typicalBids: null, winners: { small: 0, medium: 0, large: 0 } });
      expect(none.note).toContain("too few similar past contracts");
    }
  });

  test("compares a draft with past IT contracts if it is about IT", async () => {
    const draft = { ...tender, cpv: [], title: "Pflege der Grünanlagen und Webseite" };
    const awards: Award[] = [{ id: "a", title: "Pflege der Webseite", buyer: "Stadt", publishedAt: "2026-01-01", cpv: [], bidCounts: [2], url: "", winners: [{ name: "Klein GmbH", size: "small", city: null }] }];
    const small = async (isIt: boolean) => (await checkTenderForBuyer(draft, { awards, ask: (async () => ({ isIt, headline: "", summary: "", hurdles: [], alreadyGood: [] })) as never })).market.winners.small;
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

  test("counts winners once, by the size most notices state, without people, offices or hidden names", async () => {
    const award = (id: string, publishedAt: string, winners: Award["winners"]): Award =>
      ({ id, title: `Pflege der Webseite ${id}`, buyer: `Stadt Muster ${id}`, publishedAt, cpv: ["72000000"], bidCounts: [], url: "", winners });
    const r = await run([], { awards: [
      award("a", "2026-03-01", [{ name: "Groß AG", size: "large", city: null }, { name: "Petra Müller", size: "micro", city: null }, { name: "Stadt Muster", size: "medium", city: null }, { name: "Wird nicht veröffentlicht", size: "large", city: null }]),
      award("b", "2026-02-01", [{ name: "Bieter 3 - Klein GmbH", size: "small", city: null }]),
      award("c", "2026-01-01", [{ name: "KLEIN GmbH", size: "medium", city: null }]),
      award("d", "2025-12-01", [{ name: "Klein GmbH", size: "small", city: null }]),
    ] });
    expect(r.market.winners).toEqual({ small: 1, medium: 0, large: 1 });
  });

  test("shows the office's own history only from ten lots on", async () => {
    const award = (bidCounts: number[]): Award => ({ id: "a", title: "Server", buyer: "STADT BEISPIEL", publishedAt: "2026-01-01", cpv: ["72000000"], bidCounts, url: "", winners: [] });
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
