// Follows one company through the whole product, live: first look, profile, tenders, grants, earlier winners, partners,
// coach, application pack, joining the platform, and being found by a public office. Costs about 1 dollar.
// Start the app first, then: bun run test:company [address] [website] [company name] [what it looks for]
import type { Tender, TenderMatch } from "../lib/types";

const [base = "http://localhost:3000", website = "aware7.de", companyName = "AWARE7 GmbH", purpose = "penetration testing and IT security"] = process.argv.slice(2);
const goal = { purpose, durationMonths: 24 };
const STEP_LIMIT = 10, CHECK_LIMIT = 20; // seconds

let failed = 0;
const check = (ok: unknown, text: string, detail = "") => { if (!ok) failed++; console.log(`  ${ok ? "✓" : "✗"} ${text}${detail ? `: ${detail}` : ""}`); return Boolean(ok); };
const seconds = (since: number) => (performance.now() - since) / 1000;

async function call<T = any>(method: string, path: string, body?: unknown, limit = STEP_LIMIT): Promise<T> {
  const start = performance.now();
  const res = await fetch(base + path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(120_000) });
  const data = await res.json().catch(() => ({ error: `no readable answer, status ${res.status}` }));
  const took = seconds(start);
  console.log(`\n${method} ${path}, ${took.toFixed(1)} s`);
  if (!check(res.ok && !data.error, "answers", data.error)) throw new Error(`${path} failed, so the later steps make no sense.`);
  check(took <= limit, `is ready within ${limit} seconds`);
  return data;
}
const post = <T = any>(path: string, body: unknown, limit?: number) => call<T>("POST", path, body, limit);

const plain = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/** Does the official notice really say this? Checked here again, without the app's own code. */
const isIn = (quote: string, tender: Tender) => plain([tender.title, ...tender.descriptions, ...tender.selectionCriteria, ...tender.awardCriteria].join(" ")).includes(plain(quote));
const FORBIDDEN = /\b(in)?eligib\w*|\bguarantee\w*/i;
const honest = (name: string, ...parts: unknown[]) => { const found = JSON.stringify(parts).match(FORBIDDEN); check(!found, `${name} makes no promise`, found?.[0] ?? ""); };
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

let joined: { id: string; key: string } | null = null;
try {
  console.log(`Company: ${companyName}, ${website}. Looking for: ${purpose}. App: ${base}`);
  const start = performance.now();

  // 1. The search
  const [first, profile] = await Promise.all([
    post("/api/first-look", { companyName, website, city: null, ...goal }),
    post("/api/profile", { companyName, url: website }),
  ]);
  check(first.company?.facts?.length, "shows public facts", `${first.company?.facts?.length ?? 0}`);
  check(first.company?.facts?.every((f: any) => f.source), "names a source for every fact");
  check(profile.services?.length, "reads what the company does", profile.services?.slice(0, 3).join(", "));

  const [{ matches }, { grants }] = await Promise.all([post<{ matches: TenderMatch[] }>("/api/match", { profile, goal }), post("/api/grants", { profile, goal })]);
  check(seconds(start) <= CHECK_LIMIT, `whole search is ready within ${CHECK_LIMIT} seconds`, `${seconds(start).toFixed(1)} s`);
  check(matches.length, "finds tenders", matches.map((m) => `${m.tender.title.slice(0, 50)} (${m.fit})`).join(" | "));
  check(matches.every((m) => m.tender.deadline >= today), "shows open tenders only");
  check(matches.every((m) => /^https:\/\//.test(m.tender.url)), "links every tender to its official page");
  const quotes = matches.flatMap((m) => m.marks.map((mark) => ({ quote: mark.quote, tender: m.tender })));
  const wrong = quotes.filter((q) => !isIn(q.quote, q.tender));
  check(quotes.length && !wrong.length, "quotes are word for word in the notices", wrong[0]?.quote ?? `${quotes.length} checked`);
  check(grants.length, "finds grants", grants.map((g: any) => g.grant.title.slice(0, 50)).join(" | "));
  honest("the result", matches.map((m) => [m.summary, m.tips, m.marks.map((x) => [x.requirement, x.evidence])]), grants.map((g: any) => [g.summary, g.tips, g.marks.map((x: any) => [x.requirement, x.evidence])]));

  // 2. One tender, with one requirement answered "No"
  const match = matches.find((m) => m.marks.some((x) => x.status !== "met")) ?? matches[0]!;
  const open = match.marks.findIndex((x) => x.status !== "met");
  const answered = { ...match, marks: match.marks.map((x, i) => (i === open ? { ...x, status: "missing" as const } : x)) };
  console.log(`\nChosen tender: ${match.tender.title}\nAnswered "No": ${match.marks[open]?.requirement ?? "nothing is open"}`);

  const [history, partners, coach, pack] = await Promise.all([
    post("/api/history", { tender: match.tender }),
    post("/api/partners", { profile, goal, match: answered }),
    post("/api/coach", { profile, goal, match: answered }, 15),
    post("/api/pack", { profile, goal, match: answered }, 2),
  ]);
  check(history.note, "explains the earlier winners", `${history.rounds.length} earlier rounds`);
  check(partners.note, "explains the partners", partners.partners.map((p: any) => p.name).join(", ") || "none found for this point");
  check(partners.partners.every((p: any) => p.proof.length && p.proof.every((x: any) => /^https:\/\//.test(x.url))), "links a public record for every partner");
  check(!partners.partners.some((p: any) => plain(p.name).includes(plain(companyName))), "never suggests the company itself");
  check(coach.improvements.length, "coach suggests next steps", coach.improvements[0]?.action);
  check(pack.markdown.includes(match.tender.title) && pack.markdown.includes(match.tender.url), "pack names the tender and its link", pack.filename);
  honest("the advice", coach, partners.gaps, partners.partners.map((p: any) => p.mayHelpWith));

  // 3. The company joins, and a public office finds it
  const entry = {
    name: `${companyName} (Test)`, website, city: profile.city ?? "", size: profile.size === "unknown" ? "small" : profile.size, services: profile.services.slice(0, 10),
    about: String(profile.summary ?? profile.services.join(", ")).slice(0, 400), interests: purpose, references: [], certificates: (profile.certifications ?? []).slice(0, 8), openToPartners: true,
  };
  const refused = await fetch(`${base}/api/companies`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...entry, mayPublish: false }) });
  console.log("\nJoining"); check(!refused.ok, "publishes nothing without consent");
  const { company, key } = await post("/api/companies", { ...entry, mayPublish: true }, 2);
  joined = { id: company.id, key };
  const { companies } = await call("GET", "/api/companies", undefined, 2);
  check(companies[0]?.id === company.id, "lists the new company first");
  check(!JSON.stringify(companies).includes(key), "keeps the removal key private");

  const fits = await post("/api/buyer-fits", { title: match.tender.title, text: [...match.tender.descriptions, ...match.tender.selectionCriteria].join("\n").slice(0, 30_000) });
  check(!fits.problem, "compares the companies that joined", fits.problem ?? "");
  const place = fits.joined.findIndex((c: any) => c.id === company.id);
  check(place >= 0, "the public office finds the new company", place >= 0 ? `place ${place + 1} of ${fits.joined.length}, ${fits.joined[place].level}` : fits.joined.map((c: any) => c.name).join(", "));
} catch (error) {
  check(false, (error as Error).message);
} finally {
  if (joined) {
    await call("DELETE", "/api/companies", joined, 2).catch(() => {});
    const { companies } = await fetch(`${base}/api/companies`).then((r) => r.json());
    check(!companies.some((c: any) => c.id === joined!.id), "the test profile is gone again");
  }
}
console.log(failed ? `\n${failed} checks failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
