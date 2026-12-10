// Small helpers for the screens in this folder.
import { deadlineFile } from "@/lib/calendar";
import { countryOf, money } from "@/lib/countries";
import { eligibilityFor } from "@/lib/eligibility";
import type { CoachResponse } from "@/lib/coach";
import type { TenderHistory } from "@/lib/history";
import type { PartnersResponse } from "@/lib/partners";
import type { Eligibility, GrantMatch, MarkStatus, RequirementMark, TenderMatch } from "@/lib/types";
import { CircleCheck, CircleHelp, CircleX } from "lucide-react";

export type Match = TenderMatch | GrantMatch;
/** The user's own "yes" or "no" per result and requirement. It replaces "open", and the result is worked out again. */
export type Answers = Record<string, Record<string, MarkStatus>>;
/** What we looked up for one result. */
export interface Extra { history?: TenderHistory; partners?: PartnersResponse; coach?: CoachResponse }

export const MARK = { met: { icon: CircleCheck, word: "You show this" }, ask: { icon: CircleHelp, word: "Open" }, missing: { icon: CircleX, word: "Missing" } } as const;
export const LEVEL: Record<Eligibility["level"], { word: string; status?: MarkStatus }> = {
  likely: { word: "Good possible fit", status: "met" }, possible: { word: "Possible fit, points open", status: "ask" }, unlikely: { word: "Points missing", status: "missing" }, unknown: { word: "Not checked yet" },
};

export const isTender = (m: Match): m is TenderMatch => "tender" in m;
export const idOf = (m: Match) => (isTender(m) ? m.tender.id : m.grant.id);
export const titleOf = (m: Match) => (isTender(m) ? m.tender.title : m.grant.title);
export const fromOf = (m: Match) => (isTender(m) ? m.tender.buyer : m.grant.funder);
/** "Tax credit · legal entitlement", only for a programme that is a legal right. */
export const kindOf = (m: Match) => (isTender(m) ? null : m.kind ?? null);
export const urlOf = (m: Match) => (isTender(m) ? m.tender.url : m.grant.url);
export const deadlineOf = (m: Match) => (isTender(m) ? m.tender.deadline : m.grant.deadline);
/** What the fit bar shows: the required points, or all points if none is marked as required. */
export const pointsOf = (marks: RequirementMark[]) => { const must = marks.filter((m) => m.mandatory); return must.length ? must : marks; };
/** Outside Germany the official texts are English. */
export const langOf = (m: Match) => (countryOf(idOf(m)) === "DE" ? "de" : "en");
/** "£120,000", in the currency of the notice. Null when the office gives no value. */
export function valueOf(m: Match) {
  if (!isTender(m)) return null;
  const { estimatedValue, estimatedValueEur } = m.tender;
  return estimatedValue ? money(estimatedValue) : estimatedValueEur ? money({ amount: estimatedValueEur, currency: "EUR" }) : null;
}
export const reminderFor = (m: Match) => deadlineFile({ id: idOf(m), title: titleOf(m), from: fromOf(m), deadline: deadlineOf(m), url: urlOf(m) });

export const day = (iso: string) => new Date(iso.slice(0, 10)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "SySS GmbH" → "SySS": short enough for the cover bar. */
export const shortName = (name: string) => name.replace(/\s+(GmbH|AG|SE|KG|mbH|UG|e\.?\s?V\.?|Ltd\.?)(\s.*)?$/i, "").trim() || name;

export function answered<M extends Match>(match: M, answers: Answers): M {
  const mine = answers[idOf(match)];
  if (!mine) return match;
  const marks = match.marks.map((m) => (mine[m.requirement] ? { ...m, status: mine[m.requirement]!, evidence: mine[m.requirement] === "met" ? "You told us that you have this." : "You told us that you don't have this." } : m));
  const changed = { ...match, marks, eligibility: eligibilityFor(marks) };
  // Its note counts the open points as they were before the answer, so only the days stay.
  if (isTender(changed) && changed.timeLeft) changed.timeLeft = { ...changed.timeLeft, note: changed.timeLeft.note.split(",")[0]! };
  return changed;
}

export async function call<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => { throw new Error("No connection. Please try again."); });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

export function saveFile(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  Object.assign(document.createElement("a"), { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
