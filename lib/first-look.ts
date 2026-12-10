// Step 1: a quick first view from public data only. No Claude call, no company documents.
// Step 2 is lib/pipeline.ts, once the user has told us more.
import nationalData from "../data/tenders-national.json";
import euTenderData from "../data/tenders-eu.json";
import tenderData from "../data/tenders.json";
import awardData from "../data/awards.json";
import cascadeData from "../data/grants-cascade.json";
import grantData from "../data/grants.json";
import { goesLast, restrictionOf } from "./access";
import { competitionAbroad } from "./awards-en";
import { dataFor, infoFor, NO_GRANTS, tenderNote, type Country, type CountryAbroad, type CountryInfo } from "./countries";
import { matchGrantsAbroad } from "./grants-abroad";
import { searchEnglish } from "./search-en";
import { bidsReason, competitionFor, withoutLegalForm } from "./competition";
import { checkCompany, type CompanyCheck } from "./credibility";
import { statusWarning } from "./facts";
import { grantWarning, matchGrants } from "./grants";
import { mergeTenders, oncePerTitle, searchSaved, searchTenders } from "./ted";
import type { AbroadInfo, Award, Competition, Grant, Profile, SearchGoal, Tender } from "./types";

export interface FirstLookTender {
  tender: Tender;
  /** "strong": the company has won similar contracts. "possible": the topic fits, the rest is open. */
  view: "strong" | "possible";
  reasons: string[];
  competition: Competition;
  /** Only certain companies may bid. Show it at the top. Outside Germany only. */
  warning?: string;
}

/**
 * One question of the short form shown after the first look. Public data does not answer these.
 * Send answers back as profile.details: [{ topic, detail }], with detail as plain text.
 */
export interface DetailRequest {
  topic: string;
  question: string;
  why: string; // one line shown under the question
  input: "text" | "number" | "choice" | "multi-choice";
  options?: string[]; // for the two choice inputs; always let the user skip
  unit?: string; // for number inputs
  askedBy: number; // how many of the shown tenders mention it; 0 when only grants need it
}

export interface FirstLook extends AbroadInfo {
  company: CompanyCheck;
  tenders: FirstLookTender[];
  /** matched: the words that led to this grant. general: a broad programme many firms can use, whatever the project. */
  grants: { grant: Grant; matched: string[]; general: boolean; warning: string | null }[];
  detailsNeeded: DetailRequest[];
  note: string;
}

export const savedTenders = [...(tenderData as Tender[]), ...(nationalData as Tender[]), ...(euTenderData as Tender[])];
export const savedGrants = [...(grantData as Grant[]), ...(cascadeData as Grant[])];

const NOTE =
  "This is a first look from public data only. Whether you meet the requirements is still open. Add the details below for a proper check.";

const CERTIFICATES = ["ISO 27001", "ISO 9001", "BSI IT-Grundschutz", "ISO 20000", "ISO 14001", "Prequalification (PQ-VOB or AVPQ)", "None of these"];

/** Asked only when the shown tenders mention it. */
const TENDER_QUESTIONS: (Omit<DetailRequest, "askedBy"> & { pattern: RegExp })[] = [
  { topic: "References", question: "Which similar projects did you finish in the last three years, for whom, and how large were they?", why: "Buyers often want two or three comparable projects.", input: "text", pattern: /referenz|vergleichbare (?:leistung|projekt|auftr)/i },
  { topic: "Certificates", question: "Which certificates do you hold?", why: "A required certificate you don't have can rule you out.", input: "multi-choice", options: CERTIFICATES, pattern: /zertifi|präqualifi|\biso(?:\/iec)?[ -]?\d{4}/i },
  { topic: "Insurance", question: "What amount does your business liability insurance cover?", why: "Many tenders ask for proof of cover.", input: "number", unit: "EUR", pattern: /haftpflicht/i },
  { topic: "Security clearance", question: "Do your staff have a German security clearance?", why: "Some public work needs it.", input: "choice", options: ["Yes", "No, but we could apply", "No"], pattern: /sicherheitsüberprüfung|\bsüg\b|geheimschutz/i },
];

/** Always asked, decided by our funding expert: a website can't answer these reliably. See docs/funding-logic.md. */
const ALWAYS: Omit<DetailRequest, "askedBy">[] = [
  { topic: "Purpose", question: "What should the money pay for?", why: "Every grant is tied to a purpose, so this decides which ones fit.", input: "multi-choice",
    options: ["Research and development", "Investment or equipment", "Digitalisation", "Energy or environment", "Consulting", "Hiring or staff", "Founding", "Market entry or export", "Training"] },
  { topic: "Project start", question: "Has the project already started, or have you signed contracts for it?", why: "Most grants reject projects that started before the application.", input: "choice", options: ["Not started", "Contracts signed", "Already started"] },
  { topic: "Staff", question: "How many people do you employ?", why: "It decides whether you count as a small company, and some tenders need a minimum team.", input: "number", unit: "people" },
  { topic: "Yearly turnover", question: "What was your average yearly turnover over the last three years?", why: "It counts towards company size, and some tenders set a minimum.", input: "number", unit: "EUR" },
  { topic: "Linked companies", question: "Is your company part of a group, or does it own or share ownership with other companies?", why: "Staff and turnover of linked companies can count towards your size.", input: "choice", options: ["No", "Yes", "Not sure"] },
  { topic: "Earlier public funding", question: "How much de-minimis aid did your whole group receive in the last three years?", why: "De-minimis aid is small state aid, capped at EUR 300,000 over three years.", input: "number", unit: "EUR" },
];

/** Asked when grants are shown. */
const GRANT_QUESTIONS: Omit<DetailRequest, "askedBy">[] = [
  { topic: "Research and development", question: "Does the project develop something new, with a technical risk that it might not work?", why: "Research funding needs this; normal software work usually does not count.", input: "choice", options: ["Yes", "Partly", "No", "Not sure"] },
  { topic: "Year founded", question: "In which year was the company founded?", why: "Start-up programmes often have an age limit.", input: "number", unit: "year" },
];

const TURNOVER = /umsatz|turnover/i;
const STAFF = /mitarbeite|beschäftigte|personal(?!ausweis|datenschutz)|fachkräfte/i;

export function detailsNeeded(tenders: Tender[], grants: Grant[] = []): DetailRequest[] {
  const asking = (pattern: RegExp) => tenders.filter((t) => t.selectionCriteria.some((c) => pattern.test(c))).length;
  const always = ALWAYS.map((q) => ({ ...q, askedBy: q.topic === "Staff" ? asking(STAFF) : q.topic === "Yearly turnover" ? asking(TURNOVER) : 0 }));
  const forTenders = TENDER_QUESTIONS.map(({ pattern, ...q }) => ({ ...q, askedBy: asking(pattern) }))
    .filter((q) => q.askedBy > 0)
    .sort((a, b) => b.askedBy - a.askedBy);
  return [...always, ...forTenders, ...(grants.length ? GRANT_QUESTIONS.map((q) => ({ ...q, askedBy: 0 })) : [])];
}

// ---------- Outside Germany ----------

const REGIONAL = new Set(["Linked companies", "Earlier public funding"]); // these follow EU rules on small firms and state aid
/** The same questions without German or EU rules, with amounts in the country's own currency. */
export function detailsAbroad(tenders: Tender[], grants: Grant[], { currency }: CountryInfo): DetailRequest[] {
  const asking = (pattern: RegExp) => tenders.filter((t) => [...t.selectionCriteria, ...t.descriptions].some((c) => pattern.test(c))).length;
  const always = ALWAYS.filter((q) => !REGIONAL.has(q.topic)).map((q) => ({
    ...q, ...(q.unit === "EUR" ? { unit: currency, why: "Some tenders set a minimum." } : {}), ...(q.topic === "Staff" ? { why: "Some tenders need a minimum team, and some grants are for small companies only." } : {}),
    askedBy: q.topic === "Staff" ? asking(/\b(number of staff|employees|headcount)\b/i) : q.topic === "Yearly turnover" ? asking(/turnover|annual revenue/i) : 0,
  }));
  const forTenders: DetailRequest[] = ([
    [/references?\b|case stud|similar (contracts?|projects?|services)|previous experience/i, { topic: "References", question: "Which similar projects did you finish in the last three years, for whom, and how large were they?", why: "Buyers often want comparable projects.", input: "text" }],
    [/certificat|\biso ?\d{4}|cyber essentials|accredit/i, { topic: "Certificates", question: "Which certificates do you hold?", why: "A required certificate you don't have can rule you out.", input: "text" }],
    [/insurance|indemnity/i, { topic: "Insurance", question: "What amount does your business liability insurance cover?", why: "Many tenders ask for proof of cover.", input: "number", unit: currency }],
    [/security clearance|vetting|\bDBS\b|\bBPSS\b/i, { topic: "Security clearance", question: "Do your staff have the checks or clearance the notice names?", why: "Some public work needs it.", input: "choice", options: ["Yes", "No, but we could apply", "No"] }],
  ] as [RegExp, Omit<DetailRequest, "askedBy">][]).map(([pattern, q]) => ({ ...q, askedBy: asking(pattern) })).filter((q) => q.askedBy > 0).sort((a, b) => b.askedBy - a.askedBy);
  return [...always, ...forTenders, ...(grants.length ? GRANT_QUESTIONS.map((q) => ({ ...q, askedBy: 0 })) : [])];
}

async function firstLookAbroad(country: CountryAbroad, input: { companyName: string; website?: string | null; city?: string | null; vatId?: string | null } & SearchGoal, check: typeof checkCompany, limit: number, today: string): Promise<FirstLook> {
  const info = infoFor(country);
  const [checked, data] = await Promise.all([check({ name: input.companyName, website: input.website, city: input.city, vatId: input.vatId }), dataFor(country)]);
  // We do not know yet where the company is based, so tenders kept for certain companies come last.
  const rank = (t: FirstLookTender) => (goesLast(t.tender, null) ? 3 : 0) + (t.view === "strong" ? 0 : durationFits(t.tender, input.durationMonths) === false ? 2 : 1);
  const tenders = searchEnglish(input.purpose, data.tenders, { limit: country === "UK" ? limit + 3 : 25, today })
    .map((hit): FirstLookTender => {
      const warning = restrictionOf(hit.tender)?.warning;
      return { ...view(hit.tender, hit.matched, input.companyName, input, data.awards, competitionAbroad), ...(warning && { warning }) };
    }).sort((a, b) => rank(a) - rank(b)).slice(0, limit);
  const grants = matchGrantsAbroad(country, input.purpose, data.grants, { city: input.city }, { today, limit }).map((hit) => ({ ...hit, warning: null }));
  // German registers only help when the company's own site has a German legal notice.
  const company = { ...checked, manualChecks: [...info.registers, ...(checked.imprint ? checked.manualChecks : [])] };
  return {
    company, tenders, grants, detailsNeeded: detailsAbroad(tenders.map((t) => t.tender), grants.map((g) => g.grant), info),
    note: [NOTE, tenderNote(info), data.grants.length ? "" : NO_GRANTS(info)].filter(Boolean).join(" "), country, credit: info.credit,
  };
}

/** null when either side is unknown. Within a third of the wanted length counts as a fit. */
export function durationFits(tender: Tender, wanted: number | null): boolean | null {
  if (!wanted || !tender.durationMonths) return null;
  return Math.abs(tender.durationMonths - wanted) <= Math.max(3, wanted / 3);
}

function view(tender: Tender, matched: string[], companyName: string, goal: SearchGoal, awards: Award[], compete: typeof competitionFor = competitionFor): FirstLookTender {
  const own = withoutLegalForm(companyName);
  const everyone = compete(tender, awards);
  const past = own ? everyone.competitors.find((c) => withoutLegalForm(c.name) === own) : undefined;
  const competition = past ? compete(tender, awards, { excludeCompany: companyName }) : everyone;

  const reasons = past
    ? [`A company with this name has won ${past.wins === 1 ? "a similar contract" : `${past.wins} similar contracts`} since ${compete === competitionFor ? "2025" : awards.map((a) => a.publishedAt.slice(0, 7)).filter(Boolean).sort()[0]}.`]
    : [matched.length ? `The notice mentions ${matched.slice(0, 3).map((w) => `"${w}"`).join(", ")}.` : "Found by searching for what you described."];
  const fits = durationFits(tender, goal.durationMonths);
  if (fits !== null) reasons.push(`It runs for ${tender.durationMonths} months${fits ? ", close to what you want." : `, but you asked for about ${goal.durationMonths}.`}`);
  else if (goal.durationMonths) reasons.push("The notice does not state how long it runs.");
  if (competition.typicalBids !== null) reasons.push(bidsReason(competition)); // "3 to 4 bids", never "3.5 bids"
  return { tender, view: past ? "strong" : "possible", reasons, competition };
}

export async function firstLook(
  input: { companyName: string; website?: string | null; city?: string | null; vatId?: string | null } & SearchGoal,
  deps: { check?: typeof checkCompany; search?: typeof searchTenders; awards?: Award[]; grants?: Grant[]; saved?: Tender[]; limit?: number; today?: string; country?: Country } = {},
): Promise<FirstLook> {
  const { check = checkCompany, search = searchTenders, awards = awardData as Award[], grants = savedGrants, saved = savedTenders, limit = 5 } = deps;
  const today = deps.today ?? new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  if (deps.country && deps.country !== "DE") return firstLookAbroad(deps.country, input, check, limit, today);
  // Only the purpose steers the search, because we know nothing else about the company yet.
  const wanted: Profile = {
    companyName: input.companyName, website: null, summary: "", services: [input.purpose], technologies: [], city: input.city ?? null,
    country: null, size: "unknown", references: [], certifications: [], languages: [], openQuestions: [],
  };
  const [company, found] = await Promise.all([
    check({ name: input.companyName, website: input.website, city: input.city, vatId: input.vatId }),
    search(wanted, { limit: limit + 3, byRelevance: true, timeoutMs: 2500 }),
  ]);
  const rank = (t: FirstLookTender) => (t.view === "strong" ? 0 : durationFits(t.tender, input.durationMonths) === false ? 2 : 1);
  // Our own database and the live results are ranked together by the same rules, so a slow TED costs nothing but freshness.
  const open = oncePerTitle(mergeTenders(found, saved));
  const tenders = searchSaved(input.purpose, open, { limit: limit + 3, today }) // a few spares, so a better length can win
    .map((hit) => view(hit.tender, hit.matched, input.companyName, input, awards)).sort((a, b) => rank(a) - rank(b)).slice(0, limit);
  // What the user typed wins. Otherwise the company's own Impressum tells us the state, which decides many grants.
  const place = input.city?.trim()
    ? { city: input.city }
    : { city: company.imprint?.town, postcode: company.imprint?.postcode, registerCity: company.imprint?.registerCourt };
  const funding = matchGrants(input.purpose, grants, place, { today, limit: limit * 2 })
    .map((hit) => ({ ...hit, warning: grantWarning(hit.grant) ?? statusWarning(hit.grant.id) }))
    .sort((a, b) => Number(!!a.warning) - Number(!!b.warning)).slice(0, limit);
  return { company, tenders, grants: funding, detailsNeeded: detailsNeeded(tenders.map((t) => t.tender), funding.map((f) => f.grant)), note: NOTE };
}
