// Downloads two more lists from the EU Funding & Tenders Portal, the same search API that fetch-grants.ts uses:
//   - data/grants-cascade.json: cascade-funding calls (FSTP). EU-funded projects pass part of their budget on to
//     startups and SMEs through their own open calls. These are small, fast grants, often EUR 10,000–200,000.
//   - data/tenders-eu.json: tenders run by the Commission, its agencies and EU houses, many below the TED thresholds.
// Run: bun scripts/fetch-eu-portal.ts (also under Node 22.18+). See docs/research/10-more-sources.md.
// Contact details are cut from all texts, and the run stops if any are left.
import { writeFile } from "node:fs/promises";
import type { Grant, Tender } from "../lib/types";

// "SEDIA" is the public key the portal's own search page uses, not a secret.
const API = "https://api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA&text=***&pageSize=100";
const OPEN_OR_FORTHCOMING = ["31094502", "31094501"];
const CASCADE = "8";
const TENDER = "0";
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

type Meta = Record<string, string[] | undefined>;

async function page(type: string, number: number): Promise<{ results: { metadata: Meta }[]; totalResults: number }> {
  const part = (value: unknown) => new Blob([JSON.stringify(value)], { type: "application/json" });
  let problem = "";
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 3000 * 2 ** (attempt - 1)));
    try {
      const form = new FormData();
      form.append("query", part({ bool: { must: [{ terms: { type: [type] } }, { terms: { status: OPEN_OR_FORTHCOMING } }] } }));
      form.append("languages", part(["en"]));
      const res = await fetch(`${API}&pageNumber=${number}`, { method: "POST", body: form, signal: AbortSignal.timeout(180_000) });
      if (res.ok) {
        const body = (await res.json()) as any;
        if (!Array.isArray(body.results)) throw new Error("The EU portal sent an answer without results; its format has changed.");
        return body;
      }
      problem = `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`;
    } catch (e) {
      problem = String(e);
    }
  }
  throw new Error(`Could not download type ${type}, page ${number} from the EU portal. ${problem}`);
}

async function all(type: string): Promise<Meta[]> {
  const out: Meta[] = [];
  for (let number = 1; number <= 40; number++) {
    const body = await page(type, number);
    out.push(...body.results.map((r) => r.metadata));
    if (!body.results.length || out.length >= body.totalResults) break;
  }
  return out;
}

// ---------- Text ----------

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const EMAIL = /(?:mailto:)?[\w.+-]+\s?(?:@|\(at\)|\[at\])\s?[\w-]+(?:\.[\w-]+)+/gi;
const PHONE = /(?:\b(?:Tel|Telephone|Phone|Fax|Mobile|Hotline)\b[.:\s]*|(?=\+\d))[+(]{0,2}\d[\d\s()\/–-]{5,}\d/gi;
const PERSON = /\b(?:Mr|Mrs|Ms|Dr|Prof)\.?\s\p{Lu}[\p{L}-]+(?:\s\p{Lu}[\p{L}-]+)?/gu;

function text(html: string | undefined): string {
  return (html ?? "")
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<br\b[^>]*>|<\/(?:p|div|h\d|ul|ol|tr|table)>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
      hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : (ENTITIES[name.toLowerCase()] ?? all))
    .replace(EMAIL, "").replace(PHONE, "").replace(PERSON, "")
    .replace(/[^\S\n]+/g, " ").replace(/ ?\n\s*/g, "\n").trim();
}

/** The first whole sentences, up to `max` characters. */
function opening(full: string, max = 450): string {
  const flat = full.replace(/\s+/g, " ");
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const end = cut.lastIndexOf(". ");
  return end > 120 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))} …`;
}

const first = (meta: Meta, name: string) => meta[name]?.[0] ?? "";
const json = (raw: string): any => { try { return JSON.parse(raw); } catch { return null; } };
const uniq = (items: string[]) => [...new Set(items.map((s) => s.trim()).filter(Boolean))];

// ---------- Cascade calls → Grant ----------

/** Money for individuals, not for companies. */
const FOR_PEOPLE = /scholarship|\bmaster(?:'s)? (?:students|degree)|for students|artistic mobility/i;

function cascadeCall(meta: Meta): Grant | null {
  const deadline = (meta.deadlineDate ?? []).map((d) => d.slice(0, 10)).filter((d) => d >= today).sort()[0];
  // The portal keeps many calls "open" long after their deadline, so the date decides.
  const callId = first(meta, "url").match(/(\d+)\/?$/)?.[1];
  if (!deadline || !callId) return null;
  const acronym = first(meta, "projectAcronym").trim();
  const title = text(first(meta, "caName") || first(meta, "callTitle"));
  if (FOR_PEOPLE.test(title)) return null;
  const description = text([first(meta, "description"), first(meta, "destinationDetails")].join("\n"));
  const budget = Number(first(meta, "budget"));
  return {
    id: `eu-fstp-${callId}`,
    title: acronym ? `${title} (${acronym})` : title,
    funder: acronym ? `${acronym}, an EU-funded project (cascade funding)` : "An EU-funded project (cascade funding)",
    level: "eu",
    regions: [],
    fundingTypes: ["grant"],
    summary: opening(description),
    description,
    requirements: text(first(meta, "beneficiaryAdministration")),
    deadline,
    deadlineNote: [`Apply by ${deadline}`, budget > 0 ? `total call budget EUR ${budget.toLocaleString("en")}` : ""].filter(Boolean).join("; "),
    keywords: uniq(["Cascade funding (FSTP)", text(first(meta, "title")), text(first(meta, "projectName"))]),
    applyBeforeStart: false,
    url: first(meta, "url"),
    source: `EU Funding & Tenders Portal. The call is run by ${acronym || "the project"}, not by the European Commission.`,
  };
}

// ---------- EU institution tenders → Tender ----------

function euTender(meta: Meta): Tender | null {
  const lots = json(first(meta, "lots"))?.procurementProjectLots ?? [];
  const deadlines: string[] = lots
    .map((lot: any) => lot?.tenderingProcess?.tenderSubmissionDeadlinePeriod?.endDate ?? lot?.tenderSubmissionDeadlinePeriod?.endDate)
    .filter((d: unknown): d is string => typeof d === "string")
    .map((d: string) => d.slice(0, 10));
  // Fall back to any submission deadline in the lot data when the shape differs.
  if (!deadlines.length)
    for (const m of first(meta, "lots").matchAll(/"tenderSubmissionDeadlinePeriod"\s*:\s*\{\s*"endDate"\s*:\s*"(\d{4}-\d\d-\d\d)/g)) deadlines.push(m[1]!);
  const deadline = deadlines.filter((d) => d >= today).sort().at(-1); // the latest open lot, as in lib/ted.ts
  const id = first(meta, "identifier");
  if (!deadline || !id) return null;
  const authority = (json(first(meta, "cftLeadContractingAuthorityCode")) ?? []) as { name?: string; isLeadAuthority?: boolean }[];
  const buyer = (authority.find((a) => a.isLeadAuthority) ?? authority[0])?.name?.trim() || "European Union institution";
  const cpv = uniq([json(first(meta, "mainCpvCode"))?.mainCode, ...(meta.additionalCpvs ?? []).map((c) => json(c)?.code ?? c)].filter((c): c is string => typeof c === "string"));
  const value = Number(first(meta, "cftEstimatedTotalProcedureValue"));
  const title = text(first(meta, "title"));
  return {
    id: `eu-tender-${id.toLowerCase()}`,
    title,
    titleEn: title,
    buyer,
    buyerCity: null,
    publishedAt: (first(meta, "cftPublicationDateEForm") || first(meta, "startDate")).slice(0, 10),
    deadline,
    cpv,
    descriptions: [text(first(meta, "description"))].filter(Boolean),
    selectionCriteria: (meta.conditionOfParticipation ?? []).map(text).filter(Boolean),
    awardCriteria: [],
    estimatedValueEur: first(meta, "cftEstimatedOverallContractCurrency") === "EUR" && value > 0 ? value : null,
    durationMonths: null,
    url: first(meta, "url"),
  };
}

// ---------- Write ----------

const [rawCalls, rawTenders] = await Promise.all([all(CASCADE), all(TENDER)]);
const byId = <T extends { id: string }>(list: T[]) => [...new Map(list.map((x) => [x.id, x])).values()].sort((a, b) => (a.id < b.id ? -1 : 1));
// The portal lists many calls more than once.
const calls = byId(rawCalls.map(cascadeCall).filter((g): g is Grant => g !== null));
const tenders = byId(rawTenders.map(euTender).filter((t): t is Tender => t !== null));
// Far fewer than today's ~100 each means the portal has changed. Better to stop than to publish a half-empty list.
if (calls.length < 20 || tenders.length < 20)
  throw new Error(`Only ${calls.length} cascade calls and ${tenders.length} EU tenders were usable. Not writing anything.`);

const leftover = /[\w.+-]+@[\w-]+\.[a-z]{2,}|\+\d{2}[\s(\d]/i;
for (const [name, list] of [["cascade calls", calls], ["EU tenders", tenders]] as const) {
  const hits = list.filter((x) => leftover.test(JSON.stringify(x)));
  if (hits.length) throw new Error(`Possible contact details left in ${hits.length} ${name}: ${hits.slice(0, 5).map((x) => x.id).join(", ")}. Not writing anything.`);
}

// One entry per line keeps changes readable in git.
const lines = (list: object[]) => `[\n${list.map((x) => JSON.stringify(x)).join(",\n")}\n]\n`;
await writeFile(new URL("../data/grants-cascade.json", import.meta.url), lines(calls));
await writeFile(new URL("../data/tenders-eu.json", import.meta.url), lines(tenders));
console.log(`${calls.length} open cascade calls (of ${rawCalls.length} listed) and ${tenders.length} open EU tenders (of ${rawTenders.length} listed).`);
