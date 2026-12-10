import awardData from "../data/awards.json";
import tenderData from "../data/tenders.json";
import { UserError } from "./claude";
import { chanceFor, competitionFor } from "./competition";
import { checkTender, shortlist } from "./match";
import { scoreMatch } from "./score";
import { mergeTenders, searchTenders } from "./ted";
import type { Award, MatchResponse, Profile, Tender, TenderMatch } from "./types";

const tenders = tenderData as Tender[];
const awards = awardData as Award[];

/** Profile in, best open tenders out: search live, shortlist, check in parallel, score, add competition. */
export async function matchProfile(profile: Profile, limit = 5): Promise<MatchResponse> {
  // Live results first; the saved copy keeps working when TED is slow or down.
  const all = mergeTenders(await searchTenders(profile), tenders);
  const picked = await shortlist(profile, all, { limit });
  const results = await Promise.allSettled(picked.map(async (tender): Promise<TenderMatch> => {
    const { summary, marks, tips } = await checkTender(profile, tender);
    const score = scoreMatch(marks);
    const competition = competitionFor(tender, awards, { excludeCompany: profile.companyName });
    return { tender, score, summary, marks, tips, competition, chance: chanceFor(marks, score, competition) };
  }));
  // One failed check should not cost the user the other four.
  const matches = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : (console.error(r.reason), [])));
  if (picked.length && !matches.length) throw new UserError("We could not check the tenders just now. Please try again.");
  return { matches: matches.sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) };
}
