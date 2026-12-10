// Checks every field the screens read, so a malformed API answer or saved session never reaches the UI.
import { EXPERT_COLUMNS, KEYWORD_COLUMNS, type MatrixRow } from "@/lib/matrix";
import type { Overview } from "@/lib/standard-cards";
import type { Profile } from "@/lib/types";

export const WRONG = "The answer looked wrong, please try again";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isStrOrNull = (v: unknown) => v === null || isStr(v);
const isStrArr = (v: unknown) => Array.isArray(v) && v.every(isStr);
const oneOf = (v: unknown, list: readonly unknown[]) => list.includes(v);

export function isProfile(p: unknown): p is Profile {
  return isObj(p) && isStr(p.companyName) && isStrOrNull(p.website) && isStr(p.summary) && isStrArr(p.services) && isStrArr(p.technologies)
    && isStrOrNull(p.city) && isStrOrNull(p.country) && oneOf(p.size, ["micro", "small", "medium", "large", "unknown"])
    && isStrArr(p.certifications) && isStrArr(p.languages) && isStrArr(p.openQuestions) && Array.isArray(p.references)
    && (p.details === undefined || (Array.isArray(p.details) && p.details.every((d) => isObj(d) && isStr(d.topic) && isStr(d.detail))));
}

export function validateProfile(p: unknown): asserts p is Profile {
  if (!isProfile(p)) throw new Error(WRONG);
}

const isCell = (c: unknown) => isObj(c) && oneOf(c.status, ["met", "missing", "ask", "info"]) && isStr(c.note);
const isCells = (v: unknown, keys: readonly string[]) => isObj(v) && keys.every((k) => isCell(v[k]));
const isMark = (m: unknown) => isObj(m) && isStr(m.requirement) && oneOf(m.status, ["met", "missing", "ask"])
  && (m.quote === undefined || isStr(m.quote)) && (m.evidence === undefined || isStr(m.evidence)) && (m.mandatory === undefined || typeof m.mandatory === "boolean");

export function isRow(r: unknown): r is MatrixRow {
  return isObj(r) && oneOf(r.kind, ["grant", "tender"]) && isStr(r.id) && isStr(r.title) && isStr(r.org)
    && oneOf(r.level, ["eu", "federal", "state", null]) && isStrArr(r.fundingTypes) && isStrOrNull(r.deadline)
    && isStr(r.url) && isStr(r.source) && isStr(r.original)
    && (r.score === null || (typeof r.score === "number" && Number.isFinite(r.score) && r.score >= 0 && r.score <= 100))
    && oneOf(r.fit, ["likely", "possible", "unlikely", "unknown"]) && isStr(r.headline) && isStr(r.summary) && isStrOrNull(r.warning)
    && Array.isArray(r.marks) && r.marks.every(isMark)
    && isCells(r.expert, EXPERT_COLUMNS) && isCells(r.keyword, KEYWORD_COLUMNS);
}

/** The strip above the table. Missing in answers and saved results from before 10 Dec 2026, 14:00. */
export function isOverview(o: unknown): o is Overview {
  return isObj(o) && isStr(o.checked)
    && Array.isArray(o.standard) && o.standard.every((c) => isObj(c) && [c.id, c.name, c.word, c.reason, c.link].every(isStr) && isStrOrNull(c.amount) && oneOf(c.status, ["fits", "ask", "does not fit"]))
    && Array.isArray(o.watch) && o.watch.every((w) => isObj(w) && [w.id, w.name, w.when, w.link].every(isStr));
}
const noOverviewOrSound = (o: unknown) => o === undefined || o === null || isOverview(o);

export function validateMatrix(data: unknown): asserts data is { rows: MatrixRow[]; notes: string[]; overview?: Overview | null } {
  if (!isObj(data) || !noOverviewOrSound(data.overview) || !Array.isArray(data.rows) || !isStrArr(data.notes) || !data.rows.every(isRow)) throw new Error(WRONG);
}

// ---------- saved session (sessionStorage), versioned ----------

export const SAVED_VERSION = 1;
const YES_NO = ["", "no", "yes", "unsure"];
const START_KEYS = ["url", "companyName", "purpose", "purposeText", "duration", "text"] as const;

/** The parsed saved state if it is the current version and every field is sound, else null (the caller clears it). */
export function readSaved<T>(raw: string | null): T | null {
  if (!raw) return null;
  let o: unknown;
  try { o = JSON.parse(raw); } catch { return null; }
  if (!isObj(o) || o.v !== SAVED_VERSION) return null;
  const { start, answers, profile, rows, notes, overview } = o;
  const ok = isObj(start) && START_KEYS.every((k) => isStr(start[k]))
    && isObj(answers) && oneOf(answers.started, YES_NO) && oneOf(answers.group, YES_NO) && oneOf(answers.deMinimis, YES_NO) && isStr(answers.deMinimisAmount)
    && (profile === null || isProfile(profile))
    && (rows === null || (Array.isArray(rows) && rows.every(isRow)))
    && isStrArr(notes) && noOverviewOrSound(overview);
  return ok ? ({ start, answers, profile, rows, notes, overview: overview ?? null } as T) : null;
}

// ---------- per-record source details ----------

export function hostOf(url: string): string | null {
  try { const u = new URL(url.trim()); return /^https?:$/.test(u.protocol) ? u.hostname.replace(/^www\./, "") : null; } catch { return null; }
}

const FDB = /f(ö|oe)rderdatenbank/i;

/** A licence only where we know it: the Förderdatenbank. Every other source points to its own terms. */
export function licenceOf(r: Pick<MatrixRow, "source" | "url">): { label: string; href: string } | null {
  return FDB.test(r.source) || hostOf(r.url) === "foerderdatenbank.de"
    ? { label: "CC BY-ND 3.0 DE", href: "https://creativecommons.org/licenses/by-nd/3.0/de/" } : null;
}

/** Language of the original text, if the record tells us. Förderdatenbank texts are German; others are unknown. */
export function langOf(r: Pick<MatrixRow, "source" | "url">): string | undefined {
  return licenceOf(r) ? "de" : undefined;
}
