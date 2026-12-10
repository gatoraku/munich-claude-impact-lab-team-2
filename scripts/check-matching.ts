// Runs three real companies through the whole path (website -> profile -> tenders and grants) with real Claude calls,
// and reports whether matching is good and fast enough. Run in the project folder: bun scripts/check-matching.ts
import { join } from "node:path";
import { getClient, MODEL } from "../lib/claude";
import { grantAsTender } from "../lib/grants";
import { verifyQuotes } from "../lib/match";
import { matchGrants, matchProfile } from "../lib/pipeline";
import { buildProfile } from "../lib/profile";
import { readMatchRequest } from "../lib/requests";
import { scoreMatch } from "../lib/score";
import type { GrantMatch, Profile, RequirementMark, Tender, TenderMatch } from "../lib/types";

const COMPANIES = [
  { companyName: "AWARE7 GmbH", url: "aware7.com", purpose: "penetration testing" },
  { companyName: "Hallo Welt! GmbH", url: "hallowelt.com", purpose: "wiki and knowledge management software" },
  { companyName: "DataKustik GmbH", url: "datakustik.com", purpose: "noise mapping software" },
];
const MAX_SECONDS = 60;
const MAX_MARKS = 5; // lib/match.ts looks at no more than this many
/** USD per million tokens, from platform.claude.com/docs/en/about-claude/pricing on 10 December 2026. Fast mode costs double. */
const PRICES: Record<string, { input: number; cacheWrite: number; cacheRead: number; output: number }> = {
  "claude-opus-5-5": { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 },
};

// ---------- Record every Claude call ----------

type CallKind = "profile" | "tender shortlist" | "tender check" | "grant shortlist" | "grant check" | "other";
interface Call {
  kind: CallKind;
  user: string;
  start: number;
  ms: number;
  maxTokens: number;
  stop?: string;
  error?: string;
  tokens?: { input: number; cacheWrite: number; cacheRead: number; output: number };
  cost: number | null;
  answer?: { summary?: string; marks?: RequirementMark[] };
}
let calls: Call[] = [];

function kindOf(system: string): CallKind {
  if (system.startsWith("You draft a company's profile")) return "profile";
  if (system.startsWith("You match IT companies")) return "tender shortlist";
  if (system.startsWith("You match companies to public funding")) return "grant shortlist";
  if (system.startsWith("You check whether")) return system.includes("This notice is a funding programme") ? "grant check" : "tender check";
  return "other";
}

const textOf = (content: unknown) => (typeof content === "string" ? content : ((content ?? []) as { text?: string }[]).map((b) => b.text ?? "").join(""));

/** One safe line. The SDK does not put the key in its errors; the pattern is a second lock. */
const explain = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).replace(/sk-ant-[\w-]+/g, "[key]").replace(/\s+/g, " ").slice(0, 250);

/** The app's own client is shared, and `parse` goes through `create`, so this sees usage even when parsing fails. */
function recordCalls() {
  const messages = getClient().messages as unknown as { create: (params: any, options?: any) => Promise<any> };
  const create = messages.create.bind(messages);
  messages.create = (params, options) => {
    const call: Call = { kind: kindOf(textOf(params.system)), user: textOf(params.messages[0]?.content), start: performance.now(), ms: 0, maxTokens: params.max_tokens, cost: null };
    calls.push(call);
    const reply = create(params, options);
    reply.then(
      (message) => {
        const u = message.usage;
        const t = { input: u.input_tokens, cacheWrite: u.cache_creation_input_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0, output: u.output_tokens };
        const p = PRICES[params.model];
        call.ms = performance.now() - call.start;
        call.tokens = t;
        call.stop = message.stop_reason + (message.stop_details?.category ? ` (${message.stop_details.category})` : "");
        if (p) call.cost = ((t.input * p.input + t.cacheWrite * p.cacheWrite + t.cacheRead * p.cacheRead + t.output * p.output) / 1e6) * (u.speed === "fast" ? 2 : 1);
        try { call.answer = JSON.parse(textOf(message.content)); } catch { call.error = "the answer was not complete JSON"; }
      },
      (e) => { call.ms = performance.now() - call.start; call.error = explain(e); },
    );
    return reply;
  };
}

// ---------- Report ----------

const sec = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const num = (n: number) => n.toLocaleString("en-US");
const short = (text: string, max: number) => { const line = text.replace(/\s+/g, " ").trim(); return line.length > max ? `${line.slice(0, max - 1)}…` : line; };
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
let failures = 0;
function verdict(ok: boolean, what: string, detail: string) {
  if (!ok) failures++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${what}: ${detail}`);
}

interface Shown { title: string; notice: Tender; result: TenderMatch | GrantMatch; kind: CallKind }

function printUsage() {
  if (!calls.length) return console.log("  Tokens: not captured (no Claude call went through the shared client)");
  for (const kind of [...new Set(calls.map((c) => c.kind))]) {
    const group = calls.filter((c) => c.kind === kind);
    const t = (key: keyof NonNullable<Call["tokens"]>) => num(sum(group.map((c) => c.tokens?.[key] ?? 0)));
    console.log(`  ${kind.padEnd(17)} ${group.length}x  slowest ${sec(Math.max(...group.map((c) => c.ms))).padStart(6)}  in ${t("input")}, cache write ${t("cacheWrite")}, cache read ${t("cacheRead")}, out ${t("output")}`);
  }
  const unknown = calls.some((c) => c.tokens && c.cost === null);
  console.log(`  Estimated cost: ${unknown ? `unknown, no price for ${MODEL}` : `$${sum(calls.map((c) => c.cost ?? 0)).toFixed(2)}`}`);
  for (const c of calls) {
    if (c.error) console.log(`  ! ${c.kind} failed after ${sec(c.ms)}: ${c.error}${c.stop ? `, stop reason ${c.stop}` : ""}`);
    else if (c.stop !== "end_turn") console.log(`  ! ${c.kind} stopped early: ${c.stop}`);
    if (c.tokens && c.tokens.output > c.maxTokens / 2) console.log(`  ! ${c.kind} used ${num(c.tokens.output)} of ${num(c.maxTokens)} allowed output tokens`);
  }
}

/** The recorded answer behind a result, found by the notice it was asked about. */
const callFor = ({ notice, result, kind }: Shown) =>
  calls.find((c) => c.kind === kind && c.user.includes(`Title: ${notice.title}\nBuyer: ${notice.buyer}\n`) && result.summary.startsWith(c.answer?.summary?.trim() ?? "\0"));

/** Prints one tender or grant and returns how its quotes did. */
function printResult(shown: Shown) {
  const { title, notice, result } = shown;
  const count = (status: RequirementMark["status"]) => result.marks.filter((m) => m.status === status).length;
  const raw = callFor(shown)?.answer;
  const rawMarks = (raw?.marks ?? []).slice(0, MAX_MARKS);
  const rejected = rawMarks.filter((m) => !verifyQuotes([m], notice).length);
  console.log(`    ${String(result.score ?? "none").padStart(4)}  met ${count("met")}, missing ${count("missing")}, ask ${count("ask")}, rejected ${raw ? rejected.length : "?"}  ${short(title, 80)}`);
  console.log(`          ${short(result.summary, 160) || "(no summary)"}`);
  for (const m of rejected) console.log(`          rejected quote (${m.mandatory ? "mandatory" : "optional"}, ${m.status}): "${short(m.quote, 90)}"`);
  if (rejected.some((m) => m.mandatory && m.status === "missing"))
    console.log(`          ! SCORE TOO HIGH? A mandatory missing requirement was dropped. With it the score would be ${scoreMatch(rawMarks)}, not ${result.score}.`);
  const sources = [...notice.selectionCriteria, ...notice.descriptions];
  return {
    matched: Boolean(raw),
    rejected: rejected.length,
    quotes: result.marks.length,
    notFound: result.marks.filter((m) => !m.quote.trim() || !sources.some((s) => s.includes(m.quote))).length,
    // checkTender adds its own note to some summaries, which would hide an empty one.
    emptySummary: !result.summary.trim() || raw?.summary?.trim() === "",
  };
}

async function timed<T>(work: () => Promise<T>): Promise<{ ms: number; value?: T; error?: string }> {
  const start = performance.now();
  try { return { value: await work(), ms: performance.now() - start }; } catch (e) { return { error: explain(e), ms: performance.now() - start }; }
}

async function checkCompany({ companyName, url, purpose }: (typeof COMPANIES)[number]) {
  calls = [];
  console.log(`\n=== ${companyName} (${url}), looking for: ${purpose} ===`);
  // The pipeline logs failed checks with whole error objects. One line each is enough here.
  const { error, warn } = console;
  const notes: string[] = [];
  console.error = console.warn = (...args: unknown[]) => { notes.push(args.map(explain).join(" ")); };

  const start = performance.now();
  const profile = await timed(() => buildProfile({ companyName, url }));
  let tenders: Awaited<ReturnType<typeof timed<TenderMatch[]>>> = { ms: 0, error: "not run, there is no profile" };
  let grants: Awaited<ReturnType<typeof timed<GrantMatch[]>>> = { ms: 0, error: "not run, there is no profile" };
  if (profile.value) {
    // Same input check and same parallel calls as the two routes and the screen.
    const input = await timed(async () => readMatchRequest({ profile: profile.value, goal: { purpose, durationMonths: null } }));
    if (input.value) {
      const { profile: p, goal } = input.value;
      [tenders, grants] = await Promise.all([timed(async () => (await matchProfile(p, goal)).matches), timed(async () => (await matchGrants(p, goal)).grants)]);
    } else tenders.error = grants.error = input.error;
  }
  const total = performance.now() - start;
  Object.assign(console, { error, warn });

  const claudeProfile = sum(calls.filter((c) => c.kind === "profile").map((c) => c.ms));
  console.log(`  Time: profile ${sec(profile.ms)} (website ${sec(profile.ms - claudeProfile)}, Claude ${sec(claudeProfile)}), then tenders ${sec(tenders.ms)} and grants ${sec(grants.ms)} side by side. Total ${sec(total)}`);
  printUsage();
  for (const [name, step] of Object.entries({ profile, tenders, grants })) if (step.error) console.log(`  ! ${name} failed: ${step.error}`);
  for (const note of new Set(notes)) console.log(`  ! logged: ${note}`);

  if (profile.value) printProfile(profile.value);
  const tenderList: Shown[] = (tenders.value ?? []).map((m) => ({ title: m.tender.title, notice: m.tender, result: m, kind: "tender check" }));
  const grantList: Shown[] = (grants.value ?? []).map((m) => ({ title: m.grant.title + (m.warning ? " [paused]" : ""), notice: grantAsTender(m.grant), result: m, kind: "grant check" }));
  console.log(`  Tenders: ${tenderList.length} (score first)`);
  const checks = tenderList.map(printResult);
  console.log(`  Grants: ${grantList.length}`);
  checks.push(...grantList.map(printResult));

  const of = (key: "rejected" | "quotes" | "notFound") => sum(checks.map((c) => c[key]));
  const unmatched = checks.filter((c) => !c.matched).length;
  const empty = (profile.value?.summary.trim() ? 0 : 1) + checks.filter((c) => c.emptySummary).length;
  verdict(total < MAX_SECONDS * 1000 && !profile.error && !tenders.error && !grants.error, `under ${MAX_SECONDS} seconds`, `${sec(total)}${profile.error || tenders.error || grants.error ? ", but a step failed" : ""}`);
  verdict(tenderList.length > 0 && grantList.length > 0, "at least one tender and one grant", `${tenderList.length} tenders, ${grantList.length} grants`);
  verdict(of("quotes") > 0 && !of("notFound") && !of("rejected") && !unmatched, "every quote found in its source",
    `${of("quotes")} shown, ${of("notFound")} of them not found, ${of("rejected")} more rejected by the code check${unmatched ? `, ${unmatched} answers could not be compared` : ""}`);
  verdict(!empty && checks.length > 0, "no empty summary", checks.length ? `${empty} empty of ${checks.length + 1}` : "no results to look at");
  return { cost: sum(calls.map((c) => c.cost ?? 0)), badKey: calls.some((c) => /^AuthenticationError|^PermissionDeniedError|\b401\b/.test(c.error ?? "")) };
}

function printProfile(p: Profile) {
  console.log(`  Profile: ${short(p.summary, 160) || "(no summary)"}`);
  console.log(`           ${p.city ?? "city unknown"}, size ${p.size}, ${p.services.length} services, ${p.references.length} references, certificates: ${p.certifications.join(", ") || "none"}`);
}

/** Returns the exit code: 0 when everything passed. */
export async function main(): Promise<number> {
  const envFile = join(import.meta.dir, "..", ".env");
  if (!process.env.ANTHROPIC_API_KEY?.trim()) {
    console.error(`No Claude API key found. Add it after ANTHROPIC_API_KEY= in ${envFile}, then run this again from the project folder.`);
    return 1;
  }
  failures = 0;
  recordCalls();
  console.log(`Checking ${COMPANIES.length} companies with ${MODEL}. Each makes about 13 Claude calls.`);
  let cost = 0;
  for (const company of COMPANIES) {
    const result = await checkCompany(company);
    cost += result.cost;
    if (result.badKey) {
      console.error(`\nClaude did not accept the API key. Check ANTHROPIC_API_KEY in ${envFile}.`);
      return 1;
    }
  }
  console.log(`\n${failures ? `FAIL: ${failures} of ${COMPANIES.length * 4} checks failed` : "PASS: all checks passed"}. Estimated cost $${cost.toFixed(2)}.`);
  return failures ? 1 : 0;
}

if (import.meta.main) process.exit(await main());
