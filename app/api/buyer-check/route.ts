import examples from "@/data/buyer-examples.json";
import { checkTenderForBuyer, findOpenTenders, readBuyerRequest } from "@/lib/buyer";
import { respond } from "@/lib/http";

export const maxDuration = 60;

/** Open tenders to try it on (/api/buyer-check?q=cloud), and saved results for the demo. */
export function GET(req: Request) {
  return Response.json({ examples, tenders: findOpenTenders(new URL(req.url).searchParams.get("q") ?? "software") });
}

export function POST(req: Request) {
  return respond(req, async (body) => checkTenderForBuyer(readBuyerRequest(body)));
}
