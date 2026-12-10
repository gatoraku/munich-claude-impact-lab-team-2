/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import ukData from "../data/grants-uk.json";
import { matchGrantsAbroad, ukRegions } from "./grants-abroad";
import type { Grant } from "./types";

const grants = ukData as unknown as Grant[];
const PURPOSES = ["solar panels for our factory", "AI tool to predict machine failures", "develop a new medical device", "electric vans and charging points", "start a company"];
const find = (purpose: string, place = {}) => matchGrantsAbroad("UK", purpose, grants, place, { today: "2026-12-10" });

test.each([
  [{ city: "Manchester" }, ["North West England", "England"]], [{ postcode: "CF10 1AA" }, ["Wales"]], [{ city: "Leicester LE1 1AA" }, ["East Midlands", "England", "Midlands"]],
  [{ postcode: "CH1 2AB" }, []], [{ city: "Chester", postcode: "CH1 2AB" }, ["North West England", "England"]], [{ city: "Munich" }, []], // CH lies in England and Wales
])("ukRegions(%p)", (place, regions) => expect(ukRegions(place)).toEqual(regions));

describe("matchGrantsAbroad", () => {
  test("finds UK programmes only", () => {
    const ids = PURPOSES.flatMap((p) => find(p, { city: "Manchester" }).map((m) => m.grant.id));
    expect(ids).toContain("uk-fag-workplace-charging-scheme-2");
    expect(ids.every((id) => id.startsWith("uk-"))).toBe(true);
  });

  test("a local scheme is shown only to companies there, and no regional one when the place is unknown", () => {
    const has = (place: object) => find("start a company", place).some((m) => m.grant.id.includes("elmbridge"));
    expect([has({ city: "Elmbridge", postcode: "KT12 1AA" }), has({ city: "Oxford" }), has({})]).toEqual([true, false, false]);
    for (const p of PURPOSES) expect(find(p).flatMap((m) => m.grant.regions)).toEqual([]);
  });

  test("returns grants as stored, without the helper tags", () => {
    const [first] = find("electric vans and charging points");
    expect(first!.grant).toBe(grants.find((g) => g.id === first!.grant.id)!);
  });
});

test("the UK file holds no contact details and only open programmes for its fetch date", () => {
  for (const g of ukData) {
    const text = [g.title, g.funder, g.summary, g.description, g.requirements, g.deadlineNote].join("\n");
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.\w|\b0\d{2,4} ?\d{3} ?\d{3,4}\b|\+44/);
    expect(g.deadline === null || g.deadline >= "2026-12-10").toBe(true);
    expect(g.source).toContain("Open Government Licence");
  }
});
