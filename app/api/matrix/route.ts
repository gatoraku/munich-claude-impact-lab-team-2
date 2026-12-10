import grantData from "@/data/grants.json";
import { englishName } from "@/lib/english";
import { respond } from "@/lib/http";
import { matchGrants as keywordGrants } from "@/lib/grants";
import { grantRow, sortRows, tenderRow, type MatrixRow } from "@/lib/matrix";
import { matchGrants, matchProfile } from "@/lib/pipeline";
import { readMatchRequest } from "@/lib/requests";
import type { Grant } from "@/lib/types";

export const maxDuration = 120;
const LIMIT = 5; // up to 2 shortlist calls + 2 x 5 checks = 12 model calls at most per request

/** Grants and tenders for one profile, as rows of one table. If the model fails, grants fall back to the keyword matcher. */
export function POST(req: Request) {
  return respond(req, async (body) => {
    const { profile, goal } = readMatchRequest(body);
    const today = new Date().toISOString().slice(0, 10);
    const [g, t] = await Promise.allSettled([matchGrants(profile, goal, LIMIT), matchProfile(profile, goal, LIMIT)]);
    const notes: string[] = [];
    const rows: MatrixRow[] = [];
    if (g.status === "fulfilled") rows.push(...g.value.grants.map((m) => grantRow(m, profile, today)));
    else {
      console.error(g.reason);
      notes.push("The model could not check the grants, so these come from keywords only.");
      // The keyword matcher has its own, thinner match type: no marks, no tips. Rows show the keyword view fully and the expert view as "not checked".
      const found = keywordGrants(goal?.purpose || profile.services.join(", "), grantData as Grant[], profile, { limit: LIMIT });
      rows.push(...found.map((m) => grantRow({ ...m, eligibility: { level: "unknown", headline: "Keyword match only", reason: "", blocking: [], met: 0, toConfirm: 0, missing: 0 }, marks: [], tips: [], score: null, summary: "" } as never, profile, today)));
    }
    if (t.status === "fulfilled") rows.push(...t.value.matches.map((m) => tenderRow(m, profile, today)));
    else { console.error(t.reason); notes.push("Tenders could not be checked just now."); }
    // The funding expert's cards (standard check, watch list, recommendations) go to the screen below the table.
    const expert = g.status === "fulfilled" ? { standard: g.value.standard, watchList: g.value.watchList, recommendations: g.value.recommendations } : {};
    return { rows: sortRows(rows).map((r) => ({ ...r, title: englishName(r) })), notes, ...expert };
  });
}
