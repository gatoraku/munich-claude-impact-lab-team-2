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
  details: z.array(z.object({ topic: short, detail: short })).max(20).optional(),
});

const GoalInput = z.object({ purpose: z.string().trim().max(500), durationMonths: z.number().int().min(1).max(240).nullable() });

export function POST(req: Request) {
  return respond(req, async (body) => {
    const input = z.object({ profile: ProfileInput, goal: GoalInput.optional() }).safeParse(body);
    if (!input.success) throw new UserError("The company profile or search goal is incomplete.");
    return matchProfile(input.data.profile, input.data.goal);
  });
}
