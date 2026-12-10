import { respond } from "@/lib/http";
import { UserError } from "@/lib/claude";
import { fetchScreenshot } from "@/lib/reader";

export const maxDuration = 60;

/** One real picture of the home page, as a self-contained data URL, so the scanner can show the page it is reading. No model call. */
export function POST(req: Request) {
  return respond(req, async (body) => {
    const url = typeof (body as { url?: unknown })?.url === "string" ? (body as { url: string }).url : "";
    if (!url || url.length > 300) throw new UserError("Please enter a website address.");
    return await fetchScreenshot(url);
  });
}
