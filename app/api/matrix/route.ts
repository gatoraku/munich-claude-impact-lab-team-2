import grantData from "@/data/grants.json";
import { englishName } from "@/lib/english";
import { respond } from "@/lib/http";
import { matchGrants as keywordGrants } from "@/lib/grants";
import { checkReport, grantRow, keywordRow, sortRows, tenderRow, type MatrixRow } from "@/lib/matrix";
import { asSeller, matchGrants, matchProfile } from "@/lib/pipeline";
import { readMatchRequest } from "@/lib/requests";
import { overview } from "@/lib/standard-cards";
import type { Grant } from "@/lib/types";

export const maxDuration = 120;
const LIMIT = 5; // up to 2 shortlist calls + 2 x 5 checks = 12 model calls at most per request

/** Grants and tenders for one profile, as rows of one table. If the model fails, grants fall back to the keyword matcher. */
export function POST(req: Request) {
  return respond(req, async (body) => {
    const { profile, goal } = readMatchRequest(body);
    const today = new Date().toISOString().slice(0, 10);
    // The goal is what should be funded. Tenders are about what the company sells, so they never see it.
    const [g, t] = await Promise.allSettled([matchGrants(profile, goal, LIMIT), matchProfile(asSeller(profile), undefined, LIMIT)]);
    const rows: MatrixRow[] = [];
    if (g.status === "fulfilled") rows.push(...g.value.grants.map((m) => grantRow(m, profile, today)));
    else {
      console.error(g.reason);
      rows.push(...keywordGrants(goal?.purpose || profile.services.join(", "), grantData as Grant[], profile, { limit: LIMIT }).map((m) => keywordRow(m, profile, today)));
    }
    if (t.status === "fulfilled") rows.push(...t.value.matches.map((m) => tenderRow(m, profile, today)));
    else console.error(t.reason);
    const report = checkReport(g.status === "fulfilled" ? { ...g.value, rows: g.value.grants.length } : null, t.status === "fulfilled" ? { ...t.value, rows: t.value.matches.length } : null);
    const { checked, notes, partial } = report;
    return { rows: sortRows(rows).map((r) => ({ ...r, title: englishName(r) })), notes, partial, overview: overview(profile, goal, checked) };
  });
}
