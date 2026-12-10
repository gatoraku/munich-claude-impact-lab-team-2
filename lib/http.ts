import { UserError } from "./claude";

/** Simple per-visitor limit. It lives in memory, so each server instance counts on its own. */
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_HITS = 120; // everyone at the venue may share one address, and one demo run takes about ten; lib/claude.ts limits the cost

/** The two steps that cost the most per request. Enough for a whole room on one address. */
const MAX_FOR: Record<string, number> = { "/api/matrix": 40, "/api/profile": 40 };

const MAX_BYTES = 400_000; // 100,000 characters with room for umlauts

/** Vercel sets the first header itself. The second one can be made up by the caller, so it comes last. */
function visitor(req: Request): string {
  const from = (name: string) => req.headers.get(name)?.split(",")[0]?.trim();
  return from("x-vercel-forwarded-for") || from("x-forwarded-for") || "local";
}

export function limited(req: Request, max: number): boolean {
  const who = `${visitor(req)}${max === MAX_HITS ? "" : ` ${new URL(req.url).pathname}`}`;
  const now = Date.now();
  const recent = (hits.get(who) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(who, recent);
  return recent.length > max;
}

/** Stops reading as soon as the text is too long, so a huge upload can't fill the memory. Null means too long. */
export async function readBody(req: Request): Promise<string | null> {
  if (Number(req.headers.get("content-length")) > MAX_BYTES) return null;
  const reader = req.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  for (let bytes = 0; ;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    if ((bytes += value.byteLength) > MAX_BYTES) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
}

/**
 * The same request gives the same answer for half an hour, also while the first one is still running.
 * So the page can ask early, for example for the profile while the user still reads the first look.
 */
const answers = new Map<string, { until: number; answer: Promise<unknown> }>();
const ANSWER_MS = 30 * 60_000;
const MAX_ANSWERS = 100;

export function once(key: string, run: () => Promise<unknown>): Promise<unknown> {
  const known = answers.get(key);
  if (known && known.until > Date.now()) return known.answer;
  const answer = run();
  if (answers.size >= MAX_ANSWERS) answers.delete(answers.keys().next().value!);
  answers.set(key, { until: Date.now() + ANSWER_MS, answer });
  const forget = () => { if (answers.get(key)?.answer === answer) answers.delete(key); };
  // A failure may be retried. So may an answer that says it is incomplete: keeping it would repeat the gap for half an hour.
  answer.then((value) => { if ((value as { partial?: boolean } | null)?.partial) forget(); }, forget);
  return answer;
}

/** Runs a handler and turns every failure into {error}, without leaking internals. `fresh` skips the saved answers, for requests that change something or depend on who has joined. `max` is the number of requests per visitor in ten minutes. */
export async function respond(req: Request, handler: (body: unknown) => Promise<unknown>, { fresh = false, max = MAX_FOR[new URL(req.url).pathname] ?? MAX_HITS } = {}): Promise<Response> {
  if (limited(req, max)) return Response.json({ error: "Too many requests. Please wait a few minutes." }, { status: 429 });
  const raw = await readBody(req);
  if (raw === null || raw.length > 100_000) return Response.json({ error: "That is too much text." }, { status: 413 });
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
