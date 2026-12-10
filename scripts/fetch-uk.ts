// Downloads open UK tenders and recent awards from Find a Tender and Contracts Finder into data/. Run: bun scripts/fetch-uk.ts
// Both are free and need no key. Licence: Open Government Licence v3.0; show UK_CREDIT from lib/uk.ts with the data.
// Contact persons, emails and phone numbers are removed before anything is written.
import { writeFile } from "node:fs/promises";
import { isDigital, oncePerContract, parseUkAward, parseUkTender, type UkSource } from "../lib/uk";
import type { Award, Tender } from "../lib/types";

const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/London" });
const ago = (days: number) => new Date(Date.parse(today) - days * 86_400_000).toISOString().slice(0, 10);
const SINCE = ago(Number(process.env.UK_DAYS ?? 60));
const MAX_BYTES = 7.5 * 1024 * 1024;
const PAUSE_MS = 1500; // between requests, per site
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const SITES: Record<UkSource, { url: string; from: string }> = {
  fts: { url: "https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages", from: "updatedFrom" },
  cf: { url: "https://www.contractsfinder.service.gov.uk/Published/Notices/OCDS/Search", from: "publishedFrom" },
};

async function page(url: string): Promise<Record<string, any>> {
  let problem = "";
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await wait(3000 * 2 ** attempt);
    try {
      const res = await fetch(url, { headers: { "User-Agent": "public-tender-data-script/1.0", Accept: "application/json" }, signal: AbortSignal.timeout(60_000) });
      const raw = await res.text();
      problem = `status ${res.status}`;
      if (res.ok) return JSON.parse(raw);
      // Both sites answer 403 for "too many requests" and ask for a break of five minutes.
      if (res.status === 403 || res.status === 429) { console.log("Asked to slow down, waiting five minutes."); await wait(305_000); }
    } catch (error) { problem = String(error); }
  }
  throw new Error(`${url.split("?")[0]}: ${problem}`);
}

async function releases(source: UkSource, stage?: "tender" | "award"): Promise<Record<string, any>[]> {
  const { url, from } = SITES[source], out: Record<string, any>[] = [];
  let next: string | undefined = `${url}?${stage ? `stages=${stage}&` : ""}limit=100&${from}=${SINCE}T00:00:00`;
  for (let n = 0; next && n < 400; n++) {
    const body: Record<string, any> = await page(next);
    out.push(...(body.releases ?? []));
    const link: string | undefined = body.links?.next;
    // Only ever follow links on the same site.
    next = body.releases?.length && link && new URL(link).origin === new URL(url).origin ? link : undefined;
    if (n % 10 === 9) console.log(`  ${source} ${stage ?? "all"}: ${out.length} so far, back to ${out.at(-1)?.date?.slice(0, 10)}`);
    if (next) await wait(PAUSE_MS);
  }
  console.log(`${source} ${stage ?? "all"}: ${out.length} notices since ${SINCE}`);
  return out;
}

/** Newest first, so that the corrected version of a notice wins. */
const newest = <T extends { publishedAt: string }>(a: T[]) => a.sort((x, y) => y.publishedAt.localeCompare(x.publishedAt));
const latestPerProcess = (rs: Record<string, any>[]) =>
  [...new Map([...rs].sort((a, b) => String(a.date).localeCompare(String(b.date))).map((r) => [r.ocid ?? r.id, r])).values()];

// Find a Tender is read without a stage filter: with one, it silently leaves out all notices under the Procurement Act 2023.
const [fts, [cfTenders, cfAwards]] = await Promise.all([
  releases("fts"),
  (async () => [await releases("cf", "tender"), await releases("cf", "award")] as const)(),
]);
const ftsAwards = fts.filter((r) => [r.tag].flat().some((t) => /^award/.test(t)));

const tenders = (rs: Record<string, any>[], s: UkSource) => newest(latestPerProcess(rs).map((r) => parseUkTender(r, s, today)).filter((t): t is Tender => !!t));
const all = oncePerContract([...tenders(fts, "fts"), ...tenders(cfTenders, "cf")]);
const digital = newest(all.filter((t) => isDigital(t.cpv))), others = newest(all.filter((t) => !isDigital(t.cpv)));
const kept = [...digital];
let bytes = Buffer.byteLength(JSON.stringify(digital, null, 1));
for (const t of others) if ((bytes += Buffer.byteLength(JSON.stringify(t, null, 1)) + 2) < MAX_BYTES) kept.push(t);

const awards = (rs: Record<string, any>[], s: UkSource) => newest(latestPerProcess(rs).map((r) => parseUkAward(r, s)).filter((a): a is Award => !!a && isDigital(a.cpv)));
const won = oncePerContract([...awards(ftsAwards, "fts"), ...awards(cfAwards, "cf")]);

await writeFile("data/tenders-uk.json", JSON.stringify(kept, null, 1));
await writeFile("data/awards-uk.json", JSON.stringify(won));
console.log(`${kept.length} open UK tenders, ${digital.length} of them IT and digital (${others.length - (kept.length - digital.length)} left out for size); ${won.length} IT awards with winners since ${SINCE}`);
