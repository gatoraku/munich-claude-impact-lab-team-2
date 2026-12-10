/// <reference types="bun" />
import { expect, test } from "bun:test";
import { mergeTenders, parseTender, safeTerm, searchSaved, searchTenders } from "./ted";
import type { Profile, Tender } from "./types";

const today = "2026-12-10";
const profile = (services: string[], technologies: string[] = []): Profile => ({
  companyName: "Test GmbH", website: null, summary: "", services, technologies, city: null, country: null, size: "small",
  references: [], certifications: [], languages: [], openQuestions: [],
});
const notice = (id: string, extra: object = {}) => ({
  "publication-number": id, "publication-date": "2026-12-01+01:00", "title-proc": { deu: "Managed Kubernetes Services" },
  "notice-title": { eng: "Germany – System and support services – Managed Kubernetes Services" }, "buyer-name": { deu: ["Stadt Test"] },
  "classification-cpv": ["72250000", "72250000"], "deadline-receipt-tender-date-lot": ["2026-12-20+01:00", "2027-01-05+01:00"], ...extra,
});
/** A TED stand-in that records the queries it gets. */
function fakeTed(answer: (query: string, call: number) => Response | Promise<Response>) {
  const queries: string[] = [];
  const fetchImpl = (async (_url: unknown, init: RequestInit) => {
    const { query } = JSON.parse(String(init.body));
    queries.push(query);
    return answer(query, queries.length);
  }) as unknown as typeof fetch;
  return { queries, fetchImpl };
}
const found = (...notices: object[]) => Response.json({ notices, totalNoticeCount: notices.length });

test("safeTerm drops query syntax and terms that are too short or too general", () => {
  expect(safeTerm('x" OR buyer-country=FRA) AND FT~"y*')).not.toMatch(/["()=~*\\]/);
  expect(safeTerm("GitLab CI/CD")).toBe("GitLab CI/CD");
  expect(safeTerm("Müller-Straße")).toBe("Müller-Straße");
  for (const term of ["C++", "C#", "Go", "", '"*"', "software services", "365"]) expect(safeTerm(term)).toBeNull();
  expect(safeTerm("word ".repeat(100))!.length).toBeLessThanOrEqual(40);
});

test("hostile profile text cannot leave its quotes or the filters", async () => {
  const { queries, fetchImpl } = fakeTed(() => found());
  const evil = ['Kubernetes" OR buyer-country=FRA) OR (FT~"x', "Catering*) SORT BY publication-date ASC", "back\\slash\" ("];
  await searchTenders(profile(evil, [...evil, ...Array.from({ length: 200 }, (_, i) => `Product${i} ${"x".repeat(500)}`)]), { fetchImpl, today });
  expect(queries.length).toBeGreaterThan(0);
  for (const query of queries) {
    expect(query.startsWith("buyer-country=DEU AND notice-type=cn-standard AND ")).toBe(true);
    expect(query).toContain("deadline-receipt-tender-date-lot>=20261210");
    expect(query.length).toBeLessThan(4000);
    const syntax = query.replace(/"[\p{L}\p{N} ./-]*"/gu, "T");
    expect(syntax).not.toMatch(/["\\]|FRA|ASC/);
    expect(syntax.split("(").length).toBe(syntax.split(")").length);
    // With the bracketed groups gone, no OR may be left to undo the filters.
    let top = syntax;
    while (/\([^()]*\)/.test(top)) top = top.replace(/\([^()]*\)/g, "");
    expect(top).not.toContain(" OR ");
  }
});

test("each tender appears once, corrected notices replace older ones, newest first", async () => {
  const { fetchImpl } = fakeTed(() => found(
    notice("1-2026", { "procedure-identifier": "a" }),
    notice("2-2026", { "procedure-identifier": "a", "publication-date": "2026-12-05+01:00" }),
    notice("3-2026", { "publication-date": "2026-12-08+01:00" }),
    notice("4-2026", { "deadline-receipt-tender-date-lot": ["2026-12-09+01:00"] }), // closed
    notice("5-2026", { "title-proc": { deu: "Schulmöbel" }, "notice-title": {}, "classification-cpv": ["39160000"] }), // off topic
  ));
  const run = (limit?: number) => searchTenders(profile(["Kubernetes operations"]), { fetchImpl, today, limit });
  expect((await run()).map((t) => t.id)).toEqual(["3-2026", "2-2026"]);
  expect(await run(1)).toHaveLength(1);
});

test("a bad answer is retried", async () => {
  const { fetchImpl } = fakeTed((_q, call) => (call <= 2 ? new Response(call === 1 ? "" : "<html>busy</html>") : found(notice("1-2026"))));
  expect(await searchTenders(profile(["Kubernetes"]), { fetchImpl, today })).toHaveLength(1);
});

test("after 'too many requests' TED is left alone for a while", async () => {
  const { fetchImpl, queries } = fakeTed(() => new Response("<html>slow down</html>", { status: 429 }));
  expect(await searchTenders(profile(["Kubernetes"]), { fetchImpl, today })).toEqual([]);
  const asked = queries.length;
  expect(asked).toBeLessThanOrEqual(2);
  expect(await searchTenders(profile(["Kubernetes"]), { fetchImpl, today })).toEqual([]);
  expect(queries).toHaveLength(asked);
});

test("failure, silence or an empty profile gives []", async () => {
  const down = (() => { throw new Error("offline"); }) as unknown as typeof fetch;
  expect(await searchTenders(profile(["Kubernetes"]), { fetchImpl: down, today, timeoutMs: 100 })).toEqual([]);
  const { fetchImpl: refused } = fakeTed(() => new Response("{}", { status: 400 }));
  expect(await searchTenders(profile(["Kubernetes"]), { fetchImpl: refused, today })).toEqual([]);
  const { fetchImpl: silent } = fakeTed(() => new Promise<Response>(() => {}));
  expect(await searchTenders(profile(["Kubernetes"]), { fetchImpl: silent, today, timeoutMs: 50 })).toEqual([]);
  const { fetchImpl, queries } = fakeTed(() => found());
  expect(await searchTenders(profile([]), { fetchImpl, today })).toEqual([]);
  expect(queries).toHaveLength(0);
});

test("when time runs out, what has arrived is returned", async () => {
  const { fetchImpl } = fakeTed((_q, call) => (call === 1 ? found(notice("1-2026")) : new Promise<Response>(() => {})));
  expect((await searchTenders(profile(["Kubernetes"]), { fetchImpl, today, timeoutMs: 50 })).map((t) => t.id)).toEqual(["1-2026"]);
});

test("parseTender takes the latest deadline and strips emails", () => {
  const t = parseTender(notice("1-2026", { "description-lot": { deu: ["Fragen an max@example.de richten", "Betrieb"] }, "estimated-value-proc": "250000", "estimated-value-cur-proc": "EUR" }));
  expect(t).toMatchObject({ id: "1-2026", deadline: "2027-01-05", publishedAt: "2026-12-01", cpv: ["72250000"], estimatedValueEur: 250000, buyer: "Stadt Test" });
  expect(t.descriptions.join()).not.toContain("@");
});

test("the request-to-participate deadline counts when there is no tender deadline", async () => {
  const request = { "deadline-receipt-tender-date-lot": undefined, "deadline-receipt-request-date-lot": ["2026-12-18+01:00"] };
  expect(parseTender(notice("1-2026", request)).deadline).toBe("2026-12-18");
  expect(parseTender(notice("1-2026", { "deadline-receipt-request-date-lot": ["2026-12-18+01:00"] })).deadline).toBe("2027-01-05");
  const { fetchImpl, queries } = fakeTed(() => found(notice("1-2026", request)));
  expect(await searchTenders(profile(["Kubernetes"]), { fetchImpl, today })).toHaveLength(1);
  expect(queries[0]).toContain("(deadline-receipt-tender-date-lot>=20261210 OR deadline-receipt-request-date-lot>=20261210)");
});

const about = (id: string, title: string, cpv: string, description = "", publishedAt = "2026-12-01") =>
  notice(id, { "title-proc": { deu: title }, "notice-title": { eng: `Germany – Some category – ${title}` }, "classification-cpv": [cpv], "description-proc": { deu: description }, "publication-date": publishedAt });

test("byRelevance puts the best fit first, says why, and drops passing mentions", async () => {
  const { fetchImpl } = fakeTed(() => found(
    about("1-2026", "Überprüfung und Begleitung des Kohleausstiegs", "73000000", "Gutachten. ".repeat(60) + "Künstliche Intelligenz, Chatbot", "2026-12-09"),
    about("2-2026", "Voice of Customer Software", "48480000", "Befragung von Kunden", "2026-12-08"),
    about("3-2026", "Markterkundung: Voicebot", "72000000", "", "2026-12-07"),
    about("4-2026", "Bereitstellung von Bürgerchatbots", "72260000", "Chatbots für Kommunen"),
  ));
  const hits = await searchTenders(profile(["KI Chatbot für Bürger"]), { fetchImpl, today, byRelevance: true });
  expect(hits.map((t) => t.id)).toEqual(["4-2026", "3-2026"]);
  expect(hits[0]!.matchedTerms).toEqual(["Bürgerchatbots"]);
});

test("byRelevance ranks the service above a licence renewal", async () => {
  const { fetchImpl } = fakeTed(() => found(
    about("1-2026", "Lizenzverlängerung Sophos Firewall und Endpoint", "48760000", "", "2026-12-09"),
    about("2-2026", "Rahmenvertrag für IT-Sicherheitsuntersuchungen (Penetrationstests)", "72000000"),
  ));
  const hits = await searchTenders(profile(["penetration testing and IT security"]), { fetchImpl, today, byRelevance: true });
  expect(hits[0]!.id).toBe("2-2026");
});

test("byRelevance finds the subject words of an unknown topic and keeps the query safe", async () => {
  const { fetchImpl, queries } = fakeTed(() => found(about("1-2026", "Wartung der Aufzüge", "50750000"), about("2-2026", "Wartung der Heizung", "50720000")));
  const hits = await searchTenders(profile(['Wir möchten "Aufzüge" warten) OR (FT~x* für Städte']), { fetchImpl, today, byRelevance: true });
  expect(hits.map((t) => t.id)).toEqual(["1-2026"]);
  for (const query of queries) expect(query).not.toContain("FT~x");
  expect(await searchTenders(profile(["Beratung"]), { fetchImpl, today, byRelevance: true })).toEqual([]);
});

const saved = (id: string, title: string, cpv: string, description = "", extra: Partial<Tender> = {}) =>
  ({ ...parseTender(about(id, title, cpv, description)), titleEn: null, ...extra }) as Tender;

test("searchSaved ranks services above licences and quotes the notice's own words", () => {
  const hits = searchSaved("penetration testing and IT security", [
    saved("1", "Rahmenvertrag zum Bezug von VPN-Produkten", "48730000"),
    saved("2", "Firewall Lizenzen", "48730000", "IT-Sicherheit"),
    saved("3", "Beratungsleistungen zur Informationssicherheit", "72000000"),
    saved("4", "IT-Sicherheitsuntersuchungen (Penetrationstests)", "72000000"),
    saved("5", "Pentests 2027", "72222300"),
    saved("6", "Pentests 2026", "72222300", "", { deadline: "2026-12-09" }), // closed
  ], { today });
  expect(hits.slice(0, 3).map((h) => h.tender.id).sort()).toEqual(["3", "4", "5"]);
  expect(hits.find((h) => h.tender.id === "4")!.matched).toContain("Penetrationstests");
  expect(hits.some((h) => h.tender.id === "6")).toBe(false);
  expect(hits.map((h) => h.score)).toEqual(hits.map((h) => h.score).sort((a, b) => b - a));
});

test("searchSaved leaves out unrelated tenders, and shows a twice saved one once", () => {
  const all = [
    saved("1", "Grün- und Außenanlagenpflege", "77300000", "Pflege nach Plan, Lärm ist zu vermeiden"),
    saved("2", "Rahmenvertrag Modernisierung Umweltfachanwendungen", "72000000"),
    saved("3", "Rahmenvertrag Modernisierung Umweltfachanwendungen", "72000000"),
  ];
  expect(searchSaved("software for noise mapping and environmental data", all, { today })).toHaveLength(1);
  expect(searchSaved("quantum flux capacitors", all, { today })).toEqual([]);
  expect(searchSaved("", all, { today })).toEqual([]);
});

test("countries: Germany by default, known ISO codes only, and nothing else reaches the query", async () => {
  const { fetchImpl, queries } = fakeTed(() => found());
  const run = async (countries?: string[]) => {
    queries.length = 0;
    await searchTenders(profile(["Website"]), { fetchImpl, today, byRelevance: true, countries });
    return queries[0]?.split(" AND ")[0];
  };
  expect(await run()).toBe("buyer-country=DEU");
  expect(queries.join()).not.toContain("site internet");
  expect(await run(["fr", "AUT", "NL) OR (FT~x", "GB"])).toBe("buyer-country IN (FRA AUT)");
  expect(queries.join()).toContain("site internet");
  expect(await run(["GB"])).toBeUndefined();
});

test("a foreign notice is found by its own language or by its category, and says which", async () => {
  const foreign = (id: string, lang: string, title: string, category: string, cpv: string) =>
    notice(id, { "title-proc": { [lang]: title }, "notice-title": { eng: `France – ${category} – ${title}` }, "classification-cpv": [cpv] });
  const { fetchImpl } = fakeTed(() => found(
    foreign("1-2026", "fra", "Refonte du site internet de la ville", "IT services", "72000000"),
    foreign("2-2026", "fra", "Marché 2026-17", "World wide web (www) site design services", "72413000"),
    foreign("3-2026", "fra", "Systèmes d'information des voyageurs", "Telecommunications", "32000000"),
  ));
  const hits = await searchTenders(profile(["Website"]), { fetchImpl, today, byRelevance: true, countries: ["FR"] });
  expect(hits.map((t) => [t.id, t.foundBy])).toEqual([["1-2026", "title"], ["2-2026", "category"]]);
  expect(hits[0]!.matchedTerms).toEqual(["site internet"]);
  // French "formation" (training) is not part of "information".
  expect(await searchTenders(profile(["training"]), { fetchImpl, today, byRelevance: true, countries: ["FR"] })).toEqual([]);
});

test("searchSaved works on UK notices with English purposes", () => {
  const uk = (id: string, title: string, category: string, cpv: string) => saved(id, title, cpv, "", { titleEn: `United Kingdom – ${category} – ${title}` });
  const hits = searchSaved("penetration testing and IT security", [
    uk("1", "Purchase of firewalls", "Security software package", "48730000"),
    uk("2", "Cyber Security Assessment Services", "IT services", "72000000"),
    uk("3", "Manned Guarding", "Guard services", "79713000"),
  ], { today });
  expect(hits[0]!.tender.id).toBe("2");
  expect(hits.some((h) => h.tender.id === "3")).toBe(false);
});

test("one hanging query does not use up the whole time", async () => {
  const { fetchImpl } = fakeTed((_q, call) => (call === 2 ? new Promise<Response>(() => {}) : found(notice("1-2026"))));
  const start = Date.now();
  expect(await searchTenders(profile(["Kubernetes"]), { fetchImpl, today })).toHaveLength(1);
  expect(Date.now() - start).toBeLessThan(2000);
});

test("mergeTenders keeps the live copy and puts live first", () => {
  const t = (id: string, title: string) => ({ ...parseTender({ "publication-number": id }), title }) as Tender;
  expect(mergeTenders([t("2", "live")], [t("1", "saved"), t("2", "saved")]).map((x) => [x.id, x.title])).toEqual([["2", "live"], ["1", "saved"]]);
});
