/// <reference types="bun" />
import { expect, test } from "bun:test";
import { isPrivatePerson, previousRounds, readOldNotice } from "./history";
import type { Award, Tender } from "./types";

const tender: Tender = {
  id: "900000-2026", title: "Rahmenvertrag für IT-Sicherheitsuntersuchungen (Penetrationstests)", titleEn: null, buyer: "Musterbank Nord AöR, Zentralbereich Beschaffungen", buyerCity: "Kiel",
  publishedAt: "2026-12-01", deadline: "2027-01-10", cpv: ["72000000"], descriptions: [], selectionCriteria: [], awardCriteria: [], estimatedValueEur: null, url: "",
};

const notice = (id: string, title: string, extra: object = {}) => ({
  "publication-number": id, "publication-date": "2025-03-01+01:00", "title-proc": { deu: title }, "buyer-name": { deu: ["Musterbank Nord AöR"] },
  "winner-name": { deu: ["Pruef GmbH"] }, "winner-selection-status": ["selec-w"], "BT-759-LotResult": ["4", "3", "999"], "BT-760-LotResult": ["tenders", "t-sme", "tenders"],
  "total-value": 250000, "total-value-cur": ["EUR"], "duration-period-value-lot": ["4"], "duration-period-unit-lot": ["YEAR"], ...extra,
});

const xml = (winner = "Alt &amp; Sicher GmbH") => `<TED_EXPORT><FORM_SECTION><F03_2014 CATEGORY="ORIGINAL" FORM="F03" LG="DE">
  <CONTRACTING_BODY><OFFICIALNAME>Musterbank Nord</OFFICIALNAME><E_MAIL>anna@musterbank.example</E_MAIL></CONTRACTING_BODY>
  <OBJECT_CONTRACT><TITLE><P>Penetrationstests</P></TITLE><VAL_TOTAL CURRENCY="EUR">90000.00</VAL_TOTAL><OBJECT_DESCR ITEM="1"></OBJECT_DESCR></OBJECT_CONTRACT>
  <AWARD_CONTRACT ITEM="1"><LOT_NO>1</LOT_NO><AWARDED_CONTRACT><TENDERS><NB_TENDERS_RECEIVED>7</NB_TENDERS_RECEIVED></TENDERS>
  <CONTRACTORS><CONTRACTOR><ADDRESS_CONTRACTOR><OFFICIALNAME>${winner}</OFFICIALNAME></ADDRESS_CONTRACTOR></CONTRACTOR></CONTRACTORS></AWARDED_CONTRACT></AWARD_CONTRACT>
  <COMPLEMENTARY_INFO><OFFICIALNAME>Vergabekammer</OFFICIALNAME></COMPLEMENTARY_INFO></F03_2014></FORM_SECTION></TED_EXPORT>`;
const old = { "publication-number": "111-2020", "publication-date": "2020-05-01+02:00", "buyer-name": ["Musterbank Nord"], FT: [{ deu: "Musterbank Nord\nanna@musterbank.example\nPenetrationstests\nKiel" }] };

/** Answers the search for recent notices, the search for older ones, and requests for a notice's XML. */
function ted(recent: object[], older: object[] = [], xmlText = xml()) {
  const queries: string[] = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    if (url.endsWith("/xml")) return new Response(xmlText);
    const { query } = JSON.parse(String(init?.body));
    queries.push(query);
    return Response.json({ notices: query.includes("publication-date>=") ? recent : older });
  }) as unknown as typeof fetch;
  return { fetchImpl, queries };
}
const rounds = (recent: object[], older: object[] = [], awards: Award[] = [], t = tender) => previousRounds(t, { ...ted(recent, older), awards });

test("reads a recent round: winner, bids, value and length", async () => {
  const { rounds: [r, ...rest], note } = await rounds([notice("1-2025", "Penetrationstests für die Musterbank Nord")]);
  expect(rest).toEqual([]);
  expect(r).toEqual({
    id: "1-2025", publishedAt: "2025-03-01", title: "Penetrationstests für die Musterbank Nord", buyer: "Musterbank Nord AöR", winners: ["Pruef GmbH"], winnersNotShown: 0, otherBidders: [],
    bids: [4], valueEur: 250000, durationMonths: 48, url: "https://ted.europa.eu/en/notice/-/detail/1-2025", confidence: "same service",
  });
  expect(note).toContain("not everyone who applied");
});

test("reads an older round from its XML, without contact data or the review body", async () => {
  const result = await rounds([], [old]);
  expect(result.rounds).toHaveLength(1);
  expect(result.rounds[0]).toMatchObject({ id: "111-2020", title: "Penetrationstests", winners: ["Alt & Sicher GmbH"], bids: [7], valueEur: 90000, durationMonths: null });
  expect(JSON.stringify(result)).not.toContain("@");
});

test("keeps an older round without details when its XML cannot be read", async () => {
  const { rounds: [r] } = await previousRounds(tender, { ...ted([], [old], "<html>busy</html>"), awards: [] });
  expect(r).toMatchObject({ id: "111-2020", title: "Penetrationstests", winners: [], bids: [], valueEur: null });
});

test("the same buyer or contract words alone are not enough", async () => {
  const other = ["Rahmenvertrag für Dienstleistungen", "Musterbank Nord: Rahmenvertrag Büromöbel", "Musterbank Nord Gebäudereinigung"];
  const result = await rounds(other.map((t, i) => notice(`${i}-2025`, t)));
  expect(result.rounds).toEqual([]);
  expect(result.note).toStartWith("We found no earlier round");
});

test("the same service for another buyer does not count", async () => {
  for (const buyer of ["Musterbank Süd", "Universität Nord", "Klinikum Nord"])
    expect((await rounds([notice("1-2025", "Penetrationstests", { "buyer-name": { deu: [buyer] } })])).rounds).toEqual([]);
});

test("finds one buyer under different spellings, but keeps institutions in one city apart", async () => {
  const city = { ...tender, buyer: "Landeshauptstadt Stuttgart, Haupt- und Personalamt, Abt. Allgemeiner Service", buyerCity: "Stuttgart" };
  const by = (name: string) => rounds([notice("1-2025", "Penetrationstests", { "buyer-name": { deu: [name] } })], [], [], city).then((r) => r.rounds.length);
  expect(await by("Vergabestelle Landeshauptstadt Stuttgart")).toBe(1);
  expect(await by("Stadt Stuttgart")).toBe(1);
  expect(await by("Klinikum der Landeshauptstadt Stuttgart gKAöR")).toBe(0);
  expect(await by("Universität Stuttgart")).toBe(0);
});

test("an attempt without a contract is mentioned but is not a round", async () => {
  const result = await rounds([notice("1-2025", "Penetrationstests", { "winner-name": undefined, "winner-selection-status": ["clos-nw"] })]);
  expect(result.rounds).toEqual([]);
  expect(result.note).toContain("ended without a contract (notice of 2025-03-01)");
});

test("leaves out private individuals and unpublished names", async () => {
  const { rounds: [r] } = await rounds([notice("1-2025", "Penetrationstests", { "winner-name": { deu: ["Erika Muster", "wird nicht veröffentlicht", "Pruef GmbH"] } })]);
  expect(r).toMatchObject({ winners: ["Pruef GmbH"], winnersNotShown: 2 });
  for (const person of ["Dr. Claudia Weber", "Weber, Horst", "Frau Xenia Beispiel"]) expect(isPrivatePerson(person)).toBe(true);
  for (const firm of ["Heinrich Wietholt GmbH", "Gerald Eder Beratung", "Bechtle", "Deutsche Telekom"]) expect(isPrivatePerson(firm)).toBe(false);
});

test("names other bidders apart from winners, and never when no winner is marked", async () => {
  const both = { "organisation-name-tenderer": { deu: ["Pruef GmbH", "Zweite GmbH"] } };
  expect((await rounds([notice("1-2025", "Penetrationstests", both)])).rounds[0]).toMatchObject({ winners: ["Pruef GmbH"], otherBidders: ["Zweite GmbH"] });
  expect((await rounds([notice("1-2025", "Penetrationstests", { ...both, "winner-name": undefined })])).rounds[0]).toMatchObject({ winners: [], otherBidders: [] });
});

test("fillers are not shown as values or bids", async () => {
  const { rounds: [r] } = await rounds([notice("1-2025", "Penetrationstests", { "total-value": 0.01, "BT-759-LotResult": ["-1"], "BT-760-LotResult": ["tenders"] })]);
  expect(r).toMatchObject({ valueEur: null, bids: [] });
});

test("lot notices are one round, newest first, at most five, and only earlier ones", async () => {
  const on = (id: string, date: string, title = "Penetrationstests", extra = {}) => notice(id, title, { "publication-date": `${date}+01:00`, ...extra });
  const result = await rounds([
    ...[2018, 2019, 2020, 2021, 2022].map((y) => on(`1-${y}`, `${y}-01-01`)),
    on("5-2025", "2025-02-01", "Penetrationstests Los 1"), on("6-2025", "2025-02-10", "Penetrationstests Los 2", { "winner-name": { deu: ["Zweite GmbH"] }, "total-value": 1000 }),
    on("7-2026", "2026-12-05"), on(tender.id, "2026-11-01"),
  ]);
  expect(result.rounds.map((r) => r.id)).toEqual(["6-2025", "1-2022", "1-2021", "1-2020", "1-2019"]);
  expect(result.rounds[0]).toMatchObject({ winners: ["Zweite GmbH", "Pruef GmbH"], bids: [4, 4], valueEur: null });
});

test("uses the saved awards and says so when TED does not answer", async () => {
  const saved: Award = { id: "9-2025", title: "Penetrationstests", buyer: "Musterbank Nord AöR", publishedAt: "2025-06-01", cpv: [], winners: [{ name: "Pruef GmbH", size: "small", city: null }], bidCounts: [2], url: "https://ted.europa.eu/en/notice/-/detail/9-2025" };
  const down = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
  const started = Date.now();
  const found = await previousRounds(tender, { fetchImpl: down, awards: [saved], timeoutMs: 100 });
  expect(found.rounds.map((r) => r.id)).toEqual(["9-2025"]);
  expect(found.note).toContain("did not answer in full");
  expect((await previousRounds(tender, { fetchImpl: down, awards: [], timeoutMs: 100 })).note).toContain("could not reach TED");
  expect(Date.now() - started).toBeLessThan(1000);
});

test("stops on time when TED hangs, and never throws on odd input", async () => {
  const hangs = ((_: string, init: RequestInit) => new Promise((_r, reject) => init.signal!.addEventListener("abort", () => reject(new Error("aborted"))))) as unknown as typeof fetch;
  const started = Date.now();
  await previousRounds(tender, { fetchImpl: hangs, awards: [], timeoutMs: 200 });
  expect(Date.now() - started).toBeLessThan(600);
  for (const t of [{ ...tender, title: "" }, { ...tender, buyer: "" }, { ...tender, title: "Rahmenvertrag" }, {} as Tender])
    expect((await rounds([{}, notice("1-2025", "x")], [{}], [], t)).rounds).toEqual([]);
});

test("titles cannot change the query", async () => {
  const { fetchImpl, queries } = ted([]);
  await previousRounds({ ...tender, title: 'Penetrationstests") OR buyer-name~"*' }, { fetchImpl, awards: [] });
  expect(queries).toHaveLength(2);
  for (const q of queries) expect(q).not.toContain('"*');
});

test("ignores XML parts marked as not for publication", () => {
  const secret = xml().replace("<CONTRACTORS>", '<CONTRACTORS PUBLICATION="NO">');
  expect(readOldNotice(secret)?.winners).toEqual([]);
  expect(readOldNotice("not xml")).toBeNull();
});
