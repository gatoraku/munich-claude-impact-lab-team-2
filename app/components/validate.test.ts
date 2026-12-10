import { expect, test } from "bun:test";
import { sampleProfile, sampleRows } from "./fixture";
import { SAVED_EXAMPLES } from "./saved/examples";
import { HEAD_LINKS } from "./links";
import { recommendations, standardCheck, watchList } from "@/lib/funding";
import { expertOf, hostOf, langOf, licenceOf, readSaved, SAVED_VERSION, validateMatrix, validateProfile, WRONG } from "./validate";

const good = () => ({ rows: structuredClone(sampleRows), notes: [] as string[] });

test("fixture and saved examples pass", () => {
  expect(() => validateMatrix(good())).not.toThrow();
  expect(() => validateProfile(sampleProfile)).not.toThrow();
  for (const ex of SAVED_EXAMPLES) {
    expect(() => validateMatrix({ rows: ex.rows, notes: ex.notes })).not.toThrow();
    expect(() => validateProfile(ex.profile)).not.toThrow();
  }
});

test("malformed matrix answers end in the retry message, never a TypeError", () => {
  const breakers: ((d: any) => unknown)[] = [
    () => null, () => "rows", () => ({ rows: null, notes: [] }), (d) => ({ ...d, notes: [1] }),
    (d) => { d.rows[0] = null; return d; },
    (d) => { delete d.rows[0].fundingTypes; return d; },
    (d) => { d.rows[0].fundingTypes = [3]; return d; },
    (d) => { d.rows[0].fit = "great"; return d; },
    (d) => { d.rows[0].score = 140; return d; },
    (d) => { d.rows[0].score = "80"; return d; },
    (d) => { d.rows[0].url = 5; return d; },
    (d) => { d.rows[0].deadline = 20271231; return d; },
    (d) => { d.rows[0].source = undefined; return d; },
    (d) => { d.rows[0].level = "city"; return d; },
    (d) => { d.rows[0].marks = [null]; return d; },
    (d) => { d.rows[0].marks = [{ requirement: "x", status: "maybe" }]; return d; },
    (d) => { d.rows[0].expert.size = null; return d; },
    (d) => { delete d.rows[0].expert.timing; return d; },
    (d) => { d.rows[0].keyword.type = { status: "met" }; return d; },
  ];
  for (const b of breakers) {
    let err: unknown;
    try { validateMatrix(b(good())); } catch (e) { err = e; }
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe(WRONG);
  }
});

test("saved session: current version loads, anything else is dropped", () => {
  const state = { start: { url: "", companyName: "", purpose: "", purposeText: "", duration: "", text: "" }, answers: { started: "", group: "yes", deMinimis: "", deMinimisAmount: "" }, profile: sampleProfile, rows: sampleRows, notes: [] };
  expect(readSaved(JSON.stringify({ v: SAVED_VERSION, ...state }))).not.toBeNull();
  expect(readSaved(JSON.stringify(state))).toBeNull(); // unversioned, from before
  expect(readSaved(JSON.stringify({ v: SAVED_VERSION, ...state, rows: [{ kind: "grant" }] }))).toBeNull();
  expect(readSaved(JSON.stringify({ v: SAVED_VERSION, ...state, answers: { ...state.answers, group: "maybe" } }))).toBeNull();
  expect(readSaved("{not json")).toBeNull();
  expect(readSaved(null)).toBeNull();
});

test("licence only for the Förderdatenbank, host and language per record", () => {
  expect(licenceOf({ source: "Förderdatenbank des Bundes, BMWE", url: "https://www.foerderdatenbank.de/x" })?.label).toBe("CC BY-ND 3.0 DE");
  expect(licenceOf({ source: "EU Funding & Tenders Portal, European Commission", url: "https://ec.europa.eu/x" })).toBeNull();
  expect(licenceOf({ source: "TED, Tenders Electronic Daily", url: "https://ted.europa.eu/x" })).toBeNull();
  expect(langOf({ source: "TED, Tenders Electronic Daily", url: "https://ted.europa.eu/x" })).toBeUndefined();
  expect(hostOf("https://www.foerderdatenbank.de/a")).toBe("foerderdatenbank.de");
  expect(hostOf("javascript:alert(1)")).toBeNull();
});

test("header links point at the three pages from main", () => {
  expect(HEAD_LINKS.map(([p]) => p)).toEqual(["/", "/map", "/calls", "/join", "/buyer"]);
});

test("expert cards: real ones pass, missing or broken ones degrade to null", () => {
  const e = expertOf({ standard: standardCheck(sampleProfile), watchList: watchList(), recommendations: recommendations(sampleProfile) });
  expect(e?.standard.length).toBe(4);
  expect(e?.watchList.length).toBe(watchList().length);
  expect(expertOf({ rows: [], notes: [] })).toBeNull(); // saved examples have no expert cards
  expect(expertOf({ standard: [{ name: 1 }], watchList: "x" })).toBeNull();
  for (const ex of SAVED_EXAMPLES) expect(expertOf(ex)).toBeNull();
});
