// Step 1: a quick first view from public data only. No Claude call, no company documents.
// Step 2 is lib/pipeline.ts, once the user has told us more.
import awardData from "../data/awards.json";
import { competitionFor, withoutLegalForm } from "./competition";
import { checkCompany, type CompanyCheck } from "./credibility";
import { searchTenders } from "./ted";
import type { Award, Competition, Profile, SearchGoal, Tender } from "./types";

export interface FirstLookTender {
  tender: Tender;
  /** "strong": the company has won similar contracts. "possible": the topic fits, the rest is open. */
  view: "strong" | "possible";
  reasons: string[];
  competition: Competition;
}

/** Something these tenders ask for that public data does not answer. Ask the user, then run the full match. */
export interface DetailRequest {
  topic: string;
  question: string;
  askedBy: number; // how many of the shown tenders mention it
}

export interface FirstLook {
  company: CompanyCheck;
  tenders: FirstLookTender[];
  detailsNeeded: DetailRequest[];
  note: string;
}

const NOTE =
  "This is a first look from public data only. Whether you meet the requirements is still open. Add the details below for a proper check.";

const TOPICS: (Omit<DetailRequest, "askedBy"> & { pattern: RegExp })[] = [
  { topic: "References", question: "Which similar projects did you finish in the last three years, for whom, and how large were they?", pattern: /referenz|vergleichbare (?:leistung|projekt|auftr)/i },
  { topic: "Yearly turnover", question: "What was your turnover in each of the last three years?", pattern: /umsatz|turnover/i },
  { topic: "Staff", question: "How many people do you employ, and how many work in this field?", pattern: /mitarbeite|beschäftigte|personal(?!ausweis|datenschutz)|fachkräfte/i },
  { topic: "Certificates", question: "Which certificates do you hold, for example ISO 27001 or ISO 9001?", pattern: /zertifi|\biso(?:\/iec)?[ -]?\d{4}/i },
  { topic: "Insurance", question: "Do you have business liability insurance, and up to what amount?", pattern: /haftpflicht/i },
  { topic: "Security clearance", question: "Do your staff have, or could they get, a German security clearance?", pattern: /sicherheitsüberprüfung|\bsüg\b|geheimschutz/i },
];

export function detailsNeeded(tenders: Tender[]): DetailRequest[] {
  return TOPICS.map(({ pattern, ...request }) => ({
    ...request,
    askedBy: tenders.filter((t) => t.selectionCriteria.some((c) => pattern.test(c))).length,
  }))
    .filter((r) => r.askedBy > 0)
    .sort((a, b) => b.askedBy - a.askedBy);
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
  input: { companyName: string; city?: string | null; vatId?: string | null } & SearchGoal,
  deps: { check?: typeof checkCompany; search?: typeof searchTenders; awards?: Award[]; limit?: number } = {},
): Promise<FirstLook> {
  const { check = checkCompany, search = searchTenders, awards = awardData as Award[], limit = 5 } = deps;
  // Only the purpose steers the search, because we know nothing else about the company yet.
  const wanted: Profile = {
    companyName: input.companyName, website: null, summary: "", services: [input.purpose], technologies: [], city: input.city ?? null,
    country: null, size: "unknown", references: [], certifications: [], languages: [], openQuestions: [],
  };
  const [company, found] = await Promise.all([
    check({ name: input.companyName, city: input.city, vatId: input.vatId }),
    search(wanted, { limit: limit + 3 }), // a few spares, so a better length can win
  ]);
  const rank = (t: FirstLookTender) => (t.view === "strong" ? 0 : durationFits(t.tender, input.durationMonths) === false ? 2 : 1);
  const tenders = found.map((t) => view(t, input.companyName, input, awards)).sort((a, b) => rank(a) - rank(b)).slice(0, limit);
  return { company, tenders, detailsNeeded: detailsNeeded(tenders.map((t) => t.tender)), note: NOTE };
}
