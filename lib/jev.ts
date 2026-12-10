// Spike (issue #18): ask Jev, TypeSafe AI's decision model, one yes/no question per grant criterion.
// Jev writes no text: it gets a "state" and typed questions and returns probabilities.
// Docs: https://docs.typesafe.ai/introduction/quickstart. The request and response shapes below follow
// that page and have not been tested against the live API yet.
import type { Grant, Profile, RequirementMark, SearchGoal } from "./types";

export const JEV_URL = "https://api.typesafe.ai/v1/systemone";
export const JEV_MODEL = "jev-latest";

/** The four questions the app always asks (docs/funding-logic.md). Each may still be unanswered. */
export interface FundingAnswers {
  alreadyStarted: boolean | null;
  employees: number | null;
  turnoverEur: number | null;
  partOfGroup: boolean | null;
  deMinimisLast3YearsEur: number | null;
}

export interface NoulQuestion {
  type: "noul";
  instructions: string;
}

export interface JevRequest {
  model: string;
  state: Record<string, unknown>;
  questions: Record<string, NoulQuestion>;
}

/** One criterion, asked as a concrete yes/no question. `yesMeans` says whether "yes" is good for the company. */
export interface Criterion {
  id: string;
  requirement: string; // short, plain English, shown to the user
  question: string; // sent to Jev
  mandatory: boolean;
  yesMeans: "met" | "missing";
}

/** Programmes that may be claimed after the work has started. */
const MAY_START_BEFORE = /forschungszulage|fzulg/i;

/** Concrete questions only: a third-party test found abstract ones give many false alarms. */
export function criteriaFor(grant: Grant): Criterion[] {
  const list: Criterion[] = [
    {
      id: "applicant",
      requirement: "The company is a type of applicant the programme accepts",
      question: "According to the programme text in the state, may a company like the one described in the state apply?",
      mandatory: true,
      yesMeans: "met",
    },
    {
      id: "purpose",
      requirement: "The purpose falls under what the programme funds",
      question: "Does the company's stated purpose fall under what the programme text in the state says it funds?",
      mandatory: true,
      yesMeans: "met",
    },
    {
      id: "sme",
      requirement: "Small or medium-sized company (EU definition)",
      question: "Using the employee count, turnover and group information in the state: is the company an SME under the EU definition (fewer than 250 employees and turnover up to 50 million euros, counting linked companies)? Answer no if the figures show it is larger.",
      mandatory: false,
      yesMeans: "met",
    },
  ];
  // Expert rule: almost every grant and loan needs the application before the project starts.
  // The Forschungszulage is the exception: it can be claimed afterwards.
  if (!MAY_START_BEFORE.test(grant.title))
    list.push({
      id: "started",
      requirement: "The project has not started before applying",
      question: "Does the state say the project has already started or contracts for it have been signed?",
      mandatory: grant.applyBeforeStart || grant.fundingTypes.some((t) => t === "grant" || t === "loan"),
      yesMeans: "missing",
    });
  return list;
}

export function buildRequest(grant: Grant, profile: Profile, goal: SearchGoal, answers: FundingAnswers): JevRequest {
  const criteria = criteriaFor(grant);
  return {
    model: JEV_MODEL,
    // The evidence has to be in the state: Jev does no lookup of its own.
    state: {
      programme: {
        title: grant.title,
        funder: grant.funder,
        whatItFunds: grant.description,
        whoMayApply: grant.requirements || "(not stated separately)",
        applyBeforeStart: grant.applyBeforeStart,
      },
      company: {
        name: profile.companyName,
        summary: profile.summary,
        services: profile.services,
        city: profile.city,
        country: profile.country,
        size: profile.size,
        details: profile.details ?? [],
      },
      purpose: goal.purpose,
      answers: {
        alreadyStarted: answers.alreadyStarted ?? "unknown",
        employees: answers.employees ?? "unknown",
        turnoverEur: answers.turnoverEur ?? "unknown",
        partOfGroup: answers.partOfGroup ?? "unknown",
        deMinimisLast3YearsEur: answers.deMinimisLast3YearsEur ?? "unknown",
      },
    },
    questions: Object.fromEntries(criteria.map((c) => [c.id, { type: "noul", instructions: c.question }])),
  };
}

/** Probability of "yes" for each question id. Reads the documented shape defensively, since it is untested. */
export function yesProbabilities(response: unknown): Record<string, number> {
  const answers = (response as { answers?: Record<string, { noul?: unknown }> })?.answers ?? {};
  const out: Record<string, number> = {};
  for (const [id, a] of Object.entries(answers))
    if (typeof a?.noul === "number" && a.noul >= 0 && a.noul <= 1) out[id] = a.noul;
  return out;
}

/** Turns probabilities into ✓ / ✗ / ?. Never shown as a percentage: the numbers are not calibrated yet. */
export function marksFrom(criteria: Criterion[], yes: Record<string, number>, sure = 0.8): RequirementMark[] {
  return criteria.map((c) => {
    const p = yes[c.id];
    const answer = p === undefined ? null : p >= sure ? "yes" : p <= 1 - sure ? "no" : null;
    const status = answer === null ? "ask" : (answer === "yes") === (c.yesMeans === "met") ? "met" : "missing";
    return {
      requirement: c.requirement,
      status,
      quote: "",
      evidence: p === undefined ? "Jev gave no answer." : `Jev: yes with probability ${p.toFixed(2)}`,
      mandatory: c.mandatory,
    };
  });
}

export async function askJev(request: JevRequest): Promise<unknown> {
  const key = process.env.TYPESAFE_API_KEY;
  if (!key) throw new Error("TYPESAFE_API_KEY is not set. Add it to .env (see .env.example).");
  const res = await fetch(JEV_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Jev answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}
