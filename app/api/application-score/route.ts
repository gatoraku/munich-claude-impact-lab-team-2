import examples from "@/data/score-examples.json";
import { findProgrammes, programmeById, readScoreRequest, scoreApplication } from "@/lib/application-score";
import { englishName } from "@/lib/english";
import { respond } from "@/lib/http";

export const maxDuration = 60;

/** Programmes to choose from (?q=digital, or ?id= for one), and saved results for the demo. */
export function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const known = programmeById(searchParams.get("id") ?? "");
  const programme = known && { id: known.notice.id, title: englishName(known.notice), org: known.notice.buyer, kind: known.kind };
  return Response.json({ programme, found: findProgrammes(searchParams.get("q") ?? ""), examples: searchParams.has("q") ? undefined : examples });
}

/** `fresh`: an application is private, so we don't keep it in memory. */
export function POST(req: Request) {
  return respond(req, async (body) => scoreApplication(readScoreRequest(body)), { fresh: true, max: 40 });
}
