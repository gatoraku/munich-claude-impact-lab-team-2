import { respond } from "@/lib/http";
import { matchProfile } from "@/lib/pipeline";
import { readCountry, readMatchRequest } from "@/lib/requests";

export const maxDuration = 120;

export function POST(req: Request) {
  return respond(req, async (body) => {
    const { profile, goal } = readMatchRequest(body);
    return matchProfile(profile, goal, undefined, { country: readCountry(body) });
  });
}
