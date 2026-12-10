import { myInterests } from "@/lib/calls";
import { respond } from "@/lib/http";

export const dynamic = "force-dynamic";

/** The calls this company is interested in. */
export function POST(req: Request) {
  return respond(req, myInterests, { fresh: true });
}
