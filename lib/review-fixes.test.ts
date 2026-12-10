/// <reference types="bun" />
// Tests for the fixes from the backend review of 10 December 2026: wordings the search missed, lots counted
// as contracts, "3.5 bids", the status of researched programmes, unread old notices and one shared TED pause.
import { expect, test } from "bun:test";
import grantData from "../data/grants.json";
import { bidsReason } from "./competition";
import { checkCompany, newTedMemory } from "./credibility";
import { statusWarning } from "./facts";
import { firstLook } from "./first-look";
import { matchGrants } from "./grants";
import { previousRounds } from "./history";
import { searchSaved, searchTenders } from "./ted";
import type { Award, Competition, Grant, Profile, Tender } from "./types";

const today = "2026-12-10";
const tender = (id: string, title: string, cpv = "72000000", more: Partial<Tender> = {}): Tender => ({
  id, title, titleEn: null, buyer: `Stadt ${id}`, buyerCity: null, publishedAt: "2026-12-01", deadline: "2027-01-10", cpv: [cpv],
  descriptions: [], selectionCriteria: [], awardCriteria: [], estimatedValueEur: null, durationMonths: null, url: "", ...more,
});
const found = (purpose: string, tenders: Tender[]) => searchSaved(purpose, tenders, { today }).map((h) => h.tender.id);

// ---------- Search ----------

test("a sentence about developing software finds software development, in German and English", () => {
  const list = [tender("1", "Softwareentwicklung für das Projekt Genesis"), tender("2", "Unterhaltsreinigung Rathaus", "90910000")];
  for (const purpose of ["Wir entwickeln Software für Kommunen", "We build software for municipalities", "Wir programmieren individuelle Software"])
    expect(found(purpose, list)).toEqual(["1"]);
});

test("IT consulting finds the titles buyers really use", () => {
  const list = [
    tender("1", "Beratungs- und Unterstützungsleistungen für IPv6-Migrationen"), tender("2", "Rahmenvereinbarung zur strategischen Beratung und IT-Dienstleistungen", "79400000"),
    tender("3", "Rechtsberatungsleistungen im Vergaberecht", "79110000"),
  ];
  expect(found("IT consulting", list).sort()).toEqual(["1", "2"]);
  expect(found("IT-Beratung", list).sort()).toEqual(["1", "2"]);
});

test("a long German word also finds its other endings, a short one does not lose its meaning", () => {
  expect(found("Datenschutzbeauftragter", [tender("1", "Beauftragung eines externen betrieblichen Datenschutzbeauftragten")])).toEqual(["1"]);
  expect(found("Drucker", [tender("1", "Druckleistungen für Broschüren", "79810000")])).toEqual([]);
});

test("the product named in the title comes before other products of the same kind", () => {
  // As in the saved data: every notice describes licences, and only the others carry the licence code.
  const licence = (id: string, title: string, cpv = "72268000") => tender(id, title, cpv, { descriptions: ["Beschaffung von Lizenzen. Die Lizenzen laufen ein Jahr, weitere Lizenzen auf Abruf."] });
  const list = [licence("1", "Atlassian Lizenzen Mietverlängerung"), licence("2", "Beschaffung von Lizenzen des Herstellers Sonatype"), licence("3", "Citrix Lizenzumstellung"), licence("4", "Microsoft 365 Lizenzen", "72260000")];
  expect(found("Microsoft 365 Lizenzen", list)[0]).toBe("4");
  expect(found("Citrix Lizenzen", list)[0]).toBe("3");
});

test("lots of one tender take one place", () => {
  const title = "Rahmenverträge über Beratungsleistungen zur Informationssicherheit";
  const list = [tender("1", `${title}, Los 1`), tender("2", `${title}, Los 4`), tender("3", `${title} - Lose 2`), tender("4", "Informationssicherheit: Aufbau eines ISMS")];
  const hits = found("information security", list);
  expect(hits).toHaveLength(2); // one of the three lots, and the other tender
  expect(hits).toContain("4");
});

test("goods are not a service, unless the notice's code says so", () => {
  const cars = tender("1", "Rental of up to 8 armored cars for European Union Training Mission", "35000000");
  const course = tender("2", "Training for young professionals", "80500000");
  const noCode = tender("3", "Training und Coaching für Führungskräfte", "72000000");
  expect(found("Schulungen für Mitarbeiter", [cars, course, noCode]).sort()).toEqual(["2", "3"]);
});

// ---------- Numbers ----------

test("lot notices of one procurement count as one award procedure in the company facts", async () => {
  const lot = (n: number): Award => ({ id: `${n}-2025`, title: `Cloud-Dienste Los ${n}`, buyer: "Netzverein", publishedAt: "2025-08-04", cpv: [], bidCounts: [], url: `https://ted.example/${n}`, winners: [{ name: "Wolke AG", size: "small", city: null }] });
  const other: Award = { ...lot(99), title: "Backup", publishedAt: "2026-02-01" };
  const down = (async () => new Response("", { status: 503 })) as unknown as typeof fetch;
  const facts = (awards: Award[]) => checkCompany({ name: "Wolke AG" }, { fetchImpl: down, awards, tedMemory: newTedMemory(), timeoutMs: 500 }).then((c) => c.facts.find((f) => f.label === "Public contracts won")!.value);
  expect(await facts(Array.from({ length: 38 }, (_, i) => lot(i + 1)))).toContain("in 1 award procedure ");
  expect(await facts([lot(1), lot(2), other])).toContain("in 2 award procedures ");
});

test("a median between two numbers is worded as a range, also in the first look", async () => {
  const market = (typicalBids: number): Competition => ({ competitors: [], typicalBids, singleBidShare: 0.1, similarAwards: 12, basis: "" });
  expect(bidsReason(market(3.5))).toBe("Similar contracts usually get 3 to 4 bids.");
  expect(bidsReason(market(1))).toBe("Similar contracts usually get 1 bid.");

  const award = (i: number, bids: number): Award => ({ id: `a${i}`, title: "Veeam Lizenzen", buyer: `Buyer ${i}`, publishedAt: "2026-01-01", cpv: ["72000000"], winners: [{ name: "A GmbH", size: "unknown", city: null }], bidCounts: [bids], url: "" });
  const look = await firstLook({ companyName: "Neu GmbH", purpose: "Veeam Lizenzen", durationMonths: null }, {
    check: async () => ({ facts: [], manualChecks: [], imprint: null }) as never, search: async () => [], grants: [], today,
    saved: [tender("1", "Veeam Lizenzen", "72268000")], awards: Array.from({ length: 12 }, (_, i) => award(i, i < 6 ? 3 : 4)),
  });
  const reasons = look.tenders[0]!.reasons.join(" ");
  expect(reasons).toContain("3 to 4 bids");
  expect(reasons).not.toContain("3.5");
});

// ---------- Grants ----------

test("what our research says about a programme that is not clearly open becomes its warning", () => {
  expect(statusWarning("fdb-bund-bmu-umweltinnovationsprogramm")).toContain("does not state whether applications are open");
  expect(statusWarning("fdb-land-bayern-digitalbonus")).toBeNull(); // open
  expect(statusWarning("no-such-grant")).toBeNull();
});

test("courses for the unemployed are not offered as training for a company's own staff", () => {
  const titles = matchGrants("Schulungen für Mitarbeiter", grantData as Grant[], { city: "München" }, { today, limit: 5 }).map((m) => m.grant.title);
  expect(titles.length).toBeGreaterThan(0);
  expect(titles.filter((t) => /arbeitslos|beauftragte/i.test(t))).toEqual([]);
});

// ---------- TED ----------

const pentest: Tender = { ...tender("900000-2026", "Rahmenvertrag für IT-Sicherheitsuntersuchungen (Penetrationstests)"), buyer: "Musterbank Nord AöR", buyerCity: "Kiel" };
const old = { "publication-number": "111-2020", "publication-date": "2020-05-01+02:00", "buyer-name": ["Musterbank Nord"], FT: [{ deu: "Musterbank Nord\nPenetrationstests\nKiel" }] };

test("an old round whose notice could not be opened is shown, and the note says TED was incomplete", async () => {
  for (const xml of [new Response("", { status: 202 }), new Response("<html>busy</html>"), new Response("", { status: 500 })]) {
    const fetchImpl = (async (url: string, init?: RequestInit) =>
      url.endsWith("/xml") ? xml.clone() : Response.json({ notices: JSON.parse(String(init?.body)).query.includes("publication-date>=") ? [] : [old] })) as unknown as typeof fetch;
    const history = await previousRounds(pentest, { fetchImpl, awards: [], timeoutMs: 6000 });
    expect(history.rounds).toMatchObject([{ id: "111-2020", winners: [] }]);
    expect(history.note).toContain("did not answer in full");
  }
}, 20_000);

test("one 'too many requests' pauses the history and the tender search made with the same fetch", async () => {
  let asked = 0;
  const busy = (async () => { asked++; return new Response("", { status: 429 }); }) as unknown as typeof fetch;
  const started = Date.now();
  const history = await previousRounds(pentest, { fetchImpl: busy, awards: [] });
  expect(history.note).toContain("could not reach TED");
  expect(asked).toBeLessThanOrEqual(2); // the two searches, no retries
  expect(Date.now() - started).toBeLessThan(1000);
  const profile: Profile = { companyName: "X", website: null, summary: "", services: ["penetration testing"], technologies: [], city: null, country: null, size: "unknown", references: [], certifications: [], languages: [], openQuestions: [] };
  expect(await searchTenders(profile, { fetchImpl: busy, byRelevance: true, today })).toEqual([]);
  expect(asked).toBeLessThanOrEqual(2);
});
