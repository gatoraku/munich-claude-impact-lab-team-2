// The shared contract. Change it only together with everyone who uses it.

import type { Recommendation, StandardCheck, WatchItem } from "./funding";

export type CompanySize = "micro" | "small" | "medium" | "large" | "unknown";

export interface Reference {
  client: string;
  description: string;
  publicSector: boolean;
}

/** The company's "CV", drafted by Claude and corrected by the user. */
export interface Profile {
  companyName: string;
  website: string | null;
  summary: string;
  services: string[];
  technologies: string[];
  city: string | null;
  country: string | null;
  size: CompanySize;
  references: Reference[];
  certifications: string[];
  languages: string[];
  /** Questions the website did not answer, in plain English. */
  openQuestions: string[];
  /** Details the user added after the first look, e.g. {topic: "Yearly turnover", detail: "about 4 million euros"}. */
  details?: { topic: string; detail: string }[];
}

/** What the user is looking for right now. Asked before every search. */
export interface SearchGoal {
  purpose: string; // e.g. "run a cloud platform for a public authority"
  durationMonths: number | null; // how long the contract or project should run; null means no preference
}

/** An open call for bids from TED. Text is in the notice's original language, usually German. */
export interface Tender {
  id: string; // TED publication number, e.g. "858213-2026"
  title: string;
  titleEn: string | null;
  buyer: string;
  buyerCity: string | null;
  publishedAt: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD, the latest open lot deadline
  cpv: string[];
  descriptions: string[];
  selectionCriteria: string[]; // what bidders must prove; may be empty
  awardCriteria: string[];
  estimatedValueEur: number | null;
  /** Only for countries that do not use the euro. Never convert it or show it as euros. */
  estimatedValue?: { amount: number; currency: string } | null;
  durationMonths?: number | null; // contract length without extensions; null or absent when not stated
  url: string;
}

/** A funding programme or an open EU grant call. Text is in the source's original language. */
export interface Grant {
  id: string; // "fdb-..." (German programmes) or "eu-..." (EU calls)
  title: string;
  funder: string;
  level: "eu" | "federal" | "state" | "national"; // "national": outside Germany
  regions: string[]; // German states it applies to; empty means everywhere the level covers
  fundingTypes: string[]; // "grant", "loan", "guarantee", "equity", "other"
  summary: string;
  description: string;
  requirements: string; // who may apply and under which conditions; may be ""
  deadline: string | null; // YYYY-MM-DD when there is one clear future date
  deadlineNote: string; // the source's own words about timing; may be ""
  keywords: string[];
  applyBeforeStart: boolean; // true only when the text says to apply before the project starts
  url: string;
  source: string; // credit line shown to the user
}

/** A past award notice from TED. */
export interface Award {
  id: string;
  title: string;
  buyer: string;
  publishedAt: string;
  cpv: string[];
  winners: { name: string; size: CompanySize; city: string | null }[];
  /** Number of tenders received, one entry per lot result that reports it. */
  bidCounts: number[];
  url: string;
}

export type MarkStatus = "met" | "missing" | "ask";

export interface RequirementMark {
  requirement: string; // short, plain English
  status: MarkStatus;
  /** Word-for-word text from the notice. Code drops any mark whose quote is not really there. */
  quote: string;
  /** Why we think so, from the company profile. */
  evidence: string;
  /** True when a bidder is excluded without it. */
  mandatory: boolean;
}

export interface Tip {
  action: string;
  why: string;
  impact: "high" | "medium" | "low";
}

export interface Competitor {
  name: string;
  size: CompanySize;
  city: string | null;
  wins: number;
  examples: { awardId: string; title: string; buyer: string; publishedAt: string; url: string }[];
}

export interface Competition {
  competitors: Competitor[]; // most relevant first, max 5
  typicalBids: number | null; // median bids per lot in similar awards
  singleBidShare: number | null; // 0..1
  similarAwards: number; // how many awards this is based on
  basis: string; // plain-English note on how "similar" was decided
}

export interface Chance {
  level: "low" | "medium" | "high" | "unknown";
  reasons: string[];
}

/** How well the work or the programme suits the company and its search goal, before any requirement is checked. */
export type TopicFit = "strong" | "partial" | "weak";

/** The plain answer to "can we apply?", worked out by code from the marks. Never a legal decision. */
export interface Eligibility {
  level: "likely" | "possible" | "unlikely" | "unknown";
  headline: string; // "Good possible fit", "Possible fit, some points open", "Probably not a fit yet", "Not checked yet", "We can't tell yet"
  reason: string;
  blocking: string[]; // required conditions the profile does not meet
  met: number;
  toConfirm: number;
  missing: number;
}

export interface TenderMatch {
  tender: Tender;
  fit: TopicFit; // weak ones are left out of the results
  eligibility: Eligibility;
  score: number | null; // 0..100, null when there is nothing to check or nothing is confirmed yet
  summary: string; // one or two sentences on the fit
  marks: RequirementMark[];
  tips: Tip[];
  competition: Competition;
  chance: Chance;
  /** Worked out by code from the deadline and the marks. Missing in older saved results. */
  timeLeft?: TimeLeft;
  /** Only certain companies may bid, such as US small businesses. Show it at the top. Outside Germany only. */
  warning?: string;
}

export interface TimeLeft {
  days: number; // whole days until the deadline, 0 on the last day
  note: string; // at most 8 words, such as "8 days left, 5 required points open"
}

/** One funding programme or EU call, checked against the profile. */
export interface GrantMatch {
  grant: Grant;
  fit: TopicFit; // weak ones are left out of the results
  eligibility: Eligibility;
  score: number | null; // 0..100, null when there is nothing to check or nothing is confirmed yet
  summary: string;
  marks: RequirementMark[];
  tips: Tip[];
  warning: string | null; // e.g. applications are paused; show it at the top
  money?: GrantMoney | null; // how much it pays, for the programmes our team has researched
  /** Set for a legal entitlement such as the Forschungszulage: "Tax credit · legal entitlement". Missing for discretionary grants. */
  kind?: string;
  /** How a company gets to this money. Worked out by code. Missing in older saved results. */
  access?: GrantAccess;
}

/**
 * "plannable": a legal entitlement, so it can go into a financial plan. "chance": the funder decides or picks the best.
 * "needs a call": a frame that only pays through separate calls. "partner only": only as a partner in someone else's consortium.
 * The last two get no score and come after the others.
 */
export type GrantAccess = "plannable" | "chance" | "needs a call" | "partner only";

/** Copied by the team as the source words it. Show "please confirm" when `confirmed` is false. */
export interface GrantMoney {
  rate: string | null;
  max: string | null;
  confirmed: boolean; // false when part of it comes from secondary sources
  checkedOn: string; // YYYY-MM-DD
  sourceUrl: string;
}

// API: POST /api/first-look {companyName, purpose, durationMonths} -> FirstLook (lib/first-look.ts), public data only
// API: POST /api/profile {companyName?: string, url?: string, text?: string} -> Profile (url or text is required)
// API: POST /api/match   {profile: Profile, goal?: SearchGoal}                -> {matches: TenderMatch[]}
// API: POST /api/grants  {profile: Profile, goal?: SearchGoal}                -> {grants: GrantMatch[]}
// Errors: any non-2xx returns {error: string}, safe to show to the user.
// first-look, match and grants also take an optional `country` ("DE" by default), see lib/countries.ts.
/** Sent only for countries other than Germany. Show `note` and `credit`. */
export interface AbroadInfo {
  country?: string;
  note?: string; // beta, and a hint on rules for foreign companies
  credit?: string; // the licence asks for it
}
/** How complete an answer is. All optional, so saved results stay valid. */
export interface CheckStatus {
  checked?: number; // how many we looked at in detail
  weak?: number; // of those, left out because the work is about something else
  notChecked?: number; // of those, failed or took too long
  partial?: boolean; // true when something is missing from this answer; the server does not keep such an answer
}
export interface MatchResponse extends CheckStatus, AbroadInfo {
  matches: TenderMatch[];
  live?: boolean; // false when the live search gave nothing in time and only saved tenders were used
}
export interface GrantsResponse extends CheckStatus, AbroadInfo {
  grants: GrantMatch[];
  /** Four programmes our funding expert checks for every company, whatever the match says. */
  standard: StandardCheck[];
  /** Paused or upcoming programmes for this state. Nothing here can be applied for today. */
  watchList: WatchItem[];
  /** What would open up more funding. */
  recommendations: Recommendation[];
}
export interface ApiError { error: string }
