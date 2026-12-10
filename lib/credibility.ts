import awardData from "../data/awards.json";
import { companyKey } from "./competition";
import { pauseTed } from "./ted";
import type { Award, Profile, Reference } from "./types";
import { fetchSite } from "./website";

// Public facts about one company, each with its source. Not a credit rating.
// A wrong match could harm a real company, so every doubt ends in "unknown".

export interface CompanyFact {
  label: string;
  value: string; // plain English
  /** "attention" only when a source says so itself. Missing data is always "unknown". */
  status: "ok" | "attention" | "unknown";
  source: string;
  sourceUrl: string | null; // null when nothing was looked up
  /** Up to three examples, such as contracts won. */
  examples?: { title: string; url: string }[];
}

/** An official page the user can open and search. We do not query these ourselves. */
export interface ManualCheck {
  label: string;
  why: string;
  url: string;
}

/** Address data from the company's own Impressum, e.g. to find its German state. */
export interface ImprintAddress {
  name: string;
  postcode: string | null;
  town: string | null;
  registerCourt: string | null; // the town only, e.g. "Dortmund"
}

/** Contracts and EU projects that are surely this company's: both the name and the city fit. Newest first. */
export interface PublicWork {
  company: string;
  city: string;
  items: { kind: "contract" | "eu-project"; client: string; title: string; date: string; url: string }[];
}

export interface CompanyCheck {
  facts: CompanyFact[];
  manualChecks: ManualCheck[];
  note: string;
  imprint?: ImprintAddress;
  publicWork?: PublicWork;
}

export interface CompanyCheckInput {
  name: string;
  city?: string | null;
  vatId?: string | null;
  website?: string | null;
}

export interface CompanyCheckDeps {
  fetchImpl?: typeof fetch;
  /** Reads the company's website into text, see lib/website.ts. */
  readSite?: typeof fetchSite;
  awards?: Award[];
  timeoutMs?: number; // for everything together
  /** Finished checks. Calls with their own fetch or site reader are only cached when they bring a cache. */
  cache?: CheckCache;
  /** What we remember about TED. Calls with their own fetch start fresh unless they bring one. */
  tedMemory?: TedMemory;
}

export interface TedMemory {
  pausedUntil: number; // set when TED tells us to slow down
  answers: Map<string, { until: number; answer: TedAnswer }>;
}
export const newTedMemory = (): TedMemory => ({ pausedUntil: 0, answers: new Map() });

export type CheckCache = Map<string, { until: number; check: CompanyCheck }>;

const BUDGET_MS = 3_000;
const CACHE_MS = 10 * 60_000;
const CACHE_ENTRIES = 200;
const TED_PAUSE_MS = 60_000;
const MAX_CONTRACT_REFERENCES = 10;
const MAX_PROJECT_REFERENCES = 5;

const NOTE =
  "These are single facts from public sources, not a credit rating: missing data says nothing bad about a company, and tax returns are confidential in Germany, so they are never part of this check.";

const GLEIF = "GLEIF, the global register of company identifiers (LEI)";
const GLEIF_API = "https://api.gleif.org/api/v1/lei-records";
const GLEIF_SEARCH = "https://search.gleif.org/";
const PAGE_SIZE = 100;
const REGISTER_URL = "https://www.unternehmensregister.de/en";
const SELF = "Stated by the company itself, on its website";
const TED_API = "https://api.ted.europa.eu/v3/notices/search";
const TED_PAGE = 250; // the most TED sends at once
const CORDIS_API = "https://cordis.europa.eu/datalab/sparql-api"; // documented at cordis.europa.eu/about/sparql
const CORDIS_ROWS = 500;
const VIES_URL = "https://ec.europa.eu/taxation_customs/vies/";

const MANUAL_CHECKS: ManualCheck[] = [
  {
    label: "Unternehmensregister",
    why: "Published annual accounts for financial years starting in 2022 or later. The smallest companies may only deposit a balance sheet, which costs a fee to see.",
    url: REGISTER_URL,
  },
  {
    label: "Bundesanzeiger",
    why: "Published annual accounts for financial years that started before 2022.",
    url: "https://www.bundesanzeiger.de/pub/en/start",
  },
  {
    label: "Handelsregister",
    why: "The official German company register: is the company registered, and under which number.",
    url: "https://www.handelsregister.de/",
  },
  {
    label: "VIES",
    why: "The EU's VAT number check, meant for confirming a trading partner's number.",
    url: VIES_URL,
  },
  {
    label: "EU Financial Transparency System",
    why: "Money received directly from the European Commission.",
    url: "https://ec.europa.eu/budget/financial-transparency-system/analysis.html",
  },
  {
    label: "EU state aid register",
    why: "Larger amounts of state aid granted to companies.",
    url: "https://webgate.ec.europa.eu/competition/transparency/public/search",
  },
  {
    label: "Lobbyregister",
    why: "Who represents interests towards the German parliament and government. Being listed is neutral.",
    url: "https://www.lobbyregister.bundestag.de/suche",
  },
  {
    label: "EU sanctions map",
    why: "Official EU sanctions lists.",
    url: "https://sanctionsmap.eu/",
  },
];

// ---------- Names and cities ----------

const PERSON = /(?<![\p{L}\p{N}])(e\.?\s?k(fm|fr)?\.?|inh\.?|inhaber(in)?|einzelunternehmen|einzelunternehmer(in)?|freiberufler(in)?|gbr|egbr)(?![\p{L}\p{N}])/iu;
const LONG_FORM = /(?<!\p{L})(ggmbh|gmbh|mbh|kgaa|ohg|partg|partgmbb|(europäische )?aktiengesellschaft|gesellschaft mit beschränkter haftung|kommanditgesellschaft|haftungsbeschränkt)(?!\p{L})/giu;
// Short forms are also ordinary letters, so they only count at the end or before a sign.
const SHORT_FORM = /(?<=[\s,])(ag|se|kg|ug|eg|e\.\s?g\.|e\.?\s?v\.?|b\.?\s?v\.?|n\.?v\.?|s\.?a\.?|sas|s\.?r\.?l\.?|s\.?p\.?a\.?|ltd\.?|limited|llc|inc\.?|plc|a\/s|aps|ab|oy)(?=\s*($|[&,()+/]))/giu;

const hasLegalForm = (name: string) => name.search(LONG_FORM) >= 0 || name.search(SHORT_FORM) >= 0;
const coreName = (name: string) => companyKey(name.replace(LONG_FORM, " ").replace(SHORT_FORM, " ").replace(/&\s*co\b\.?/gi, " "));

/**
 * Sole traders and small partnerships carry people's names. "Oliver Muster" and "Muster Digitalagentur" look alike
 * to code, so a name of several words without a legal form is left alone too.
 */
const maybePerson = (name: string) => PERSON.test(name) || (!hasLegalForm(name) && /[\s,]/.test(name));

const ENGLISH_CITIES: Record<string, string> = {
  munich: "munchen", cologne: "koln", nuremberg: "nurnberg", hanover: "hannover", brunswick: "braunschweig", vienna: "wien",
};

function cityKey(city: string): string {
  const key = city
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/([aou])e/g, "$1") // "Muenchen" = "München"
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}]+/gu, " ")
    .trim();
  return ENGLISH_CITIES[key] ?? key;
}

/** "Frankfurt" fits "Frankfurt am Main", but "Frankfurt (Oder)" does not. */
function cityFits(a: string, b: string): boolean {
  const [x, y] = [cityKey(a), cityKey(b)];
  return x !== "" && y !== "" && (x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `));
}

/**
 * With a legal form the full name must be equal: "Muster AG" is not "Muster GmbH".
 * Without one the rest must be equal, and only names that do have a legal form count.
 */
function nameFits(candidate: string, asked: string): boolean {
  if (hasLegalForm(asked)) return companyKey(candidate) === companyKey(asked);
  const core = coreName(asked);
  return core !== "" && hasLegalForm(candidate) && coreName(candidate) === core;
}

type Place = string | null | undefined;

/**
 * Picks the entries that are about this company, or says why we cannot tell.
 * `places` are the towns an entry names; with none, only the name can be compared.
 */
function pick<T>(items: T[], name: string, city: string | null, read: (item: T) => { name: string; places: Place[] }):
  { kind: "found"; sure: T[]; others: T[]; byName: boolean } | { kind: "none" } | { kind: "unclear"; why: string } {
  const same = items.map((item) => ({ item, ...read(item) })).filter((x) => nameFits(x.name, name));
  if (same.length === 0) return { kind: "none" };
  if (new Set(same.map((x) => companyKey(x.name))).size > 1)
    return { kind: "unclear", why: "Ambiguous: several companies with different legal forms fit this name." };
  const here = city ? same.filter((x) => x.places.some((p) => p && cityFits(p, city))) : [];
  const placed = same.filter((x) => x.places.some(Boolean));
  if (city && here.length === 0 && placed.length > 0)
    return { kind: "unclear", why: "Not matched: this name is listed in another city only, which may be a different company." };
  // An entry with several towns also names other companies, so only single towns show a conflict.
  const towns = new Set(placed.filter((x) => x.places.length === 1).map((x) => cityKey(x.places[0]!)));
  if (!city && towns.size > 1)
    return { kind: "unclear", why: "Ambiguous: this name is listed in different cities. Add the city to narrow it down." };
  if (here.length === 0 && !hasLegalForm(name))
    return { kind: "unclear", why: "Not matched: add the legal form or the city so that we can be sure which company is meant." };
  const sure = here.length > 0 ? here : same;
  return { kind: "found", sure: sure.map((x) => x.item), others: same.filter((x) => !sure.includes(x)).map((x) => x.item), byName: here.length === 0 };
}

const day = (date: string) => date.slice(0, 10);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// ---------- GLEIF ----------

interface LeiRecord {
  id: string;
  attributes: {
    entity: {
      legalName: { name: string };
      legalAddress?: { city?: string | null; postalCode?: string | null; country?: string | null };
      headquartersAddress?: { city?: string | null };
      registeredAs?: string | null;
      legalForm?: { id?: string | null };
      category?: string | null;
      status?: string | null;
      eventGroups?: { events?: { type?: string; status?: string; effectiveDate?: string | null }[] }[] | null;
    };
    registration: { status: string; lastUpdateDate?: string | null };
  };
}

const LEGAL_FORMS: Record<string, string> = {
  "2HBR": "GmbH (limited company)",
  "6QQB": "AG (stock corporation)",
  SGST: "SE (European stock corporation)",
  "8Z6G": "KG (limited partnership)",
};
const SOLE_TRADER_FORM = "OL20";
const TROUBLE: Record<string, string> = { INSOLVENCY: "an insolvency", BANKRUPTCY: "a bankruptcy", LIQUIDATION: "a liquidation", DISSOLUTION: "a dissolution" };

interface LeiAnswer { records: LeiRecord[]; more: boolean }

async function loadLei(name: string, fetchImpl: typeof fetch, signal: AbortSignal): Promise<LeiAnswer> {
  const query = new URLSearchParams({ "filter[entity.legalName]": name, "page[size]": String(PAGE_SIZE) });
  const res = await fetchImpl(`${GLEIF_API}?${query}`, { signal, headers: { accept: "application/vnd.api+json" } });
  if (!res.ok) throw new Error(`GLEIF answered ${res.status}`);
  const body = (await res.json()) as { data: LeiRecord[]; meta?: { pagination?: { total?: number } } };
  // The search is loose ("adesso" finds 16 companies), so `findLei` compares every record again.
  const records = body.data.filter(({ attributes: { entity, registration } }) =>
    entity.category !== "SOLE_PROPRIETOR" &&
    entity.legalForm?.id !== SOLE_TRADER_FORM &&
    /^(ISSUED|LAPSED|RETIRED|MERGED)$/.test(registration.status));
  return { records, more: (body.meta?.pagination?.total ?? 0) > body.data.length };
}

/** The one matching record, or a sentence on why there is none. */
function findLei({ records, more }: LeiAnswer, name: string, city: string | null): LeiRecord | string {
  const sameName = records.filter((r) => nameFits(r.attributes.entity.legalName.name, name));
  const found = sameName.filter(({ attributes: { entity } }) =>
    !city || [entity.legalAddress?.city, entity.headquartersAddress?.city].some((c) => c && cityFits(c, city)));
  if (found.length > 1 || more) return "Ambiguous: several register entries could fit this name, so we show none of them.";
  if (found.length === 0)
    return sameName.length > 0
      ? "Not matched: the register lists this name in another city only, which may be a different company."
      : "No entry found. Many small companies have none, so this says nothing about the company.";
  if (!city && !hasLegalForm(name)) return "Not matched: add the legal form or the city so that we can be sure which company is meant.";
  return found[0];
}

function leiFacts({ id, attributes: { entity, registration } }: LeiRecord, city: string | null): CompanyFact[] {
  const fact = (label: string, value: string, status: CompanyFact["status"] = "ok"): CompanyFact => ({
    label, value, status, source: GLEIF, sourceUrl: `${GLEIF_SEARCH}#/record/${encodeURIComponent(id)}`,
  });
  const place = entity.legalAddress?.city;
  const who = `${entity.legalName.name}${place ? `, ${place}` : ""}`;
  const facts: CompanyFact[] = [];

  if (entity.status === "ACTIVE")
    facts.push(fact("Register entry", `${who} is listed as active.${city ? "" : " Matched by name only, so please confirm the city."}`));
  else if (entity.status === "INACTIVE")
    facts.push(fact("Register entry", `${who} is listed as no longer active. A merger or a new legal form can be the reason.`, "attention"));
  else facts.push(fact("Register entry", `${who} is listed without a clear status.`, "unknown"));

  for (const event of (entity.eventGroups ?? []).flatMap((g) => g.events ?? [])) {
    const what = TROUBLE[event.type ?? ""];
    if (what && /^(IN_PROGRESS|COMPLETED)$/.test(event.status ?? ""))
      facts.push(fact("Event on record", `The register records ${what}${event.effectiveDate ? ` dated ${day(event.effectiveDate)}` : ""}. Please check the Handelsregister.`, "attention"));
  }
  const form = LEGAL_FORMS[entity.legalForm?.id ?? ""];
  if (form) facts.push(fact("Legal form", form));
  if (entity.registeredAs) facts.push(fact("Company register number", entity.registeredAs));
  // Street lines can hold "c/o" and a person's name, so only the town is shown.
  if (place) facts.push(fact("Registered seat", [entity.legalAddress?.postalCode, place, entity.legalAddress?.country && `(${entity.legalAddress.country})`].filter(Boolean).join(" ")));

  const updated = registration.lastUpdateDate ? ` Last updated ${day(registration.lastUpdateDate)}.` : "";
  facts.push(
    registration.status === "ISSUED"
      ? fact("Company identifier (LEI)", `${id}, up to date.${updated}`)
      : fact("Company identifier (LEI)", `${id}, not currently renewed, so the details above may be out of date.${updated} This alone is not a bad sign.`, "unknown"),
  );
  return facts;
}

// ---------- The company's own Impressum ----------

interface Imprint {
  url: string;
  name: string;
  city: string | null;
  postcode: string | null;
  register: string | null; // "HRB 12345"
  court: string | null;
  vatId: string | null;
}

const LEGAL_FORM_WORD = "(?:gGmbH|GmbH|AG|SE|KGaA|KG|OHG|UG|eG|e\\.\\s?V\\.|Aktiengesellschaft)(?:\\s*&\\s*Co\\.?\\s*(?:KGaA|KG|OHG))?";
/** From here on an Impressum names insurers, agencies and the like, with towns of their own. */
const OTHER_PARTIES = /haftpflicht|versicherer|streitbeilegung|streitschlichtung|umsetzung|konzeption|webdesign|webagentur|realisierung|hosting|aufsichtsbehörde|datenschutzbeauftragt|data protection officer|supervisory authority|liability insurance|dispute resolution/i;
const segmentsOf = (line: string) => line.split(/[|·•,;:–—]|\s-\s/).map((s) => s.replace(/^\s*(?:©|\(c\)|copyright|\d{4}|die|der)\s+/gi, "").trim()).filter(Boolean);
/** The value when a page states exactly one, so that we never pick between two. */
const only = (values: string[]) => (new Set(values).size === 1 ? values[0] : null);

/**
 * The company's full name if this line states it, else null. In running text, "Hans Muster GmbH" is not
 * "Muster GmbH", so the name must start the text or follow a small word such as "der".
 */
function statedName(line: string, asked: string): string | null {
  const whole = segmentsOf(line).find((s) => hasLegalForm(s) && s.length <= 120 && nameFits(s, asked));
  if (whole) return whole;
  const words = asked.split(" ").map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+");
  const form = hasLegalForm(asked) ? "" : `\\s+${LEGAL_FORM_WORD}`;
  // "Muster GmbH in Bonn" is fine, "Muster GmbH Holding" may be another company.
  const start = new RegExp(`^(${words}${form})(?=\\s(.))`, "iu").exec(line);
  if (start && /\p{Ll}/u.test(start[2]) && nameFits(start[1], asked)) return start[1];
  const m = new RegExp(`(?:^|[\\s(])(?:der|die|das|den|the|of|by|von|ist|für|©|\\d{4})\\s+(${words}${form})(?![\\p{L}\\p{N}-]|\\s*(?:&|und)\\s*Co)`, "iu").exec(line);
  return m && nameFits(m[1], asked) ? m[1] : null;
}

/** Reads the Impressum with fixed patterns only. People, emails and phone numbers are never picked up. */
function readImprint(site: string, asked: string, city: string | null): Imprint | string {
  const pages = site.split(/\n\n(?=\[)/);
  const page = pages.find((p) => p.startsWith("[imprint page: "));
  if (!page) return "We found no Impressum on the website.";
  const [head, ...lines] = page.split("\n");

  const registers = lines.flatMap((l) => [...l.matchAll(/\bHR\s?([AB])\b[^\d\n]{0,20}(\d(?:[ .]?\d){1,7})(\s?[A-Z]{1,2}(?![\p{L}\p{N}]))?/gu)]
    .map((m) => `HR${m[1]} ${m[2].replace(/\D/g, "")}${m[3] ? ` ${m[3].trim()}` : ""}`));
  const vatIds = lines.flatMap((l) => (l.match(/\bDE\s?\d{3}\s?\d{3}\s?\d{3}\b/g) ?? []).map((v) => v.replace(/\s/g, "")));

  // The first company named must be the one asked for. Otherwise the numbers below may be someone else's.
  const end = lines.findIndex((l) => /\bHR\s?[AB]\b|\bDE\s?\d{3}\s?\d{3}/.test(l) || OTHER_PARTIES.test(l));
  const top = end < 0 ? lines : lines.slice(0, end + 1);
  const named = top.map((l) => statedName(l, asked)).filter((n) => n !== null);
  const stranger = top.some((l) => segmentsOf(l).some((s) => s.length <= 80 && hasLegalForm(s)) && !statedName(l, asked));
  // lib/website.ts drops lines that another page has already shown, often the name in the footer.
  const elsewhere = () => site.split("\n").map((l) => statedName(l, asked)).filter((n) => n !== null);
  const names = named.length > 0 ? named : elsewhere();
  if (stranger || names.length === 0 || new Set(names.map(companyKey)).size > 1)
    return "Not matched: we could not read this company's name in the website's Impressum automatically. That says nothing about the company.";

  const others = lines.findIndex((l) => OTHER_PARTIES.test(l));
  const towns = (others < 0 ? lines : lines.slice(0, others)).flatMap(segmentsOf).flatMap((s) => {
    const m = /(?:^|\s)(?:D-|DE-)?(\d{5})\s+(\p{Lu}[\p{L} .()/-]{1,40})$/u.exec(s.replace(/\s+(?:Tel|Telefon|Fax|E-Mail|Deutschland|Germany)\b.*$/i, ""));
    return m ? [{ postcode: m[1], name: m[2].trim() }] : [];
  });
  const town = city ? towns.find((t) => cityFits(t.name, city)) : towns[0];
  if (city && towns.length > 0 && !town) return "Not matched: the website's Impressum states another city, so it may be a different company.";

  const courts = lines.flatMap((l) => [...l.matchAll(/(?:Amtsgericht(?:e?s)?|Registergericht)[\s:]+(?!Amtsgericht|Register|Handels|Nummer|HR[AB]|Gesch|Umsatz)((?:Bad\s)?\p{Lu}[\p{L}-]+(?:\sam\sMain|\s\([\p{L} ]+\))?)/gu)].map((m) => m[1]));
  return {
    url: head.slice("[imprint page: ".length, -1),
    name: names[0],
    city: town?.name ?? null,
    postcode: town?.postcode ?? null,
    register: only(registers),
    court: only(courts),
    vatId: only(vatIds),
  };
}

const registerKey = (s: string) => /HR\s?([AB])\D{0,10}(\d(?:[ .]?\d)*)/i.exec(s)?.slice(1).join("").replace(/[ .]/g, "").toUpperCase();
const numbersOf = (imprint: Imprint, lei: LeiRecord | null) => [registerKey(imprint.register ?? ""), registerKey(lei?.attributes.entity.registeredAs ?? "")] as const;

function imprintFacts(imprint: Imprint, lei: LeiRecord | null): CompanyFact[] {
  const fact = (label: string, value: string, status: CompanyFact["status"] = "ok"): CompanyFact => ({ label, value, status, source: SELF, sourceUrl: imprint.url });
  const facts = [fact("Name in the Impressum", `${imprint.name}${imprint.city ? `, ${imprint.city}` : ""}`)];
  if (imprint.register) {
    const [ours, theirs] = numbersOf(imprint, lei);
    const compared = !theirs ? "" : ours === theirs ? " This is the same number as in the LEI register." : " The LEI register shows another number. Numbers change when a company moves, so please check the Handelsregister.";
    facts.push(fact("Register number in the Impressum", `${imprint.register}${imprint.court ? `, Amtsgericht ${imprint.court}` : ""}.${compared}`, theirs && ours !== theirs ? "unknown" : "ok"));
  }
  if (imprint.vatId) facts.push(fact("VAT number in the Impressum", `${imprint.vatId}. We have not checked whether it is valid.`));
  return facts;
}

// ---------- Contracts won ----------

interface Win { id: string; procedure: string; title: string; buyer: string; date: string; names: string[]; places: Place[]; url: string }
interface TedAnswer { wins: Win[]; more: boolean }
const UNKNOWN_BUYER = "unknown buyer";

/** TED texts are {language: string or list}. Prefer German, then English, then anything. */
function texts(v: unknown): string[] {
  const one = v && typeof v === "object" && !Array.isArray(v) ? ((v as Record<string, unknown>).deu ?? (v as Record<string, unknown>).eng ?? Object.values(v)[0]) : v;
  return one == null ? [] : (Array.isArray(one) ? one : [one]).map(String);
}

async function loadTed(name: string, fetchImpl: typeof fetch, signal: AbortSignal, memory: TedMemory): Promise<TedAnswer> {
  const safe = name.replace(/["\\*?~=<>()[\]{}]/g, " ").trim(); // nothing may end the quoted text
  const body = JSON.stringify({
    query: `winner-name="${safe}" AND notice-type IN (can-standard can-social can-desg can-tran) SORT BY publication-date DESC`,
    fields: ["publication-number", "publication-date", "title-proc", "buyer-name", "winner-name", "winner-city", "procedure-identifier"],
    limit: TED_PAGE, page: 1, scope: "ALL",
  });
  const known = memory.answers.get(safe.toLowerCase());
  if (known && known.until > Date.now()) return known.answer;
  if (memory.pausedUntil > Date.now()) throw new Error("TED asked us to slow down");

  // One request only. When it fails, the next check of this company may try again.
  const res = await fetchImpl(TED_API, { method: "POST", headers: { "Content-Type": "application/json" }, body, signal });
  if (res.status === 429) { memory.pausedUntil = Date.now() + TED_PAUSE_MS; pauseTed(fetchImpl); } // the tender search and the history pause too
  const data = JSON.parse(await res.text()) as { notices?: Record<string, unknown>[]; totalNoticeCount?: number };
  if (!res.ok || !Array.isArray(data.notices)) throw new Error(`TED answered ${res.status}`);
  const wins = data.notices.map((n): Win => {
    const id = texts(n["publication-number"])[0] ?? "";
    return {
      id,
      procedure: texts(n["procedure-identifier"])[0] ?? id,
      title: texts(n["title-proc"])[0] ?? "Untitled contract",
      buyer: texts(n["buyer-name"])[0] ?? UNKNOWN_BUYER,
      date: day(texts(n["publication-date"])[0] ?? ""),
      names: [...new Set(texts(n["winner-name"]))],
      places: texts(n["winner-city"]),
      url: `https://ted.europa.eu/en/notice/-/detail/${encodeURIComponent(id)}`,
    };
  });
  const answer = { wins, more: (data.totalNoticeCount ?? 0) > wins.length };
  if (memory.answers.size >= CACHE_ENTRIES) memory.answers.delete(memory.answers.keys().next().value!);
  memory.answers.set(safe.toLowerCase(), { until: Date.now() + CACHE_MS, answer });
  return answer;
}

const sampleWins = (awards: Award[]): Win[] =>
  awards.flatMap((a) => a.winners.map((w) => ({
    // One procurement is often published as one notice per lot (one cloud tender has 39). They count once, as in lib/competition.ts.
    id: a.id, procedure: `${a.buyer}|${a.title.replace(/\blos\s*\d+/gi, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")}|${a.publishedAt}`, title: a.title, buyer: a.buyer, date: a.publishedAt, names: [w.name], places: w.city ? [w.city] : [], url: a.url,
  })));

interface Judged { fact: CompanyFact; work: PublicWork["items"] }

/** One number only. `live` is null when our saved sample already knows the company, so TED was not asked. */
function contractsFact(name: string, city: string | null, live: Loaded<TedAnswer> | null, awards: Award[]): Judged {
  const judge = (wins: Win[], more: boolean, source: string, scope: string): Judged & { kind: string } => {
    const fact = (value: string, status: CompanyFact["status"], rest: Partial<CompanyFact> = {}): CompanyFact => ({
      label: "Public contracts won", value, status, source, sourceUrl: "https://ted.europa.eu/en/", ...rest,
    });
    // A notice can have many winners. Each becomes its own entry, and those with another name drop out.
    const result = pick(wins.flatMap((win) => win.names.map((n) => ({ win, n }))), name, city, ({ win, n }) => ({ name: n, places: win.places }));
    if (result.kind === "unclear") return { kind: result.kind, work: [], fact: fact(result.why, "unknown") };
    if (result.kind === "none")
      return { kind: result.kind, work: [], fact: fact(`No contract found ${scope.startsWith("in") ? "" : "among those "}${scope}. Smaller contracts are not published there, so this says nothing about the company.`, "unknown") };
    const contracts = [...new Map(result.sure.map(({ win }) => [win.procedure, win] as const).reverse()).values()].sort((a, b) => b.date.localeCompare(a.date));
    const counted = new Set(contracts.map((c) => c.procedure));
    const others = new Set(result.others.map(({ win }) => win.procedure).filter((p) => !counted.has(p))).size;
    const value =
      `Named as a winner in ${more ? "at least " : ""}${plural(contracts.length, "award procedure", "award procedures")} ${scope}, most recently on ${contracts[0].date} (${contracts[0].buyer}).` +
      (others > 0 ? ` ${others} more with the same name but no city or another city ${others === 1 ? "is" : "are"} not counted.` : "") +
      (result.byName ? " Matched by name only." : "");
    const titles = new Set<string>();
    const examples = contracts.filter((c) => !titles.has(c.title) && titles.add(c.title)).slice(0, 3).map(({ title, url }) => ({ title, url }));
    // With several winners and several towns in one notice, we cannot tell whose town it is.
    const work = result.byName ? [] : contracts.filter((c) => c.buyer !== UNKNOWN_BUYER && (c.names.length === 1 || new Set(c.places).size === 1))
      .map((c) => ({ kind: "contract" as const, client: c.buyer, title: c.title, date: c.date, url: c.url }));
    return { kind: result.kind, work, fact: fact(value, "ok", { sourceUrl: contracts[0].url, examples }) };
  };

  const saved = judge(sampleWins(awards), false, "TED, the EU tender journal (our saved sample of German awards)", "in our saved sample of German awards");
  if (!live || saved.kind === "found") return saved;
  if (live.value) return judge(live.value.wins, live.value.more, "TED, the EU tender journal", "published in the EU since late 2023, across all sectors");
  return { work: [], fact: { ...saved.fact, value: `${failed(live)} Our saved sample of German awards does not list this company.`, source: "TED, the EU tender journal" } };
}

// ---------- EU research projects ----------

interface Project { name: string; city: string | null; id: string; title: string; start: string }

async function loadProjects(name: string, fetchImpl: typeof fetch, signal: AbortSignal): Promise<Project[]> {
  // Only letters and digits reach the query. The search is loose again, `pick` compares the full names.
  const words = (name.match(/[\p{L}\p{N}]{2,}/gu) ?? []).slice(0, 10).map((w) => `'${w}'`).join(" AND ");
  if (!words) return [];
  // "hasInvolvedParty" lists the participants of a project, so mentions in a text do not count.
  const query = `PREFIX eurio: <http://data.europa.eu/s66#>
SELECT DISTINCT ?name ?city ?id ?title ?start WHERE {
  ?org eurio:legalName ?name . ?name bif:contains "${words}" .
  ?role eurio:isRoleOf ?org . ?project eurio:hasInvolvedParty ?role ; a eurio:Project ; eurio:title ?title ; eurio:identifier ?id .
  OPTIONAL { ?project eurio:startDate ?start } OPTIONAL { ?org eurio:hasSite/eurio:hasAddress/eurio:addressLocality ?city }
} ORDER BY DESC(?start) LIMIT ${CORDIS_ROWS}`;
  const res = await fetchImpl(CORDIS_API, { method: "POST", headers: { accept: "application/sparql-results+json" }, body: new URLSearchParams({ query }), signal });
  if (!res.ok) throw new Error(`CORDIS answered ${res.status}`);
  const data = (await res.json()) as { results: { bindings: Record<string, { value: string } | undefined>[] } };
  return data.results.bindings.map((b) => ({ name: b.name?.value ?? "", city: b.city?.value ?? null, id: b.id?.value ?? "", title: b.title?.value ?? "", start: b.start?.value ?? "" }));
}

function projectsFact(name: string, city: string | null, live: Loaded<Project[]>): Judged {
  const fact = (value: string, status: CompanyFact["status"], rest: Partial<CompanyFact> = {}, work: Judged["work"] = []): Judged => ({
    fact: { label: "EU research projects", value, status, source: "CORDIS, the EU research project database", sourceUrl: "https://cordis.europa.eu/", ...rest },
    work,
  });
  if (!live.value) return fact(failed(live), "unknown");
  const result = pick(live.value, name, city, (p) => ({ name: p.name, places: p.city ? [p.city] : [] }));
  if (result.kind === "unclear") return fact(result.why, "unknown");
  if (result.kind === "none") return fact("No project found with this company as a participant. Most companies have none, and the newest projects may be missing.", "unknown");
  const projects = [...new Map(result.sure.map((p) => [p.id, p])).values()];
  const links = projects.map((p) => ({ title: p.title, url: `https://cordis.europa.eu/project/id/${encodeURIComponent(p.id)}` }));
  const examples = links.slice(0, 3);
  const work = result.byName ? [] : links.map((l, i) => ({ kind: "eu-project" as const, client: "European Union (research funding)", ...l, date: day(projects[i].start) }));
  const latest = projects[0].start ? `, the latest starting on ${day(projects[0].start)}` : "";
  return fact(
    `Listed as a participant in ${live.value.length >= CORDIS_ROWS ? "at least " : ""}${plural(projects.length, "project", "projects")}${latest}.${result.byName ? " Matched by name only." : ""}`,
    "ok", { sourceUrl: examples[0].url, examples }, work,
  );
}

// ---------- All together ----------

interface Loaded<T> { value: T | null; late: boolean }

const failed = (source: Loaded<unknown>) => (source.late ? "This source did not answer in time." : "This source could not be reached right now.");

/** Never rejects, and gives up on time even when the request ignores the abort signal. */
async function load<T>(run: (signal: AbortSignal) => Promise<T>, ms: number): Promise<Loaded<T>> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Loaded<T>>((resolve) => {
    timer = setTimeout(() => {
      resolve({ value: null, late: true });
      controller.abort();
    }, ms);
  });
  const work = Promise.resolve().then(() => run(controller.signal)).then((value) => ({ value, late: false }), () => ({ value: null, late: false }));
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

const sharedCache: CheckCache = new Map();
const sharedTedMemory = newTedMemory();

/** Never throws: a source that fails or is too slow becomes "unknown" and does not hold up the others. */
export async function checkCompany(input: CompanyCheckInput, deps: CompanyCheckDeps = {}): Promise<CompanyCheck> {
  const { fetchImpl = fetch, readSite = fetchSite, awards = awardData as Award[], timeoutMs = BUDGET_MS } = deps;
  const cache = deps.cache ?? (deps.fetchImpl || deps.readSite || deps.awards ? undefined : sharedCache);
  const tedMemory = deps.tedMemory ?? (deps.fetchImpl ? newTedMemory() : sharedTedMemory);
  const name = (input.name ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const city = input.city?.trim() || null;
  const website = input.website?.trim() || null;
  const vatId = input.vatId?.trim() || null;

  if (!name || maybePerson(name)) {
    const value = name
      ? "Not checked. This name may belong to a person, and we only check companies. If it is a company, add its legal form, such as GmbH."
      : "Not checked. No company name was given.";
    return { facts: [{ label: "Company check", value, status: "unknown", source: "None", sourceUrl: null }], manualChecks: [], note: NOTE };
  }

  const key = JSON.stringify([name.toLowerCase(), city?.toLowerCase(), website, Boolean(vatId)]);
  const cached = cache?.get(key);
  if (cached && cached.until > Date.now()) return structuredClone(cached.check);

  // TED often tells us to slow down, so it is only asked about companies our saved sample does not know.
  const inSample = awards.some((a) => a.winners.some((w) => nameFits(w.name, name)));
  const siteBudget = timeoutMs * 0.93; // a little less, so that the pages read so far still count
  const started = Date.now();
  const [lei, ted, projects, site] = await Promise.all([
    load((signal) => loadLei(name, fetchImpl, signal), timeoutMs),
    inSample ? null : load((signal) => loadTed(name, fetchImpl, signal, tedMemory), timeoutMs),
    load((signal) => loadProjects(name, fetchImpl, signal), timeoutMs),
    website ? load(async () => {
      const outOfTime = () => Date.now() - started >= siteBudget - 20;
      const text = await readSite(website, undefined, siteBudget).catch((error) => { if (outOfTime()) return ""; throw error; });
      return { text, cutShort: outOfTime() && !text.includes("[imprint page: ") };
    }, timeoutMs) : null,
  ]);

  // The Impressum comes first: it can supply the full name and the city that the other matches need.
  const imprint = site?.value && !site.value.cutShort ? readImprint(site.value.text, name, city) : null;
  const self = imprint && typeof imprint !== "string" ? imprint : null;
  const fullName = self && !hasLegalForm(name) ? self.name : name;
  const entry = lei.value ? findLei(lei.value, fullName, city ?? self?.city ?? null) : failed(lei);
  const record = typeof entry === "string" ? null : entry;
  const town = city ?? self?.city ?? record?.attributes.entity.legalAddress?.city ?? null;

  // A town taken from GLEIF rests on the name alone, unless the Impressum states the same register number.
  const [ours, theirs] = self ? numbersOf(self, record) : [];
  const sureCity = city ?? self?.city ?? (ours && ours === theirs ? town : null);
  const contracts = contractsFact(fullName, town, ted, awards);
  const research = projectsFact(fullName, town, projects);

  const unknown = (label: string, value: string, source: string, sourceUrl: string): CompanyFact => ({ label, value, status: "unknown", source, sourceUrl });
  const facts = [
    ...(typeof entry === "string" ? [unknown("Register entry", entry, GLEIF, GLEIF_SEARCH)] : leiFacts(entry, city ?? self?.city ?? null)),
    ...(self ? imprintFacts(self, record) : []),
    ...(site && !self ? [{ ...unknown("Impressum", typeof imprint === "string" ? imprint : failed({ value: null, late: site.late || Boolean(site.value) }), SELF, ""), sourceUrl: null }] : []),
    contracts.fact,
    research.fact,
    unknown("Annual accounts", "Not checked automatically, because the register's site asks automated tools to stay out of its search. You can look them up yourself.", "Unternehmensregister", REGISTER_URL),
  ];
  if (vatId)
    facts.push(unknown("VAT number", "Not checked automatically, because the EU allows this service only for confirming a trading partner's number.", "VIES", VIES_URL));

  const check: CompanyCheck = { facts, manualChecks: MANUAL_CHECKS, note: NOTE };
  if (self) check.imprint = { name: self.name, postcode: self.postcode, town: self.city, registerCourt: self.court };
  const items = [...contracts.work, ...research.work];
  if (sureCity && items.length > 0) check.publicWork = { company: fullName, city: sureCity, items };
  const complete = [lei, ted, projects, site].every((s) => !s || s.value) && !site?.value?.cutShort;
  if (cache && complete) {
    cache.delete(key);
    if (cache.size >= CACHE_ENTRIES) cache.delete(cache.keys().next().value!);
    cache.set(key, { until: Date.now() + CACHE_MS, check: structuredClone(check) });
  }
  return check;
}

// ---------- Into the profile ----------

const sameText = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** The same project, perhaps told a little differently by the user or the website. */
function isSameReference(a: Reference, b: Reference): boolean {
  const [x, y] = [sameText(a.description), sameText(b.description)];
  return x === y || (sameText(a.client) === sameText(b.client) && x !== "" && y !== "" && (x.includes(y) || y.includes(x)));
}

/**
 * Adds what is public to a profile: contracts won, EU projects and a missing city. What the user or the website
 * said always stays as it is, and nothing is added when the check may be about another company.
 */
export function enrichProfile(profile: Profile, check: CompanyCheck): Profile {
  const isOurs = (name: string) => nameFits(name, profile.companyName) || nameFits(profile.companyName, name);
  const fits = (city: string | null) => !profile.city?.trim() || (city !== null && cityFits(city, profile.city));
  const imprint = check.imprint && isOurs(check.imprint.name) ? check.imprint : null;
  const work = check.publicWork && isOurs(check.publicWork.company) && fits(check.publicWork.city) ? check.publicWork : null;

  const references = [...profile.references];
  const add = (kind: PublicWork["items"][number]["kind"], max: number) => {
    const found: Reference[] = [];
    for (const item of work?.items ?? []) {
      const reference = { client: item.client, description: item.title, publicSector: true };
      if (item.kind === kind && found.length < max && !found.some((r) => isSameReference(r, reference))) found.push(reference);
    }
    const fresh = found.filter((r) => !references.some((known) => isSameReference(known, r)));
    // The date of the award, so a check can tell recent work from old. It does not say that the work is finished.
    references.push(...fresh.map((r) => {
      const date = kind === "contract" ? work?.items.find((i) => i.kind === kind && i.client === r.client && i.title === r.description)?.date : undefined;
      return /^\d{4}-\d{2}/.test(date ?? "") ? { ...r, description: `${r.description} (contract award published ${date!.slice(0, 7)})` } : r;
    }));
  };
  add("contract", MAX_CONTRACT_REFERENCES);
  add("eu-project", MAX_PROJECT_REFERENCES);
  return { ...profile, city: profile.city?.trim() ? profile.city : (imprint?.town ?? work?.city ?? profile.city), references };
}
