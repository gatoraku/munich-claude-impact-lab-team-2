import { listCalls, publishCall, removeCall } from "@/lib/calls";
import { UserError } from "@/lib/claude";
import { respond } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Every call, newest first, then our examples. Never who is interested. */
export async function GET() {
  return Response.json({ calls: await listCalls() });
}

export function POST(req: Request) {
  // JOIN_CLOSED=1 also stops new calls.
  return respond(req, async (body) => {
    if (process.env.JOIN_CLOSED) throw new UserError("New calls are closed right now.");
    return publishCall(body);
  }, { fresh: true, max: 30 });
}

/** Needs the code that came back when the call was published. */
export function DELETE(req: Request) {
  return respond(req, removeCall, { fresh: true });
}
