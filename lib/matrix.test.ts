import { describe, expect, test } from "bun:test";
import { isRow } from "../app/components/validate";
import grantData from "../data/grants.json";
import { cellFromMarks, checkReport, expertCells, keywordRow, sortRows, statusCell, tenderRow, type MatrixRow } from "./matrix";
import { shortMoney } from "./short-money";
import type { Grant, RequirementMark } from "./types";

const mark = (requirement: string, status: RequirementMark["status"]): RequirementMark => ({ requirement, status, quote: "q", evidence: "e", mandatory: true });

test("one missing mark makes the cell missing, even next to a met one", () => {
  expect(cellFromMarks([mark("SME status", "met"), mark("Fewer than 250 employees", "missing")]).status).toBe("missing");
});

test("no marks means 'not checked', never a pass", () => {
  expect(cellFromMarks([]).status).toBe("ask");
});

test("marks land under the criterion they talk about", () => {
  const cells = expertCells([mark("Seat in Bavaria", "met"), mark("Project not yet started", "ask"), mark("Is an SME", "met")], statusCell(null, null, "2026-12-10"));
  expect(cells.region.status).toBe("met");
  expect(cells.timing.status).toBe("ask");
  expect(cells.size.status).toBe("met");
});

test("Codex's examples land under the right column", () => {
  const cells = expertCells([mark("Only municipalities may apply for digital inclusion training", "missing"), mark("The bidder must already hold ISO 27001 certification", "ask")], statusCell(null, null, "2026-12-10"));
  expect(cells.applicant.status).toBe("missing");
  expect(cells.timing.status).toBe("ask"); // nothing in the timing bucket: "not checked", never a pass
  expect(cells.timing.note).toBe("Not checked yet");
});

test("real BayTP+ marks from the live run land where a reader expects", () => {
  const cells = expertCells([
    mark("Application submitted before the project starts", "met"),
    mark("Technology projects with eligible costs of at least EUR 1 million", "ask"),
    mark("Seat, branch or site in Bavaria", "met"),
    mark("Company of the commercial economy, mid-sized, under 400 employees including group", "ask"),
  ], statusCell(null, null, "2026-12-10"));
  expect(cells.timing.status).toBe("met");
  expect(cells.purpose.status).toBe("ask"); // the cost threshold is about the project, not about who applies
  expect(cells.applicant.note).toBe("Not checked yet");
  expect(cells.region.status).toBe("met");
  expect(cells.size.status).toBe("ask");
});

test("tender text carries the selection and award criteria", () => {
  const tender = { id: "1-2026", title: "T", titleEn: null, buyer: "B", buyerCity: null, publishedAt: "2026-01-01", deadline: "2027-01-01", cpv: [], descriptions: ["Describes the work."], selectionCriteria: ["Must hold ISO 27001"], awardCriteria: ["Price 40 percent"], estimatedValueEur: null, url: "https://ted.europa.eu/1" };
  const profile = { companyName: "X", website: null, summary: "", services: [], technologies: [], city: null, country: null, size: "small", references: [], certifications: [], languages: [], openQuestions: [] } as never;
  const row = tenderRow({ tender, eligibility: { level: "unknown", headline: "", reason: "", blocking: [], met: 0, toConfirm: 0, missing: 0 }, score: null, summary: "", marks: [], tips: [], competition: {} as never, chance: {} as never } as never, profile, "2026-12-10");
  expect(row.original).toContain("Must hold ISO 27001");
  expect(row.original).toContain("Price 40 percent");
});

test("a paused programme is 'ask' (prepare now), a closed one is 'missing'", () => {
  expect(statusCell(null, "Applications paused", "2026-12-10").status).toBe("ask");
  expect(statusCell("2026-01-01", null, "2026-12-10").status).toBe("missing");
});

test("paused programmes sort last, and the score alone does not move a row", () => {
  const row = (id: string, score: number | null, warning: string | null) => ({ id, score, warning }) as MatrixRow;
  expect(sortRows([row("zim", 90, "paused"), row("a", 40, null), row("b", 70, null)]).map((r) => r.id)).toEqual(["a", "b", "zim"]);
});

test("a keyword-only grant row passes the check of the screen", () => {
  const profile = { companyName: "X", website: null, summary: "", services: [], technologies: [], city: "Munich", country: null, size: "small", references: [], certifications: [], languages: [], openQuestions: [] } as never;
  const row = keywordRow({ grant: (grantData as Grant[])[0]! }, profile, "2026-12-10");
  expect(isRow(JSON.parse(JSON.stringify(row)))).toBe(true);
  expect(row.warning).toBeNull();
});

test("the report says what was checked, and only real gaps become notes", () => {
  const side = { checked: 7, weak: 2, notChecked: 0, partial: false, rows: 5 };
  expect(checkReport(side, side)).toEqual({ checked: "Checked 7 grants and 7 tenders. 4 were weak fits.", notes: [], partial: false });
  const slow = checkReport(side, { ...side, weak: 6, notChecked: 1, rows: 0 });
  expect(slow.checked).toBe("Checked 7 grants and 7 tenders. 8 were weak fits, 1 could not be checked.");
  expect(slow.notes).toEqual(["No open tender fits what the company sells right now.", "1 check took too long. Run it again for the full list."]);
  expect(slow.partial).toBe(true);
  expect(checkReport(null, side)).toMatchObject({ checked: "Checked 7 tenders. 2 were weak fits.", partial: true });
  expect(checkReport(null, null)).toMatchObject({ checked: "", partial: true });
});

describe("order of the rows", () => {
  const row = (id: string, more: Partial<MatrixRow> = {}) => ({ kind: "tender", id, fit: "unknown", score: null, warning: null, marks: [mark("a", "ask")], work: "strong", ...more }) as MatrixRow;
  const order = (...rows: MatrixRow[]) => sortRows(rows).map((r) => r.id);
  test("entitlement, good work without a gap, call only, known gap, paused", () => {
    const paused = row("zim", { kind: "grant", warning: "paused", fit: "likely", score: 90 });
    const gap = row("gap", { marks: [mark("a", "ask"), mark("b", "missing")], fit: "possible", score: 45 });
    const call = row("call", { kind: "grant", access: "needs a call", fit: "possible" });
    const credit = row("fdb-bund-bmbf-zulage-forschung-entwicklung", { kind: "grant", work: "partial" });
    expect(order(paused, gap, call, row("partial", { work: "partial", fit: "possible", score: 80 }), row("strong"), credit)).toEqual([credit.id, "strong", "partial", "call", "gap", "zim"]);
  });
  test("one optional gap next to a met point is not a known gap", () => {
    expect(order(row("open", { work: "partial" }), row("mixed", { marks: [mark("a", "met"), mark("b", "missing")], fit: "possible" }))).toEqual(["mixed", "open"]);
  });
  test("the training tender no longer leads for the penetration-testing company", () => {
    const training = row("809141-2026", { work: "partial", fit: "possible", score: 45, marks: [mark("a", "ask"), mark("b", "missing")] });
    expect(order(training, row("826634-2026"), row("799995-2026", { work: "partial" }))).toEqual(["826634-2026", "799995-2026", "809141-2026"]);
  });
});

test("the amount is short, and says nothing when we do not know it", () => {
  const money = (rate: string | null, max: string | null) => ({ rate, max, confirmed: true, checkedOn: "2026-12-10", sourceUrl: "" });
  expect(shortMoney(money("25% of eligible R&D costs; 35% for SMEs on application", null))).toBe("25% of eligible R&D costs");
  expect(shortMoney(money(null, "EUR 25M per project"))).toBe("€25M per project");
  expect(shortMoney(money(null, "EUR 36,000 (one year)"))).toBe("€36,000");
  expect(shortMoney(null)).toBeNull();
});

test("a proven reference counts for the purpose, and its open part stays open", () => {
  const marks = [{ requirement: "Has won cleaning for a public client", status: "met" }, { requirement: "Three completed references, 10 person-days each", status: "ask" }].map((m) => ({ quote: "q", evidence: "e", mandatory: true, ...m })) as RequirementMark[];
  const cells = expertCells(marks, { status: "met", note: "" });
  expect([cells.purpose.status, cells.applicant.status]).toEqual(["met", "ask"]);
});
