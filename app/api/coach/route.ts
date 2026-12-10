import { coach, readCoachRequest, type CoachResponse } from "@/lib/coach";
import { respond } from "@/lib/http";

export const maxDuration = 60;

export function POST(req: Request) {
  return respond(req, (body): Promise<CoachResponse> => coach(readCoachRequest(body)));
}
