import { UserError } from "./claude";

/** Simple per-visitor limit. It lives in memory, so each server instance counts on its own. */
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_HITS = 300; // everyone at the venue may share one address, and one demo run takes about ten; lib/claude.ts limits the cost

function limited(req: Request): boolean {
  const who = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const recent = (hits.get(who) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(who, recent);
  return recent.length > MAX_HITS;
}

/**
 * The same request gives the same answer for half an hour, also while the first one is still running.
 * So the page can ask early, for example for the profile while the user still reads the first look.
 */
const answers = new Map<string, { until: number; answer: Promise<unknown> }>();
const ANSWER_MS = 30 * 60_000;
const MAX_ANSWERS = 100;

function once(key: string, run: () => Promise<unknown>): Promise<unknown> {
  const known = answers.get(key);
  if (known && known.until > Date.now()) return known.answer;
  const answer = run();
  if (answers.size >= MAX_ANSWERS) answers.delete(answers.keys().next().value!);
  answers.set(key, { until: Date.now() + ANSWER_MS, answer });
  answer.catch(() => { if (answers.get(key)?.answer === answer) answers.delete(key); }); // a failure may be retried
  return answer;
}

/** Runs a handler and turns every failure into {error}, without leaking internals. `fresh` skips the saved answers, for requests that change something or depend on who has joined. */
export async function respond(req: Request, handler: (body: unknown) => Promise<unknown>, { fresh = false } = {}): Promise<Response> {
  if (limited(req)) return Response.json({ error: "Too many requests. Please wait a few minutes." }, { status: 429 });
  const raw = await req.text();
  if (raw.length > 100_000) return Response.json({ error: "That is too much text." }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return Response.json({ error: "The request was not valid JSON." }, { status: 400 }); }
  try {
    return Response.json(await (fresh ? handler(body) : once(`${new URL(req.url).pathname} ${raw}`, () => handler(body))));
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 422 });
    console.error(e);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
