/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import grantData from "../data/grants.json";
import ukData from "../data/grants-uk.json";
import { matchGrants } from "./grants";
import { fundingArea, matchGrantsFor, openToUk, ukRegions } from "./grants-intl";
import type { Grant } from "./types";

const options = { today: "2026-12-10" };
const PURPOSES = ["solar panels for our factory", "AI tool to predict machine failures", "develop a video game", "develop a new medical device", "quantum sensor research", "electric vans and charging points", "export to Asia", "start a company"];
const idsFor = (country: string, place = {}) => PURPOSES.flatMap((p) => matchGrantsFor(country, p, place, options).map((m) => m.grant.id));
const call = (id: string) => (grantData as Grant[]).find((g) => g.id === id)!;

test.each([[null, "germany"], ["Deutschland", "germany"], ["UK", "uk"], ["Scotland", "uk"], ["France", "eu"], ["PL", "eu"], ["Österreich", "eu"], ["Switzerland", "none"]])("fundingArea(%p) is %p", (country, area) =>
  expect(fundingArea(country)).toBe(area as never));

test.each([
  [{ city: "Manchester" }, ["North West England", "England"]], [{ postcode: "CF10 1AA" }, ["Wales"]], [{ city: "Leicester LE1 1AA" }, ["East Midlands", "England", "Midlands"]],
  [{ postcode: "CH1 2AB" }, []], [{ city: "Chester", postcode: "CH1 2AB" }, ["North West England", "England"]], [{ city: "Smallville" }, []], // CH lies in England and Wales
])("ukRegions(%p)", (place, regions) => expect(ukRegions(place)).toEqual(regions));

describe("matchGrantsFor", () => {
  test("Germany gets exactly what matchGrants finds", () =>
    expect(matchGrantsFor("Germany", "solar panels", { city: "Gilching" }, options)).toEqual(matchGrants("solar panels", grantData as Grant[], { city: "Gilching" }, options)));

  test("other EU countries get EU calls and never a German programme", () => {
    for (const country of ["France", "Austria", "Poland"]) {
      const ids = idsFor(country);
      expect(ids.length).toBeGreaterThan(3);
      expect(ids.every((id) => id.startsWith("eu-"))).toBe(true);
    }
    expect(matchGrantsFor("France", "solar panels for our factory", {}, options)).toEqual([]); // EU calls do not pay for purchases
  });

  test("the UK gets UK funding and only EU calls it may join", () => {
    const ids = idsFor("UK", { city: "Manchester" });
    expect(ids).toContain("uk-fag-workplace-charging-scheme-2");
    expect(ids.every((id) => id.startsWith("uk-") || openToUk(call(id)))).toBe(true);
    expect(ids.some((id) => id.startsWith("fdb-"))).toBe(false);
  });

  test("a local scheme is shown only to companies there, and no regional one when the place is unknown", () => {
    const has = (place: object) => matchGrantsFor("UK", "start a company", place, options).some((m) => m.grant.id.includes("elmbridge"));
    expect([has({ city: "Elmbridge", postcode: "KT12 1AA" }), has({ city: "Oxford" }), has({})]).toEqual([true, false, false]);
    for (const p of PURPOSES) expect(matchGrantsFor("UK", p, {}, options).flatMap((m) => m.grant.regions)).toEqual([]);
  });

  test("returns grants as stored, without the helper tags", () => {
    const [first] = matchGrantsFor("UK", "electric vans and charging points", {}, options);
    expect(first!.grant).toBe((ukData as unknown as Grant[]).find((g) => g.id === first!.grant.id)!);
  });

  test("nothing for a country without data", () => expect(idsFor("Switzerland")).toEqual([]));
});

test("openToUk follows the limits stated in a call", () => {
  expect(openToUk(call("eu-horizon-cl4-2027-04-data-03"))).toBe(true); // names the United Kingdom
  expect(openToUk(call("eu-horizon-eic-2027-step"))).toBe(false); // EU, Ukraine and EEA only
  expect(openToUk(call("eu-crea-media-2027-devvgim"))).toBe(false); // not Horizon Europe
});

test("the UK file holds no contact details and only open programmes for its fetch date", () => {
  for (const g of ukData) {
    const text = [g.title, g.funder, g.summary, g.description, g.requirements, g.deadlineNote].join("\n");
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.\w|\b0\d{2,4} ?\d{3} ?\d{3,4}\b|\+44/);
    expect(g.deadline === null || g.deadline >= "2026-12-10").toBe(true);
    expect(g.source).toContain("Open Government Licence");
  }
});
