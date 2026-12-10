// Step 1: a quick first view from public data only. No Claude call, no company documents.
// Step 2 is lib/pipeline.ts, once the user has told us more.
import awardData from "../data/awards.json";
import grantData from "../data/grants.json";
import { competitionFor, withoutLegalForm } from "./competition";
import { checkCompany, type CompanyCheck } from "./credibility";
import { grantWarning, rankGrants } from "./grants";
import { searchTenders } from "./ted";
import type { Award, Competition, Grant, Profile, SearchGoal, Tender } from "./types";

export interface FirstLookTender {
  tender: Tender;
  /** "strong": the company has won similar contracts. "possible": the topic fits, the rest is open. */
  view: "strong" | "possible";
  reasons: string[];
  competition: Competition;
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
  askedBy: number; // how many of the shown tenders mention it; 0 for questions the grants need
}

export interface FirstLook {
  company: CompanyCheck;
  tenders: FirstLookTender[];
  grants: { grant: Grant; warning: string | null }[];
  detailsNeeded: DetailRequest[];
  note: string;
}

const NOTE =
  "This is a first look from public data only. Whether you meet the requirements is still open. Add the details below for a proper check.";

const CERTIFICATES = ["ISO 27001", "ISO 9001", "BSI IT-Grundschutz", "ISO 20000", "ISO 14001", "None of these"];

/** Asked only when the shown tenders mention it. */
const TENDER_QUESTIONS: (Omit<DetailRequest, "askedBy"> & { pattern: RegExp })[] = [
  { topic: "References", question: "Which similar projects did you finish in the last three years, for whom, and how large were they?", why: "Buyers often want two or three comparable projects.", input: "text", pattern: /referenz|vergleichbare (?:leistung|projekt|auftr)/i },
  { topic: "Yearly turnover", question: "What was your average yearly turnover over the last three years?", why: "Some tenders set a minimum.", input: "number", unit: "EUR", pattern: /umsatz|turnover/i },
  { topic: "Staff", question: "How many people do you employ?", why: "It decides whether you count as a small company, and some tenders need a minimum team.", input: "number", unit: "people", pattern: /mitarbeite|beschäftigte|personal(?!ausweis|datenschutz)|fachkräfte/i },
  { topic: "Certificates", question: "Which certificates do you hold?", why: "A required certificate you don't have can rule you out.", input: "multi-choice", options: CERTIFICATES, pattern: /zertifi|\biso(?:\/iec)?[ -]?\d{4}/i },
  { topic: "Insurance", question: "What amount does your business liability insurance cover?", why: "Many tenders ask for proof of cover.", input: "number", unit: "EUR", pattern: /haftpflicht/i },
  { topic: "Security clearance", question: "Do your staff have a German security clearance?", why: "Some public IT work needs it.", input: "choice", options: ["Yes", "No, but we could apply", "No"], pattern: /sicherheitsüberprüfung|\bsüg\b|geheimschutz/i },
];

/** Asked when grants are shown, because most programmes depend on them. */
const GRANT_QUESTIONS: Omit<DetailRequest, "askedBy">[] = [
  { topic: "Year founded", question: "In which year was the company founded?", why: "Start-up programmes often have an age limit.", input: "number", unit: "year" },
  { topic: "Project start", question: "Has the project you want funding for already started?", why: "Many programmes reject projects that started before the application.", input: "choice", options: ["Not started", "Starts within 3 months", "Already started"] },
  { topic: "Research and development", question: "Does the project develop something new, with a technical risk that it might not work?", why: "Research funding needs this; normal software work usually does not count.", input: "choice", options: ["Yes", "Partly", "No", "Not sure"] },
  { topic: "Earlier public funding", question: "How much de-minimis aid did you receive in the last three years?", why: "De-minimis aid is small state aid with a ceiling over three years.", input: "number", unit: "EUR" },
];

export function detailsNeeded(tenders: Tender[], grants: Grant[] = []): DetailRequest[] {
  const forTenders = TENDER_QUESTIONS.map(({ pattern, ...question }) => ({
    ...question,
    askedBy: tenders.filter((t) => t.selectionCriteria.some((c) => pattern.test(c))).length,
  }))
    // Company size decides most grants too, so "Staff" is always asked when there are any.
    .filter((q) => q.askedBy > 0 || (grants.length > 0 && q.topic === "Staff"))
    .sort((a, b) => b.askedBy - a.askedBy);
  return [...forTenders, ...(grants.length ? GRANT_QUESTIONS.map((q) => ({ ...q, askedBy: 0 })) : [])];
}

/** null when either side is unknown. Within a third of the wanted length counts as a fit. */
export function durationFits(tender: Tender, wanted: number | null): boolean | null {
  if (!wanted || !tender.durationMonths) return null;
  return Math.abs(tender.durationMonths - wanted) <= Math.max(3, wanted / 3);
}

function view(tender: Tender, companyName: string, goal: SearchGoal, awards: Award[]): FirstLookTender {
  const own = withoutLegalForm(companyName);
  const everyone = competitionFor(tender, awards);
  const past = own ? everyone.competitors.find((c) => withoutLegalForm(c.name) === own) : undefined;
  const competition = past ? competitionFor(tender, awards, { excludeCompany: companyName }) : everyone;

  const reasons = past
    ? [`A company with this name has won ${past.wins === 1 ? "a similar contract" : `${past.wins} similar contracts`} since 2025.`]
    : ["Found by searching for what you described. Please check that the topic really fits."];
  const fits = durationFits(tender, goal.durationMonths);
  if (fits !== null) reasons.push(`It runs for ${tender.durationMonths} months${fits ? ", close to what you want." : `, but you asked for about ${goal.durationMonths}.`}`);
  else if (goal.durationMonths) reasons.push("The notice does not state how long it runs.");
  if (competition.typicalBids !== null) reasons.push(`Similar contracts usually get ${competition.typicalBids} ${competition.typicalBids === 1 ? "bid" : "bids"}.`);
  return { tender, view: past ? "strong" : "possible", reasons, competition };
}

export async function firstLook(
  input: { companyName: string; website?: string | null; city?: string | null; vatId?: string | null } & SearchGoal,
  deps: { check?: typeof checkCompany; search?: typeof searchTenders; awards?: Award[]; grants?: Grant[]; limit?: number; today?: string } = {},
): Promise<FirstLook> {
  const { check = checkCompany, search = searchTenders, awards = awardData as Award[], grants = grantData as Grant[], limit = 5 } = deps;
  const today = deps.today ?? new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  // Only the purpose steers the search, because we know nothing else about the company yet.
  const wanted: Profile = {
    companyName: input.companyName, website: null, summary: "", services: [input.purpose], technologies: [], city: input.city ?? null,
    country: null, size: "unknown", references: [], certifications: [], languages: [], openQuestions: [],
  };
  const [company, found] = await Promise.all([
    check({ name: input.companyName, website: input.website, city: input.city, vatId: input.vatId }),
    search(wanted, { limit: limit + 3 }), // a few spares, so a better length can win
  ]);
  const rank = (t: FirstLookTender) => (t.view === "strong" ? 0 : durationFits(t.tender, input.durationMonths) === false ? 2 : 1);
  const tenders = found.map((t) => view(t, input.companyName, input, awards)).sort((a, b) => rank(a) - rank(b)).slice(0, limit);
  const funding = rankGrants(wanted, grants, today, { goal: input }).slice(0, limit * 2)
    .map((grant) => ({ grant, warning: grantWarning(grant) }))
    .sort((a, b) => Number(!!a.warning) - Number(!!b.warning)).slice(0, limit);
  return { company, tenders, grants: funding, detailsNeeded: detailsNeeded(tenders.map((t) => t.tender), funding.map((f) => f.grant)), note: NOTE };
}
