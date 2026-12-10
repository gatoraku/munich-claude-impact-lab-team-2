import { describe, expect, test } from "bun:test";
import { exportFileName, matrixToMarkdown } from "./export";
import type { MatrixRow } from "./matrix";

const ok = { status: "met" as const, note: "" };
const row = (over: Partial<MatrixRow> = {}): MatrixRow => ({
  kind: "grant", id: "g1", title: "Digitalbonus | Bayern", org: "StMD", level: "state", fundingTypes: ["grant"], deadline: "2027-12-31",
  url: "https://www.foerderdatenbank.de/x", source: "Förderdatenbank, CC BY-ND 3.0 DE", original: "Line one\nLine two", score: 82, fit: "likely",
  headline: "h", summary: "Fits the region.", warning: null,
  marks: [
    { requirement: "Seat in Bavaria", status: "met", quote: "mit Sitz in Bayern", evidence: "Munich", mandatory: true },
    { requirement: "Project not started", status: "ask", quote: "nicht begonnen", evidence: "", mandatory: true },
  ],
  expert: { applicant: ok, purpose: ok, size: ok, region: ok, timing: { status: "ask", note: "" }, status: ok },
  keyword: { topic: ok, region: ok, size: ok, timing: ok, type: ok },
  ...over,
});
const base = { companyName: "Lindner GmbH", purpose: "New machine", notes: [], today: "2026-12-10" };

describe("matrixToMarkdown", () => {
  test("has the disclaimer, the table, open points and verbatim text", () => {
    const md = matrixToMarkdown({ ...base, rows: [row()] });
    expect(md).toContain("# Possible funding fits for Lindner GmbH");
    expect(md).toContain("not affiliated with the European Union");
    expect(md).toContain("| 1 | Digitalbonus \\| Bayern | grant | likely | 82 |");
    expect(md).toContain("- [ ] Confirm: Project not started (required)");
    expect(md).toContain("> Line one\n> Line two");
    expect(md).toContain("written by the model");
  });
  test("empty result says so and a non-http link is dropped", () => {
    expect(matrixToMarkdown({ ...base, rows: [] })).toContain("No results were returned");
    expect(matrixToMarkdown({ ...base, rows: [row({ url: "javascript:alert(1)" })] })).not.toContain("javascript:");
  });
  test("no marks is never shown as a pass", () => {
    expect(matrixToMarkdown({ ...base, rows: [row({ marks: [] })] })).toContain("No requirements were verified");
  });
  test("a title cannot add a link or a tag", () => {
    const out = matrixToMarkdown({ ...base, rows: [row({ title: "Click [here](https://evil.example) <b>now</b>" })] });
    expect(out).not.toContain("[here](https://evil.example)");
    expect(out).not.toContain("<b>");
    expect(out).toContain("\\[here\\]\\(https://evil.example\\)");
  });
  test("rows with no marks never read as a pass", () => {
    const out = matrixToMarkdown({ ...base, rows: [row({ marks: [] }), row({ id: "g2", marks: [] })] });
    expect(out).toContain("This is not a pass");
    expect(out).not.toContain("No open points were found");
  });
  test("a long original is marked as shortened", () => {
    expect(matrixToMarkdown({ ...base, rows: [row({ original: "x".repeat(5000) })] })).toContain("shortened after 4,000 characters");
  });
  test("a bad date gives a safe file name", () => {
    expect(exportFileName("A", "../../x")).toBe("funding-fits-a-undated.md");
  });
  test("file name is safe", () => {
    expect(exportFileName("Lindner Präzision GmbH/../x", "2026-12-10")).toBe("funding-fits-lindner-prazision-gmbh-x-2026-12-10.md");
  });
});
