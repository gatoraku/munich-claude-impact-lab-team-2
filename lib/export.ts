// Turns the matrix result into one Markdown document a person can copy, save or paste into another tool. Pure function, no network.
import type { MatrixRow, Cell, ExpertColumn } from "./matrix";
import { EXPERT_COLUMNS } from "./matrix";

export interface ExportInput {
  companyName: string;
  purpose: string;
  rows: MatrixRow[];
  notes: string[];
  today: string; // yyyy-mm-dd, passed in so the output is testable
  profileLines?: string[]; // short "label: value" lines from the approved profile
}

const SYMBOL: Record<Cell["status"], string> = { met: "✓", missing: "✗", ask: "?", info: "i" };
const WORD: Record<Cell["status"], string> = { met: "met", missing: "not met", ask: "to confirm", info: "info" };
const COLUMN_LABEL: Record<ExpertColumn, string> = { applicant: "Who may apply", purpose: "Purpose", size: "Size", region: "Region", timing: "Timing", status: "Status" };

const cell = (c: Cell) => SYMBOL[c.status] + " " + WORD[c.status];
/** One line, no table-breaking characters. */
const oneLine = (s: string) => md(s.replace(/\s+/g, " ").trim());
/** Escape characters that Markdown or HTML would treat as formatting, links or tags, so a title cannot add a link or a tag to the document. */
function md(s: string): string {
  return s.replace(/[\\`*_{}\[\]()#+!|<>~]/g, (c) => "\\" + c);
}
/** Only http(s) links are written as links. */
const link = (url: string) => (/^https?:\/\//i.test(url) ? url : "");
const quote = (s: string) => s.split(/\r?\n/).map((l) => "> " + md(l)).join("\n");

export function matrixToMarkdown(input: ExportInput): string {
  const { rows } = input;
  const out: string[] = [];
  out.push("# Possible funding fits for " + oneLine(input.companyName || "your company"));
  out.push("");
  out.push("Created " + input.today + ". Independent service, not affiliated with the European Union or any funding body. This is a first reading, not advice. Check every programme on its official page before you apply.");
  out.push("");
  if (input.purpose) out.push("**What should be funded:** " + oneLine(input.purpose), "");
  if (input.profileLines?.length) out.push("## Company profile (as approved)", "", ...input.profileLines.map((l) => "- " + oneLine(l)), "");
  if (input.notes.length) out.push("## Notes on this result", "", ...input.notes.map((n) => "- " + oneLine(n)), "");

  out.push("## Overview", "");
  if (!rows.length) { out.push("No results were returned for this profile.", ""); return out.join("\n"); }
  out.push("| # | Programme or notice | Type | Fit | Score | " + EXPERT_COLUMNS.map((c) => COLUMN_LABEL[c]).join(" | ") + " | Deadline |");
  out.push("|---|---|---|---|---|" + EXPERT_COLUMNS.map(() => "---").join("|") + "|---|");
  rows.forEach((r, i) => {
    out.push("| " + [i + 1, oneLine(r.title), r.kind, r.fit, r.score ?? "–", ...EXPERT_COLUMNS.map((c) => cell(r.expert[c])), r.deadline ?? "none given"].join(" | ") + " |");
  });
  out.push("");
  out.push("Legend: ✓ met, ✗ not met, ? to confirm (ask the company), i information. A dash or \"Not checked yet\" means no requirement was verified, never a pass.", "");

  const watch = rows.filter((r) => r.warning);
  if (watch.length) {
    out.push("## Watch list: prepare now", "");
    for (const r of watch) out.push("- **" + oneLine(r.title) + "**: " + oneLine(r.warning ?? ""));
    out.push("");
  }

  out.push("## What to do next", "");
  const todo = rows.filter((r) => r.marks.some((m) => m.status !== "met")).slice(0, 8);
  const unchecked = rows.filter((r) => r.marks.length === 0).length;
  if (unchecked === rows.length) out.push("No requirements were verified for any of these programmes, so there are no open points to list. This is not a pass: every row still has to be checked.", "");
  else if (!todo.length) out.push("No open points were found in the " + (rows.length - unchecked) + " programme(s) that were checked." + (unchecked ? " " + unchecked + " programme(s) were not checked at all." : ""), "");
  for (const r of todo) {
    out.push("**" + oneLine(r.title) + "**");
    for (const m of r.marks.filter((m) => m.status !== "met")) out.push("- [ ] " + (m.status === "missing" ? "Not met: " : "Confirm: ") + oneLine(m.requirement) + (m.mandatory ? " (required)" : ""));
    out.push("");
  }

  out.push("## Programme details", "");
  rows.forEach((r, i) => {
    out.push("### " + (i + 1) + ". " + oneLine(r.title), "");
    out.push("- Type: " + r.kind + (r.level ? ", " + r.level : "") + " · Funder or buyer: " + oneLine(r.org));
    out.push("- Fit: " + r.fit + (r.score != null ? " (score " + r.score + " of 100)" : "") + " · Deadline: " + (r.deadline ?? "none given"));
    if (r.fundingTypes.length) out.push("- Funding type: " + r.fundingTypes.map(oneLine).join(", "));
    const u = link(r.url); if (u) out.push("- Source: " + u + " (" + oneLine(r.source) + ")");
    if (r.warning) out.push("- Warning: " + oneLine(r.warning));
    out.push("");
    if (r.marks.length) {
      out.push("Requirements we checked:", "");
      for (const m of r.marks) out.push("- " + SYMBOL[m.status === "met" ? "met" : m.status === "missing" ? "missing" : "ask"] + " " + oneLine(m.requirement) + (m.mandatory ? " (required)" : "") + (m.quote ? " — quote: \"" + oneLine(m.quote) + "\"" : "") + (m.evidence ? " — " + oneLine(m.evidence) : ""));
      out.push("");
    } else out.push("No requirements were verified for this programme.", "");
    if (r.summary) out.push("Our summary (written by the model, not the source):", "", quote(r.summary), "");
    if (r.original) {
      const cut = r.original.length > 4000;
      out.push("Original text, word for word" + (cut ? ", shortened after 4,000 characters" : "") + " (" + oneLine(r.source) + "):", "", quote(r.original.slice(0, 4000)) + (cut ? "\n> [shortened here; read the rest at the source]" : ""), "");
    }
  });
  return out.join("\n").replace(/\n{3,}/g, "\n\n") + "\n";
}

/** A safe file name such as funding-fits-lindner-2026-12-10.md */
export function exportFileName(companyName: string, today: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) today = "undated";
  const slug = companyName.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "company";
  return "funding-fits-" + slug + "-" + today + ".md";
}
