import { respond } from "@/lib/http";
import { UserError } from "@/lib/claude";
import { toPreview } from "@/lib/preview";
import { fetchSiteBest } from "@/lib/reader";

export const maxDuration = 60;

/** The pages we read from a website, as short plain text, so the screen can show what is being read. No model call. */
export function POST(req: Request) {
  return respond(req, async (body) => {
    const url = typeof (body as { url?: unknown })?.url === "string" ? (body as { url: string }).url : "";
    if (!url || url.length > 300) throw new UserError("Please enter a website address.");
    return { pages: toPreview(await fetchSiteBest(url)) };
  });
}
