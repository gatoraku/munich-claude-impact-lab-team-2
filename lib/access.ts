// Who may bid at all. US and Canadian notices often keep a contract for certain companies, and that decides before anything else.
// Read by code from the notice's own words, never by Claude, and always shown with the quote.
import { countryOf, infoFor } from "./countries";
import type { RequirementMark, Tender } from "./types";

export interface Restriction {
  requirement: string;
  quote: string; // word for word from the notice
  warning: string;
  /** Only for companies from that country, so a profile from elsewhere does not meet it. */
  domestic: boolean;
  /** Part of it is open to others, or other countries count too. Shown, but not moved down the list. */
  mild?: boolean;
}

type Rule = { mild?: boolean; when: RegExp; domestic: boolean; requirement: string; warning: string };
const HOLDERS = /(?:reserved for|open only to|only open to|only available (?:for|to)|available only to)[^.]{0,60}(?:holders|pre-?qualified|qualified suppliers|list of)|holders? only\b|only (?:pre-?)?qualified suppliers have been invited|only suppliers (?:who are|currently) pre-?qualified|list of invited suppliers/i;
const RULES: Record<"US" | "CA", Rule[]> = {
  US: [
    {
      when: /^set-aside: (?!.*partial|none|n\/a|no\b|full|unrestricted|this acquisition).+|(?:total|100 ?%) small business set[- ]aside|set[- ]aside: total small business[^.]*/i, domestic: true,
      requirement: "Be one of the US small businesses this contract is set aside for",
      warning: "Set aside for certain US small businesses. Companies from other countries usually cannot bid on their own. Check the set-aside rules before you spend time on it.",
    },
    { when: HOLDERS, domestic: false, requirement: "Already hold the framework contract named in the notice", warning: "Only for companies that already hold a certain framework contract. Check this before you spend time on it." },
    { when: /^set-aside: .*partial.*/i, domestic: false, mild: true, requirement: "Check which part is set aside for US small businesses", warning: "Part of this contract is set aside for US small businesses. Check which part is open to you." },
  ],
  CA: [
    {
      when: /(?:is|has been|has) set aside (?:this procurement )?under the[^.]{0,60}indigenous business|amongst the (?:PSIB|procurement strategy for indigenous business)[^.]{0,40}suppliers|\bSA PSIB\b|PSIB Cat|^PSIB\b/i, domestic: true,
      requirement: "Be an Indigenous business in Canada (set-aside)",
      warning: "Set aside for Indigenous businesses in Canada. Other companies usually cannot bid on their own.",
    },
    {
      when: /(?:open only|limited) to canadian (?:suppliers|vendors)[^.]{0,40}trading partner/i, domestic: false, mild: true,
      requirement: "Be from Canada or from a country that counts as an applicable trading partner", warning: "Only for suppliers from Canada or an applicable trading partner. Check whether your country counts for this contract.",
    },
    { when: /(?:open only|limited) to canadian (?:suppliers|vendors)[^.]*/i, domestic: true, requirement: "Be a Canadian supplier", warning: "The notice says that only Canadian suppliers may bid." },
    {
      when: /procurement method: .*selective tendering/i, domestic: false, requirement: "Already be on the buyer's list of qualified suppliers (selective tendering)",
      warning: "Selective tendering: usually only suppliers that are already qualified or invited may bid. Check how to get on the list before you spend time on it.",
    },
    { when: HOLDERS, domestic: false, requirement: "Already be a qualified supplier under the arrangement named in the notice", warning: "Only for suppliers that are already qualified under a certain supply arrangement. Check this before you spend time on it." },
  ],
};
/** Notices with a separate stream for everyone are not restricted as a whole. */
const ALSO_OPEN = /two (?:\(2\) )?procurement (?:streams|umbrellas)|general stream|stream 2 ?-? ?standard/i;

/** The sentence around a match, so the quote can be found in the notice and makes sense alone. */
function sentence(text: string, at: number, length: number): string {
  const start = Math.max(...[". ", "\n", "* ", "*", "• "].map((s) => { const i = text.lastIndexOf(s, at); return i < 0 ? 0 : i + s.length; }));
  const from = at - start > 120 ? at : start;
  const rest = text.slice(at + length).search(/[.\n*]/);
  return text.slice(from, Math.min(from + 220, rest < 0 ? text.length : at + length + rest)).trim();
}

const known = new WeakMap<Tender, Restriction | null>();
export function restrictionOf(tender: Tender): Restriction | null {
  const country = countryOf(tender.id);
  if (country !== "US" && country !== "CA") return null;
  let found = known.get(tender);
  if (found === undefined) {
    found = null;
    const texts = [...tender.selectionCriteria, ...tender.descriptions, tender.title];
    const alsoOpen = ALSO_OPEN.test(tender.descriptions.join(" "));
    search: for (const rule of RULES[country]) for (const text of texts) {
      const hit = text.match(rule.when);
      if (!hit || (alsoOpen && !tender.selectionCriteria.includes(text))) continue;
      const { when: _, ...rest } = rule;
      found = { ...rest, quote: tender.selectionCriteria.includes(text) ? text.trim() : sentence(text, hit.index!, hit[0].length) };
      break search;
    }
    known.set(tender, found);
  }
  return found;
}

/** Is the company based in the tender's country? Null when the profile does not say. */
export function isAtHome(tenderId: string, companyCountry: string | null | undefined): boolean | null {
  const country = countryOf(tenderId);
  if (country === "DE" || !companyCountry?.trim()) return null;
  return infoFor(country).home.test(companyCountry.trim());
}

/** Tenders kept for certain companies go to the end of the list, unless the company is based in that country. */
export function goesLast(tender: Tender, companyCountry: string | null | undefined): boolean {
  const restriction = restrictionOf(tender);
  return !!restriction && !restriction.mild && isAtHome(tender.id, companyCountry) !== true;
}

/** The restriction as the first requirement of the check. */
export function restrictionMark(restriction: Restriction, tenderId: string, companyCountry: string | null | undefined): RequirementMark {
  const home = isAtHome(tenderId, companyCountry);
  const missing = restriction.domestic && home === false;
  return {
    requirement: restriction.requirement, quote: restriction.quote, mandatory: true, status: missing ? "missing" : "ask",
    evidence: missing ? `The profile says the company is based in ${companyCountry!.trim()}.` : home === null && restriction.domestic ? "The profile does not say where the company is based." : "The profile does not say this.",
  };
}

/** Notices nobody can win any more: the buyer has already chosen a company, or only asks for information. */
export function isOpenCompetition(t: Tender): boolean {
  if (/sole[- ]source|sources sought|request for information|\bRFI\b/i.test(t.title) || t.selectionCriteria.some((c) => /sole source/i.test(c))) return false;
  return !/intends? to (?:place|award|enter into|issue|negotiate)[^.]{0,60}sole[- ]source|sole source purchase order shall|notice of intent \(NOI\) for a non-?competitive|non-?competitive combined synopsis|respond to this sources sought|advance contract award notice \(ACAN\) is/i.test(t.descriptions.join(" "));
}
