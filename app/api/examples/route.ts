import saved from "@/data/examples.json";
import type { SavedExample } from "@/lib/examples";

export function GET() {
  return Response.json({ examples: saved as unknown as SavedExample[] });
}
