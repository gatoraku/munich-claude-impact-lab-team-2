import { z } from "zod";
import { UserError } from "@/lib/claude";
import { respond } from "@/lib/http";
import { checkCompany, enrichProfile } from "@/lib/credibility";
import { buildProfile } from "@/lib/profile";

export const maxDuration = 120;

const Input = z.object({ companyName: z.string().trim().max(200).optional(), url: z.string().trim().max(500).optional(), text: z.string().trim().max(90_000).optional() });

export function POST(req: Request) {
  return respond(req, async (body) => {
    const input = Input.safeParse(body);
    if (!input.success || !(input.data.url || input.data.text)) throw new UserError("Please add the company website or a short description.");
    if ((input.data.text?.length ?? 0) > 20_000) throw new UserError("That description is too long. Please keep it under 20,000 characters.");
    const { companyName, url } = input.data;
    const check = (name: string, city?: string | null) => checkCompany({ name, website: url, city });
    // With a name the public check runs alongside Claude; without one it has to wait for the name Claude finds.
    const [profile, early] = await Promise.all([buildProfile(input.data), companyName ? check(companyName) : null]);
    return enrichProfile(profile, early ?? (await check(profile.companyName, profile.city)));
  });
}
