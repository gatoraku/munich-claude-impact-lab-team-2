import { z } from "zod";
import { UserError } from "@/lib/claude";
import { respond } from "@/lib/http";
import { buildProfile } from "@/lib/profile";

export const maxDuration = 120;

const Input = z.object({ companyName: z.string().trim().max(200).optional(), url: z.string().trim().max(500).optional(), text: z.string().trim().max(20_000).optional() });

export function POST(req: Request) {
  return respond(req, async (body) => {
    const input = Input.safeParse(body);
    if (!input.success || !(input.data.url || input.data.text)) throw new UserError("Please add the company website or a short description.");
    return buildProfile(input.data);
  });
}
