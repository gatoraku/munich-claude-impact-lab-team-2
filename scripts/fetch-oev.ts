// Adds open German IT tenders that data/tenders.json does not have, many of them below the EU thresholds.
// Source: oeffentlichevergabe.de (Bekanntmachungsservice), daily exports, CC0: https://oeffentlichevergabe.de/ui/de/publicationPolicy
// Uses the eForms XML export, because the OCDS and CSV exports carry neither bid deadlines nor bidder requirements.
// Run after fetch-ted.ts: bun scripts/fetch-oev.ts
// The raw files contain contact persons, emails and phone numbers. They stay in a temp folder and are never written to data/.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Tender } from "../lib/types";

const DAYS = 60;
const OUT = "data/tenders-national.json";
const CACHE = join(tmpdir(), "oev-exports"); // past days do not change, so a second run only fetches new ones
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Returns null for HTTP 400, which the service sends for days it has not published yet. */
async function request(url: string, init?: RequestInit): Promise<Buffer | null> {
  let problem = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    if (attempt) await sleep(3000 * 2 ** (attempt - 1));
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(60_000) });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
      problem = `HTTP ${res.status}`;
      if (res.status === 400) return null;
    } catch (e) { problem = String(e); }
  }
  throw new Error(`${url}: ${problem}`);
}

// --- A small XML reader. Element names are kept without their namespace prefix, because prefixes differ between senders.
interface El { name: string; attrs: string; kids: El[]; text: string }
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const codePoint = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "");
const decode = (s: string) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
  hex ? codePoint(parseInt(hex, 16)) : dec ? codePoint(Number(dec)) : ENTITIES[name] ?? all);

function parseXml(xml: string): El {
  const root: El = { name: "", attrs: "", kids: [], text: "" };
  const stack = [root];
  for (const m of xml.matchAll(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)(?:[\w.-]+:)?([\w.-]+)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)/g)) {
    const top = stack.at(-1)!;
    if (m[1] != null) top.text += m[1];
    else if (m[5] != null) top.text += decode(m[5]);
    else if (m[3] && m[2]) { if (stack.length > 1) stack.pop(); }
    else if (m[3]) {
      const el: El = { name: m[3], attrs: m[4] ?? "", kids: [], text: "" };
      top.kids.push(el);
      if (!el.attrs.endsWith("/")) stack.push(el);
    }
  }
  return root.kids[0] ?? root;
}
/** Direct path from an element, e.g. at(root, "ProcurementProject", "Name"). */
const at = (el: El, ...path: string[]): El[] => path.reduce<El[]>((els, name) => els.flatMap((e) => e.kids.filter((k) => k.name === name)), [el]);
/** Every descendant with this name. */
const deep = (el: El, name: string): El[] => el.kids.flatMap((k) => (k.name === name ? [k, ...deep(k, name)] : deep(k, name)));
/** Prefer the German version when a text is given in several languages. */
const texts = (els: El[]): string[] => {
  const german = els.filter((e) => /languageID=["']DEU/.test(e.attrs));
  return (german.length ? german : els).map((e) => e.text.trim()).filter(Boolean);
};

const EMAIL = /[\w.+-]+(?:@|\s?\(at\)\s?|\s?\[at\]\s?)[\w-]+(?:\.[\w-]+)+/gi;
const PHONE = /(?:\b(?:Tel(?:efon)?(?:nummer)?|Phone|(?:Tele)?fax|Mobil|Hotline|Durchwahl)\b[\s.:/-]*)?(?:\+49|\b0049)[\d\s()/.-]{5,}\d|\b(?:Tel(?:efon)?(?:nummer)?|Phone|(?:Tele)?fax|Mobil|Hotline|Durchwahl)\b[\s.:/-]*\(?\d[\d\s()/.-]{4,}\d/gi;
const clean = (s: string) => s.replace(EMAIL, "").replace(PHONE, "").trim();
const uniq = (a: string[]) => [...new Set(a.map(clean).filter(Boolean))];

// --- Reading one notice
interface Notice {
  tender: Tender;
  procedure: string; // shared by all versions and follow-up notices of one procurement
  noticeId: string;
  version: number;
  type: string;
  cancelled: boolean;
  euWide: boolean; // runs under an EU directive, so it is on TED too, usually with a deadline for requests to participate
  documentUrls: string[];
}

const today = new Date().toISOString().slice(0, 10);

/** Where bidders first have to act: the request to participate if there is one, else the tender itself. */
function lotDeadline(lot: El): string | null {
  for (const period of ["ParticipationRequestReceptionPeriod", "TenderSubmissionDeadlinePeriod"]) {
    const date = at(lot, "TenderingProcess", period, "EndDate")[0]?.text.trim().slice(0, 10);
    if (date && /^\d{4}-\d\d-\d\d$/.test(date)) return date;
  }
  return null;
}

const MONTHS: Record<string, number> = { DAY: 1 / 30.4, WEEK: 7 / 30.4, MONTH: 1, YEAR: 12, ANN: 12, MON: 1, WEE: 7 / 30.4 };
/** Contract length of the longest lot, without extensions. */
function durationMonths(lots: El[]): number | null {
  const months = lots.flatMap((l) => at(l, "ProcurementProject", "PlannedPeriod")).map((p) => {
    const stated = at(p, "DurationMeasure")[0];
    if (stated) return Number(stated.text) * (MONTHS[/unitCode=["'](\w+)/.exec(stated.attrs)?.[1] ?? ""] ?? NaN);
    const [start, end] = ["StartDate", "EndDate"].map((k) => Date.parse(at(p, k)[0]?.text.trim().slice(0, 10) ?? ""));
    return (end! - start!) / (30.4 * 86_400_000);
  }).filter((m) => m > 0 && m <= 240);
  return months.length ? Math.max(1, Math.round(Math.max(...months))) : null;
}

function buyerOf(doc: El): { name: string | null; city: string | null } {
  const party = at(doc, "ContractingParty", "Party")[0];
  if (!party) return { name: null, city: null };
  const ref = at(party, "PartyIdentification", "ID")[0]?.text.trim();
  // eForms keeps names in a separate list. A buyer can also point to a contact desk; then take the organisation it belongs to.
  const org = ref ? deep(doc, "Organization").find((o) => deep(o, "PartyIdentification").some((p) => at(p, "ID")[0]?.text.trim() === ref)) : undefined;
  const source = (org && at(org, "Company")[0]) ?? party;
  return {
    name: uniq(texts(at(source, "PartyName", "Name")))[0]?.replace(/\s+/g, " ") ?? null,
    city: uniq(texts(at(source, "PostalAddress", "CityName")))[0]?.replace(/\s+/g, " ") ?? null,
  };
}

function readNotice(xml: string, publishedAt: string): Notice | null {
  const doc = parseXml(xml);
  const one = (...path: string[]) => at(doc, ...path)[0]?.text.trim() ?? "";
  const noticeId = one("ID");
  if (!/^[\w-]+$/.test(noticeId)) return null;
  const project = at(doc, "ProcurementProject"), lots = at(doc, "ProcurementProjectLot");
  const projects = [...project, ...lots.flatMap((l) => at(l, "ProcurementProject"))];
  const buyer = buyerOf(doc);
  const title = uniq(texts(project.flatMap((p) => at(p, "Name"))))[0]?.replace(/\s+/g, " ") ?? "";
  const value = project.flatMap((p) => at(p, "RequestedTenderTotal", "EstimatedOverallContractAmount"))[0];
  const amount = value && /currencyID=["']EUR/.test(value.attrs) ? Number(value.text) : NaN;
  return {
    noticeId,
    procedure: one("ContractFolderID") || noticeId,
    version: Number(one("VersionID")) || 1,
    type: one("NoticeTypeCode"),
    cancelled: deep(doc, "ChangeReason").some((r) => at(r, "ReasonCode").some((c) => /^cancel/.test(c.text.trim()))),
    euWide: /^3\d{4}[LR]/.test(one("RegulatoryDomain")) && !/^\d+$/.test(noticeId), // plain numbers are imports from service.bund.de,
    documentUrls: deep(doc, "CallForTendersDocumentReference").flatMap((d) => deep(d, "URI")).map((u) => u.text.trim()),
    tender: {
      id: `oev-${noticeId}`,
      title,
      titleEn: null,
      buyer: buyer.name && buyer.name !== title ? buyer.name : "Unknown buyer", // a few senders repeat the title here
      buyerCity: buyer.city,
      publishedAt,
      deadline: lots.flatMap((l) => lotDeadline(l) ?? []).sort().at(-1) ?? "",
      cpv: uniq(projects.flatMap((p) => [...at(p, "MainCommodityClassification", "ItemClassificationCode"), ...at(p, "AdditionalCommodityClassification", "ItemClassificationCode")]).map((c) => c.text.trim().slice(0, 8).padEnd(8, "0"))), // senders also write "72000000-5" or just "72"
      descriptions: uniq(projects.flatMap((p) => texts(at(p, "Description")))),
      selectionCriteria: uniq(lots.flatMap((l) => deep(l, "SelectionCriteria")).flatMap((c) => texts(at(c, "Description")))),
      awardCriteria: uniq(lots.flatMap((l) => deep(l, "SubordinateAwardingCriterion")).flatMap((c) => texts(at(c, "Description")))),
      estimatedValueEur: Number.isFinite(amount) && amount > 1 ? amount : null,
      durationMonths: durationMonths(lots),
      url: `https://oeffentlichevergabe.de/ui/de/search/details?noticeId=${noticeId}`,
    },
  };
}

// --- Recognising the same tender under another id
const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").match(/[a-z0-9]+/g) ?? [];
const norm = (s: string) => words(s).join("");
/** Links to one specific tender on a bidding portal, not just the portal's front page. */
const specific = (url: string) => /[/=?][^/=?&]*\d[^/=?&]*/.test(url.replace(/^https?:\/\/[^/]+/, "")) && url.length > 40;
const GENERIC = new Set("der die das des dem den und fur von vom zur zum mit im in an am auf eine einer eines stadt land gmbh".split(" "));
const overlap = (a: string, b: string) => {
  const x = new Set(words(a).filter((w) => !GENERIC.has(w))), y = new Set(words(b).filter((w) => !GENERIC.has(w)));
  return [...x].filter((w) => y.has(w)).length / Math.max(1, Math.min(x.size, y.size));
};
/** Only for imports from service.bund.de. They have their own numbers, all other notices can be compared by their official ids. */
function sameTender(a: Tender, b: Tender): boolean {
  if (norm(a.title) === norm(b.title) && (a.deadline === b.deadline || norm(a.buyer) === norm(b.buyer))) return true;
  const numbers = (t: Tender) => words(t.title).filter((w) => /\d/.test(w)).join(); // "Los 1" and "Los 2" are different tenders
  return a.deadline === b.deadline && numbers(a) === numbers(b) && overlap(a.title, b.title) >= 0.8 && overlap(a.buyer, b.buyer) >= 0.5;
}

/** TED carries the same notice and procedure ids as the German service, but tenders.json does not store them, so look them up. */
async function tedKeys(ids: string[]): Promise<Set<string>> {
  const keys = new Set<string>();
  for (let i = 0; i < ids.length; i += 100) {
    const body = JSON.stringify({ query: `publication-number IN (${ids.slice(i, i + 100).join(" ")})`, fields: ["publication-number", "notice-identifier", "procedure-identifier", "document-url-lot"], limit: 100, scope: "ALL" });
    const raw = await request("https://api.ted.europa.eu/v3/notices/search", { method: "POST", headers: { "Content-Type": "application/json" }, body });
    if (!raw) throw new Error("TED rejected the lookup of notice ids");
    for (const n of JSON.parse(raw.toString()).notices) {
      for (const id of [n["notice-identifier"], n["procedure-identifier"]].flat()) if (id) keys.add(String(id));
      for (const url of [n["document-url-lot"]].flat()) if (url && specific(String(url))) keys.add(String(url));
    }
    await sleep(1500);
  }
  return keys;
}

// --- Main
const ted: Tender[] = JSON.parse(await readFile("data/tenders.json", "utf8"));
const known = await tedKeys(ted.map((t) => t.id));

await mkdir(CACHE, { recursive: true });
const notices: Notice[] = [];
let failed = 0;
for (let back = DAYS; back >= 1; back--) {
  const date = new Date(Date.parse(today) - back * 86_400_000).toISOString().slice(0, 10);
  const zip = join(CACHE, `${date}.zip`);
  if (!existsSync(zip)) {
    const body = await request(`https://oeffentlichevergabe.de/api/notice-exports?pubDay=${date}&format=eforms.zip`);
    await sleep(1000);
    if (!body) { console.warn(`${date}: not available`); continue; }
    await writeFile(`${zip}.part`, body);
    await rename(`${zip}.part`, zip);
  }
  const dir = await mkdtemp(join(tmpdir(), "oev-"));
  try {
    execFileSync("unzip", ["-j", "-q", "-o", zip, "*.xml", "-d", dir]);
    for (const file of await readdir(dir)) {
      const xml = await readFile(join(dir, file), "utf8");
      if (!/ItemClassificationCode[^>]*>\s*72/.test(xml)) continue;
      const notice = readNotice(xml, date);
      if (notice) notices.push(notice); else failed++;
    }
  } finally { await rm(dir, { recursive: true, force: true }); }
}

// Only the newest notice of each procurement counts. If that is an award or a cancellation, the tender is closed.
const latest = new Map<string, Notice>();
for (const n of notices) {
  const prev = latest.get(n.procedure);
  if (!prev || n.tender.publishedAt > prev.tender.publishedAt || (n.tender.publishedAt === prev.tender.publishedAt && n.version >= prev.version)) latest.set(n.procedure, n);
}
const open = [...latest.values()].filter((n) => n.type === "cn-standard" && !n.cancelled && n.tender.title && n.tender.deadline > today);

const dropped = { byId: 0, byLink: 0, byText: 0, repeated: 0 };
const imported = (n: Notice) => /^\d+$/.test(n.noticeId);
const isKnown = (n: Notice) => {
  if (known.has(n.noticeId) || known.has(n.procedure)) return ++dropped.byId;
  if (imported(n) && n.documentUrls.some((u) => known.has(u))) return ++dropped.byLink;
  return imported(n) && ted.some((t) => sameTender(t, n.tender)) ? ++dropped.byText : 0;
};
const fresh = open.filter((n) => !isKnown(n));
// The service also imports notices from service.bund.de, so one tender can appear twice. Keep the one with more detail.
const detail = (n: Notice) => n.tender.selectionCriteria.length * 10 + n.tender.awardCriteria.length + n.tender.descriptions.join("").length / 1e5;
const kept: Notice[] = [];
for (const n of fresh.sort((a, b) => detail(b) - detail(a))) {
  const urls = n.documentUrls.filter(specific);
  if (kept.some((k) => (imported(k) || imported(n)) && (sameTender(k.tender, n.tender) || k.documentUrls.some((u) => urls.includes(u))))) dropped.repeated++;
  else kept.push(n);
}
const result = kept.map((n) => n.tender).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id));
await writeFile(OUT, JSON.stringify(result, null, 1));
console.log(`${notices.length} IT notices in ${DAYS} days (${failed} unreadable), ${open.length} open; already in tenders.json: ${dropped.byId} by id, ${dropped.byLink} by link, ${dropped.byText} by text; ${dropped.repeated} repeated`);
console.log(`${result.length} written to ${OUT}: ${kept.filter((n) => n.euWide).length} EU-wide, ${kept.filter((n) => !n.euWide).length} smaller or national, ${result.filter((t) => t.selectionCriteria.length).length} with requirements`);
