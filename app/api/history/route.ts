import { z } from "zod";
import { UserError } from "@/lib/claude";
import { previousRounds } from "@/lib/history";
import { respond } from "@/lib/http";
import type { Tender } from "@/lib/types";

export const maxDuration = 30;

const text = z.string().max(20_000);
const Input = z.object({
  tender: z.object({
    id: text, title: text, titleEn: text.nullable(), buyer: text, buyerCity: text.nullable(), publishedAt: text, deadline: text, cpv: z.array(text).max(200),
    descriptions: z.array(text).max(200), selectionCriteria: z.array(text).max(200), awardCriteria: z.array(text).max(200),
    estimatedValueEur: z.number().nullable(), durationMonths: z.number().nullish(), url: text,
  }),
});

export function POST(req: Request) {
  return respond(req, async (body) => {
    const input = Input.safeParse(body);
    if (!input.success) throw new UserError("Please send one tender from the results.");
    return previousRounds(input.data.tender satisfies Tender);
  });
}
