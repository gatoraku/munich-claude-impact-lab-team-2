import { respond } from "@/lib/http";
import { joinPlatform, leavePlatform, listCompanies } from "@/lib/registry";

export const dynamic = "force-dynamic";

/** Everyone who joined, newest first, then our examples. */
export async function GET() {
  return Response.json({ companies: await listCompanies() });
}

export function POST(req: Request) {
  return respond(req, joinPlatform, { fresh: true });
}

/** Needs the key that came back when the profile was published. */
export function DELETE(req: Request) {
  return respond(req, leavePlatform, { fresh: true });
}
