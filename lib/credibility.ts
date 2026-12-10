import awardData from "../data/awards.json";
import { companyKey } from "./competition";
import type { Award } from "./types";

// Public facts about one company, each with its source. Not a credit rating.
// A wrong match could harm a real company, so every doubt ends in "unknown".

export interface CompanyFact {
  label: string;
  value: string; // plain English
  /** "attention" only when a source says so itself. Missing data is always "unknown". */
  status: "ok" | "attention" | "unknown";
  source: string;
  sourceUrl: string | null; // null when nothing was looked up
}

/** An official page the user can open and search. We do not query these ourselves. */
export interface ManualCheck {
  label: string;
  why: string;
  url: string;
}

export interface CompanyCheck {
  facts: CompanyFact[];
  manualChecks: ManualCheck[];
  note: string;
}

export interface CompanyCheckInput {
  name: string;
  city?: string | null;
  vatId?: string | null;
}

export interface CompanyCheckDeps {
  fetchImpl?: typeof fetch;
  awards?: Award[];
  timeoutMs?: number;
}

const NOTE =
  "These are single facts from public sources, not a credit rating: missing data says nothing bad about a company, and tax returns are confidential in Germany, so they are never part of this check.";

const GLEIF = "GLEIF, the global register of company identifiers (LEI)";
const GLEIF_API = "https://api.gleif.org/api/v1/lei-records";
const GLEIF_SEARCH = "https://search.gleif.org/";
const PAGE_SIZE = 100;
const REGISTER_URL = "https://www.unternehmensregister.de/en";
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

async function leiFacts(name: string, city: string | null, fetchImpl: typeof fetch, signal: AbortSignal): Promise<CompanyFact[]> {
  const unknown = (value: string): CompanyFact[] => [
    { label: "Register entry", value, status: "unknown", source: GLEIF, sourceUrl: GLEIF_SEARCH },
  ];
  const query = new URLSearchParams({ "filter[entity.legalName]": name, "page[size]": String(PAGE_SIZE) });
  const res = await fetchImpl(`${GLEIF_API}?${query}`, { signal, headers: { accept: "application/vnd.api+json" } });
  if (!res.ok) throw new Error(`GLEIF answered ${res.status}`);
  const body = (await res.json()) as { data: LeiRecord[]; meta?: { pagination?: { total?: number } } };

  // The search is loose ("adesso" finds 16 companies), so every record is compared again here.
  const sameName = body.data.filter(({ attributes: { entity, registration } }) =>
    nameFits(entity.legalName.name, name) &&
    entity.category !== "SOLE_PROPRIETOR" &&
    entity.legalForm?.id !== SOLE_TRADER_FORM &&
    /^(ISSUED|LAPSED|RETIRED|MERGED)$/.test(registration.status));
  const found = sameName.filter(({ attributes: { entity } }) =>
    !city || [entity.legalAddress?.city, entity.headquartersAddress?.city].some((c) => c && cityFits(c, city)));

  if (found.length > 1 || (body.meta?.pagination?.total ?? 0) > body.data.length)
    return unknown("Ambiguous: several register entries could fit this name, so we show none of them.");
  if (found.length === 0)
    return unknown(
      sameName.length > 0
        ? "Not matched: the register lists this name in another city only, which may be a different company."
        : "No entry found. Many small companies have none, so this says nothing about the company.",
    );
  if (!city && !hasLegalForm(name))
    return unknown("Not matched: add the legal form or the city so that we can be sure which company is meant.");

  const { id, attributes: { entity, registration } } = found[0];
  const fact = (label: string, value: string, status: CompanyFact["status"] = "ok"): CompanyFact => ({
    label, value, status, source: GLEIF, sourceUrl: `${GLEIF_SEARCH}#/record/${encodeURIComponent(id)}`,
  });
  const day = (date: string) => date.slice(0, 10);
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

// ---------- Our own award data ----------

function awardFact(name: string, city: string | null, awards: Award[]): CompanyFact {
  const fact = (value: string, status: CompanyFact["status"], sourceUrl = "https://ted.europa.eu/en/"): CompanyFact => ({
    label: "Public contracts won", value, status, source: `TED, the EU tender journal (our sample of ${awards.length} German IT award notices)`, sourceUrl,
  });

  const wins = awards.flatMap((award) => award.winners.filter((w) => nameFits(w.name, name)).map((winner) => ({ award, winner })));
  if (wins.length === 0) return fact("No win found in our sample. It covers only larger German IT contracts, so this says nothing about the company.", "unknown");

  const count = (list: typeof wins) => new Set(list.map((w) => w.award.id)).size;
  const notices = (n: number) => `${n} ${n === 1 ? "notice" : "notices"}`;
  if (new Set(wins.map((w) => companyKey(w.winner.name))).size > 1)
    return fact("Ambiguous: several companies with different legal forms fit this name.", "unknown");

  const here = city ? wins.filter((w) => w.winner.city && cityFits(w.winner.city, city)) : [];
  const elsewhere = wins.filter((w) => w.winner.city && !here.includes(w));
  if (city && here.length === 0 && elsewhere.length > 0)
    return fact("Not matched: the notices list this name in another city only, which may be a different company.", "unknown");
  if (!city && new Set(elsewhere.map((w) => cityKey(w.winner.city!))).size > 1)
    return fact(`Ambiguous: ${notices(count(wins))} name this company in different cities. Add the city to narrow it down.`, "unknown");
  if (here.length === 0 && !hasLegalForm(name))
    return fact("Not matched: add the legal form so that we can be sure which company is meant.", "unknown");

  const sure = here.length > 0 ? here : wins;
  const latest = sure.reduce((a, b) => (b.award.publishedAt > a.award.publishedAt ? b : a)).award;
  const others = count(wins) - count(sure);
  return fact(
    `Named as a winner in ${notices(count(sure))}, most recently on ${latest.publishedAt} (${latest.buyer}).` +
      (others > 0 ? ` Another ${notices(others)} with the same name but no city or another city ${others === 1 ? "is" : "are"} not counted.` : "") +
      (here.length === 0 ? " Matched by name only." : ""),
    "ok",
    latest.url,
  );
}

// ---------- All together ----------

/** Never throws: a source that fails or is too slow becomes "unknown". */
export async function checkCompany(input: CompanyCheckInput, deps: CompanyCheckDeps = {}): Promise<CompanyCheck> {
  const { fetchImpl = fetch, awards = awardData as Award[], timeoutMs = 6000 } = deps;
  const name = (input.name ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const city = input.city?.trim() || null;

  if (!name || maybePerson(name)) {
    const value = name
      ? "Not checked. This name may belong to a person, and we only check companies. If it is a company, add its legal form, such as GmbH."
      : "Not checked. No company name was given.";
    return { facts: [{ label: "Company check", value, status: "unknown", source: "None", sourceUrl: null }], manualChecks: [], note: NOTE };
  }

  const [lei, won] = await Promise.all([
    withTimeout((signal) => leiFacts(name, city, fetchImpl, signal), timeoutMs).catch((): CompanyFact[] => [
      { label: "Register entry", value: "The register could not be reached right now.", status: "unknown", source: GLEIF, sourceUrl: GLEIF_SEARCH },
    ]),
    awardFact(name, city, awards),
  ]);

  const facts = [...lei, won, {
    label: "Annual accounts",
    value: "Not checked automatically, because the register's site asks automated tools to stay out of its search. You can look them up yourself.",
    status: "unknown", source: "Unternehmensregister", sourceUrl: REGISTER_URL,
  } satisfies CompanyFact];
  if (input.vatId?.trim())
    facts.push({
      label: "VAT number",
      value: "Not checked automatically, because the EU allows this service only for confirming a trading partner's number.",
      status: "unknown", source: "VIES", sourceUrl: VIES_URL,
    });
  return { facts, manualChecks: MANUAL_CHECKS, note: NOTE };
}

/** Gives up on time even when the request ignores the abort signal. */
async function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error("Timed out"));
      controller.abort();
    }, ms);
  });
  try {
    return await Promise.race([run(controller.signal), late]);
  } finally {
    clearTimeout(timer);
  }
}
