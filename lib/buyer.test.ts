import { describe, expect, test } from "bun:test";
import { checkTenderForBuyer, findOpenTenders, readBuyerRequest } from "./buyer";
import type { Award, Tender } from "./types";

const turnoverQuote = "ein jährlicher Mindestumsatz von 1.500.000 Euro ist nachzuweisen";
const staffQuote = "Der Bieter beschäftigt mindestens 50 Mitarbeitende im Jahresdurchschnitt";
const tender: Tender = {
  id: "1", title: "Pflege der Webseite", titleEn: null, buyer: "Stadt Beispiel", buyerCity: null, publishedAt: "2026-12-01", deadline: "2027-01-10", cpv: ["72000000"],
  descriptions: ["Pflege der Webseite der Stadt."], selectionCriteria: [`Es gilt: ${turnoverQuote}.`, `${staffQuote}.`], awardCriteria: [], estimatedValueEur: 500_000, url: "https://example.org",
};
const hurdle = (over: object) => ({ requirement: "r", quote: turnoverQuote, kind: "turnover", effect: "low", why: "w", suggestion: "s", wordingDe: "d", minimumTurnoverEur: null, ...over });
const run = (hurdles: object[], { awards = [], good = [], of = tender }: { awards?: Award[]; good?: object[]; of?: Tender } = {}) =>
  checkTenderForBuyer(of, { ask: (async () => ({ summary: "An eligible firm.", hurdles, alreadyGood: good })) as never, awards });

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

  test("adds the law from our own table", async () => {
    const r = await run([hurdle({}), hurdle({ kind: "staff", quote: staffQuote })]);
    expect(r.hurdles.map((h) => h.law?.name)).toEqual(["§ 45 (2) VgV", undefined]);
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
