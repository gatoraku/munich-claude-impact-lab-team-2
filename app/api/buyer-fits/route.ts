import { readBuyerRequest } from "@/lib/buyer";
import { findBestFits, type RegisteredCompany } from "@/lib/buyer-fits";
import { respond } from "@/lib/http";

export const maxDuration = 60;

/** Replace with the list from lib/registry.ts once it is merged. */
const listCompanies = async (): Promise<RegisteredCompany[]> => [];

/** Same body as /api/buyer-check. The page adds `at`, so a company that just joined is not hidden by an older answer. */
export function POST(req: Request) {
  return respond(req, async (body) => findBestFits(readBuyerRequest(body), { companies: await listCompanies() }));
}
