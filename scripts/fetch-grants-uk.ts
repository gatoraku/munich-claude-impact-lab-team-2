// Downloads open UK funding for companies into data/grants-uk.json. Run: bun scripts/fetch-grants-uk.ts
// All three sources publish under the Open Government Licence v3.0 (OGL):
//   GOV.UK business finance support, Find a grant (Cabinet Office) and the Innovation Funding Service (Innovate UK).
// Left out on purpose: ukri.org (CC BY-NC-SA and its terms ask for prior consent) and Innovate UK Business Connect
// (its robots.txt allows short references only). Contact sections, emails and phone numbers are cut from the texts.
import { writeFile } from "node:fs/promises";
import type { Grant } from "../lib/types";

type UkGrant = Omit<Grant, "level"> & { level: "national" };

const GOV = "https://www.gov.uk";
const FIND = "https://www.find-government-grants.service.gov.uk";
const IFS = "https://apply-for-innovation-funding.service.gov.uk";
const OGL = "Open Government Licence v3.0";
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/London" });
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(url: string): Promise<string> {
  let problem = "";
  for (let attempt = 0; attempt < 4; attempt++) {
    await pause(attempt ? 4000 * attempt : 150); // one request at a time, a few per second
    try {
      const res = await fetch(url, { headers: { "User-Agent": "grant-matcher/1.0" }, signal: AbortSignal.timeout(60_000) });
      if (res.ok) return await res.text();
      problem = `HTTP ${res.status}`;
      if (res.status < 500 && res.status !== 429) break;
    } catch (e) {
      problem = String(e);
    }
  }
  throw new Error(`Could not read ${url}. ${problem}`);
}

// ---------- Text ----------

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", pound: "£", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", euro: "€" };
const htmlToText = (html: string) =>
  html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "").replace(/\s+/g, " ")
    .replace(/<li\b[^>]*>/gi, "\n- ").replace(/<br\b[^>]*>|<\/(?:p|div|h\d|ul|ol|tr|table)>/gi, "\n").replace(/<[^>]*>/g, "")
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : (ENTITIES[name] ?? all)));

const EMAIL = /[\w.+'-]+\s?@\s?[\w-]+(?:\.[\w-]+)+/g;
const PHONE = /(?:\+44\s?(?:\(0\)\s?)?|\(?\b0)(?:\d[\s()-]{0,2}){8,10}\d\b/g;
/** Drops every line or sentence that gives an email address, a phone number or a person to contact. */
const CONTACT = new RegExp(`teams\\.microsoft|${EMAIL.source}|${PHONE.source}|\\b(?:contact|call|speak to|email)\\s+(?:Mr|Mrs|Ms|Dr|Prof(?:essor)?)\\b|\\b(?:Mr|Mrs|Ms|Dr|Prof(?:essor)?)\\.?\\s+\\p{Lu}\\p{Ll}+`, "u");
/** The Horizon Europe page ends with a list of named officials. */
const withoutContactList = (text: string) => text.split("\nSupport for all sectors\n")[0]!;
const clean = (text: string) =>
  text.replace(/ /g, " ").split("\n")
    .map((line) => (CONTACT.test(line) ? line.split(/(?<=[.!?])\s+(?=\p{Lu})/u).filter((s) => !CONTACT.test(s)).join(" ") : line).replace(/[ \t]+/g, " ").trim())
    .filter((line) => line && line !== "-").join("\n").trim();
const uniq = (items: string[]) => [...new Set(items.map((s) => s.trim()).filter(Boolean))];
const MAX = 6000;
/** Long guidance is cut at the end of a line, and says so. */
const cut = (text: string) => (text.length <= MAX ? text : `${text.slice(0, text.lastIndexOf("\n", MAX) > MAX / 2 ? text.lastIndexOf("\n", MAX) : MAX).trim()}\n[...]`);
const early = (text: string) => /must not (?:have )?(?:start|begin|begun)|before (?:you )?(?:start|begin)(?:ning)? (?:any |the |your )?(?:work|project)|not (?:yet )?started (?:work|the project)/i.test(text);
/** True when only charities, community groups, councils or universities can apply. */
const notForCompanies = (text: string) =>
  /charit|community (?:group|organi)|voluntary|resident group|social enterprise|local authorit|universit/i.test(text) && !/business|compan(?:y|ies)|\bSMEs?\b|\bfirms?\b|self-employed|sole trader|manufacturer|entrepreneur|start-?ups?\b/i.test(text);
/** Research council calls take applications from universities. Keep those that name a UK business as an applicant. */
const COUNCILS = /research council|UK Research and Innovation|\b(?:AHRC|BBSRC|EPSRC|ESRC|MRC|NERC|STFC)\b/i;
const BUSINESS_APPLICANT = /UK[- ]registered (?:business|compan|micro|small|SME)|for-profit UK company|eligible business/i;
const sentenceCase = (slug: string) => slug.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());

// ---------- GOV.UK business finance support ----------

const REGIONS: Record<string, string> = {
  "east-midlands": "East Midlands", eastern: "East of England", london: "London", "north-east": "North East England", "north-west": "North West England", "northern-ireland": "Northern Ireland",
  scotland: "Scotland", "south-east": "South East England", "south-west": "South West England", wales: "Wales", "west-midlands": "West Midlands", "yorkshire-and-the-humber": "Yorkshire and the Humber",
};
const NATIONS = new Set(["scotland", "wales", "northern-ireland"]);
/** Nine English regions are "England"; with Scotland, Wales and Northern Ireland it applies everywhere. */
function ukRegions(slugs: string[]): string[] {
  const english = slugs.filter((s) => REGIONS[s] && !NATIONS.has(s));
  const nations = slugs.filter((s) => NATIONS.has(s));
  // Some entries forget one English region, so eight of nine count as all.
  if (!slugs.length || (english.length >= 8 && nations.length === 3)) return [];
  return [...(english.length >= 8 ? ["England"] : english.map((s) => REGIONS[s]!)), ...nations.map((s) => REGIONS[s]!)];
}

async function govUk(): Promise<UkGrant[]> {
  const list = JSON.parse(await get(`${GOV}/api/search.json?filter_format=business_finance_support_scheme&count=500&fields=title,link`)).results as { title: string; link: string }[];
  const grants: UkGrant[] = [];
  for (const { link } of list) {
    const page = JSON.parse(await get(`${GOV}/api/content${link}`));
    const meta = page.details.metadata ?? {};
    const support: string[] = meta.types_of_support ?? [];
    const fundingTypes = ["grant", "loan", "equity"].filter((t) => support.includes(t));
    const sections = String(page.details.body).split(/(?=<h2\b)/i).filter((s) => !/^<h2[^>]*>[^<]*(?:contact|how to apply|organiser)/i.test(s));
    const isWho = (s: string) => /^<h2[^>]*>[^<]*(?:who|eligib)/i.test(s);
    const text = (parts: string[]) => cut(withoutContactList(clean(htmlToText(parts.join(" ")))));
    const description = text(sections.filter((s) => !isWho(s)));
    const requirements = text(sections.filter(isWho));
    const closed = /\b(?:scheme|fund|grant|programme|applications?|funding)\b[^.]{0,40}\b(?:is|are|has|have) (?:now |currently )?(?:been )?(?:closed|ended|paused|fully allocated)|no longer (?:accepting|available)/i;
    if (!fundingTypes.length || notForCompanies(`${page.title} ${page.description} ${requirements}`) || page.withdrawn_notice?.explanation || closed.test(`${page.description} ${description}`)) continue; // advice and awards only, or over
    const organiser = clean(htmlToText(String(page.details.body).match(/<h2[^>]*>[^<]*organiser[^<]*<\/h2>([\s\S]*?)(?=<h2|$)/i)?.[1] ?? "")).split("\n")[0]!;
    grants.push({
      id: `uk-gov-${link.split("/").pop()}`, title: clean(page.title), funder: /^.{3,70}$/.test(organiser) && !/ (?:is|are|offers?|provides?) /.test(organiser) ? organiser.replace(/^Delivered by /, "") : "See the GOV.UK page",
      level: "national", regions: ukRegions(meta.regions ?? []), fundingTypes, summary: clean(page.description), description, requirements,
      deadline: null, deadlineNote: "", keywords: (meta.industries ?? []).length > 10 ? [] : (meta.industries ?? []).map(sentenceCase),
      applyBeforeStart: early(`${description} ${requirements}`), url: `${GOV}${link}`, source: `GOV.UK, ${OGL}`,
    });
  }
  return grants;
}

// ---------- Find a grant ----------

interface RichText { nodeType: string; value?: string; content?: RichText[] }
function plain(node?: RichText): string {
  if (!node) return "";
  if (node.nodeType === "text") return node.value ?? "";
  const inside = (node.content ?? []).map(plain).join("");
  return node.nodeType === "list-item" ? `- ${inside.trim()}\n` : /paragraph|heading|table-row/.test(node.nodeType) ? `${inside}\n` : inside;
}
const pageProps = (html: string) => JSON.parse(html.match(/id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)![1]!).props.pageProps;
const ENGLISH = ["North East England", "North West England", "South East England", "South West England", "Midlands"];

async function findAGrant(): Promise<UkGrant[]> {
  const found = new Map<string, any>();
  for (let page = 1, total = 1; (page - 1) * 10 < total; page++) {
    const props = pageProps(await get(`${FIND}/grants?skip=${(page - 1) * 10}&limit=10&page=${page}`));
    total = props.totalGrants;
    for (const g of props.searchResult) found.set(g.label, g);
  }
  const grants: UkGrant[] = [];
  for (const [label, g] of found) {
    const closes = String(g.grantApplicationCloseDate ?? "").slice(0, 10);
    if (!g.grantApplicantType?.includes("Private Sector") || closes < today || String(g.grantApplicationOpenDate).slice(0, 10) > today) continue;
    const f = pageProps(await get(`${FIND}/grants/${label}`)).grantDetail.fields;
    const places: string[] = g.grantLocation ?? [];
    const everywhere = places.includes("National") || (["England", "Scotland", "Wales", "Northern Ireland"].every((n) => places.includes(n)));
    const requirements = cut(clean(plain(f.grantEligibilityTab)));
    if (!/innovate uk/i.test(g.grantFunder) && COUNCILS.test(g.grantFunder) && (!BUSINESS_APPLICANT.test(requirements) || /\(grant\)$/i.test(g.grantName.trim()))) continue;
    const description = cut(clean([plain(f.grantSummaryTab), plain(f.grantObjectivesTab)].join("\n")));
    const note = clean(plain(f.grantDatesTab));
    grants.push({
      id: `uk-fag-${label}`, title: clean(g.grantName), funder: clean(g.grantFunder), level: "national",
      regions: everywhere ? [] : places.includes("England") ? places.filter((p) => !ENGLISH.includes(p)) : places,
      fundingTypes: ["grant"], summary: clean(g.grantShortDescription), description, requirements,
      // Year-round schemes carry a far-off date because the service requires one.
      deadline: closes < `${Number(today.slice(0, 4)) + 2}-01-01` ? closes : null, deadlineNote: cut(note), keywords: [],
      applyBeforeStart: early(`${description} ${requirements}`), url: `${FIND}/grants/${label}`, source: `Find a grant, Cabinet Office, ${OGL}`,
    });
  }
  return grants;
}

// ---------- Innovation Funding Service ----------

const MONTHS = "January February March April May June July August September October November December".split(" ");
const isoDate = (text = "") => {
  const m = text.match(/(\d{1,2}) (\p{L}+) (\d{4})/u);
  return m && MONTHS.includes(m[2]!) ? `${m[3]}-${String(MONTHS.indexOf(m[2]!) + 1).padStart(2, "0")}-${m[1]!.padStart(2, "0")}` : "";
};

async function innovateUk(): Promise<UkGrant[]> {
  const items: string[] = [];
  for (let page = 0; page < 20; page++) {
    const html = await get(`${IFS}/competition/search?page=${page}`);
    const here = html.split(/(?=<h2 class="govuk-heading-m[^>]*>\s*<a)/).slice(1);
    items.push(...here);
    if (!html.includes(`?page=${page + 1}"`)) break;
  }
  const grants: UkGrant[] = [];
  for (const item of items) {
    const [, path, name] = item.match(/href="(\/competition\/\d+\/overview\/[^"]+)">([\s\S]*?)<\/a>/) ?? [];
    const opened = isoDate(item.match(/Opened:[\s\S]*?<dd[^>]*>([^<]+)/)?.[1]);
    const closes = isoDate(item.match(/Closes:[\s\S]*?<dd[^>]*>([^<]+)/)?.[1]);
    if (!path || !opened || opened > today || (closes && closes < today)) continue;
    const eligibility = clean(htmlToText(item.match(/Eligibility<\/h3>\s*<div[^>]*>([\s\S]*?)<h3/)?.[1] ?? ""));
    const html = await get(`${IFS}${path}`);
    const panel = (id: string) => html.match(new RegExp(`id="${id}">([\\s\\S]*?)</section>`))?.[1] ?? "";
    const rows = (id: string) => panel(id).split(/(?=<h2\b)/).slice(1).map((r) => ({ heading: clean(htmlToText(r.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? "")), body: clean(htmlToText(r.replace(/<h2[^>]*>[\s\S]*?<\/h2>/, ""))) }));
    const summary = rows("summary"), scope = rows("scope");
    const kind = summary.find((r) => /funding type/i.test(r.heading))?.body ?? "Grant";
    const description = cut([...summary.filter((r) => !/funding type|accessib/i.test(r.heading)), ...scope.filter((r) => /proposal|themes/i.test(r.heading))].map((r) => r.body).join("\n"));
    const who = rows("eligibility").filter((r) => /who can apply/i.test(r.heading)).map((r) => r.body).join("\n");
    const blurb = clean(htmlToText(item.match(/<\/h2>\s*<div[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? ""));
    const areas = clean(htmlToText(name!));
    // "To lead, your organisation must be an academic institution": nothing a company can lead.
    if (eligibility && !/business|SME|enterprise|compan|farm|legal entity|any size|organisation of/i.test(`${eligibility} ${blurb}`)) continue;
    grants.push({
      id: `uk-ifs-${path.split("/")[2]}`, title: areas, funder: "Innovate UK", level: "national",
      regions: /based in England/i.test(blurb) ? ["England"] : [], fundingTypes: /loan/i.test(kind) ? ["loan"] : /grant|investor/i.test(kind) ? ["grant"] : ["other"],
      summary: blurb, description, requirements: cut([eligibility, who].filter(Boolean).join("\n")),
      deadline: closes || null, deadlineNote: "", keywords: ["Research and development", "Innovation"],
      applyBeforeStart: early(who), url: `${IFS}${path}`, source: `Innovate UK, ${OGL}`,
    });
  }
  return grants;
}

// ---------- Save ----------

const parts = { "Innovation Funding Service": await innovateUk(), "Find a grant": await findAGrant(), "GOV.UK business finance support": await govUk() };
for (const [name, list] of Object.entries(parts)) {
  console.log(`${name}: ${list.length}`);
  if (!list.length) throw new Error(`${name} returned nothing. Its pages may have changed, so the old file is kept.`);
}
/** The same scheme can be on two sites. The first source wins, because companies apply there. */
const byName = new Map<string, UkGrant>();
for (const g of Object.values(parts).flat()) {
  const key = g.title.toLowerCase().replace(/\b(?:the|grants?|scheme|fund|programme)\b|[^a-z0-9]/g, "") || g.id;
  if (!byName.has(key)) byName.set(key, g);
}
const grants = [...byName.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
for (const g of grants) for (const text of [g.title, g.funder, g.summary, g.description, g.requirements, g.deadlineNote, ...g.keywords]) if (CONTACT.test(text)) throw new Error(`Contact details left in ${g.id}: ${text.match(CONTACT)![0]}`);
await writeFile(new URL("../data/grants-uk.json", import.meta.url), `[\n${grants.map((g) => JSON.stringify(g)).join(",\n")}\n]\n`);
console.log(`Saved ${grants.length} after removing duplicates.`);
