import { UserError } from "./claude";

/** Simple per-visitor limit. It lives in memory, so each server instance counts on its own. */
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_HITS = 20;

function limited(req: Request): boolean {
  const who = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const recent = (hits.get(who) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(who, recent);
  return recent.length > MAX_HITS;
}

/** Runs a handler and turns every failure into {error}, without leaking internals. */
export async function respond(req: Request, handler: (body: unknown) => Promise<unknown>): Promise<Response> {
  if (limited(req)) return Response.json({ error: "Too many requests. Please wait a few minutes." }, { status: 429 });
  const raw = await req.text();
  if (raw.length > 100_000) return Response.json({ error: "That is too much text." }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return Response.json({ error: "The request was not valid JSON." }, { status: 400 }); }
  try {
    return Response.json(await handler(body));
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 422 });
    console.error(e);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
