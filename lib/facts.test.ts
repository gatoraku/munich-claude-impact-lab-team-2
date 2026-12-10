import { expect, test } from "bun:test";
import cascadeData from "../data/grants-cascade.json";
import grantData from "../data/grants.json";
import factData from "../data/programme-facts.json";
import { factsFor, moneyFor } from "./facts";

const ids = new Set(grantData.map((g) => g.id));

test("every curated id exists in grants.json, so a new download cannot silently orphan them", () => {
  expect(Object.keys(factData.programmes).filter((id) => !ids.has(id))).toEqual([]);
});

test("ZIM is paused and the Forschungszulage is an entitlement", () => {
  expect(factsFor("fdb-bund-bmwi-fue-einzelprojekte-zim")?.status).toBe("paused");
  expect(factsFor("fdb-bund-bmbf-zulage-forschung-entwicklung")?.rights).toBe("entitlement");
  expect(factsFor("no-such-grant")).toBeNull();
});

test("shows amounts, and never a note such as 'not stated' in their place", () => {
  expect(moneyFor("fdb-land-bayern-digitalbonus")).toMatchObject({ rate: "Up to 50%", max: "Standard EUR 7,500; Plus EUR 30,000", confirmed: true });
  expect(moneyFor("fdb-bund-bmbf-kmu-innovativ-ikt-30771")).toMatchObject({ rate: expect.stringContaining("50%"), max: null, confirmed: true });
  expect(moneyFor("fdb-bund-bmbf-eurostars-3")).toMatchObject({ max: expect.stringContaining("500,000"), confirmed: true });
  expect(moneyFor("no-such-grant")).toBeNull();
  const shown = Object.keys(factData.programmes).flatMap((id) => { const m = moneyFor(id); return m ? [m.rate, m.max] : []; });
  expect(shown.filter((s) => s && /not stated|not confirmed|n\/a|eligible/i.test(s))).toEqual([]);
});

test("calls for students are not offered to companies", () => {
  expect(cascadeData.filter((g) => /scholarship/i.test(g.title))).toEqual([]);
});
