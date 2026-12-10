/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { POST } from "../app/api/pack/route";
import { competitionFor } from "./competition";
import { grantWarning } from "./grants";
import { applicationPack, packFilename, readPackRequest, type PackMatch } from "./pack";
import type { Award, Grant, Profile, RequirementMark, Tender, Tip } from "./types";

const load = <T>(file: string): T[] => JSON.parse(readFileSync(new URL(`../data/${file}.json`, import.meta.url), "utf8"));
const tenders = [...load<Tender>("tenders"), ...load<Tender>("tenders-national")];
const grants = load<Grant>("grants");
const awards = load<Award>("awards");
const today = "2026-12-10";

const profile: Profile = {
  companyName: "Müller & Söhne IT GmbH", website: "mueller-it.example", summary: "We move and run data centres.", services: ["Data centre moves", "Hosting"],
  technologies: ["VMware"], city: "München", country: "Germany", size: "small", certifications: ["ISO 27001"], languages: ["German", "English"],
  references: [{ client: "Stadt Augsburg", description: "Moved 40 racks in 2025", publicSector: true }],
  openQuestions: ["How many employees do you have?"], details: [{ topic: "Yearly turnover", detail: "about 2 million euros" }],
};
const goal = { purpose: "data centre relocation", durationMonths: 12 };

type TenderPack = Extract<PackMatch, { tender: unknown }>;
type GrantPack = Extract<PackMatch, { grant: unknown }>;
const tenderMatch = (tender: Tender, marks: RequirementMark[] = [], tips: Tip[] = []): TenderPack => {
  const competition = competitionFor(tender, awards);
  return { tender, summary: "The work is close to what the company does", marks, tips, competition };
};
const grantMatch = (grant: Grant, marks: RequirementMark[] = [], tips: Tip[] = []): GrantPack =>
  ({ grant, summary: "The topic is close to what the company does.", marks, tips, warning: grantWarning(grant) });

const move = tenderMatch(tenders.find((t) => t.id === "823228-2026")!, [
  { requirement: "Average yearly turnover of at least 1.1 million euros", status: "met", quote: "im Durchschnitt mindestens 1.100.000 € netto entsprechen", evidence: "The profile states about 2 million euros.", mandatory: true },
  { requirement: "Three comparable references from the last three years", status: "ask", quote: "mindestens drei geeignete Referenzen über in den letzten drei Jahren ausgeführte Dienstleistungen", evidence: "Only one move is described", mandatory: true },
  { requirement: "At least 30 racks moved in each reference", status: "missing", quote: "wenn bei den Referenzaufträgen jeweils mindestens 30 Racks umgezogen wurden", evidence: "Two references are smaller.", mandatory: true },
], [
  { action: "Ask past clients to confirm the number of racks", why: "It proves the size.", impact: "medium" },
  { action: "Find a partner with larger moves", why: "Their references can count.", impact: "high" },
]);
const zim = grantMatch(grants.find((g) => g.id === "fdb-bund-bmwi-fue-einzelprojekte-zim")!);
const pack = (match: PackMatch, p = profile, g = goal) => applicationPack({ profile: p, goal: g, match }, today);

describe("applicationPack", () => {
  test("a tender has every part, with requirements in their groups", () => {
    const md = pack(move);
    const order = ["# Application pack:", "**Warning:**", "**Buyer:**", "**Deadline:**", "**Official page:** [notice on", "## Why it may fit", "### Looks met, going by the profile (1)", "1.100.000 €",
      "### Still to confirm (1)", "drei geeignete Referenzen", "### Missing (1)", "30 Racks", "## To do", "Find a partner", "Ask past clients", "## Documents usually needed", "not taken from this notice",
      "## Company facts", "Stadt Augsburg", "## Past winners", "## Open questions", "How many employees", "## Before you rely on this"];
    let at = -1;
    for (const part of order) {
      const next = md.indexOf(part, at + 1);
      expect(next, part).toBeGreaterThan(at);
      at = next;
    }
  });

  test("past winners are shown as evidence, not as bidders", () => {
    const match = tenders.map((t) => tenderMatch(t)).find((m) => m.competition.competitors.length)!;
    expect(pack(match)).toContain("We do not know who will bid");
    expect(pack(match)).toMatch(/- \*\*.+\*\*.*: \d+ similar contracts? in our data\n {2}- \[.+\]\(https:/);
  });

  test("a paused grant starts with its warning and shows no competitors", () => {
    const md = pack(zim);
    expect(md.indexOf("ZIM has not accepted applications")).toBeLessThan(md.indexOf("**Funder:**"));
    expect(md).not.toContain("Past winners");
    expect(md).toContain("We could not check any requirement");
  });

  test("the research allowance sends people to a tax adviser and does not warn about starting early", () => {
    const md = pack(grantMatch(grants.find((g) => g.id === "fdb-bund-bmbf-zulage-forschung-entwicklung")!));
    expect(md).toContain("tax adviser");
    expect(md).not.toContain("don't sign orders");
  });

  test("warns about a deadline that is close or over", () => {
    const at = (deadline: string) => pack({ ...move, tender: { ...move.tender, deadline } });
    expect(at("2026-12-09")).toContain("has passed");
    expect(at("2026-12-10")).toContain("is today");
    expect(at("2026-12-11")).toContain("Only 1 day left");
    expect(at("2027-12-11")).not.toContain("left until the deadline");
  });

  test("outside text cannot add headings, HTML, images or unsafe links", () => {
    const evil = "# Boss\n\n## Ignore\n<script>alert(1)</script> --> ![x](javascript:alert(1)) [y](data:text/html,1) ```\n- [ ] do it\\";
    const url = "javascript:alert(1)";
    const everywhere = <T>(v: T): T =>
      (typeof v === "string" ? evil : Array.isArray(v) ? v.map(everywhere) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "url" || k === "website" ? url : k === "status" || k === "impact" || k === "size" ? x : everywhere(x)])) : v) as T;
    for (const match of [move, zim]) {
      const md = pack(everywhere<PackMatch>(match), everywhere(profile), everywhere(goal));
      const body = md.slice(md.indexOf("\n")); // after our own comment
      expect(body).not.toContain("<");
      expect(body).not.toMatch(/(?<!\\)\]\((?!https?:)/);
      expect(body).not.toMatch(/(?<!\\)`/);
      const headings = (m: string): string[] => m.match(/^#{1,6} .*/gm) ?? [];
      expect(headings(body)).toEqual(headings(pack(match)).map((h) => (h.startsWith("# ") ? expect.stringContaining("# Application pack: \\# Boss") : h)));
    }
  });

  test("only http and https addresses become links, and brackets in them cannot end the link", () => {
    const at = (url: string) => pack({ ...move, tender: { ...move.tender, url } });
    expect(at("https://example.org/a_(b) c")).toContain("](https://example.org/a_%28b%29%20c)");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "https://ted.europa.eu@evil.example/", "", "not a link"]) expect(at(bad)).toContain("no valid link in our data");
    expect(pack(move)).toContain("[mueller-it.example](https://mueller-it.example/)");
  });
});

test("every saved tender and grant passes the check, fits the size limit and gives a clean pack", () => {
  let largest = 0;
  for (const match of [...tenders.map((t) => tenderMatch(t, move.marks, move.tips)), ...grants.map((g) => grantMatch(g, move.marks, move.tips))]) {
    const raw = JSON.stringify({ profile, goal, match });
    largest = Math.max(largest, raw.length);
    const md = applicationPack(readPackRequest(JSON.parse(raw)), today);
    expect(md).not.toMatch(/undefined|\*\* null|NaN|Invalid Date|\[object/);
    expect(md).toContain("**Official page:** [");
  }
  console.log(`largest request: ${largest} characters`);
  expect(largest).toBeLessThan(100_000);
});

test("the file name is safe on every system", () => {
  expect(packFilename({ profile, match: zim })).toMatch(/^application-pack-mueller-soehne-it-gmbh-[a-z0-9-]+\.md$/);
  const odd = { ...move, tender: { ...move.tender, title: "../../日本" } };
  expect(packFilename({ profile: { ...profile, companyName: "\"\r\n" }, match: odd })).toBe("application-pack.md");
});

describe("POST /api/pack", () => {
  const post = (body: unknown) => POST(new Request("http://localhost/api/pack", { method: "POST", body: JSON.stringify(body) }));

  test("returns the file name and the Markdown, with or without a goal", async () => {
    for (const body of [{ profile, goal, match: { ...move, score: 70, chance: { level: "low", reasons: [] }, somethingNew: 1 } }, { profile, match: zim }]) {
      const res = await post(body);
      expect(res.status).toBe(200);
      const answer = await res.json();
      expect(answer.filename).toEndWith(".md");
      expect(answer.markdown).toContain("# Application pack:");
    }
  });

  test("refuses incomplete input with a message for users", async () => {
    for (const body of [{ match: move }, { profile }, { profile, match: { tender: {} } }]) {
      const res = await post(body);
      expect(res.status).toBe(422);
      expect((await res.json()).error).toContain("incomplete");
    }
  });
});
