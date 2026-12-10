import { expect, test } from "bun:test";
import { checkCompany, type CompanyCheck } from "./credibility";
import type { Award } from "./types";

function record(name: string, city: string, entity: object = {}, status = "ISSUED") {
  return {
    id: `LEI-${name}-${city}`,
    attributes: {
      entity: {
        legalName: { name }, legalAddress: { city, postalCode: "12345", country: "DE", addressLines: ["c/o Erika Muster"] },
        registeredAs: "HRB 1", legalForm: { id: "2HBR" }, category: "GENERAL", status: "ACTIVE", eventGroups: [], ...entity,
      },
      registration: { status, lastUpdateDate: "2026-11-02T13:58:51Z" },
    },
  };
}

function fakeFetch(records: object[], total = records.length) {
  const calls: string[] = [];
  const impl = (async (url: string) => {
    calls.push(url);
    return Response.json({ data: records, meta: { pagination: { total } } });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const award = (id: string, name: string, city: string | null): Award => ({
  id, title: "IT", buyer: "Stadt Muster", publishedAt: `2026-01-0${id}`, cpv: [], bidCounts: [], url: `https://ted.example/${id}`,
  winners: [{ name, size: "small", city }, { name: "Petra Beispiel", size: "micro", city: null }],
});

const check = (name: string, city: string | null, records: object[], awards: Award[] = []) =>
  checkCompany({ name, city }, { fetchImpl: fakeFetch(records).impl, awards });
const get = (c: CompanyCheck, label: string) => c.facts.find((f) => f.label === label);

test("a clear match gives sourced facts, without street lines that may name a person", async () => {
  const c = await check("muster gmbh", "Muenchen", [record("Muster GmbH", "München"), record("Muster Holding GmbH", "München")]);
  expect(get(c, "Register entry")).toMatchObject({ status: "ok", value: "Muster GmbH, München is listed as active." });
  expect(get(c, "Company register number")?.value).toBe("HRB 1");
  expect(get(c, "Registered seat")?.value).toBe("12345 München (DE)");
  expect(c.facts.every((f) => f.source && f.sourceUrl)).toBe(true);
  expect(JSON.stringify(c)).not.toContain("Erika");
});

test.each([
  ["another legal form", "Muster AG", "Bonn", [record("Muster GmbH", "Bonn")], "No entry"],
  ["another city", "Muster GmbH", "Bonn", [record("Muster GmbH", "Kiel")], "another city"],
  ["two of the same name", "Muster GmbH", null, [record("Muster GmbH", "Kiel"), record("Muster GmbH", "Bonn")], "Ambiguous"],
  ["no legal form, several fit", "Muster", "Bonn", [record("Muster GmbH", "Bonn"), record("Muster AG", "Bonn")], "Ambiguous"],
  ["no legal form and no city", "Muster", null, [record("Muster GmbH", "Bonn")], "add the legal form"],
  ["a sole trader's record", "Muster GmbH", null, [record("Muster GmbH", "Bonn", { category: "SOLE_PROPRIETOR" })], "No entry"],
])("no register match: %s", async (_, name, city, records, text) => {
  const c = await check(name, city, records);
  expect(get(c, "Register entry")).toMatchObject({ status: "unknown", value: expect.stringContaining(text) });
  expect(get(c, "Company register number")).toBeUndefined();
});

test("more results than one page are ambiguous", async () => {
  const c = await checkCompany({ name: "Muster GmbH" }, { fetchImpl: fakeFetch([record("Muster GmbH", "Bonn")], 500).impl, awards: [] });
  expect(get(c, "Register entry")?.value).toContain("Ambiguous");
});

test("only what the register itself reports needs attention, a lapsed LEI does not", async () => {
  const lapsed = await check("Muster GmbH", "Bonn", [record("Muster GmbH", "Bonn", {}, "LAPSED")]);
  expect(lapsed.facts.some((f) => f.status === "attention")).toBe(false);
  const closed = await check("Muster GmbH", "Bonn", [record("Muster GmbH", "Bonn", { status: "INACTIVE" }, "RETIRED")]);
  expect(get(closed, "Register entry")?.status).toBe("attention");
  const events = (status: string) => ({ eventGroups: [{ events: [{ type: "INSOLVENCY", status, effectiveDate: "2026-05-01T00:00:00Z" }] }] });
  const insolvent = await check("Muster GmbH", "Bonn", [record("Muster GmbH", "Bonn", events("IN_PROGRESS"))]);
  expect(get(insolvent, "Event on record")).toMatchObject({ status: "attention", value: expect.stringContaining("2026-05-01") });
  const withdrawn = await check("Muster GmbH", "Bonn", [record("Muster GmbH", "Bonn", events("WITHDRAWN_CANCELLED"))]);
  expect(get(withdrawn, "Event on record")).toBeUndefined();
});

test("wins count only for the right name and city, and name no other winner", async () => {
  const awards = [award("1", "Muster GmbH", "Bonn"), award("2", "Muster GmbH", "Bonn"), award("3", "Muster GmbH", null), award("4", "Muster AG", "Bonn")];
  const c = await check("Muster GmbH", "Bonn", [], awards);
  expect(get(c, "Public contracts won")).toMatchObject({ status: "ok", sourceUrl: "https://ted.example/2" });
  expect(get(c, "Public contracts won")?.value).toContain("in 2 notices");
  expect(get(c, "Public contracts won")?.value).toContain("Another 1 notice");
  expect(JSON.stringify(c)).not.toContain("Petra");
  expect(get(await check("Muster GmbH", "Kiel", [], awards), "Public contracts won")?.status).toBe("unknown");
  expect(get(await check("Muster", "Bonn", [], awards), "Public contracts won")?.value).toContain("Ambiguous");
  expect(get(await check("Anders GmbH", null, [], awards), "Public contracts won")?.status).toBe("unknown");
});

test.each(["Petra Beispiel", "Muster IT e.K.", "Muster IT Inh. Petra Beispiel", "Beispiel & Muster GbR", "  "])(
  "people are not checked: %s",
  async (name) => {
    const { impl, calls } = fakeFetch([]);
    const c = await checkCompany({ name }, { fetchImpl: impl, awards: [award("1", name, null)] });
    expect(calls).toEqual([]);
    expect(c.facts).toHaveLength(1);
    expect(c.facts[0].value).toStartWith("Not checked");
    expect(c.manualChecks).toEqual([]);
    expect(JSON.stringify(c)).not.toContain("Beispiel");
  },
);

test.each<[string, () => Promise<Response>]>([
  ["throws", () => Promise.reject(new Error("offline"))],
  ["answers 500", async () => new Response("", { status: 500 })],
  ["sends no JSON", async () => new Response("<html>")],
  ["sends another shape", async () => Response.json({})],
  ["hangs and ignores the abort", () => new Promise(() => {})],
])("a register that %s becomes unknown", async (_, answer) => {
  const c = await checkCompany({ name: "Muster GmbH" }, { fetchImpl: answer as unknown as typeof fetch, awards: [award("1", "Muster GmbH", null)], timeoutMs: 30 });
  expect(get(c, "Register entry")).toMatchObject({ status: "unknown", value: expect.stringContaining("could not be reached") });
  expect(get(c, "Public contracts won")?.status).toBe("ok");
});

test("accounts and VAT number are links only, and no request carries the VAT number", async () => {
  const { impl, calls } = fakeFetch([]);
  const c = await checkCompany({ name: "Muster GmbH", vatId: "DE123456789" }, { fetchImpl: impl, awards: [] });
  expect(get(c, "VAT number")?.status).toBe("unknown");
  expect(get(c, "Annual accounts")?.status).toBe("unknown");
  expect(calls).toHaveLength(1);
  expect(calls[0]).toStartWith("https://api.gleif.org/");
  expect(calls[0]).not.toContain("DE123456789");
});
