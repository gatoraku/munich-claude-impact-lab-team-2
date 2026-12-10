import awardData from "../data/awards.json";
import grantData from "../data/grants.json";
import nationalData from "../data/tenders-national.json";
import tenderData from "../data/tenders.json";
import { UserError } from "./claude";
import { chanceFor, competitionFor } from "./competition";
import { eligibilityFor } from "./eligibility";
import { grantAsTender, grantWarning, shortlistGrants } from "./grants";
import { checkTender, shortlist } from "./match";
import { scoreMatch } from "./score";
import { mergeTenders, oncePerTitle, searchSaved, searchTenders } from "./ted";
import type { Award, Grant, GrantMatch, GrantsResponse, MatchResponse, Profile, SearchGoal, Tender, TenderMatch } from "./types";

const tenders = [...(tenderData as Tender[]), ...(nationalData as Tender[])];
const grants = grantData as Grant[];
const awards = awardData as Award[];

const MAX_CANDIDATES = 80;

/** Keeps the list Claude reads short: the best hits for each service in turn, then the newest tenders to fill up. */
function candidates(profile: Profile, all: Tender[]): Tender[] {
  const hits = [...profile.services, ...profile.technologies].slice(0, 15).map((s) => searchSaved(s, all, { limit: 20 }).map((h) => h.tender));
  const inTurn = Array.from({ length: 20 }, (_, i) => hits.flatMap((h) => h[i] ?? [])).flat();
  const newest = [...all].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return [...new Set([...inTurn, ...newest])].slice(0, MAX_CANDIDATES);
}

/** Profile in, best open tenders out: search live, shortlist, check in parallel, score, add competition. */
export async function matchProfile(profile: Profile, goal?: SearchGoal, limit = 5): Promise<MatchResponse> {
  // What the user is looking for leads the live search, before the company's general services.
  const wanted = goal?.purpose.trim() ? { ...profile, services: [goal.purpose, ...profile.services] } : profile;
  // Live results first; the saved copy keeps working when TED is slow or down.
  const all = oncePerTitle(mergeTenders(await searchTenders(wanted), tenders));
  const picked = await shortlist(profile, candidates(wanted, all), { limit, goal });
  const results = await Promise.allSettled(picked.map(async (tender): Promise<TenderMatch> => {
    const { summary, marks, tips, unproven } = await checkTender(profile, tender, { goal });
    const counted = marks.length ? [...marks, ...unproven] : [];
    const score = scoreMatch(counted);
    const competition = competitionFor(tender, awards, { excludeCompany: profile.companyName });
    return { tender, eligibility: eligibilityFor(counted), score, summary, marks, tips, competition, chance: chanceFor(counted, score, competition) };
  }));
  // One failed check should not cost the user the other four.
  const matches = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : (console.error(r.reason), [])));
  if (picked.length && !matches.length) throw new UserError("We could not check the tenders just now. Please try again.");
  return { matches: matches.sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) };
}

/** Profile in, best grants out. A separate call, so the screen can load tenders and grants side by side. */
export async function matchGrants(profile: Profile, goal?: SearchGoal, limit = 5): Promise<GrantsResponse> {
  const picked = await shortlistGrants(profile, grants, { limit, goal });
  const results = await Promise.allSettled(picked.map(async (grant): Promise<GrantMatch> => {
    const { unproven, ...check } = await checkTender(profile, grantAsTender(grant), { goal, kind: "grant" });
    const counted = check.marks.length ? [...check.marks, ...unproven] : [];
    return { grant, eligibility: eligibilityFor(counted), score: scoreMatch(counted), ...check, warning: grantWarning(grant) };
  }));
  const found = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : (console.error(r.reason), [])));
  if (picked.length && !found.length) throw new UserError("We could not check the grants just now. Please try again.");
  // Paused programmes are still worth preparing for, but never belong on top.
  const rank = (g: GrantMatch) => (g.warning ? -2 : (g.score ?? -1));
  return { grants: found.sort((a, b) => rank(b) - rank(a)) };
}
