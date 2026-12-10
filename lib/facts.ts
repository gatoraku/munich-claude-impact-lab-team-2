// Curated extras for grants: status, amounts and funding rates, researched by the team in data/programme-facts.json (see data/README.md).
// Nothing here changes a Grant; look facts up by Grant.id.
import factData from "../data/programme-facts.json";
import type { GrantMoney } from "./types";
import { careful } from "./wording";

export interface ProgrammeFacts {
  seedId: string; // row id in docs/research/03-seed-programmes.csv
  name: string;
  status: "open" | "paused" | "upcoming" | "unknown";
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

const facts = (factData as unknown as { programmes: Record<string, ProgrammeFacts> }).programmes;

/** The curated facts for a grant, or null when we have none. */
export const factsFor = (grantId: string): ProgrammeFacts | null => facts[grantId] ?? null;

/** What our research says when a programme is not clearly open, for the top of its card. Null when open or not researched. */
export const statusWarning = (grantId: string): string | null => {
  const f = factsFor(grantId);
  return f && f.status !== "open" && f.statusNote ? careful(f.statusNote) : null;
};

/** "Rate not stated on page" is a note for us, not something to show as an amount. */
const known = (text: string) => (/\bnot (?:stated|confirmed)|\bn\/a\b|sources conflict/i.test(text) ? null : careful(text) || null);

/** How much a programme pays, for the screen. Null when we know neither the rate nor the amount. */
export function moneyFor(grantId: string): GrantMoney | null {
  const f = factsFor(grantId);
  if (!f) return null;
  const [rate, max] = [known(f.fundingRate), known(f.maxAmount)];
  return rate || max ? { rate, max, confirmed: f.verified, checkedOn: f.checkedOn, sourceUrl: f.sourceUrl } : null;
}

/** "Tax credit · legal entitlement" for a programme that is a legal right, such as the Forschungszulage. Null for discretionary grants. */
export function entitlementKind(grantId: string): string | null {
  const f = factsFor(grantId);
  if (f?.rights !== "entitlement") return null;
  return `${/tax credit/i.test(f.fundingType) ? "Tax credit" : "Funding"} · legal entitlement`;
}

/**
 * Process steps (registering on the BSFZ portal, submitting the claim) are never conditions, and a tax credit is
 * paid out even without profit or income. Marks like that are dropped for entitlement programmes.
 */
const NOT_A_CONDITION = /\bBSFZ\b|regist(?:er|ered|ering|ration) (?:on|at|with|in) (?:the |a )?(?:BSFZ|portal|online)|registrier|submit|\bAntrag\b|application (?:is |was |has been )?(?:filed|made|sent)|Einkünfte|earns? (?:an? )?(?:income|profit)|\bprofit|Gewinn/i;
export const isProcessStep = (m: { requirement: string; quote: string }) => NOT_A_CONDITION.test(`${m.requirement} ${m.quote}`);
