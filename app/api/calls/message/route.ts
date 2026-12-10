import { answerAll } from "@/lib/calls";
import { respond } from "@/lib/http";

/** The office answers once, for everyone. */
export function POST(req: Request) {
  return respond(req, answerAll, { fresh: true, max: 30 });
}
