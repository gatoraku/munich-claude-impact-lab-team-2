// Downloads open German tenders and past awards of all fields from TED into data/. Run: bun run data
// "bun scripts/fetch-ted.ts --keep-it" refreshes every field except IT and leaves the saved IT notices as they are.
// Contact persons, emails and phone numbers are never requested.
import { readFile, writeFile } from "node:fs/promises";
import { isPrivatePerson } from "../lib/history";
import type { Award, CompanySize, Tender } from "../lib/types";
import { FIELDS, openOn, parseTender } from "../lib/ted";

const API = "https://api.ted.europa.eu/v3/notices/search";
const GERMAN = "buyer-country=DEU";
const IT = "classification-cpv=72000000"; // also finds every code below it
/** The other main groups of the EU product codes (CPV), from farm products to other services. */
const DIVISIONS = "03 09 14 15 16 18 19 22 24 30 31 32 33 34 35 37 38 39 41 42 43 44 45 48 50 51 55 60 63 64 65 66 70 71 73 75 76 77 79 80 85 90 92 98".split(" ");
/** Everything from a small group; more from large ones, but not in step, or building works would fill the file. */
const openQuota = (found: number) => Math.round(Math.max(25, 4.5 * Math.sqrt(found)));
const awardQuota = (found: number) => Math.round(Math.max(120, (found > 10_000 ? 9 : 5) * Math.sqrt(found)));
/** Large groups are sampled from each quarter, so the numbers stand for the whole time since 2025, not for the last weeks. */
const QUARTERS = ["20250101", "20250401", "20250701", "20251001", "20260101", "20260401", "20260701", "20261001"];
const ENOUGH_TEXT = 4000; // letters of description; after that we save no further lots, but never cut one
const MAX_OPEN_DAYS = 400; // admission systems that stay open for years, such as 100 drug discount contracts, would crowd out the rest
const MAX_TENDER = 8_500; // a longer notice is left out; the live search still finds it
/** Some offices write a contact person into the description. Such a notice is left out. */
const PERSONAL = /\+49[\d\s()/-]{6,}|\b(Tel|Telefon|Mobil|Fax)\b[^a-z]{0,4}0\d|\b(Herrn?|Frau) (Dr\. )?\p{Lu}\p{Ll}+/u;
const GAP_MS = 900; // the live search uses the same limit, so we ask slowly
type Raw = Record<string, any>;

/** TED sometimes answers with an empty or HTML page under load, so retry a few times. */
async function post(payload: object): Promise<Raw> {
  let problem = "", wait = 2000;
  for (let attempt = 0; attempt < 6; attempt++) {
    await new Promise((r) => setTimeout(r, attempt ? wait * 2 ** (attempt - 1) : GAP_MS));
    try {
      const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(60_000) });
      const raw = await res.text();
      problem = `TED ${res.status}: ${raw.slice(0, 200) || "empty answer"}`;
      if (res.ok) return JSON.parse(raw) as Raw;
      if (res.status === 429) wait = 8000;
      if (res.status === 400) break; // our query is wrong, retrying will not help
    } catch (error) { problem += ` ${error}`; }
  }
  throw new Error(problem);
}

async function search(query: string, fields: string[], max: number): Promise<Raw[]> {
  const out: Raw[] = [];
  for (let page = 1; out.length < max; page++) {
    const body = await post({ query, fields, limit: Math.min(250, max), page, scope: "ALL" });
    out.push(...body.notices);
    if (body.notices.length === 0 || out.length >= body.totalNoticeCount) break;
  }
  return out.slice(0, max);
}
const count = async (query: string): Promise<number> => (await post({ query, fields: ["publication-number"], limit: 1, page: 1, scope: "ALL" })).totalNoticeCount;

const list = (v: any): string[] => (v == null ? [] : Array.isArray(v) ? v.map(String) : [String(v)]);
/** TED text fields are {lang: string | string[]}. Prefer German, then English, then anything. */
const text = (v: any): string[] => (v && typeof v === "object" && !Array.isArray(v) ? list(v.deu ?? v.eng ?? Object.values(v)[0]) : list(v));
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const uniq = (a: string[]) => [...new Set(a.map((s) => s.replace(EMAIL, "").trim()).filter(Boolean))];
const day = (v: any) => list(v).map((s) => s.slice(0, 10)).sort();
const size = (v: string | undefined): CompanySize => (v === "micro" || v === "small" || v === "medium" || v === "large" ? v : "unknown");
const link = (id: string) => `https://ted.europa.eu/en/notice/-/detail/${id}`;
const today = new Date().toISOString().slice(0, 10).replaceAll("-", "");

const AWARD_FIELDS = ["publication-number", "publication-date", "notice-title", "title-proc", "buyer-name", "classification-cpv", "main-classification-proc",
  "winner-name", "winner-size", "winner-city", "BT-759-LotResult", "BT-760-LotResult"];
const OPEN = `${GERMAN} AND notice-type=cn-standard AND publication-date>=20260901 AND ${openOn(today)}`;
const AWARDED = `${GERMAN} AND notice-type=can-standard AND publication-date>=20250101`;
const NEWEST = "SORT BY publication-date DESC";

/** "Küre Reisen Inh. Fatih Demir" and "COWA GmbH, Herr Axel Helff": the company's name is enough. */
export const withoutOwner = (name: string) => name.replace(/(?<=.{3})[\s,(–-]*(?:\bInh(?:aber(?:in)?\b|\.)|,\s*(?:Herrn?|Frau)\b|\bund (?:Herrn?|Frau)\b).*$/, "").trim();

function parseAward(n: Raw): Award {
  const names = text(n["winner-name"]), sizes = list(n["winner-size"]), cities = text(n["winner-city"]);
  const seen = new Set<string>();
  const winners = names.flatMap((raw, i) => {
    const name = withoutOwner(raw.replace(EMAIL, "").replace(/\s+/g, " ").trim());
    if (!name || seen.has(name) || isPrivatePerson(name)) return [];
    seen.add(name);
    // Size and city only line up with the name when the lists are equally long.
    return [{ name, size: sizes.length === names.length ? size(sizes[i]) : "unknown" as const, city: cities.length === names.length ? cities[i]! : null }];
  });
  // Counts and their types are parallel lists; only "tenders" is the total number of bids. 999 is used as a filler.
  const counts = list(n["BT-759-LotResult"]), types = list(n["BT-760-LotResult"]);
  const bidCounts = counts.length === types.length ? counts.map(Number).filter((c, i) => types[i] === "tenders" && c > 0 && c < 500) : [];
  return {
    id: n["publication-number"], title: uniq(text(n["title-proc"]))[0] ?? uniq(text(n["notice-title"]))[0] ?? "", buyer: uniq(text(n["buyer-name"]))[0] ?? "Unknown buyer",
    publishedAt: day(n["publication-date"])[0] ?? "", cpv: mainFirst(n), winners, bidCounts, url: link(n["publication-number"]),
  };
}
/** Other fields are told apart by their main code, so it has to come first. */
const mainFirst = (n: Raw) => uniq([...list(n["main-classification-proc"]).slice(0, 1), ...list(n["classification-cpv"])]);

/** Whole texts only: a description that stops in the middle could mean something else. Requirements are always complete. */
function shorter(t: Tender): Tender {
  let letters = 0;
  return { ...t, descriptions: t.descriptions.filter((d, i) => { const keep = i === 0 || letters + d.length <= ENOUGH_TEXT; if (keep) letters += d.length; return keep; }) };
}

/** Open, not for years, short enough, and without contact persons. */
function fits(t: Tender): boolean {
  const all = JSON.stringify(t);
  return t.deadline.replaceAll("-", "") > today && Date.parse(t.deadline) - Date.parse(t.publishedAt) < MAX_OPEN_DAYS * 86_400_000 && all.length <= MAX_TENDER && !PERSONAL.test(all);
}

// ---------- IT: everything we can get ----------

const keepIt = process.argv.includes("--keep-it");
const saved = async <T extends { cpv: string[] }>(file: string) => (JSON.parse(await readFile(file, "utf8")) as T[]).filter((x) => x.cpv.some((c) => c.startsWith("72")));
const tenders = keepIt ? await saved<Tender>("data/tenders.json") : (await search(`${OPEN} AND ${IT} ${NEWEST}`, FIELDS, 1000)).map(parseTender);
const awards = keepIt ? await saved<Award>("data/awards.json") : (await search(`${AWARDED} AND ${IT} ${NEWEST}`, AWARD_FIELDS, 5000)).map(parseAward);
console.log(`IT: ${tenders.length} open tenders, ${awards.length} awards`);

// ---------- All other fields: a sample of each ----------

const known = new Set([...tenders, ...awards].map((x) => x.id));
const isNew = (x: { id: string }) => !known.has(x.id) && !!known.add(x.id);
const procedures = new Set<string>();
/** A corrected notice gets a new number but keeps its procedure. The newest comes first and wins. */
const firstOfProcedure = (n: Raw) => { const p = list(n["procedure-identifier"])[0]; return !p || (!procedures.has(p) && !!procedures.add(p)); };
const save = async () => {
  await writeFile("data/tenders.json", JSON.stringify(tenders));
  await writeFile("data/awards.json", JSON.stringify(awards));
};

for (const division of DIVISIONS) {
  const field = `main-classification-proc=${division}000000 AND NOT (${IT})`;
  try {
    const openFound = await count(`${OPEN} AND ${field}`), awardFound = await count(`${AWARDED} AND ${field}`);
    const wanted = openQuota(openFound);
    const open = (await search(`${OPEN} AND ${field} ${NEWEST}`, [...FIELDS, "main-classification-proc"], wanted * 2))
      .filter(firstOfProcedure).map((n) => shorter({ ...parseTender(n), cpv: mainFirst(n) }))
      .filter((t) => fits(t) && isNew(t)).slice(0, wanted);
    tenders.push(...open);

    const quota = awardQuota(awardFound);
    const won: Raw[] = [];
    if (awardFound <= quota) won.push(...await search(`${AWARDED} AND ${field} ${NEWEST}`, AWARD_FIELDS, quota));
    else for (const [i, from] of QUARTERS.entries()) {
      const before = QUARTERS[i + 1];
      won.push(...await search(`${AWARDED} AND ${field} AND publication-date>=${from}${before ? ` AND publication-date<${before}` : ""} ${NEWEST}`, AWARD_FIELDS, Math.ceil(quota / QUARTERS.length)));
    }
    const named = won.map(parseAward).filter((a) => a.winners.length && isNew(a)); // without a company's name an award says little
    awards.push(...named);
    console.log(`${division}: ${open.length} of ${openFound} open tenders, ${named.length} of ${awardFound} awards`);
    await save();
  } catch (error) {
    console.error(`${division}: failed, ${error instanceof Error ? error.message : error}`);
  }
}

await save();
console.log(`${tenders.length} open tenders (${tenders.filter((t) => t.selectionCriteria.length).length} with requirements), ${awards.length} awards (${awards.filter((a) => a.winners.length).length} with winners)`);
