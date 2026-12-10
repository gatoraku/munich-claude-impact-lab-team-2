import { describe, expect, test } from "bun:test";
import { registerFacts, type RegisterCache, type RegisterResult } from "./registers";

// Made-up companies in the shape of the real answers. No network.

type Route = [part: string, answer: unknown];
/** Answers by the first matching part of the address; everything else is a 404. A function may throw or hang. */
function fakeFetch(...routes: Route[]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchImpl = (async (input: string, init?: RequestInit) => {
    const url = decodeURIComponent(String(input)).replace(/\+/g, " ");
    calls.push({ url, init });
    const route = routes.find(([part]) => url.includes(part));
    if (!route) return new Response("", { status: 404 });
    const answer = typeof route[1] === "function" ? route[1]() : route[1];
    return answer instanceof Response || answer instanceof Promise ? answer : Response.json(answer);
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}
const fact = (r: RegisterResult, label: string) => r.facts.find((f) => f.label === label);
const entry = (r: RegisterResult) => fact(r, "Register entry")!;

const french = (over: object = {}) => ({
  siren: "111222333", nom_raison_sociale: "MUSTER CLOUD", nature_juridique: "5710", statut_diffusion: "O", etat_administratif: "A", date_creation: "2010-08-02",
  activite_principale: "63.11Z", tranche_effectif_salarie: "21", annee_tranche_effectif_salarie: "2024", siege: { libelle_commune: "NANTES" },
  finances: { 2021: { ca: 1, resultat_net: 1 }, 2022: { ca: 3_694_331, resultat_net: -5_000 } },
  dirigeants: [{ nom: "GEHEIM", prenoms: "PERSONNE" }], ...over,
});
const frenchAnswer = (...rows: object[]) => ({ results: rows, total_results: rows.length });
const FR = "recherche-entreprises";

const norwegian = (over: object = {}) => ({
  organisasjonsnummer: "999888777", navn: "MUSTER DATA AS", organisasjonsform: { kode: "AS", beskrivelse: "Aksjeselskap" }, stiftelsesdato: "2000-01-19",
  forretningsadresse: { poststed: "OSLO" }, naeringskode1: { kode: "62.200", beskrivelse: "IT" }, antallAnsatte: 12, harRegistrertAntallAnsatte: true, konkurs: false, ...over,
});
const norwegianAnswer = (...rows: object[]) => ({ _embedded: { enheter: rows }, page: { totalElements: rows.length } });

const czech = (over: object = {}) => ({
  ico: "01234567", obchodniJmeno: "Muster Data, s.r.o.", pravniForma: "112", datumVzniku: "2015-09-25", sidlo: { nazevObce: "Praha" },
  czNace2008: ["00", "620"], seznamRegistraci: { stavZdrojeIr: "NEEXISTUJICI" }, ...over,
});
const british = (over: object = {}) => ({
  primaryTopic: {
    CompanyName: "MUSTER PRINT LIMITED", CompanyNumber: "01234567", RegAddress: { PostTown: "CARDIFF" }, CompanyCategory: "Private Limited Company", CompanyStatus: "Active",
    IncorporationDate: "28/08/1986", Accounts: { LastMadeUpDate: "31/03/2026", NextDueDate: "31/12/2027", AccountCategory: "MICRO ENTITY" }, SICCodes: { SicText: ["18129 - Printing"] }, ...over,
  },
});
const polish = (name = "MUSTER SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ", dzial6: object = {}) => ({
  odpis: {
    naglowekA: { dataRejestracjiWKRS: "19.07.2001" },
    dane: {
      dzial1: { danePodmiotu: { nazwa: name, formaPrawna: "SPÓŁKA" }, siedzibaIAdres: { siedziba: { miejscowosc: "ŁÓDŹ" } } },
      dzial3: { wzmiankiOZlozonychDokumentach: { wzmiankaOZlozeniuRocznegoSprawozdaniaFinansowego: [{ dataZlozenia: "01.07.2025", zaOkresOdDo: "OD 01.01.2024 DO 31.12.2024" }, { dataZlozenia: "07.08.2003", zaOkresOdDo: "2002 ROK" }] } },
      dzial6,
    },
  },
});
const finnish = (over: object = {}) => ({
  totalResults: 1,
  companies: [{
    businessId: { value: "1234567-8" }, names: [{ name: "Alt Oy", type: "1", version: 2, endDate: "2018-01-01" }, { name: "Muster Oy", type: "1", version: 1 }],
    companyForms: [{ type: "16", descriptions: [{ languageCode: "3", description: "Limited company" }] }], companySituations: [], tradeRegisterStatus: "1", registrationDate: "2007-05-07",
    addresses: [{ postOffices: [{ city: "ESBO", languageCode: "2" }, { city: "ESPOO", languageCode: "1" }] }], ...over,
  }],
});

describe("countries", () => {
  test("France: entry, size and turnover, and never a director", async () => {
    const { fetchImpl, calls } = fakeFetch([FR, frenchAnswer(french())]);
    const r = await registerFacts({ name: "Muster Cloud SAS", country: "France" }, { fetchImpl });
    expect(entry(r).status).toBe("ok");
    expect(entry(r).value).toContain("confirm the city");
    expect(fact(r, "Register number")!.value).toBe("111222333");
    expect(fact(r, "Size")!.value).toBe("50 to 99 employees (2024)");
    expect(fact(r, "Published accounts")!.value).toBe("2022: turnover EUR 3,694,331, net result EUR -5,000.");
    expect(r.filings.map((f) => f.date)).toEqual(["2022", "2021"]);
    expect(calls[0].url).toContain("minimal=true");
    expect(JSON.stringify(r)).not.toContain("GEHEIM");
  });

  test("Norway: accounts come from the accounts register", async () => {
    const accounts = [2024, 2025].map((y) => ({
      regnskapstype: "SELSKAP", valuta: "NOK", regnskapsperiode: { tilDato: `${y}-12-31` },
      resultatregnskapResultat: { aarsresultat: 5, driftsresultat: { driftsinntekter: { sumDriftsinntekter: y } } },
    }));
    const { fetchImpl } = fakeFetch(["regnskapsregisteret", accounts], ["enheter?", norwegianAnswer(norwegian())]);
    const r = await registerFacts({ name: "Muster Data AS", country: "NO", city: "Oslo" }, { fetchImpl });
    expect(entry(r).value).not.toContain("confirm the city");
    expect(fact(r, "Published accounts")!.value).toBe("Year to 2025-12-31: operating income NOK 2,025, net result NOK 5.");
    expect(r.filings[0].url).toEndWith("/999888777/2025");
  });

  test("Czechia: accounts are only linked", async () => {
    const { fetchImpl } = fakeFetch(["vyhledat", { ekonomickeSubjekty: [czech()], pocetCelkem: 1 }]);
    const r = await registerFacts({ name: "Muster Data spol. s r.o.", country: "CZ" }, { fetchImpl });
    expect(entry(r).status).toBe("ok");
    expect(fact(r, "Industry code")!.value).toBe("620 (CZ-NACE)");
    expect(fact(r, "Published accounts")!.status).toBe("unknown");
    expect(r.links.length).toBeGreaterThan(1);
  });

  test("Finland: uses the current name and lists digital accounts", async () => {
    const { fetchImpl } = fakeFetch(["financials", { financials: [{ financialDate: "2025-12-31" }] }], ["companies", finnish()]);
    const r = await registerFacts({ name: "Muster Oy", country: "FI" }, { fetchImpl });
    expect(fact(r, "Seat")!.value).toBe("ESPOO");
    expect(fact(r, "Founded")).toBeUndefined();
    expect(fact(r, "In the register since")!.value).toBe("2007-05-07");
    expect(r.filings).toHaveLength(1);
    expect(entry(await registerFacts({ name: "Alt Oy", country: "FI" }, { fetchImpl })).status).toBe("unknown");
  });

  test("Poland: by register number", async () => {
    const { fetchImpl, calls } = fakeFetch(["api-krs", polish()]);
    const r = await registerFacts({ name: "Muster Sp. z o.o.", country: "PL", registerNumber: "12345" }, { fetchImpl });
    expect(calls[0].url).toContain("/0000012345?");
    expect(entry(r).status).toBe("ok");
    expect(r.filings).toEqual([{ title: "Published accounts", date: "2024-12-31", url: expect.any(String) }]);
  });

  test("Germany and unknown countries ask nothing and give what links there are", async () => {
    const { fetchImpl, calls } = fakeFetch();
    const germany = await registerFacts({ name: "Muster GmbH", country: "Deutschland" }, { fetchImpl });
    expect(entry(germany).status).toBe("unknown");
    expect(germany.links.map((l) => l.url).join()).toContain("unternehmensregister.de");
    expect((await registerFacts({ name: "Muster Inc", country: "constructor" }, { fetchImpl })).links).toEqual([]);
    expect(calls).toHaveLength(0);
  });
});

describe("United Kingdom", () => {
  const lei = { meta: { pagination: { total: 1 } }, data: [{ attributes: { entity: { legalName: { name: "Muster Print Ltd" }, registeredAs: "01234567" } } }] };
  const search = { items: [{ title: "MUSTER PRINT LIMITED", company_number: "01234567" }, { title: "MUSTER PRINTING LIMITED", company_number: "07654321" }] };
  const history = { items: [
    { category: "accounts", description: "accounts-with-accounts-type-micro-entity", description_values: { made_up_date: "2025-03-31" } },
    { category: "officers", description: "appoint-person-director", description_values: { made_up_date: "2025-01-01", officer_name: "Geheim" } },
  ] };

  test("without a key: the number comes from GLEIF, the facts from Companies House", async () => {
    const { fetchImpl, calls } = fakeFetch(["gleif", lei], ["/doc/company/01234567", british()]);
    const r = await registerFacts({ name: "Muster Print Ltd", country: "UK" }, { fetchImpl, companiesHouseKey: "" });
    expect(entry(r).value).toContain("active");
    expect(fact(r, "Founded")!.value).toBe("1986-08-28");
    expect(r.filings[0]).toMatchObject({ title: "Published accounts (micro entity)", date: "2026-03-31" });
    expect(calls.some((c) => c.url.includes("api.company-information"))).toBe(false);
  });

  test("with a key: search and filing history, accounts only, and the key stays out of the result", async () => {
    const { fetchImpl, calls } = fakeFetch(["/search/companies", search], ["filing-history", history], ["/doc/company/01234567", british()]);
    const r = await registerFacts({ name: "Muster Print Ltd", country: "GB" }, { fetchImpl, companiesHouseKey: "test-key" });
    expect(r.filings).toEqual([{ title: "Published accounts (micro entity)", date: "2025-03-31", url: expect.stringContaining("01234567/filing-history") }]);
    expect(JSON.stringify(r)).not.toMatch(/test-key|Geheim/);
    for (const { url, init } of calls) expect(new Headers(init?.headers).has("authorization")).toBe(url.startsWith("https://api.company-information"));
  });

  test("a wrong key falls back to the way without a key", async () => {
    const { fetchImpl } = fakeFetch(["api.company-information", () => new Response("", { status: 401 })], ["gleif", lei], ["/doc/company/01234567", british()]);
    expect(entry(await registerFacts({ name: "Muster Print Ltd", country: "GB" }, { fetchImpl, companiesHouseKey: "bad" })).status).toBe("ok");
  });

  test("says that only some companies can be found by name", async () => {
    const { fetchImpl } = fakeFetch(["gleif", { meta: { pagination: { total: 0 } }, data: [] }]);
    expect(entry(await registerFacts({ name: "Muster Print Ltd", country: "GB" }, { fetchImpl, companiesHouseKey: "" })).value).toContain("Add the register number");
  });
});

describe("matching", () => {
  const ask = (input: { name: string; city?: string; registerNumber?: string }, ...rows: object[]) =>
    registerFacts({ country: "FR", ...input }, { fetchImpl: fakeFetch([FR, frenchAnswer(...rows)]).fetchImpl });

  test.each([
    ["a longer name", { name: "Muster Cloud SAS" }, french({ nom_raison_sociale: "MUSTER CLOUD IMMO" })],
    ["another legal form", { name: "Muster Cloud SARL" }, french()],
    ["another city", { name: "Muster Cloud SAS", city: "Paris" }, french()],
    ["no legal form and no city", { name: "Muster" }, french({ nom_raison_sociale: "MUSTER" })],
    ["a number that belongs to another name", { name: "Beispiel SAS", registerNumber: "111222333" }, french()],
    ["a sole trader's number", { name: "Muster Cloud", registerNumber: "111222333" }, french({ nature_juridique: "1000" })],
    ["a number that cannot be one", { name: "Muster Cloud SAS", registerNumber: "12" }, french()],
  ])("shows nothing for %s", async (_, input, row) => {
    const r = await ask(input, row);
    expect(r.facts).toHaveLength(1);
    expect(entry(r).status).toBe("unknown");
    expect(r.filings).toEqual([]);
    expect(entry(r).value).not.toContain("MUSTER CLOUD");
  });

  test("two companies with one name are ambiguous until the city or number settles it", async () => {
    const twins = [french(), french({ siren: "444555666", siege: { libelle_commune: "PARIS" } })];
    expect(entry(await ask({ name: "Muster Cloud SAS" }, ...twins)).value).toContain("Ambiguous");
    expect(fact(await ask({ name: "Muster Cloud SAS", city: "Paris" }, ...twins), "Register number")!.value).toBe("444555666");
    expect(fact(await ask({ name: "Muster Cloud", registerNumber: "111 222 333" }, ...twins), "Register number")!.value).toBe("111222333");
  });

  test("a cut-off list is no proof of a single match", async () => {
    const { fetchImpl } = fakeFetch([FR, { results: [french()], total_results: 900 }]);
    expect(entry(await registerFacts({ name: "Muster Cloud SAS", country: "FR" }, { fetchImpl })).value).toContain("too many");
    const czechia = fakeFetch(["vyhledat", () => new Response("{}", { status: 400 })]);
    expect(entry(await registerFacts({ name: "Nova s.r.o.", country: "CZ" }, { fetchImpl: czechia.fetchImpl })).value).toContain("too many");
  });

  test("a name that may be a person's is not looked up", async () => {
    const { fetchImpl, calls } = fakeFetch();
    const r = await registerFacts({ name: "Erika Muster", country: "FR" }, { fetchImpl });
    expect(entry(r).value).toStartWith("Not checked");
    expect(r.links).toEqual([]);
    expect(calls).toHaveLength(0);
  });
});

describe("trouble is reported as the register states it, with its date", () => {
  const number = { NO: "999888777", CZ: "01234567", FI: "1234567-8", PL: "12345", FR: "111222333", GB: "01234567" };
  test.each<[keyof typeof number, string, Route, string]>([
    ["NO", "Muster Data AS", ["enheter/", norwegian({ konkurs: true, konkursdato: "2026-11-23" })], "bankrupt since 2026-11-23"],
    ["CZ", "Muster Data s.r.o.", ["subjekty/0", czech({ obchodniJmeno: "Muster Data s.r.o. v likvidaci" })], "in liquidation"],
    ["FI", "Muster Oy", ["companies", finnish({ companySituations: [{ type: "KONK", registrationDate: "2026-01-02" }] })], "bankrupt since 2026-01-02"],
    ["PL", "Muster Sp. z o.o.", ["api-krs", polish("MUSTER SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ W UPADŁOŚCI", {
      postepowanieUpadlosciowe: [{ informacjaOOgloszeniuUpadlosci: { data: "12.07.2021" }, opisZakonczeniaProcesuUpadlosci: {}, daneSyndyka: [{ nazwisko: "GEHEIM" }] }],
    })], "bankruptcy proceedings opened on 2021-07-12"],
    ["FR", "Muster Cloud SAS", [FR, frenchAnswer(french({ etat_administratif: "C", date_fermeture: "2022-07-19" }))], "closed since 2022-07-19"],
    ["GB", "Muster Print Ltd", ["/doc/company", british({ CompanyStatus: "Dissolved", DissolutionDate: "01/02/2024" })], '"Dissolved" since 2024-02-01'],
  ])("%s", async (country, name, route, text) => {
    const r = await registerFacts({ name, country, registerNumber: number[country] }, { fetchImpl: fakeFetch(route).fetchImpl, companiesHouseKey: "" });
    expect(entry(r).status).toBe("attention");
    expect(entry(r).value).toContain(text);
    expect(JSON.stringify(r)).not.toContain("GEHEIM");
  });

  test("a Czech insolvency entry we cannot read is a hint to look up, not a verdict", async () => {
    const { fetchImpl } = fakeFetch(["subjekty/0", czech({ seznamRegistraci: { stavZdrojeIr: "AKTIVNI" } })]);
    const r = await registerFacts({ name: "Muster Data s.r.o.", country: "CZ", registerNumber: "01234567" }, { fetchImpl });
    expect(fact(r, "Insolvency register")).toMatchObject({ status: "unknown", sourceUrl: expect.stringContaining("isir.justice.cz") });
    expect(r.facts.some((f) => f.status === "attention")).toBe(false);
  });

  test("bankruptcy proceedings that have ended are not", async () => {
    const ended = { postepowanieUpadlosciowe: [{ informacjaOOgloszeniuUpadlosci: { data: "12.07.2010" }, opisZakonczeniaProcesuUpadlosci: { data: "01.01.2012" } }] };
    const r = await registerFacts({ name: "Muster Sp. z o.o.", country: "PL", registerNumber: "12345" }, { fetchImpl: fakeFetch(["api-krs", polish(undefined, ended)]).fetchImpl });
    expect(entry(r).status).toBe("ok");
  });
});

describe("failures and cache", () => {
  test.each<[string, unknown]>([
    ["throws", () => { throw new Error("offline"); }],
    ["answers 500", () => new Response("", { status: 500 })],
    ["sends no JSON", () => new Response("<html>")],
    ["sends another shape", { hello: 1 }],
    ["hangs", () => new Promise(() => {})],
  ])("a source that %s becomes unknown", async (_, answer) => {
    const { fetchImpl } = fakeFetch([FR, answer]);
    const r = await registerFacts({ name: "Muster Cloud SAS", country: "FR" }, { fetchImpl, timeoutMs: 40 });
    expect(entry(r).value).toMatch(/could not be reached|did not answer in time/);
    expect(entry(r).status).toBe("unknown");
    expect(r.links.length).toBeGreaterThan(0);
  });

  test("missing accounts do not cost the register entry, and are asked for again", async () => {
    const cache: RegisterCache = new Map();
    const { fetchImpl } = fakeFetch(["regnskapsregisteret", () => new Response("", { status: 500 })], ["enheter?", norwegianAnswer(norwegian())]);
    const r = await registerFacts({ name: "Muster Data AS", country: "NO" }, { fetchImpl, cache });
    expect(entry(r).status).toBe("ok");
    expect(fact(r, "Published accounts")!.status).toBe("unknown");
    expect(cache.size).toBe(0);
  });

  test("a complete answer is kept, and callers cannot change the kept copy", async () => {
    const cache: RegisterCache = new Map();
    const { fetchImpl, calls } = fakeFetch([FR, frenchAnswer(french())]);
    const ask = () => registerFacts({ name: "Muster Cloud SAS", country: "FR" }, { fetchImpl, cache });
    (await ask()).facts.length = 0;
    expect((await ask()).facts.length).toBeGreaterThan(1);
    expect(calls).toHaveLength(1);
  });
});
