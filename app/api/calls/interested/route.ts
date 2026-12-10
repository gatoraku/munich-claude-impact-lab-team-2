import { interestedIn } from "@/lib/calls";
import { respond } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Only for the office: needs the call's code. A POST, so the code is never part of an address. The page looks every 3 seconds, which is 200 times in ten minutes, so this needs its own higher limit. */
export function POST(req: Request) {
  return respond(req, interestedIn, { fresh: true, max: 2000 });
}
