import awardData from "../data/awards.json";
import cascadeData from "../data/grants-cascade.json";
import grantData from "../data/grants.json";
import nationalData from "../data/tenders-national.json";
import euTenderData from "../data/tenders-eu.json";
import tenderData from "../data/tenders.json";
import { UserError } from "./claude";
import { chanceFor, competitionFor } from "./competition";
import { eligibilityFor } from "./eligibility";
import { moneyFor, statusWarning } from "./facts";
import { recommendations, standardCheck, watchList } from "./funding";
import { grantAsTender, grantWarning, homeState, shortlistGrants } from "./grants";
import { checkTender, shortlist } from "./match";
import { scoreMatch } from "./score";
import { mergeTenders, oncePerTitle, searchSaved, searchTenders } from "./ted";
import type { Award, Grant, GrantMatch, GrantsResponse, MatchResponse, Profile, RequirementMark, SearchGoal, Tender, TenderMatch, TopicFit } from "./types";

const tenders = [...(tenderData as Tender[]), ...(nationalData as Tender[]), ...(euTenderData as Tender[])];
const grants = [...(grantData as Grant[]), ...(cascadeData as Grant[])];
const awards = awardData as Award[];

const MAX_CANDIDATES = 80;

/** Keeps the list Claude reads short: the best hits for each service in turn, then the newest tenders to fill up. */
function candidates(profile: Profile, all: Tender[]): Tender[] {
  const hits = [...profile.services, ...profile.technologies].slice(0, 15).map((s) => searchSaved(s, all, { limit: 20 }).map((h) => h.tender));
  const inTurn = Array.from({ length: 20 }, (_, i) => hits.flatMap((h) => h[i] ?? [])).flat();
  const newest = [...all].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return [...new Set([...inTurn, ...newest])].slice(0, MAX_CANDIDATES);
}

const FIT_RANK: Record<TopicFit, number> = { strong: 0, partial: 1, weak: 2 };
/** Better topic first, then the higher score. A score that is still open ranks between a good one and a bad one. */
const bestFirst = (a: { fit: TopicFit; score: number | null }, b: { fit: TopicFit; score: number | null }) =>
  FIT_RANK[a.fit] - FIT_RANK[b.fit] || (b.score ?? 50) - (a.score ?? 50);

/** The marks that count, shown or not, and what follows from them. */
function judge(marks: RequirementMark[], unproven: RequirementMark[]) {
  const counted = marks.length ? [...marks, ...unproven] : [];
  // With only open questions there is nothing to score yet.
  const score = counted.some((m) => m.status !== "ask") ? scoreMatch(counted) : null;
  return { counted, score, eligibility: eligibilityFor(counted) };
}

/** Watch-list programmes that also sit in the grants database. They must not show up as open. */
const pausedUrls = new Set(watchList().flatMap((w) => w.links.map((l) => l.url)));
const openGrants = grants.filter((g) => !grantWarning(g) && !pausedUrls.has(g.url));

const SPARE = 2; // checked on top, because weak fits are dropped afterwards

/** The first look has just asked TED, so its answer is usually cached. Otherwise our saved tenders are enough. */
const TED_WAIT_MS = 1000;
/** Our saved tenders are mostly IT. For other trades the live search is the main source, so it gets more time. */
const TED_WAIT_OTHER_MS = 4500;
const ENOUGH_SAVED = 5;
const liveTenders = (profile: Profile) => {
  const enough = searchSaved(profile.services.slice(0, 1).join(" "), tenders, { limit: ENOUGH_SAVED }).length >= ENOUGH_SAVED;
  return Promise.race([searchTenders(profile).catch(() => []), new Promise<Tender[]>((done) => setTimeout(done, enough ? TED_WAIT_MS : TED_WAIT_OTHER_MS, []))]);
};

/** Profile in, best open tenders out: search live, shortlist, check in parallel, score, add competition. */
export async function matchProfile(profile: Profile, goal?: SearchGoal, limit = 5): Promise<MatchResponse> {
  // What the user is looking for leads the live search, before the company's general services.
  const wanted = goal?.purpose.trim() ? { ...profile, services: [goal.purpose, ...profile.services] } : profile;
  // Live results first; the saved copy keeps working when TED is slow or down.
  const all = oncePerTitle(mergeTenders(await liveTenders(wanted), tenders));
  const picked = await shortlist(profile, candidates(wanted, all), { limit: limit + SPARE, goal });
  const results = await Promise.allSettled(picked.map(async (tender): Promise<TenderMatch> => {
    const { fit, summary, marks, tips, unproven } = await checkTender(profile, tender, { goal });
    const { counted, score, eligibility } = judge(marks, unproven);
    const competition = competitionFor(tender, awards, { excludeCompany: profile.companyName });
    return { tender, fit, eligibility, score, summary, marks, tips, competition, chance: chanceFor(counted, score, competition) };
  }));
  // One failed check should not cost the user the others.
  const matches = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : (console.error(r.reason), [])));
  if (picked.length && !matches.length) throw new UserError("We could not check the tenders just now. Please try again.");
  return { matches: matches.filter((m) => m.fit !== "weak").sort(bestFirst).slice(0, limit) };
}

/** Profile in, best grants out. A separate call, so the screen can load tenders and grants side by side. */
export async function matchGrants(profile: Profile, goal?: SearchGoal, limit = 5): Promise<GrantsResponse> {
  // Paused programmes belong on the watch list, not among the things to apply for now.
  const picked = await shortlistGrants(profile, openGrants, { limit: limit + SPARE, goal });
  const results = await Promise.allSettled(picked.map(async (grant): Promise<GrantMatch> => {
    const { fit, summary, marks, tips, unproven } = await checkTender(profile, grantAsTender(grant), { goal, kind: "grant" });
    const { score, eligibility } = judge(marks, unproven);
    return { grant, fit, eligibility, score, summary, marks, tips, warning: grantWarning(grant) ?? statusWarning(grant.id), money: moneyFor(grant.id) };
  }));
  const found = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : (console.error(r.reason), [])));
  if (picked.length && !found.length) throw new UserError("We could not check the grants just now. Please try again.");
  const state = homeState(profile);
  return {
    grants: found.filter((g) => g.fit !== "weak").sort(bestFirst).slice(0, limit),
    standard: standardCheck(profile, goal),
    watchList: watchList().filter((w) => !w.regions.length || (state !== null && w.regions.includes(state))),
    recommendations: recommendations(profile, goal),
  };
}
