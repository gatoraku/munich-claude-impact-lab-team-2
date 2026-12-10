// Downloads open German IT tenders and past awards from TED into data/. Run: bun run data
// Contact persons, emails and phone numbers are never requested.
import { writeFile } from "node:fs/promises";
import type { Award, CompanySize, Tender } from "../lib/types";

const API = "https://api.ted.europa.eu/v3/notices/search";
const BASE = "buyer-country=DEU AND classification-cpv=72000000";
type Raw = Record<string, any>;

/** TED sometimes answers with an empty or HTML page under load, so retry a few times. */
async function post(payload: object): Promise<Raw> {
  let problem = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 2000 * 2 ** (attempt - 1)));
    const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const raw = await res.text();
    problem = `TED ${res.status}: ${raw.slice(0, 200) || "empty answer"}`;
    if (res.ok) try { return JSON.parse(raw) as Raw; } catch { /* retry */ }
    if (res.status === 400) break; // our query is wrong, retrying will not help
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

const list = (v: any): string[] => (v == null ? [] : Array.isArray(v) ? v.map(String) : [String(v)]);
/** TED text fields are {lang: string | string[]}. Prefer German, then English, then anything. */
const text = (v: any): string[] => (v && typeof v === "object" && !Array.isArray(v) ? list(v.deu ?? v.eng ?? Object.values(v)[0]) : list(v));
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const uniq = (a: string[]) => [...new Set(a.map((s) => s.replace(EMAIL, "").trim()).filter(Boolean))];
const day = (v: any) => list(v).map((s) => s.slice(0, 10)).sort();
const SIZES = ["micro", "small", "medium", "large"];
const size = (s?: string): CompanySize => (s && SIZES.includes(s) ? (s as CompanySize) : "unknown");
const link = (id: string) => `https://ted.europa.eu/en/notice/-/detail/${id}`;
const num = (v: any) => { const n = Number(list(v)[0]); return Number.isFinite(n) && n > 1 ? n : null; };

const today = new Date().toISOString().slice(0, 10).replaceAll("-", "");

const openRaw = await search(
  `${BASE} AND notice-type=cn-standard AND publication-date>=20260901 AND deadline-receipt-tender-date-lot>${today} SORT BY publication-date DESC`,
  ["publication-number", "publication-date", "notice-title", "title-proc", "buyer-name", "buyer-city", "classification-cpv", "deadline-receipt-tender-date-lot",
    "description-lot", "description-proc", "selection-criterion-description-lot", "award-criterion-description-lot", "estimated-value-proc", "estimated-value-cur-proc"],
  250,
);
const tenders: Tender[] = openRaw.map((n) => ({
  id: n["publication-number"],
  title: text(n["title-proc"])[0] ?? text(n["notice-title"])[0] ?? "",
  titleEn: list(n["notice-title"]?.eng)[0] ?? null,
  buyer: uniq(text(n["buyer-name"]))[0] ?? "Unknown buyer",
  buyerCity: uniq(text(n["buyer-city"]))[0] ?? null,
  publishedAt: day(n["publication-date"])[0] ?? "",
  deadline: day(n["deadline-receipt-tender-date-lot"]).at(-1) ?? "",
  cpv: uniq(list(n["classification-cpv"])),
  descriptions: uniq([...text(n["description-proc"]), ...text(n["description-lot"])]),
  selectionCriteria: uniq(text(n["selection-criterion-description-lot"])),
  awardCriteria: uniq(text(n["award-criterion-description-lot"])),
  estimatedValueEur: list(n["estimated-value-cur-proc"])[0] === "EUR" ? num(n["estimated-value-proc"]) : null,
  url: link(n["publication-number"]),
}));

const awardRaw = await search(
  `${BASE} AND notice-type=can-standard AND publication-date>=20250101 SORT BY publication-date DESC`,
  ["publication-number", "publication-date", "notice-title", "title-proc", "buyer-name", "classification-cpv", "winner-name", "winner-size", "winner-city",
    "BT-759-LotResult", "BT-760-LotResult"],
  5000,
);
const awards: Award[] = awardRaw.map((n) => {
  const names = text(n["winner-name"]), sizes = list(n["winner-size"]), cities = text(n["winner-city"]);
  const seen = new Set<string>();
  const winners = names.flatMap((raw, i) => {
    const name = raw.replace(EMAIL, "").replace(/\s+/g, " ").trim();
    if (!name || seen.has(name)) return [];
    seen.add(name);
    // Size and city only line up with the name when the lists are equally long.
    return [{ name, size: sizes.length === names.length ? size(sizes[i]) : "unknown" as const, city: cities.length === names.length ? cities[i]! : null }];
  });
  // Counts and their types are parallel lists; only "tenders" is the total number of bids. 999 is used as a filler.
  const counts = list(n["BT-759-LotResult"]), types = list(n["BT-760-LotResult"]);
  const bidCounts = counts.length === types.length ? counts.map(Number).filter((c, i) => types[i] === "tenders" && c > 0 && c < 500) : [];
  return {
    id: n["publication-number"], title: text(n["title-proc"])[0] ?? text(n["notice-title"])[0] ?? "", buyer: uniq(text(n["buyer-name"]))[0] ?? "Unknown buyer",
    publishedAt: day(n["publication-date"])[0] ?? "", cpv: uniq(list(n["classification-cpv"])), winners, bidCounts, url: link(n["publication-number"]),
  };
});

await writeFile("data/tenders.json", JSON.stringify(tenders, null, 1));
await writeFile("data/awards.json", JSON.stringify(awards));
console.log(`${tenders.length} open tenders (${tenders.filter((t) => t.selectionCriteria.length).length} with requirements), ${awards.length} awards (${awards.filter((a) => a.winners.length).length} with winners)`);
