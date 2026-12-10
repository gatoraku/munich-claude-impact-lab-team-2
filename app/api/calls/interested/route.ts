import { interestedIn } from "@/lib/calls";
import { respond } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Only for the office: needs the call's code. A POST, so the code is never part of an address. */
export function POST(req: Request) {
  return respond(req, interestedIn, { fresh: true });
}
