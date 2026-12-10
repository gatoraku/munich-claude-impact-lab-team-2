import { respond } from "@/lib/http";
import { answerAsk, readAskRequest } from "@/lib/ask";

export const maxDuration = 60;

/** Ask Max about the results on the page. Fresh (never cached) and more tightly limited than the match calls. */
export function POST(req: Request) {
  return respond(req, async (body) => answerAsk(readAskRequest(body)), { fresh: true, max: 60 });
}
