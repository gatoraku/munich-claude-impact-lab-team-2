/// <reference types="bun" />
import { expect, test } from "bun:test";
import grantData from "../data/grants.json";
import factData from "../data/programme-facts.json";
import standardData from "../data/standard-check.json";
import { factsFor, purposesOf, standardCheck } from "./facts";
import type { Grant } from "./types";

const grants = grantData as Grant[];
const ids = new Set(grants.map((g) => g.id));

test("every curated id exists in grants.json, so a new download cannot silently orphan them", () => {
  const listed = [
    ...Object.keys(factData.programmes),
    ...standardData.everyone,
    ...Object.values(standardData.byState).flatMap((s) => [...s.digitalisation, ...s.stateBankLoans]),
  ];
  expect(listed.filter((id) => !ids.has(id))).toEqual([]);
});

test("ZIM is paused and the Forschungszulage is an entitlement", () => {
  expect(factsFor("fdb-bund-bmwi-fue-einzelprojekte-zim")?.status).toBe("paused");
  expect(factsFor("fdb-bund-bmbf-zulage-forschung-entwicklung")?.rights).toBe("entitlement");
  expect(factsFor("no-such-grant")).toBeNull();
});

test("the standard check adds the state's own programmes", () => {
  expect(standardCheck(null)).toHaveLength(2);
  expect(standardCheck("Bayern")).toContain("fdb-land-bayern-digitalbonus");
});

test("purposes come from the Bereich keywords", () => {
  const digitalbonus = grants.find((g) => g.id === "fdb-land-bayern-digitalbonus")!;
  expect(purposesOf(digitalbonus)).toContain("digitalisation");
});
