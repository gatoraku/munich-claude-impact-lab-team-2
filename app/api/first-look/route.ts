import { z } from "zod";
import { UserError } from "@/lib/claude";
import { firstLook } from "@/lib/first-look";
import { respond } from "@/lib/http";
import { readCountry } from "@/lib/requests";

export const maxDuration = 60;

const Input = z.object({
  companyName: z.string().trim().min(2).max(200),
  purpose: z.string().trim().min(3).max(500),
  durationMonths: z.number().int().min(1).max(240).nullable(),
  website: z.string().trim().max(300).nullish(),
  city: z.string().trim().max(100).nullish(),
  vatId: z.string().trim().max(20).nullish(),
});

export function POST(req: Request) {
  return respond(req, async (body) => {
    const input = Input.safeParse(body);
    if (!input.success) throw new UserError("Please enter the company name and what you are looking for.");
    return firstLook(input.data, { country: readCountry(body) });
  });
}
