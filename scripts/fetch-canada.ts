// Downloads open Canadian tenders and recent awards from CanadaBuys into data/. Run: bun scripts/fetch-canada.ts
// Open data without a key. Licence: Open Government Licence – Canada; show CANADA_CREDIT from lib/north-america.ts with the data.
// We found no official open list of Canadian grants with current deadlines, so there is no grants file.
import { writeFile } from "node:fs/promises";
import { assertNoContacts, onceEach, parseCanadaAward, parseCanadaTender, readCsv, type Row } from "../lib/north-america";

const BASE = "https://canadabuys.canada.ca/opendata/pub";
const EARLIEST = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
/** Canada's financial year starts in April, and there is one award file per year. */
const now = new Date(), year = now.getUTCFullYear() - (now.getUTCMonth() < 3 ? 1 : 0);

async function rows<T>(file: string, parse: (r: Row) => T | null): Promise<T[]> {
  const res = await fetch(`${BASE}/${file}`, { headers: { "User-Agent": "Mozilla/5.0 (compatible; public-tender-data-script/1.0)" }, signal: AbortSignal.timeout(180_000) });
  if (!res.ok) throw new Error(`${file}: status ${res.status}`);
  const out: T[] = [];
  for await (const r of readCsv([await res.text()])) { const x = parse(r); if (x) out.push(x); }
  return out;
}

const newest = (a: { publishedAt: string }, b: { publishedAt: string }) => b.publishedAt.localeCompare(a.publishedAt);
async function save(name: string, items: { id: string; url: string }[]) {
  if (!items.length) throw new Error(`${name} would be empty, so the old file is kept.`);
  assertNoContacts(items);
  const json = `[${items.map((x) => JSON.stringify(x)).join(",\n")}]\n`;
  await writeFile(new URL(`../data/${name}`, import.meta.url), json);
  console.log(`${name}: ${items.length}, ${(Buffer.byteLength(json) / 1e6).toFixed(2)} MB`);
}

const tenders = await rows("openTenderNotice-ouvertAvisAppelOffres.csv", (r) => parseCanadaTender(r, EARLIEST));
await save("tenders-ca.json", onceEach(tenders.sort(newest)).slice(0, 1000));
const awards = await rows(`${year}-${year + 1}-awardNotice-avisAttribution.csv`, parseCanadaAward);
await save("awards-ca.json", onceEach(awards.sort(newest)).slice(0, 1500));
