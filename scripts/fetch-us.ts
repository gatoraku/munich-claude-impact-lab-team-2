// Downloads open US tenders (SAM.gov), recent awards (USAspending.gov) and open grants (Grants.gov) into data/. Run: bun scripts/fetch-us.ts
// All three work without a key and are in the public domain. Add "tenders", "awards" or "grants" to run one part only.
// The SAM.gov file has about 230 MB. It is read as a stream and never stored.
import { writeFile } from "node:fs/promises";
import { assertNoContacts, onceEach, parseUsAward, parseUsGrant, parseUsTender, pscName, readCsv, spread, type NationalGrant } from "../lib/north-america";
import type { Award, Tender } from "../lib/types";

const SAM = "https://sam.gov/api/prod/fileextractservices/v1/api/download/Contract%20Opportunities/datagov/ContractOpportunitiesFullCSV.csv?privacy=Public";
const SPENDING = "https://api.usaspending.gov/api/v2/search/spending_by_award/";
const GRANTS = "https://api.grants.gov/v1/api";
const dayFromNow = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const EARLIEST = dayFromNow(3);
const only = process.argv[2];

const newest = (a: { publishedAt: string }, b: { publishedAt: string }) => b.publishedAt.localeCompare(a.publishedAt);
async function save(name: string, items: { id: string; url: string }[]) {
  if (!items.length) throw new Error(`${name} would be empty, so the old file is kept.`);
  assertNoContacts(items);
  const json = `[${items.map((x) => JSON.stringify(x)).join(",\n")}]\n`;
  await writeFile(new URL(`../data/${name}`, import.meta.url), json);
  console.log(`${name}: ${items.length}, ${(Buffer.byteLength(json) / 1e6).toFixed(2)} MB`);
}

async function post(url: string, body: unknown): Promise<any> {
  let problem = "";
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1500 * 2 ** attempt));
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
      problem = `status ${res.status}`;
      if (res.ok) return await res.json();
    } catch (error) { problem = String(error); }
  }
  throw new Error(`${url}: ${problem}`);
}

/** Runs a few at a time and keeps the order. */
async function each<A, B>(items: A[], atOnce: number, run: (item: A) => Promise<B>): Promise<B[]> {
  const out: B[] = [];
  for (let i = 0; i < items.length; i += atOnce) out.push(...(await Promise.all(items.slice(i, i + atOnce).map(run))));
  return out;
}

async function* decoded(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder("windows-1252"), reader = body.getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) yield decoder.decode(part.value, { stream: true });
}

async function tenders() {
  const res = await fetch(SAM, { signal: AbortSignal.timeout(600_000) });
  if (!res.ok || !res.body) throw new Error(`SAM.gov: status ${res.status}`);
  const found: { tender: Tender; psc: string; number: string }[] = [];
  for await (const r of readCsv(decoded(res.body))) {
    const tender = parseUsTender(r, EARLIEST);
    if (tender) found.push({ tender, psc: r.ClassificationCode!.trim(), number: r["Sol#"]!.trim() });
  }
  found.sort((a, b) => newest(a.tender, b.tender));
  // The same solicitation number again is an amended notice; only the newest counts.
  const numbers = new Set<string>();
  const unique = found.filter((x) => !x.number || (!numbers.has(x.number) && !!numbers.add(x.number)));
  const pscOf = new Map(unique.map((x) => [x.tender.id, x.psc]));
  const all = onceEach(unique.map((x) => x.tender));
  const isService = (t: Tender) => /^([A-Z]|7[A-K])/.test(pscOf.get(t.id)!);
  const sector = (t: Tender) => pscName(pscOf.get(t.id)!);
  console.log(`SAM.gov: ${all.length} usable, ${all.filter(isService).length} of them services, IT or construction`);
  const services = spread(all.filter(isService), sector, 750);
  await save("tenders-us.json", [...services, ...spread(all.filter((t) => !isService(t)), sector, 1000 - services.length)].sort(newest));
}

/** Industry codes (NAICS) across all sectors. The service accepts 2, 4 or 6 digits. */
const INDUSTRIES = (
  "541511 541512 541519 518210 5132 541611 541613 541810 541330 541310 5417 5416 541930 561720 561730 561210 5616 5614 5613 5621 5629 6114 6115 6116 6117 " +
  "2362 2373 2379 2382 2389 4841 4884 4931 4855 6211 6214 7223 8112 8113 3231 3334 3345 3341 3353 3371 3391 3323 3254 3119 3152 5121 2211 5324 4234"
).split(" ");

async function awards() {
  const fields = ["Award ID", "Recipient Name", "Description", "Awarding Agency", "Awarding Sub Agency", "Base Obligation Date", "PSC", "Recipient Location"];
  const groups = await each(INDUSTRIES, 4, async (code) => {
    const data = await post(SPENDING, {
      fields, limit: 100, page: 1, sort: "Base Obligation Date", order: "desc",
      filters: {
        award_type_codes: ["A", "B", "C", "D"], naics_codes: { require: [code] }, recipient_type_names: ["category_business"],
        award_amounts: [{ lower_bound: 50_000, upper_bound: 50_000_000 }],
        time_period: [{ start_date: dayFromNow(-240), end_date: dayFromNow(0), date_type: "new_awards_only" }],
      },
    });
    return (data.results as Record<string, any>[]).map(parseUsAward).filter((a): a is Award => !!a).map((award) => ({ award, code }));
  });
  const codeOf = new Map(groups.flat().map((x) => [x.award.id, x.code]));
  await save("awards-us.json", spread(onceEach(groups.flat().map((x) => x.award)), (a) => codeOf.get(a.id)!, 1500).sort(newest));
}

async function grants() {
  const list = (await post(`${GRANTS}/search2`, { rows: 1000, oppStatuses: "posted", eligibilities: "22|23|99" })).data.oppHits as { id: string }[];
  const details = await each(list, 6, async ({ id }) => (await post(`${GRANTS}/fetchOpportunity`, { opportunityId: Number(id) })).data);
  const all = details.map((d) => parseUsGrant(d, EARLIEST)).filter((g): g is NationalGrant => !!g);
  console.log(`Grants.gov: ${list.length} listed for companies, ${all.length} usable`);
  const once = onceEach(all.map((g) => ({ ...g, buyer: "" }))).map(({ buyer: _, ...g }) => g);
  // Half of the list is health research from one agency. Its calls for small businesses come first, and it gets no more than 80 places.
  const health = (g: NationalGrant) => /National Institutes of Health/.test(g.funder), forFirms = (g: NationalGrant) => /small business|SBIR|STTR|R4[1-4]|industr|commerciali[sz]/i.test(g.title) ? 0 : 1;
  const fromHealth = once.filter(health).sort((a, b) => forFirms(a) - forFirms(b)).slice(0, 80);
  await save("grants-us.json", spread([...once.filter((g) => !health(g)), ...fromHealth], (g) => g.funder, 300).sort((a, b) => (a.id < b.id ? -1 : 1)));
}

for (const [name, run] of Object.entries({ tenders, awards, grants })) if (!only || only === name) await run();
