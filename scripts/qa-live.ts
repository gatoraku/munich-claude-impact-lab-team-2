export {}; // makes this file a module so top-level await type-checks
// Live QA: one company through /api/profile then /api/matrix, the same bodies the screens send.
// Usage: bun scripts/qa-live.ts <slug> <companyName> <url> "<purpose>"
// Writes docs/qa-live/<slug>.json. One company per run, no retries (each run costs model calls).
const [slug, companyName, url, purpose] = process.argv.slice(2);
if (!slug || !companyName || !url || !purpose) throw new Error("usage: bun scripts/qa-live.ts <slug> <companyName> <url> <purpose>");
const BASE = process.env.QA_BASE ?? "http://localhost:3200";

async function post(path: string, body: unknown) {
  const start = Date.now();
  try {
    const res = await fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(180_000) });
    const text = await res.text();
    let json: unknown = text;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, seconds: (Date.now() - start) / 1000, body: json };
  } catch (e) {
    return { status: 0, seconds: (Date.now() - start) / 1000, body: { error: String(e) } };
  }
}

const profileInput = { companyName, url };
const profile = await post("/api/profile", profileInput);
const goal = { purpose, durationMonths: null };
const matrix = profile.status === 200 ? await post("/api/matrix", { profile: profile.body, goal }) : null;
const out = { slug, ranAt: new Date().toISOString(), base: BASE, profileInput, goal, profile, matrix };
await Bun.write(`docs/qa-live/${slug}.json`, JSON.stringify(out, null, 2) + "\n");
const rows = (matrix?.body as { rows?: unknown[] } | undefined)?.rows?.length ?? 0;
console.log(`${slug}: profile ${profile.status} ${profile.seconds}s, matrix ${matrix?.status ?? "-"} ${matrix?.seconds ?? "-"}s, rows ${rows}`);
