// The answers to the four questions, under the topic names lib/funding.ts reads (FACT_TOPICS). Safe for the browser: no data files.
export type YesNo = "" | "no" | "yes" | "unsure";
export interface Answers { started: YesNo; group: YesNo; deMinimis: YesNo; deMinimisAmount: string }

const word = (v: YesNo) => (v === "yes" ? "Yes" : v === "no" ? "No" : "Not sure");

export function answerDetails(a: Answers, purpose: string): { topic: string; detail: string }[] {
  const amount = a.deMinimisAmount.trim();
  return [
    { topic: "Purpose", detail: purpose || "Not given" },
    // The screen asks for both at once, so "yes" does not prove that the work itself has begun.
    { topic: "Project start", detail: a.started === "yes" ? "Yes, begun or contracts signed" : a.started === "no" ? "No, not started yet" : "Not sure" },
    { topic: "Linked companies", detail: word(a.group) },
    { topic: "Earlier public funding", detail: a.deMinimis === "yes" ? (amount ? `Yes, about ${amount}` : "Yes, amount not known") : word(a.deMinimis) },
  ];
}

/** Older names of the same answers. They are replaced, so a profile never holds two answers to one question. */
const ANSWERED = new Set(["Purpose", "Project start", "Linked companies", "Earlier public funding", "Project already started", "Partner or linked companies", "Group and partner companies", "De-minimis aid in the last three years"]);
export const withAnswers = (details: { topic: string; detail: string }[] | undefined, a: Answers, purpose: string) =>
  [...(details ?? []).filter((d) => !ANSWERED.has(d.topic)), ...answerDetails(a, purpose)];
