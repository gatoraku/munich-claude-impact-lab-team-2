import { expect, test } from "bun:test";
import { checkCompany, enrichProfile, newTedMemory, type CheckCache, type CompanyCheck } from "./credibility";
import type { Award, Profile } from "./types";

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

/** Answers like GLEIF, TED and CORDIS. Without TED notices TED is down, so the saved sample is used. */
function fakeFetch(records: object[], total = records.length, ted?: object[], projects: object[] = []) {
  const calls: string[] = [];
  const impl = (async (url: string) => {
    calls.push(url);
    if (url.includes("gleif")) return Response.json({ data: records, meta: { pagination: { total } } });
    if (url.includes("cordis")) return Response.json({ results: { bindings: projects } });
    return ted ? Response.json({ notices: ted, totalNoticeCount: ted.length }) : new Response("", { status: 503 });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const award = (id: string, name: string, city: string | null): Award => ({
  id, title: "IT", buyer: "Stadt Muster", publishedAt: `2026-01-0${id}`, cpv: [], bidCounts: [], url: `https://ted.example/${id}`,
  winners: [{ name, size: "small", city }, { name: "Petra Beispiel", size: "micro", city: null }],
});

const check = (name: string, city: string | null, records: object[], awards: Award[] = []) =>
  checkCompany({ name, city }, { fetchImpl: fakeFetch(records).impl, awards, timeoutMs: 100 });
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
  expect(get(c, "Public contracts won")?.value).toContain("in 2 award procedures in our saved sample");
  expect(get(c, "Public contracts won")?.value).toContain("1 more");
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
  expect(get(c, "Register entry")).toMatchObject({ status: "unknown", value: expect.stringMatching(/could not be reached|did not answer in time/) });
  expect(get(c, "EU research projects")?.status).toBe("unknown");
  expect(get(c, "Public contracts won")?.status).toBe("ok");
});

test("accounts and VAT number are links only, and no request carries the VAT number", async () => {
  const { impl, calls } = fakeFetch([]);
  const c = await checkCompany({ name: "Muster GmbH", vatId: "DE123456789" }, { fetchImpl: impl, awards: [] });
  expect(get(c, "VAT number")?.status).toBe("unknown");
  expect(get(c, "Annual accounts")?.status).toBe("unknown");
  expect(new Set(calls.map((u) => new URL(u).host))).toEqual(new Set(["api.gleif.org", "api.ted.europa.eu", "cordis.europa.eu"]));
  expect(calls.join()).not.toContain("DE123456789");
});

// ---------- Live contracts ----------

const notice = (id: string, winners: string[], cities: string[], procedure = id) => ({
  "publication-number": id, "publication-date": `2026-02-0${id}+01:00`, "title-proc": { deu: `Vertrag ${procedure}` }, "buyer-name": { deu: ["Stadt Muster"] },
  "winner-name": { deu: winners }, "winner-city": cities, "procedure-identifier": procedure,
});

test("live wins count each procedure once and skip similar names", async () => {
  const ted = [
    notice("5", ["Muster GmbH", "Muster GmbH", "Petra Beispiel"], ["Bonn", "Kiel"]), notice("4", ["Muster GmbH"], ["Bonn"], "p"), notice("3", ["Muster GmbH"], ["Bonn"], "p"),
    notice("2", ["Muster GmbH & Co. KG"], ["Bonn"]), notice("1", ["Hans Muster GmbH"], ["Bonn"]),
  ];
  const c = await checkCompany({ name: "Muster GmbH", city: "Bonn" }, { fetchImpl: fakeFetch([], 0, ted).impl, awards: [] });
  expect(c.facts.filter((f) => f.label === "Public contracts won")).toHaveLength(1);
  const won = get(c, "Public contracts won");
  expect(won?.value).toContain("in 2 award procedures published in the EU");
  expect(won?.examples).toEqual([{ title: "Vertrag 5", url: "https://ted.europa.eu/en/notice/-/detail/5" }, { title: "Vertrag p", url: "https://ted.europa.eu/en/notice/-/detail/4" }]);
  expect(JSON.stringify(c)).not.toContain("Petra");
});

test("a name cannot break out of the TED or CORDIS query", async () => {
  const bodies: string[] = [];
  const impl = (async (url: string, init?: RequestInit) => {
    bodies.push(url.includes("ted.") ? JSON.parse(String(init?.body)).query : new URLSearchParams(String(init?.body ?? "")).get("query") ?? "");
    return new Response("", { status: 503 });
  }) as unknown as typeof fetch;
  await checkCompany({ name: `Muster" OR winner-name="'x'" } GmbH` }, { fetchImpl: impl, awards: [], timeoutMs: 100 });
  expect(bodies.find((b) => b.startsWith("winner-name"))?.split('"')).toHaveLength(3);
  expect(bodies.find((b) => b.includes("eurio"))).toContain(`bif:contains "'Muster' AND 'OR' AND 'winner' AND 'name' AND 'GmbH'"`);
});

// ---------- EU projects ----------

test("only projects of the exactly matching participant count", async () => {
  const row = (name: string, city: string, id: string) => Object.fromEntries(Object.entries({ name, city, id, title: `Project ${id}`, start: "2025-01-01" }).map(([k, value]) => [k, { value }]));
  const projects = [row("MUSTER GMBH", "Bonn", "11"), row("MUSTER GMBH", "Bonn", "11"), row("MUSTER GMBH", "Kiel", "12"), row("MUSTER GMBH OESTERREICH", "Wien", "13")];
  const c = await checkCompany({ name: "Muster GmbH", city: "Bonn" }, { fetchImpl: fakeFetch([], 0, [], projects).impl, awards: [] });
  expect(get(c, "EU research projects")).toMatchObject({ status: "ok", value: expect.stringContaining("in 1 project,"), examples: [{ title: "Project 11", url: "https://cordis.europa.eu/project/id/11" }] });
});

// ---------- Impressum ----------

const IMPRINT = `Impressum
Angaben gemäß § 5 DDG
Muster GmbH
Musterweg 1
53111 Bonn
Geschäftsführer: Erika Beispiel
Telefon: 0228 123456
E-Mail: erika@muster.example
Registergericht: Amtsgericht Bonn
Registernummer: HRB 12 345
USt-IdNr.: DE 123 456 789
Berufshaftpflichtversicherung
Andere Versicherung AG
80335 München`;
const site = (imprint: string, home = "Willkommen") => async () => `[home page: https://muster.example/]\n${home}\n\n[imprint page: https://muster.example/impressum]\n${imprint}`;
const own = (name: string, imprint: string, city: string | null = null, records: object[] = [], home?: string) =>
  checkCompany({ name, city, website: "muster.example" }, { fetchImpl: fakeFetch(records, records.length, []).impl, readSite: site(imprint, home), awards: [] });

test("the Impressum gives company data and no people", async () => {
  const c = await own("Muster GmbH", IMPRINT, "Bonn", [record("Muster GmbH", "Bonn", { registeredAs: "HRB12345" })]);
  expect(get(c, "Name in the Impressum")).toMatchObject({ value: "Muster GmbH, Bonn", source: expect.stringContaining("Stated by the company itself"), sourceUrl: "https://muster.example/impressum" });
  expect(c.imprint).toEqual({ name: "Muster GmbH", postcode: "53111", town: "Bonn", registerCourt: "Bonn" });
  expect(get(c, "Register number in the Impressum")).toMatchObject({ status: "ok", value: expect.stringMatching(/^HRB 12345, Amtsgericht Bonn\..*same number/) });
  expect(get(c, "VAT number in the Impressum")?.value).toContain("DE123456789");
  expect(JSON.stringify(c)).not.toMatch(/Erika|Beispiel|123456"|erika@|0228/);
  const other = await own("Muster GmbH", IMPRINT, "Bonn", [record("Muster GmbH", "Bonn", { registeredAs: "HRB 999" })]);
  expect(get(other, "Register number in the Impressum")).toMatchObject({ status: "unknown", value: expect.stringContaining("another number") });
});

test("the Impressum completes a short name, also when the name is only in the footer", async () => {
  const c = await own("Muster", IMPRINT.replace("Muster GmbH\n", ""), null, [record("Muster GmbH", "Bonn"), record("Muster AG", "Kiel")], "© 2026 Muster GmbH");
  expect(get(c, "Name in the Impressum")?.value).toBe("Muster GmbH, Bonn");
  expect(get(c, "Register entry")?.value).toContain("Muster GmbH, Bonn is listed as active");
});

test.each([
  ["another company", "Anders GmbH", IMPRINT, null, "could not read this company"],
  ["a longer name", "Muster GmbH", IMPRINT.replace("Muster GmbH", "Hans Muster GmbH"), null, "could not read this company"],
  ["a limited partnership", "Muster GmbH", IMPRINT.replace("Muster GmbH", "Muster GmbH & Co. KG"), null, "could not read this company"],
  ["only the web agency", "Muster GmbH", IMPRINT.replace("Muster GmbH", "Kunde AG") + "\nUmsetzung: Muster GmbH", null, "could not read this company"],
  ["another city", "Muster GmbH", IMPRINT, "Kiel", "another city"],
])("an Impressum with %s is not used", async (_, name, imprint, city, text) => {
  const c = await own(name, imprint, city);
  expect(get(c, "Impressum")).toMatchObject({ status: "unknown", value: expect.stringContaining(text) });
  expect(JSON.stringify(c)).not.toContain("12345,");
});

test("two register numbers are too many to choose from", async () => {
  const c = await own("Muster GmbH", `${IMPRINT}\nHRB 777`);
  expect(get(c, "Name in the Impressum")).toBeDefined();
  expect(get(c, "Register number in the Impressum")).toBeUndefined();
});

// ---------- Speed ----------

test("a slow source does not hold up the others and the result is not cached", async () => {
  const cache: CheckCache = new Map();
  const { impl } = fakeFetch([record("Muster GmbH", "Bonn")], 1, []);
  const started = Date.now();
  const c = await checkCompany({ name: "Muster GmbH", website: "muster.example" }, { fetchImpl: impl, readSite: () => new Promise(() => {}), awards: [], timeoutMs: 80, cache });
  expect(Date.now() - started).toBeLessThan(400);
  expect(get(c, "Impressum")?.value).toContain("did not answer in time");
  expect(get(c, "Register entry")?.status).toBe("ok");
  expect(cache.size).toBe(0);
});

test("a finished check is served from memory, unchanged by its readers, until it expires", async () => {
  const cache: CheckCache = new Map();
  const { impl, calls } = fakeFetch([record("Muster GmbH", "Bonn")], 1, []);
  const run = () => checkCompany({ name: "Muster GmbH" }, { fetchImpl: impl, awards: [], cache });
  const first = await run();
  const asked = calls.length;
  first.facts.length = 0;
  expect((await run()).facts.length).toBeGreaterThan(0);
  expect(calls).toHaveLength(asked);
  for (const entry of cache.values()) entry.until = 0;
  await run();
  expect(calls.length).toBeGreaterThan(asked);
});

test("TED is not asked about companies the saved sample knows", async () => {
  const { impl, calls } = fakeFetch([], 0, []);
  const c = await checkCompany({ name: "Muster GmbH", city: "Bonn" }, { fetchImpl: impl, awards: [award("1", "Muster GmbH", "Bonn")] });
  expect(get(c, "Public contracts won")).toMatchObject({ value: expect.stringContaining("saved sample"), source: expect.stringContaining("saved sample") });
  expect(calls.some((u) => u.includes("ted."))).toBe(false);
});

test("TED gets one request per company and a pause after a 429", async () => {
  let status = 200;
  let asked = 0;
  const impl = (async (url: string) => {
    if (!url.includes("ted.")) return new Response("", { status: 503 });
    asked++;
    return status === 200 ? Response.json({ notices: [], totalNoticeCount: 0 }) : new Response("busy", { status });
  }) as unknown as typeof fetch;
  const tedMemory = newTedMemory();
  const run = (name: string) => checkCompany({ name }, { fetchImpl: impl, awards: [], tedMemory });
  await run("Muster GmbH");
  await run("Muster GmbH");
  expect(asked).toBe(1);
  status = 429;
  expect(get(await run("Anders GmbH"), "Public contracts won")).toMatchObject({ status: "unknown", value: expect.stringContaining("could not be reached") });
  await run("Dritte GmbH");
  expect(asked).toBe(2);
  tedMemory.pausedUntil = 0;
  await run("Dritte GmbH");
  expect(asked).toBe(3);
});

// ---------- Into the profile ----------

const profile = (over: Partial<Profile> = {}): Profile => ({
  companyName: "Muster GmbH", website: null, summary: "", services: [], technologies: [], city: null, country: null, size: "unknown",
  references: [], certifications: [], languages: [], openQuestions: [], ...over,
});
const project = Object.fromEntries(Object.entries({ name: "MUSTER GMBH", city: "Bonn", id: "11", title: "Safe Cloud", start: "2025-01-01" }).map(([k, value]) => [k, { value }]));
const checked = (city: string | null, ted: object[], records: object[] = []) =>
  checkCompany({ name: "Muster GmbH", city }, { fetchImpl: fakeFetch(records, records.length, ted, [project]).impl, awards: [] });

test("contracts and EU projects become references once, and the user's own words stay", async () => {
  const check = await checked("Bonn", [notice("3", ["Muster GmbH"], ["Bonn"]), notice("2", ["Muster GmbH"], ["Bonn"], "p"), { ...notice("1", ["Muster GmbH"], ["Bonn"]), "title-proc": "Vertrag p" }]);
  const own = { client: "Stadt Muster", description: "Vertrag 3: our largest project", publicSector: true };
  const before = profile({ references: [own] });
  const after = enrichProfile(before, check);
  expect(after).toMatchObject({ city: "Bonn", references: [
    own,
    { client: "Stadt Muster", description: "Vertrag p (contract award published 2026-02)", publicSector: true },
    { client: "European Union (research funding)", description: "Safe Cloud", publicSector: true },
  ] });
  expect(after.references).toHaveLength(3);
  expect(before.references).toEqual([own]);
  expect(enrichProfile(after, check)).toEqual(after);
});

test("uncertain matches never become references", async () => {
  // Only the name fits, even though GLEIF knows one company of that name.
  const byName = await checked(null, [notice("1", ["Muster GmbH"], ["Bonn"])], [record("Muster GmbH", "Bonn")]);
  expect(get(byName, "Public contracts won")?.status).toBe("ok");
  expect(byName.publicWork).toBeUndefined();
  expect(enrichProfile(profile(), byName)).toEqual(profile());
  // Two winners, two towns: "Bonn" may be the other company's.
  const shared = await checked("Bonn", [notice("1", ["Muster GmbH", "Anders AG"], ["Kiel", "Bonn"])]);
  expect(shared.publicWork?.items.map((i) => i.kind)).toEqual(["eu-project"]);
});

test("a check about another company or city changes nothing", async () => {
  const check = await checked("Bonn", [notice("1", ["Muster GmbH"], ["Bonn"])]);
  for (const p of [profile({ companyName: "Muster AG" }), profile({ city: "Kiel" })]) expect(enrichProfile(p, check)).toEqual(p);
});

test("the Impressum fills an empty city only", async () => {
  const check = await own("Muster GmbH", IMPRINT);
  expect(enrichProfile(profile(), check).city).toBe("Bonn");
  expect(enrichProfile(profile({ city: "Köln" }), check).city).toBe("Köln");
});
