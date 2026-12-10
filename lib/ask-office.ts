// "Ask the office": writes a bidder question about rules that a company may not meet. Plain code, no model, safe for the browser.
// Every point carries the tender's own words. Where an office check is saved, it also proposes the fairer wording from that check.
import type { BuyerCheck } from "./buyer";
import type { MatrixRow } from "./matrix";
import { SUGGESTIONS, WORDS, type MoreLanguage } from "./ask-office-words";

export type AskLanguage = "de" | "en" | MoreLanguage;
export interface AskPoint {
  label: string; // the rule in a few English words
  quote: string; // the tender's own words
  suggestion: string | null; // a fairer rule, in English
  wordingDe: string | null; // the same as German text for the tender
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim();
/** Is this really in the text? Ignores line breaks, capitals and the kind of quotation mark. */
export const quotedIn = (quote: string, text: string) => bare(text).toLowerCase().includes(bare(quote).toLowerCase());
const bare = (s: string) => squash(s).replace(/[„“”"]/g, "'").replace(/[.;,:]$/, "");
/** A quote that starts in the middle of a sentence shows it. */
const cited = (quote: string) => (/^\p{Ll}/u.test(squash(quote)) ? "… " : "") + bare(quote);
/** A draft with a gap such as "[..] Euro" can't be sent as it is. */
const complete = (wording: string | null) => !!wording && !/\[[^\]]*\]/.test(wording);

/** What a company can ask about: the rules of a saved office check, or the open and missing points of our own check. */
export function askPoints(row: Pick<MatrixRow, "kind" | "marks">, check?: Pick<BuyerCheck, "hurdles"> | null): AskPoint[] {
  if (row.kind !== "tender") return [];
  if (check?.hurdles.length) return check.hurdles.map((h) => ({ label: h.requirement, quote: h.quote, suggestion: h.suggestion, wordingDe: h.wordingDe }));
  return row.marks.filter((m) => m.status !== "met" && m.quote).map((m) => ({ label: m.requirement, quote: m.quote, suggestion: null, wordingDe: null }));
}

export function officeQuestion(tender: { id: string; buyer: string }, points: AskPoint[], company: string, language: AskLanguage): string {
  if (!points.length) return "";
  const one = points.length === 1;
  const notice = /^\d+-\d{4}$/.test(tender.id);
  if (language !== "de" && language !== "en") {
    const w = WORDS[language];
    const asked = points.map((p, i) => {
      const fairer = p.suggestion && SUGGESTIONS[p.suggestion]?.[language];
      return `${one ? "" : `${i + 1}. `}${w.says} ${w.open}${cited(p.quote)}${w.close}.\n${fairer ? `${w.could} ${fairer}${language === "fr" ? " ?" : "?"}` : p.suggestion ? w.lower : w.proof}`;
    });
    return [w.subject(notice ? tender.id : null), w.hello, w.intro(one), ...asked, w.thanks, `${w.bye}\n${company || w.name}`].join("\n\n");
  }
  const items = points.map((p, i) => {
    const n = one ? "" : `${i + 1}. `;
    if (language === "de") {
      const ask = complete(p.wordingDe) ? `Wäre auch folgende Fassung möglich: „${bare(p.wordingDe!)}“?` : p.suggestion ? "Wäre hier auch eine geringere Anforderung oder ein anderer Nachweis möglich?" : "Welche anderen gleichwertigen Nachweise erkennen Sie hier an?";
      return `${n}In der Bekanntmachung heißt es: „${cited(p.quote)}“.\n${ask}`;
    }
    const ask = p.suggestion ? `Could you ${p.suggestion.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase())}?` : "Which other equivalent proof do you accept here?";
    return `${n}The notice asks for: ${p.label.replace(/\.$/, "")}.\n${ask}`;
  });
  return (language === "de"
    ? [
        `Betreff: Bieterfrage${notice ? ` zur Bekanntmachung ${tender.id}` : ""}`,
        "Sehr geehrte Damen und Herren,",
        `wir prüfen, ob wir ein Angebot abgeben, und haben ${one ? "eine Frage" : "folgende Fragen"} zu den Anforderungen an die Bieter.`,
        ...items,
        "Vielen Dank für Ihre Antwort.",
        `Mit freundlichen Grüßen\n${company || "[Name der Firma]"}`,
      ]
    : [
        `Subject: Question from a bidder${notice ? ` about notice ${tender.id}` : ""}`,
        "Dear Sir or Madam,",
        `We are considering a bid and have ${one ? "a question" : "some questions"} about the requirements for bidders.`,
        ...items,
        "Thank you for your answer.",
        `Kind regards\n${company || "[Company name]"}`,
      ]).join("\n\n");
}
