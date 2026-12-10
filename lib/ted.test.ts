/// <reference types="bun" />
import { expect, test } from "bun:test";
import { mergeTenders, parseTender, safeTerm, searchTenders } from "./ted";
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
    expect(syntax.replace(/\([^()]*\)/g, "").replace(/\([^()]*\)/g, "")).not.toContain(" OR ");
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
  const { fetchImpl } = fakeTed((_q, call) => (call <= 2 ? new Response("<html>busy</html>", { status: call === 1 ? 429 : 200 }) : found(notice("1-2026"))));
  expect(await searchTenders(profile(["Kubernetes"]), { fetchImpl, today })).toHaveLength(1);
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

test("mergeTenders keeps the live copy and puts live first", () => {
  const t = (id: string, title: string) => ({ ...parseTender({ "publication-number": id }), title }) as Tender;
  expect(mergeTenders([t("2", "live")], [t("1", "saved"), t("2", "saved")]).map((x) => [x.id, x.title])).toEqual([["2", "live"], ["1", "saved"]]);
});
