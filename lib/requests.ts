// What the browser may send to the matching endpoints.
import { z } from "zod";
import { UserError } from "./claude";
import { COUNTRY_CODES, isCovered, type Country } from "./countries";
import type { Profile, SearchGoal } from "./types";

const short = z.string().max(2_000);
const texts = z.array(short).max(60);
const ProfileInput: z.ZodType<Profile> = z.object({
  companyName: short, website: short.nullable(), summary: short, services: texts, technologies: texts,
  city: short.nullable(), country: short.nullable(), size: z.enum(["micro", "small", "medium", "large", "unknown"]),
  references: z.array(z.object({ client: short, description: short, publicSector: z.boolean() })).max(60),
  certifications: texts, languages: texts, openQuestions: texts,
  details: z.array(z.object({ topic: short, detail: short })).max(20).optional(),
});

const MAX_PROFILE_CHARS = 20_000;

const GoalInput = z.object({ purpose: z.string().trim().max(500), durationMonths: z.number().int().min(1).max(240).nullable() });

/** Which country's tenders and grants to look at. Germany when nothing is sent. */
export function readCountry(body: unknown): Country {
  const input = z.object({ country: z.enum(COUNTRY_CODES).default("DE") }).safeParse(body);
  if (!input.success) throw new UserError("We do not know this country.");
  if (!isCovered(input.data.country)) throw new UserError("We do not have data for this country yet.");
  return input.data.country;
}

export function readMatchRequest(body: unknown): { profile: Profile; goal?: SearchGoal } {
  const input = z.object({ profile: ProfileInput, goal: GoalInput.optional() }).safeParse(body);
  if (!input.success) throw new UserError("The company profile or search goal is incomplete.");
  if (JSON.stringify(input.data.profile).length > MAX_PROFILE_CHARS) throw new UserError("The company profile is too long. Please shorten it.");
  return input.data;
}
