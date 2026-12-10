// Past winners of similar contracts outside Germany, from saved English award notices.
// Strict on purpose: naming nobody is better than naming the wrong company.
import { companyKey, isSameCompany } from "./competition";
import { sameTrade, wordsOf } from "./search-en";
import type { Award, Competition, Competitor, Tender } from "./types";

const MIN_AWARDS_WITH_BIDS = 4;
const MIN_BID_COUNTS = 8;
/** Words in titles of very different contracts. */
const VAGUE = new Set(wordsOf(
  "management managed platform development implementation maintenance software digital technology information data online hosting hosted cloud licence license licences licensing subscription renewal agreement procurement " +
  "purchase delivery installation replacement equipment hardware network web application programme program programmes design consultancy consulting professional technical annual year extension direct award call off lot " +
  "university college school trust nhs foundation borough county city district housing group limited ltd department office association hospital health care community education centre international integrated strategic",
));

/** Reference numbers such as "FSCS580" say nothing about the work. */
const titleWords = (title: string) => wordsOf(title.replace(/\b\w*\d[\w/-]*/g, " "));

/** One of these alone does not make two contracts similar. */
const BROAD = new Set(wordsOf("training trainer course workshop construction renovation cleaning survey audit event waste food print canada canadian states america army navy force"));

interface Index { entries: { award: Award; words: string[] }[]; weight: (w: string) => number; since: string }
const cache = new WeakMap<Award[], Index>();
function indexOf(awards: Award[]): Index {
  let index = cache.get(awards);
  if (!index) {
    const entries = awards.map((award) => {
      const buyer = new Set(wordsOf(award.buyer));
      return { award, words: titleWords(award.title).filter((w) => !buyer.has(w)) };
    });
    const seen = new Map<string, number>();
    for (const e of entries) for (const w of e.words) seen.set(w, (seen.get(w) ?? 0) + 1);
    index = {
      entries,
      weight: (w) => (VAGUE.has(w) ? 0.15 : 1) * Math.log(1 + awards.length / (seen.get(w) ?? 1)),
      since: awards.map((a) => a.publishedAt).filter(Boolean).sort()[0]?.slice(0, 7) ?? "",
    };
    cache.set(awards, index);
  }
  return index;
}

/** A code for one clear kind of work. "72000000 IT services" is not one. */
const isSpecific = (code: string) => !/0{4,}$/.test(code);

/** Awards about the same thing, closest first. */
export function similarAwards(tender: Pick<Tender, "id" | "title" | "buyer" | "cpv">, awards: Award[]): { award: Award; score: number }[] {
  const { entries, weight } = indexOf(awards);
  const buyer = new Set(wordsOf(tender.buyer));
  const title = titleWords(tender.title).filter((w) => !buyer.has(w));
  const sum = (words: string[]) => words.reduce((s, w) => s + weight(w), 0);
  const whole = sum(title);
  return entries.flatMap(({ award, words }) => {
    if (award.id === tender.id || !award.winners.length) return [];
    const shared = title.filter((w) => words.includes(w));
    const clear = shared.filter((w) => !VAGUE.has(w));
    const specific = tender.cpv.some((c) => isSpecific(c) && award.cpv.includes(c));
    const sameBranch = tender.cpv.some((c) => award.cpv.some((a) => a.slice(0, 3) === c.slice(0, 3)));
    if (!clear.length) return [];
    // The USA and Canada have no product codes, so the titles must name the same kind of work and share a word that says more than "training".
    if (!tender.cpv.length || !award.cpv.length) {
      const share = (2 * sum(shared)) / (whole + sum(words));
      return share >= 0.3 && clear.some((w) => !BROAD.has(w)) && sameTrade(tender.title, award.title) ? [{ award, score: share }] : [];
    }
    // One clear word needs the same specific code. Two clear words need at least the same branch.
    if (!(specific || (clear.length >= 2 && sameBranch))) return [];
    const share = (2 * sum(shared)) / (whole + sum(words));
    return share >= (clear.length >= 2 ? 0.3 : 0.45) ? [{ award, score: share + (specific ? 0.2 : 0) }] : [];
  }).sort((a, b) => b.score - a.score || b.award.publishedAt.localeCompare(a.award.publishedAt)).slice(0, 30);
}

function median(numbers: number[]): number {
  const s = [...numbers].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export function competitionAbroad(tender: Tender, awards: Award[], { excludeCompany }: { excludeCompany?: string } = {}): Competition {
  const similar = similarAwards(tender, awards);
  const found = new Map<string, { score: number; winner: Award["winners"][number]; wins: Award[] }>();
  for (const { award, score } of similar) for (const winner of award.winners) {
    if (excludeCompany && isSameCompany(winner.name, excludeCompany)) continue;
    const key = companyKey(winner.name), c = found.get(key) ?? { score: 0, winner, wins: [] };
    c.score += score / Math.sqrt(award.winners.length); // a framework with 60 winners says little about each of them
    c.wins.push(award);
    found.set(key, c);
  }
  const competitors = [...found.values()].sort((a, b) => b.score - a.score).slice(0, 5).map(({ winner, wins }): Competitor => ({
    ...winner, wins: wins.length,
    examples: wins.slice(0, 3).map((a) => ({ awardId: a.id, title: a.title, buyer: a.buyer, publishedAt: a.publishedAt, url: a.url })),
  }));
  const withBids = similar.filter((s) => s.award.bidCounts.length);
  const bids = withBids.flatMap((s) => s.award.bidCounts.slice(0, 5));
  const enough = bids.length >= MIN_BID_COUNTS && withBids.length >= MIN_AWARDS_WITH_BIDS;
  const n = similar.length, { since } = indexOf(awards);
  return {
    competitors, similarAwards: n,
    typicalBids: enough ? median(bids) : null,
    singleBidShare: enough ? bids.filter((b) => b === 1).length / bids.length : null,
    basis: competitors.length
      ? `The companies won ${n === 1 ? "a similar contract" : "similar contracts"} (based on ${n} saved ${n === 1 ? "award" : "awards"} since ${since}).`
      : `We found no past winners of similar contracts. Our saved awards only go back to ${since}.`,
  };
}
