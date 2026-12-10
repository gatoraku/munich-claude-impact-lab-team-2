import { UserError } from "@/lib/claude";
import { respond } from "@/lib/http";
import { readPackRequest } from "@/lib/pack";
import { findPartners, type PartnersResponse } from "@/lib/partners";

export const maxDuration = 60;

export function POST(req: Request) {
  return respond(req, async (body): Promise<PartnersResponse> => {
    const { profile, goal, match } = readPackRequest(body);
    if (!("tender" in match)) throw new UserError("The partner finder works for tenders only.");
    return findPartners({ profile, goal, match });
  });
}
