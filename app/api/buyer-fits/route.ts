import { readBuyerRequest } from "@/lib/buyer";
import { findBestFits } from "@/lib/buyer-fits";
import { respond } from "@/lib/http";
import { listCompanies } from "@/lib/registry";

export const maxDuration = 60;

/** Same body as /api/buyer-check. Always fresh, so a company that just joined shows up. */
export function POST(req: Request) {
  return respond(req, async (body) => findBestFits(readBuyerRequest(body), { companies: await listCompanies() }), { fresh: true });
}
