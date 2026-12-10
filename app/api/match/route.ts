import { z } from "zod";
import { UserError } from "@/lib/claude";
import { respond } from "@/lib/http";
import { matchProfile } from "@/lib/pipeline";
import type { Profile } from "@/lib/types";

export const maxDuration = 120;

const short = z.string().max(2_000);
const texts = z.array(short).max(60);
const ProfileInput: z.ZodType<Profile> = z.object({
  companyName: short, website: short.nullable(), summary: short, services: texts, technologies: texts,
  city: short.nullable(), country: short.nullable(), size: z.enum(["micro", "small", "medium", "large", "unknown"]),
  references: z.array(z.object({ client: short, description: short, publicSector: z.boolean() })).max(60),
  certifications: texts, languages: texts, openQuestions: texts,
});

export function POST(req: Request) {
  return respond(req, async (body) => {
    const input = z.object({ profile: ProfileInput }).safeParse(body);
    if (!input.success) throw new UserError("The company profile is incomplete.");
    return matchProfile(input.data.profile);
  });
}
