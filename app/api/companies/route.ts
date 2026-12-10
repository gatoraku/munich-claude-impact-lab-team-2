import { UserError } from "@/lib/claude";
import { respond } from "@/lib/http";
import { joinPlatform, leavePlatform, listCompanies } from "@/lib/registry";

export const dynamic = "force-dynamic";

/** Everyone who joined, newest first, then our examples. */
export async function GET() {
  return Response.json({ companies: await listCompanies() });
}

export function POST(req: Request) {
  // JOIN_CLOSED=1 stops new profiles, for example after the demo.
  return respond(req, async (body) => {
    if (process.env.JOIN_CLOSED) throw new UserError("New profiles are closed right now.");
    return joinPlatform(body);
  }, { fresh: true, max: 20 });
}

/** Needs the key that came back when the profile was published. */
export function DELETE(req: Request) {
  return respond(req, leavePlatform, { fresh: true });
}
