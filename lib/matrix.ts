// Turns Vahid's grant and tender matches into rows of one comparison table. Pure functions, no network, no model.
// Two views of the same rows: "expert" (Christoph's criteria, docs/funding-logic.md) and "keyword" (works from the data alone).
import type { CompanySize, Grant, GrantAccess, GrantMatch, GrantMoney, Profile, RequirementMark, TenderMatch, TopicFit } from "./types";
import { grantWarning, homeState, noDirectWay } from "./grants";
import { entitlementKind } from "./facts";

export type CellStatus = "met" | "missing" | "ask" | "info";
export interface Cell { status: CellStatus; note: string }

export const EXPERT_COLUMNS = ["applicant", "purpose", "size", "region", "timing", "status"] as const;
export const KEYWORD_COLUMNS = ["topic", "region", "size", "timing", "type"] as const;
export type ExpertColumn = (typeof EXPERT_COLUMNS)[number];
export type KeywordColumn = (typeof KEYWORD_COLUMNS)[number];

export interface MatrixRow {
  kind: "grant" | "tender";
  id: string;
  title: string;
  org: string; // funder or buyer
  level: "eu" | "federal" | "state" | null; // null for tenders
  fundingTypes: string[];
  deadline: string | null;
  url: string;
  source: string; // credit line, shown with the original text
  original: string; // the programme or notice text, word for word
  score: number | null;
  fit: "likely" | "possible" | "unlikely" | "unknown";
  headline: string;
  summary: string; // written by the model, shown apart from the original
  warning: string | null;
  marks: RequirementMark[];
  // Below: missing in rows saved before 10 Dec 2026, 14:00.
  work?: TopicFit; // how well the work itself suits the company, as Claude read it
  money?: GrantMoney | null; // what it pays, for programmes our team has researched
  right?: string; // "Tax credit · legal entitlement"
  access?: GrantAccess; // "needs a call" and "partner only" cannot be applied for directly
  expert: Record<ExpertColumn, Cell>;
  keyword: Record<KeywordColumn, Cell>;
}

// ---------- expert view: group Vahid's requirement marks under Christoph's criteria ----------

/** Order matters: the first pattern that fits wins, anything else counts as "who may apply". */
const BUCKETS: [Exclude<ExpertColumn, "status">, RegExp][] = [
  // Who may apply comes first, so "only municipalities may apply for digital training" is about the applicant, not the topic.
  ["applicant", /\b(applicants?|may apply|can apply|eligible to apply|municipalit\w*|associations?|non-?profit|legal form|universit\w*|public bod\w*|sole trader|gmbh)\b/i],
  ["size", /\b(sme|kmu|small|medium|micro|employees?|headcount|turnover|balance sheet|company size)\b/i],
  // "already" alone is too loose: "must already hold ISO 27001" is a qualification, not timing.
  ["timing", /\b(starts?|started|begun|not yet|before the (project|start|application)|deadline|retroactive|submission date)\b/i],
  ["region", /\b(region|state|bavaria|bayern|location|seat|based in|registered|germany|german|country|member state)\b/i],
  ["purpose", /\b(purpose|projects?|research|r&d|development|innovation|invest|topic|field|activity|digital|energy|training|consult|eligible costs?|costs?|budget)/i],
  ["applicant", /./],
];

export function cellFromMarks(marks: RequirementMark[]): Cell {
  const missing = marks.find((m) => m.status === "missing");
  if (missing) return { status: "missing", note: missing.requirement + (missing.evidence ? " — " + missing.evidence : "") };
  const ask = marks.find((m) => m.status === "ask");
  if (ask) return { status: "ask", note: ask.requirement + " — to confirm" };
  if (marks.length) return { status: "met", note: marks.map((m) => m.requirement).join("; ") };
  return { status: "ask", note: "Not checked yet" };
}

export function expertCells(marks: RequirementMark[], status: Cell): Record<ExpertColumn, Cell> {
  const grouped: Record<string, RequirementMark[]> = {};
  for (const m of marks) {
    const bucket = BUCKETS.find(([, re]) => re.test(m.requirement))![0];
    (grouped[bucket] ??= []).push(m);
  }
  const cell = (c: Exclude<ExpertColumn, "status">) => cellFromMarks(grouped[c] ?? []);
  return { applicant: cell("applicant"), purpose: cell("purpose"), size: cell("size"), region: cell("region"), timing: cell("timing"), status };
}

/** Open, paused or past. Christoph: paused programmes (ZIM) are "prepare now", never "apply now". */
export function statusCell(deadline: string | null, warning: string | null, today: string): Cell {
  if (warning) return { status: "ask", note: warning };
  if (deadline && deadline < today) return { status: "missing", note: "Closed on " + deadline };
  return { status: "met", note: deadline ? "Open until " + deadline : "Open, no fixed date" };
}

// ---------- keyword view: only data we hold ----------

const SIZE_LABEL: Record<Exclude<CompanySize, "unknown">, string> = {
  micro: "Kleinstunternehmen", small: "Kleines Unternehmen", medium: "Mittleres Unternehmen", large: "Großes Unternehmen",
};

function topicCell(score: number | null, marks: RequirementMark[]): Cell {
  if (score === null) return { status: "ask", note: marks.length ? "Too many points are still open" : "The text lists no conditions we can check" };
  return { status: score >= 60 ? "met" : score >= 30 ? "ask" : "missing", note: "Match score " + score };
}

function timingCell(deadline: string | null, warning: string | null, today: string): Cell {
  if (warning) return { status: "ask", note: warning };
  if (!deadline) return { status: "ask", note: "No fixed date, check the source" };
  return deadline < today ? { status: "missing", note: "Closed on " + deadline } : { status: "met", note: "Until " + deadline };
}

export function grantRow(m: GrantMatch, profile: Profile, today: string): MatrixRow {
  const g = m.grant;
  const state = homeState(profile);
  const regionOk = g.regions.length ? (state ? g.regions.includes(state) : null) : true;
  const sizes = g.keywords.filter((k) => k.startsWith("Größe:")).map((k) => k.slice(6).trim());
  const wanted = profile.size === "unknown" ? null : SIZE_LABEL[profile.size];
  const size: Cell = !sizes.length ? { status: "ask", note: "No size stated" }
    : !wanted ? { status: "ask", note: "Company size unknown" }
    : sizes.includes(wanted) ? { status: "met", note: wanted } : { status: "missing", note: "Listed for: " + sizes.join(", ") };
  return {
    kind: "grant", id: g.id, title: g.title, org: g.funder, level: g.level === "national" ? "federal" : g.level, fundingTypes: g.fundingTypes, deadline: g.deadline,
    url: g.url, source: g.source, original: [g.summary, g.description, g.requirements].filter(Boolean).join("\n\n"),
    score: m.score, fit: m.eligibility.level, headline: m.eligibility.headline, summary: m.summary, warning: m.warning, marks: m.marks,
    work: m.fit, money: m.money ?? null, ...(m.kind && { right: m.kind }), ...(m.access && { access: m.access }),
    expert: expertCells(m.marks, statusCell(g.deadline, m.warning, today)),
    keyword: {
      topic: topicCell(m.score, m.marks),
      region: regionOk === null ? { status: "ask", note: "Company state unknown" } : regionOk ? { status: "met", note: g.regions.join(", ") || "Applies in all of " + g.level } : { status: "missing", note: "Only in " + g.regions.join(", ") },
      size, timing: timingCell(g.deadline, m.warning, today),
      type: { status: "info", note: g.fundingTypes.join(", ") || "other" },
    },
  };
}

/** A grant found by keywords alone, when the model is not available. Nothing in it counts as checked. */
export function keywordRow(m: { grant: Grant }, profile: Profile, today: string): MatrixRow {
  const eligibility = { level: "unknown", headline: "Keyword match only", reason: "", blocking: [], met: 0, toConfirm: 0, missing: 0 } as const;
  return grantRow({ grant: m.grant, fit: "partial", eligibility: { ...eligibility, blocking: [] }, marks: [], tips: [], score: null, summary: "", warning: grantWarning(m.grant) }, profile, today);
}

/** What one side of the check did: the counts of the pipeline, how many rows it gave, or null when it failed. */
export type SideResult = { checked?: number; weak?: number; notChecked?: number; partial?: boolean; rows: number } | null;

const n = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;
/** `checked` says what was looked at, `notes` only names real gaps, and `partial` keeps an incomplete answer from being reused. */
export function checkReport(grants: SideResult, tenders: SideResult): { checked: string; notes: string[]; partial: boolean } {
  const sides = [grants, tenders].filter((s) => s !== null);
  const sum = (key: "weak" | "notChecked") => sides.reduce((total, s) => total + (s[key] ?? 0), 0);
  const looked = [grants && n(grants.checked ?? 0, "grant"), tenders && n(tenders.checked ?? 0, "tender")].filter(Boolean).join(" and ");
  const weak = sum("weak"), open = sum("notChecked");
  const rest = [weak && `${weak} ${weak === 1 ? "was a weak fit" : "were weak fits"}`, open && `${open} could not be checked`].filter(Boolean).join(", ");
  const partial = sides.length < 2 || sides.some((s) => s.partial || !!s.notChecked);
  const notes: string[] = [];
  if (!grants) notes.push("The model could not check the grants, so these come from keywords only.");
  else if (!grants.rows) notes.push("No grant fits this project well enough. See the standard programmes.");
  if (!tenders) notes.push("Tenders could not be checked just now. Please try again.");
  else if (!tenders.rows) notes.push("No open tender fits what the company sells right now.");
  if (open) notes.push(`${n(open, "check")} took too long. Run it again for the full list.`);
  else if (sides.some((s) => s.partial)) notes.push("The first selection took too long, so keywords made it. Run it again for a better list.");
  return { checked: looked ? `Checked ${looked}.${rest ? ` ${rest[0]!.toUpperCase()}${rest.slice(1)}.` : ""}` : "", notes, partial };
}

export function tenderRow(m: TenderMatch, profile: Profile, today: string): MatrixRow {
  const t = m.tender;
  const sameCity = t.buyerCity && profile.city && t.buyerCity.toLowerCase() === profile.city.toLowerCase();
  return {
    kind: "tender", id: t.id, title: t.title, org: t.buyer, level: null, fundingTypes: [], deadline: t.deadline,
    url: t.url, source: "TED, Tenders Electronic Daily",
    // The notice text plus what bidders must prove and how bids are judged, so the quotes on the marks can be found in it.
    original: [...t.descriptions, ...(t.selectionCriteria.length ? ["Selection criteria:", ...t.selectionCriteria] : []), ...(t.awardCriteria.length ? ["Award criteria:", ...t.awardCriteria] : [])].join("\n\n"),
    score: m.score, fit: m.eligibility.level, headline: m.eligibility.headline, summary: m.summary, warning: null, marks: m.marks, work: m.fit,
    expert: expertCells(m.marks, statusCell(t.deadline, null, today)),
    keyword: {
      topic: topicCell(m.score, m.marks),
      region: sameCity ? { status: "met", note: "Buyer in " + t.buyerCity } : { status: "info", note: t.buyerCity ? "Buyer in " + t.buyerCity : "Buyer city not stated" },
      size: { status: "ask", note: "Check the selection criteria" },
      timing: timingCell(t.deadline, null, today),
      type: { status: "info", note: "tender" },
    },
  };
}

const WORK_RANK: Record<TopicFit, number> = { strong: 0, partial: 1, weak: 2 };
/** "Possible" has at least one point met, so it comes before rows where everything is still open. */
const LEVEL_RANK: Record<MatrixRow["fit"], number> = { likely: 0, possible: 1, unknown: 2, unlikely: 3 };

/** A required condition is missing, or something is missing while nothing at all is met. */
export const hasGap = (r: Pick<MatrixRow, "fit" | "marks">) =>
  r.fit === "unlikely" || ((r.marks ?? []).some((m) => m.status === "missing") && !r.marks.some((m) => m.status === "met"));

/**
 * A legal entitlement (Forschungszulage) first, then rows without a known gap, then what only works through a call or as a
 * partner, then rows with a known gap. Paused programmes last: worth preparing for, never on top. Inside each group the work
 * itself decides, then how many points are settled, then the score. Equal rows keep the order the pipeline gave them.
 */
export function sortRows(rows: MatrixRow[]): MatrixRow[] {
  const group = (r: MatrixRow) => (r.warning ? 9 : r.kind === "grant" && entitlementKind(r.id) ? 0 : hasGap(r) ? 3 : r.access && noDirectWay(r.access) ? 2 : 1);
  const work = (r: MatrixRow) => WORK_RANK[r.work ?? "partial"];
  const level = (r: MatrixRow) => LEVEL_RANK[r.fit] ?? LEVEL_RANK.unknown;
  return [...rows].sort((a, b) => group(a) - group(b) || work(a) - work(b) || level(a) - level(b) || (b.score ?? -1) - (a.score ?? -1));
}

/** The amount in a few words: the rate, or else the maximum, up to the first comma. Null when we know neither. */
export function shortMoney(money: GrantMoney | null | undefined): string | null {
  const text = money?.rate ?? money?.max;
  return text ? text.split(/;|, (?!\d)|\. |\(/)[0]!.replace(/EUR ?/g, "€").trim() : null;
}
