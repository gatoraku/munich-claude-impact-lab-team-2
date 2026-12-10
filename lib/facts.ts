// Curated extras for grants: status, amounts, rates, the standard check and the 9 purposes.
// The data lives in data/programme-facts.json, data/standard-check.json and data/purposes.json (see data/README.md).
// Nothing here changes Grant; callers look facts up by Grant.id.
import factData from "../data/programme-facts.json";
import purposeData from "../data/purposes.json";
import standardData from "../data/standard-check.json";
import type { Grant } from "./types";

export type ProgrammeStatus = "open" | "paused" | "upcoming" | "unknown";

export interface ProgrammeFacts {
  seedId: string; // row id in docs/research/03-seed-programmes.csv
  name: string;
  status: ProgrammeStatus;
  statusNote: string; // why it is not open, in plain English; "" when open
  rights: "entitlement" | "discretion"; // a legal right to the money, or the funder decides
  deMinimis: boolean | null; // true when the programme text says it counts as de-minimis aid; null when it does not say
  deMinimisQuote: string; // the words in the programme text that say so
  fundingType: string;
  fundingRate: string; // as the official source states it
  maxAmount: string; // as the official source states it
  deadline: string | null; // YYYY-MM-DD, the next date to apply by; null when rolling or not stated
  deadlineNote: string;
  verified: boolean; // false when part of it comes from secondary sources
  verifiedNote: string; // what could not be confirmed
  sourceUrl: string;
  checkedOn: string; // YYYY-MM-DD
}

export interface Purpose {
  id: string;
  label: string;
  bereich: string[]; // Förderdatenbank areas, stored in Grant.keywords as "Bereich: …"
  euIdPrefixes: string[];
}

const facts = (factData as unknown as { programmes: Record<string, ProgrammeFacts> }).programmes;
const standard = standardData as unknown as {
  everyone: string[];
  byState: Record<string, { digitalisation: string[]; stateBankLoans: string[] }>;
};
export const PURPOSES = (purposeData as unknown as { purposes: Purpose[] }).purposes;

/** The curated facts for a grant, or null when we have none. */
export function factsFor(grantId: string): ProgrammeFacts | null {
  return facts[grantId] ?? null;
}

/** Programmes every company sees, plus those of its German state; ids into data/grants.json. */
export function standardCheck(state: string | null): string[] {
  const own = state ? standard.byState[state] : undefined;
  return [...standard.everyone, ...(own?.stateBankLoans ?? []), ...(own?.digitalisation ?? [])];
}

/** Ids of the purposes a grant serves; empty when it serves none of the 9. */
export function purposesOf(grant: Pick<Grant, "id" | "keywords">): string[] {
  return PURPOSES.filter(
    (p) => p.bereich.some((b) => grant.keywords.includes(`Bereich: ${b}`)) || p.euIdPrefixes.some((e) => grant.id.startsWith(e)),
  ).map((p) => p.id);
}
