import type { CompanyFact, ManualCheck } from "./credibility";

// Facts from official company registers outside Germany, plus links where a register has no open API.
// Same rules as lib/credibility.ts: strict name matching, missing data is "unknown", and no data about people.

/** Something the company published, usually annual accounts. Never tax returns: those are confidential. */
export interface Filing {
  title: string;
  date: string; // end of the accounting period, or only the year when the register gives no more
  url: string;
}

export interface RegisterResult {
  facts: CompanyFact[];
  filings: Filing[]; // newest first
  links: ManualCheck[];
}

export interface RegisterInput {
  name: string;
  country: string; // "FR" or "France"
  registerNumber?: string | null;
  city?: string | null; // settles names that several companies share
}

export type RegisterCache = Map<string, { until: number; result: RegisterResult }>;

export interface RegisterDeps {
  fetchImpl?: typeof fetch;
  timeoutMs?: number; // for everything together
  cache?: RegisterCache;
  /** Optional free key for the UK. Defaults to COMPANIES_HOUSE_API_KEY. */
  companiesHouseKey?: string;
}

const BUDGET_MS = 3_000;
const CACHE_MS = 10 * 60_000;
const CACHE_ENTRIES = 200;
const MAX_FILINGS = 5;

// ---------- Countries and links ----------

const EU = "AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split(" ");

const ENTRY = "Legal status, seat and register number.";
const ACCOUNTS = "Published annual accounts.";
const LINKS: Record<string, [label: string, why: string, url: string][]> = {
  AT: [["Firmenbuch (Austria)", ENTRY, "https://justizonline.gv.at/jop/web/firmenbuchabfrage"]],
  BE: [["Crossroads Bank for Enterprises (Belgium)", ENTRY, "https://kbopub.economie.fgov.be/"], ["National Bank of Belgium", ACCOUNTS, "https://consult.cbso.nbb.be/"]],
  BG: [["Commercial Register (Bulgaria)", ENTRY, "https://portal.registryagency.bg/CR/en/reports/verification"]],
  CH: [["Zefix (Switzerland)", ENTRY, "https://www.zefix.ch/en/search/entity/welcome"]],
  CZ: [["Public register (Czechia)", "Register entry and published accounts.", "https://or.justice.cz/ias/ui/rejstrik"]],
  DE: [["Handelsregister (Germany)", ENTRY, "https://www.handelsregister.de/"], ["Unternehmensregister (Germany)", ACCOUNTS, "https://www.unternehmensregister.de/de"]],
  DK: [["Central Business Register (Denmark)", "Register entry and published accounts.", "https://datacvr.virk.dk/"]],
  EE: [["e-Business Register (Estonia)", "Register entry and published accounts.", "https://ariregister.rik.ee/eng"]],
  ES: [["Registro Mercantil (Spain)", ENTRY, "https://sede.registradores.org/site/mercantil"]],
  FI: [["Business Information System (Finland)", ENTRY, "https://tietopalvelu.ytj.fi/"]],
  FR: [["Annuaire des Entreprises (France)", ENTRY, "https://annuaire-entreprises.data.gouv.fr/"]],
  GB: [["Companies House (UK)", "Register entry and published accounts.", "https://find-and-update.company-information.service.gov.uk/"]],
  HR: [["Court register (Croatia)", ENTRY, "https://sudreg.pravosudje.hr/"]],
  HU: [["Company register (Hungary)", ENTRY, "https://www.e-cegjegyzek.hu/"]],
  IE: [["Companies Registration Office (Ireland)", ENTRY, "https://core.cro.ie/"]],
  IT: [["Registro Imprese (Italy)", ENTRY, "https://www.registroimprese.it/"]],
  LT: [["Centre of Registers (Lithuania)", ENTRY, "https://www.registrucentras.lt/jar/p_en/"]],
  LU: [["Luxembourg Business Registers", ENTRY, "https://www.lbr.lu/"]],
  LV: [["Enterprise Register (Latvia)", ENTRY, "https://info.ur.gov.lv/"]],
  MT: [["Business Registry (Malta)", ENTRY, "https://registry.mbr.mt/"]],
  NL: [["KVK Business Register (Netherlands)", ENTRY, "https://www.kvk.nl/zoeken/"]],
  NO: [["Brønnøysund Register Centre (Norway)", ENTRY, "https://virksomhet.brreg.no/nb/oppslag/enheter"]],
  PL: [["National Court Register (Poland)", ENTRY, "https://wyszukiwarka-krs.ms.gov.pl/"], ["Financial documents (Poland)", ACCOUNTS, "https://rdf-przegladarka.ms.gov.pl/"]],
  PT: [["Company publications (Portugal)", ENTRY, "https://publicacoes.mj.pt/"]],
  RO: [["Trade Register Office (Romania)", ENTRY, "https://www.onrc.ro/"]],
  SE: [["Swedish Companies Registration Office", ENTRY, "https://foretagsinfo.bolagsverket.se/"]],
  SI: [["AJPES business register (Slovenia)", ENTRY, "https://www.ajpes.si/prs/"]],
  SK: [["Commercial Register (Slovakia)", ENTRY, "https://www.orsr.sk/search_subjekt.asp"]],
};
const BRIS: ManualCheck = {
  label: "EU search across business registers",
  why: "Basic company details from all EU countries.",
  url: "https://e-justice.europa.eu/topics/registers-business-insolvency-land/business-registers-search-company-eu_en",
};

const linksFor = (country: string): ManualCheck[] => [
  ...(LINKS[country] ?? []).map(([label, why, url]) => ({ label, why, url })),
  ...(EU.includes(country) ? [BRIS] : []),
];

const COUNTRY_NAMES = new Map<string, string>();
for (const language of ["en", "de"]) {
  const names = new Intl.DisplayNames([language], { type: "region" });
  for (const code of [...EU, "GB", "NO", "CH"]) COUNTRY_NAMES.set(names.of(code)!.toLowerCase(), code);
}
for (const [name, code] of [["uk", "GB"], ["great britain", "GB"], ["england", "GB"], ["scotland", "GB"], ["wales", "GB"], ["el", "GR"], ["czech republic", "CZ"]]) COUNTRY_NAMES.set(name, code);

const countryCode = (country: string) => COUNTRY_NAMES.get(country.trim().toLowerCase()) ?? country.trim().toUpperCase();

// ---------- Names ----------

const fold = (text: string) =>
  text.toLowerCase().replace(/ł/g, "l").replace(/ø/g, "o").replace(/æ/g, "ae").replace(/œ/g, "oe").replace(/ß/g, "ss").normalize("NFKD").replace(/\p{M}/gu, "");
const squash = (text: string) => fold(text).replace(/[^\p{L}\p{N}]/gu, "");

/** Spellings of one legal form, without spaces and dots. The first one is the form's short name. */
const FORMS: Record<string, string[][]> = {
  GB: [["ltd", "limited"], ["plc", "publiclimitedcompany"], ["llp", "limitedliabilitypartnership"], ["lp", "limitedpartnership"], ["cic", "communityinterestcompany"]],
  FR: [["sas", "sasu", "societeparactionssimplifiee"], ["sarl", "eurl", "societearesponsabilitelimitee"], ["sa", "societeanonyme"], ["sci", "societecivileimmobiliere"], ["snc"], ["scop"]],
  NO: [["as", "aksjeselskap"], ["asa", "allmennaksjeselskap"], ["ans"], ["da"], ["ks"], ["sa"]],
  CZ: [["sro", "spolsro", "spolecnostsrucenimomezenym"], ["as", "akciovaspolecnost"], ["ks"], ["vos"], ["se"]],
  FI: [["oy", "ab", "osakeyhtio", "aktiebolag", "ltd"], ["oyj", "abp", "plc", "julkinenosakeyhtio"], ["ky", "kb"], ["osk"]],
  PL: [["spzoo", "zoo", "spolkazoo", "spolkazograniczonaodpowiedzialnoscia"], ["sa", "spolkaakcyjna"], ["psa", "prostaspolkaakcyjna"], ["spk", "spolkakomandytowa"], ["spj", "spolkajawna"], ["ska", "spolkakomandytowoakcyjna"]],
};
// Registers add these to the name itself while proceedings run. They are not part of the company's name.
const PROCEEDINGS: Record<string, string> = {
  wlikwidacji: "in liquidation", wupadlosci: "in bankruptcy", wupadlosciukladowej: "in bankruptcy", wupadloscilikwidacyjnej: "in bankruptcy",
  wrestrukturyzacji: "in restructuring", vlikvidaci: "in liquidation", inliquidation: "in liquidation",
};
const FORM_FIRST = ["FR", "NO", "FI"]; // "SARL Muster", "Oy Muster Ab"

interface Name { core: string; form: string; search: string; proceedings: string | null }

function readName(raw: string, country: string): Name {
  let words = raw.split(/[\s,()"„”«»]+/).filter(Boolean);
  const forms = new Map((FORMS[country] ?? []).flatMap((spellings) => spellings.map((s) => [s, spellings[0]] as const)));
  const found: string[] = [];
  let proceedings: string | null = null;
  const cut = (n: number, fromEnd: boolean) => {
    const key = squash((fromEnd ? words.slice(-n) : words.slice(0, n)).join(""));
    const form = forms.get(key);
    if (!form && !(fromEnd && PROCEEDINGS[key])) return false;
    if (form) found.unshift(form); else proceedings = PROCEEDINGS[key];
    words = fromEnd ? words.slice(0, -n) : words.slice(n);
    return true;
  };
  for (let n = 6; n > 0; n--) if (n < words.length && cut(n, true)) n = 7; // start again: a name can end in two forms
  if (FORM_FIRST.includes(country)) for (let n = 4; n > 0; n--) if (n < words.length && cut(n, false)) break;
  const core = fold(words.join(" ")).replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter((w) => !["and", "et", "und"].includes(w)).join(" ");
  return { core, form: [...new Set(found)].join("+"), search: words.join(" "), proceedings };
}

const sameTown = (a: string, b: string) => {
  const [x, y] = [a, b].map((t) => fold(t).replace(/[^\p{L}]+/gu, " ").trim());
  return x !== "" && y !== "" && (x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `));
};

// ---------- What every register is turned into ----------

interface Company {
  number: string;
  name: string;
  form?: string; // when the register states the form in a field of its own
  formText?: string | null;
  town?: string | null;
  person?: boolean; // sole traders: never shown
  /** Trouble is only what the register says itself. Null when it lists the company as existing. */
  trouble: string | null;
  statusNote?: string;
  lookUp?: [label: string, value: string, url: string]; // a hint that only the linked page can settle
  founded?: string | null;
  since?: string | null; // when the register only knows its own first entry
  industry?: string | null;
  size?: string | null;
  url: string;
  raw?: any; // the register's own entry, never returned
}
interface Answer {
  companies: Company[];
  more: boolean; // the list was cut off
  partial?: boolean; // only some of the register's companies can be found by name
}
interface Accounts { value: string | null; filings: Filing[] }
type Get = (url: string, init?: RequestInit) => Promise<any>; // JSON, or null on 404

interface Register {
  source: string;
  number: (raw: string) => string | null; // tidied, or null when it cannot be one
  find: (get: Get, ask: { number: string | null; name: string }, key?: string) => Promise<Answer>;
  accounts: (get: Get, company: Company, key?: string) => Promise<Accounts>;
  noAccounts: string;
}

const NONE = "No entry found. The name may be spelled differently in the register, so this says nothing about the company.";
const BY_NUMBER = "Not found by name. Without a register number we can only look up some of the companies in this register, so this says nothing about the company. Add the register number.";
const NO_ACCOUNTS = "None found in this source, which is common for small companies and says nothing about the company.";
const isoDate = (date?: string | null) => /^(\d\d)[./](\d\d)[./](\d{4})$/.exec(date ?? "")?.slice(1).reverse().join("-") ?? (/^\d{4}-\d\d-\d\d/.test(date ?? "") ? date!.slice(0, 10) : null);
const money = (n: number, currency: string) => `${currency} ${Math.round(n).toLocaleString("en-US")}`;
const digits = (length: number, pad = false) => (raw: string) => {
  const d = raw.replace(/\D/g, "");
  return d.length === length ? d : pad && d.length > 0 && d.length < length ? d.padStart(length, "0") : null;
};
const one = (company: Company | null): Answer => ({ companies: company ? [company] : [], more: false });
const byDate = (filings: Filing[]) => filings.sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_FILINGS);

// ---------- United Kingdom ----------

const CH_PAGE = "https://find-and-update.company-information.service.gov.uk/company/";
const CH_API = "https://api.company-information.service.gov.uk";
const chAuth = (key: string) => ({ headers: { authorization: `Basic ${btoa(`${key}:`)}` } });

/** Company numbers for a name from GLEIF (CC0), because two registers only answer by number. */
async function numbersFromLei(get: Get, name: string, country: string, valid: RegExp): Promise<{ numbers: string[]; more: boolean; partial: true }> {
  const { core, search } = readName(name, country);
  const query = new URLSearchParams({ "filter[entity.legalAddress.country]": country, "filter[entity.legalName]": search, "page[size]": "50" });
  const answer = await get(`https://api.gleif.org/api/v1/lei-records?${query}`);
  const entities = answer.data.map((r: any) => r.attributes.entity);
  const fits = entities.filter((e: any) => valid.test(e.registeredAs ?? "") && readName(e.legalName.name, country).core === core);
  return { numbers: [...new Set<string>(fits.map((e: any) => e.registeredAs))].slice(0, 4), more: answer.meta.pagination.total > 50, partial: true };
}

async function ukCompany(get: Get, number: string): Promise<Company | null> {
  const c = (await get(`https://data.companieshouse.gov.uk/doc/company/${number}.json`))?.primaryTopic;
  if (!c) return null;
  const status: string = c.CompanyStatus;
  const ended = isoDate(c.DissolutionDate);
  const codes: string[] = (c.SICCodes?.SicText ?? []).filter((s: string) => /^\d/.test(s));
  return {
    number: c.CompanyNumber, name: c.CompanyName, formText: c.CompanyCategory, town: c.RegAddress?.PostTown,
    trouble: /^active$/i.test(status) ? null : `"${status}"${ended ? ` since ${ended}` : ""}`,
    founded: isoDate(c.IncorporationDate ?? c.RegistrationDate), industry: codes[0] ?? null, url: CH_PAGE + c.CompanyNumber, raw: c,
  };
}

const uk: Register = {
  source: "Companies House",
  number: (raw) => {
    const n = raw.replace(/\s/g, "").toUpperCase();
    return /^\d{1,8}$/.test(n) ? n.padStart(8, "0") : /^[A-Z]{2}\d{6}$|^R0\d{6}$/.test(n) ? n : null;
  },
  async find(get, { number, name }, key) {
    if (number) return one(await ukCompany(get, number));
    const { core, search } = readName(name, "GB");
    let hits: { numbers: string[]; more: boolean; partial?: true } | null = null;
    if (key)
      hits = await get(`${CH_API}/search/companies?${new URLSearchParams({ q: search, items_per_page: "50" })}`, chAuth(key)).then(
        // The search always lists loosely similar names, so a long list does not mean that an equal name is missing.
        (d) => ({ numbers: d.items.filter((i: any) => readName(i.title, "GB").core === core).map((i: any) => i.company_number).slice(0, 4), more: false }),
        () => null, // a wrong key should not be worse than none
      );
    hits ??= await numbersFromLei(get, name, "GB", /^(\d{8}|[A-Z]{2}\d{6})$/);
    const companies = await Promise.all(hits.numbers.map((n) => ukCompany(get, n)));
    return { companies: companies.filter((c) => c !== null), more: hits.more, partial: hits.partial };
  },
  async accounts(get, { number, raw }, key) {
    const url = `${CH_PAGE}${number}/filing-history`;
    const { LastMadeUpDate, NextDueDate, AccountCategory } = raw.Accounts ?? {};
    const last = isoDate(LastMadeUpDate);
    const due = isoDate(NextDueDate);
    let filings: Filing[] = last ? [{ title: `Published accounts${AccountCategory ? ` (${AccountCategory.toLowerCase()})` : ""}`, date: last, url }] : [];
    if (key) {
      // Only accounts: other filings name directors and owners.
      const history = await get(`${CH_API}/company/${number}/filing-history?category=accounts&items_per_page=${MAX_FILINGS}`, chAuth(key)).catch(() => null);
      const listed = (history?.items ?? []).filter((i: any) => i.category === "accounts").flatMap((i: any) => {
        const date = isoDate(i.description_values?.made_up_date);
        const kind = /accounts-type-([a-z-]+)/.exec(i.description ?? "")?.[1].replace(/-/g, " ");
        return date ? [{ title: `Published accounts${kind ? ` (${kind})` : ""}`, date, url }] : [];
      });
      if (listed.length) filings = byDate(listed);
    }
    return { value: last ? `Latest published accounts: up to ${last}.${due ? ` Next ones due by ${due}.` : ""} The figures are in the documents.` : null, filings };
  },
  noAccounts: NO_ACCOUNTS,
};

// ---------- France ----------

const FR_SIZES: Record<string, string> = {
  "00": "0", "01": "1 to 2", "02": "3 to 5", "03": "6 to 9", "11": "10 to 19", "12": "20 to 49", "21": "50 to 99", "22": "100 to 199",
  "31": "200 to 249", "32": "250 to 499", "41": "500 to 999", "42": "1,000 to 1,999", "51": "2,000 to 4,999", "52": "5,000 to 9,999", "53": "10,000 or more",
};
const FR_FORMS: [RegExp, string, string][] = [
  [/^57/, "sas", "SAS (simplified joint-stock company)"], [/^54/, "sarl", "SARL (limited company)"], [/^5[56]/, "sa", "SA (stock corporation)"],
  [/^6540/, "sci", "SCI (property company)"], [/^5202/, "snc", "SNC (general partnership)"],
];

const france: Register = {
  source: "Annuaire des Entreprises (French state)",
  number: (raw) => digits(9)(raw) ?? digits(14)(raw)?.slice(0, 9) ?? null,
  async find(get, { number, name }) {
    // "minimal" leaves out the directors, which the service otherwise sends along.
    const query = new URLSearchParams({ q: number ?? readName(name, "FR").search, per_page: "25", minimal: "true", include: "siege,finances" });
    const d = await get(`https://recherche-entreprises.api.gouv.fr/search?${query}`);
    const rows = d.results.filter((r: any) => !number || r.siren === number);
    return {
      more: d.total_results > 25,
      companies: rows.map((r: any): Company => {
        const [, form, formText] = FR_FORMS.find(([code]) => code.test(r.nature_juridique ?? "")) ?? [null, "other", null];
        const size = FR_SIZES[r.tranche_effectif_salarie];
        return {
          number: r.siren, name: r.nom_raison_sociale ?? "", form, formText, town: r.siege?.libelle_commune,
          person: /^1/.test(r.nature_juridique ?? "1") || r.statut_diffusion !== "O" || !r.nom_raison_sociale,
          trouble: r.etat_administratif === "A" ? null : `closed${isoDate(r.date_fermeture) ? ` since ${isoDate(r.date_fermeture)}` : ""}`,
          statusNote: "This source does not say whether insolvency proceedings are open.",
          founded: isoDate(r.date_creation), industry: r.activite_principale ? `${r.activite_principale} (NAF)` : null,
          size: size ? `${size} employees${r.annee_tranche_effectif_salarie ? ` (${r.annee_tranche_effectif_salarie})` : ""}` : null,
          url: `https://annuaire-entreprises.data.gouv.fr/entreprise/${r.siren}`, raw: r.finances,
        };
      }),
    };
  },
  async accounts(_get, { number, raw }) {
    const url = `https://annuaire-entreprises.data.gouv.fr/donnees-financieres/${number}`;
    const years = Object.keys(raw ?? {}).sort().reverse();
    const latest = raw?.[years[0]];
    // A turnover of 0 usually means that the figure was not disclosed.
    const figures = [latest?.ca > 0 && `turnover ${money(latest.ca, "EUR")}`, latest?.resultat_net && `net result ${money(latest.resultat_net, "EUR")}`].filter(Boolean);
    return { value: figures.length ? `${years[0]}: ${figures.join(", ")}.` : null, filings: byDate(years.map((year) => ({ title: `Published accounts ${year}`, date: year, url }))) };
  },
  noAccounts: "None found in this source. Small companies may keep their accounts confidential, so this says nothing about the company.",
};

// ---------- Norway ----------

const norwayCompany = (e: any): Company => {
  const problems = [
    e.konkurs && `bankrupt${e.konkursdato ? ` since ${e.konkursdato}` : ""}`,
    e.underTvangsavviklingEllerTvangsopplosning && "being wound up by order of a court",
    e.underAvvikling && `being wound up${e.underAvviklingDato ? ` since ${e.underAvviklingDato}` : ""}`,
    e.slettedato && `deleted from the register on ${e.slettedato}`,
  ].filter(Boolean);
  return {
    number: e.organisasjonsnummer, name: e.navn, form: e.organisasjonsform?.kode?.toLowerCase() ?? "other", formText: e.organisasjonsform?.beskrivelse,
    town: e.forretningsadresse?.poststed ?? e.forretningsadresse?.kommune, person: e.organisasjonsform?.kode === "ENK",
    trouble: problems.join(", ") || null, founded: isoDate(e.stiftelsesdato), since: isoDate(e.registreringsdatoEnhetsregisteret),
    industry: e.naeringskode1 ? `${e.naeringskode1.kode} ${e.naeringskode1.beskrivelse}` : null,
    size: e.harRegistrertAntallAnsatte && e.antallAnsatte != null ? `${e.antallAnsatte} employees` : null,
    url: `https://virksomhet.brreg.no/nb/oppslag/enheter/${e.organisasjonsnummer}`,
  };
};

const norway: Register = {
  source: "Brønnøysund Register Centre",
  number: digits(9),
  async find(get, { number, name }) {
    const api = "https://data.brreg.no/enhetsregisteret/api/enheter";
    if (number) {
      const entry = await get(`${api}/${number}`);
      return one(entry && norwayCompany(entry));
    }
    const d = await get(`${api}?${new URLSearchParams({ navn: readName(name, "NO").search, navnMetodeForSoek: "FORTLOEPENDE", size: "100" })}`);
    return { companies: (d._embedded?.enheter ?? []).map(norwayCompany), more: d.page.totalElements > 100 };
  },
  async accounts(get, { number }) {
    const all = (await get(`https://data.brreg.no/regnskapsregisteret/regnskap/${number}`)) ?? [];
    const own = all.filter((a: any) => a.regnskapstype === "SELSKAP").sort((a: any, b: any) => b.regnskapsperiode.tilDato.localeCompare(a.regnskapsperiode.tilDato));
    const r = own[0]?.resultatregnskapResultat;
    const turnover = r?.driftsresultat?.driftsinntekter?.sumDriftsinntekter;
    const figures = [turnover != null && `operating income ${money(turnover, own[0].valuta)}`, r?.aarsresultat != null && `net result ${money(r.aarsresultat, own[0].valuta)}`].filter(Boolean);
    return {
      value: figures.length ? `Year to ${own[0].regnskapsperiode.tilDato}: ${figures.join(", ")}.` : null,
      filings: byDate(own.map((a: any) => {
        const date: string = a.regnskapsperiode.tilDato;
        return { title: `Published accounts ${date.slice(0, 4)} (PDF)`, date, url: `https://data.brreg.no/regnskapsregisteret/regnskap/aarsregnskap/kopi/${number}/${date.slice(0, 4)}` };
      })),
    };
  },
  noAccounts: NO_ACCOUNTS,
};

// ---------- Czechia ----------

const CZ_FORMS: Record<string, [string, string]> = {
  "112": ["sro", "s.r.o. (limited company)"], "121": ["as", "a.s. (stock corporation)"], "113": ["ks", "k.s. (limited partnership)"],
  "111": ["vos", "v.o.s. (general partnership)"], "932": ["se", "SE (European stock corporation)"],
};

const czechCompany = (e: any): Company => {
  const [form, formText] = CZ_FORMS[e.pravniForma] ?? ["other", null];
  const { proceedings } = readName(e.obchodniJmeno, "CZ");
  const problems = [
    e.datumZaniku && `ceased on ${e.datumZaniku}`,
    proceedings && `"${proceedings}" in its registered name`,
  ].filter(Boolean);
  const industry = (e.czNace2008 ?? e.czNace ?? []).find((c: string) => c !== "00");
  return {
    number: e.ico, name: e.obchodniJmeno, form, formText, town: e.sidlo?.nazevObce, person: /^10\d$/.test(e.pravniForma ?? "100"),
    trouble: problems.join(", ") || null, founded: isoDate(e.datumVzniku), industry: industry ? `${industry} (CZ-NACE)` : null,
    url: `https://ares.gov.cz/ekonomicke-subjekty?ico=${e.ico}`,
    // ARES says only that there is an entry, not what it is about, so this is for the user to look up.
    lookUp: e.seznamRegistraci?.stavZdrojeIr === "AKTIVNI"
      ? ["Insolvency register", "ARES points to an entry in the Czech insolvency register, but not what it says. It can also be old or a rejected petition, so please look it up.", "https://isir.justice.cz/"]
      : undefined,
  };
};

const czechia: Register = {
  source: "ARES (Czech Ministry of Finance)",
  number: digits(8, true),
  async find(get, { number, name }) {
    const api = "https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty";
    if (number) {
      const entry = await get(`${api}/${number}`);
      return one(entry && czechCompany(entry));
    }
    const body = JSON.stringify({ obchodniJmeno: readName(name, "CZ").search, pocet: 100, start: 0 });
    const d = await get(`${api}/vyhledat`, { method: "POST", headers: { "content-type": "application/json" }, body }).catch((error) => {
      if (error.status === 400) return { ekonomickeSubjekty: [], pocetCelkem: Infinity }; // its answer to over 1,000 hits
      throw error;
    });
    return { companies: d.ekonomickeSubjekty.map(czechCompany), more: d.pocetCelkem > 100 };
  },
  accounts: async () => ({ value: null, filings: [] }),
  noAccounts: "Not part of this source. The public register linked below has the published accounts.",
};

// ---------- Finland ----------

const FI_FORMS: Record<string, string> = { "16": "oy", "17": "oyj", "13": "ky", "14": "osk" };
const FI_TROUBLE: Record<string, string> = { KONK: "bankrupt", SELTILA: "in liquidation", SANE: "in company re-organisation" };

const finnishCompany = (c: any): Company => {
  const english = (d: any[] | undefined) => d?.find((x) => x.languageCode === "3")?.description ?? null;
  const name = c.names.find((n: any) => n.type === "1" && !n.endDate) ?? c.names.find((n: any) => n.type === "1" && n.version === 1);
  const form = c.companyForms.find((f: any) => !f.endDate) ?? c.companyForms[0];
  const id = c.businessId.value;
  const problems = [
    ...(c.companySituations ?? []).filter((s: any) => !s.endDate).map((s: any) => `${FI_TROUBLE[s.type] ?? "in special proceedings"}${s.registrationDate ? ` since ${s.registrationDate}` : ""}`),
    ["2", "4"].includes(c.tradeRegisterStatus) && `no longer in the trade register${c.endDate ? ` since ${c.endDate}` : ""}`,
  ].filter(Boolean);
  const cities = c.addresses?.flatMap((a: any) => a.postOffices ?? []) ?? [];
  return {
    number: id, name: name?.name ?? "", form: FI_FORMS[form?.type] ?? "other", formText: english(form?.descriptions),
    town: (cities.find((p: any) => p.languageCode === "1") ?? cities[0])?.city, person: !form || !name,
    trouble: problems.join(", ") || null, since: isoDate(c.registrationDate),
    industry: c.mainBusinessLine ? `${c.mainBusinessLine.type} ${english(c.mainBusinessLine.descriptions) ?? ""}`.trim() : null,
    url: `https://tietopalvelu.ytj.fi/yritys/${id}`,
  };
};

const finland: Register = {
  source: "Finnish Patent and Registration Office (PRH)",
  number: (raw) => /^(?:FI)?(\d{7})-?(\d)$/i.exec(raw.replace(/\s/g, ""))?.slice(1).join("-") ?? null,
  async find(get, { number, name }) {
    const d = await get(`https://avoindata.prh.fi/opendata-ytj-api/v3/companies?${new URLSearchParams(number ? { businessId: number } : { name: readName(name, "FI").search })}`);
    return { companies: d.companies.map(finnishCompany), more: d.totalResults > d.companies.length };
  },
  async accounts(get, { number }) {
    const api = "https://avoindata.prh.fi/opendata-xbrl-api/v3";
    const periods: any[] = (await get(`${api}/financials?businessId=${number}`))?.financials ?? [];
    const filings = byDate(periods.map((p) => ({ title: "Published accounts (XBRL data)", date: p.financialDate, url: `${api}/financial?businessId=${number}&financialDate=${p.financialDate}` })));
    return { value: filings[0] ? `Latest published accounts: up to ${filings[0].date}. The figures are in the document.` : null, filings };
  },
  noAccounts: "No digital accounts found. Most Finnish companies file on paper or PDF, so this says nothing about the company.",
};

// ---------- Poland ----------

async function polishCompany(get: Get, number: string): Promise<Company | null> {
  const d = (await get(`https://api-krs.ms.gov.pl/api/krs/OdpisAktualny/${number}?rejestr=P&format=json`))?.odpis;
  if (!d) return null;
  const { dzial1, dzial3, dzial6 } = d.dane;
  const { nazwa, formaPrawna } = dzial1.danePodmiotu;
  const { proceedings } = readName(nazwa, "PL");
  // The same section names the trustee, so we read nothing but the date.
  const bankruptcy = (dzial6?.postepowanieUpadlosciowe ?? []).find((p: any) => Object.keys(p.opisZakonczeniaProcesuUpadlosci ?? {}).length === 0);
  const since = isoDate(bankruptcy?.informacjaOOgloszeniuUpadlosci?.data);
  const trouble = bankruptcy ? `bankruptcy proceedings${since ? ` opened on ${since}` : ""}` : proceedings && `"${proceedings}" in its registered name`;
  const main = dzial3?.przedmiotDzialalnosci?.przedmiotPrzewazajacejDzialalnosci?.[0];
  return {
    number, name: nazwa, formText: formaPrawna?.toLowerCase(), town: dzial1.siedzibaIAdres?.siedziba?.miejscowosc, trouble,
    since: isoDate(d.naglowekA.dataRejestracjiWKRS),
    industry: main ? `${[main.kodDzial, main.kodKlasa, main.kodPodklasa].filter(Boolean).join(".")} (PKD)` : null,
    url: "https://wyszukiwarka-krs.ms.gov.pl/", raw: dzial3?.wzmiankiOZlozonychDokumentach?.wzmiankaOZlozeniuRocznegoSprawozdaniaFinansowego,
  };
}

const poland: Register = {
  source: "National Court Register (KRS)",
  number: digits(10, true),
  async find(get, { number, name }) {
    if (number) return one(await polishCompany(get, number));
    const { numbers, more, partial } = await numbersFromLei(get, name, "PL", /^0\d{9}$/); // other numbers belong to sole traders
    const companies = await Promise.all(numbers.map((n) => polishCompany(get, n)));
    return { companies: companies.filter((c) => c !== null), more, partial };
  },
  async accounts(_get, { raw }) {
    const filings = byDate((raw ?? []).flatMap((f: any) => {
      const date = isoDate(/\d\d\.\d\d\.\d{4}(?!.*\d\d\.\d\d\.\d{4})/.exec(f.zaOkresOdDo ?? "")?.[0]);
      return date ? [{ title: "Published accounts", date, url: "https://rdf-przegladarka.ms.gov.pl/" }] : [];
    }));
    return { value: filings[0] ? `Latest published accounts: up to ${filings[0].date}. The figures are in the documents.` : null, filings };
  },
  noAccounts: NO_ACCOUNTS,
};

const REGISTERS: Record<string, Register> = { GB: uk, FR: france, NO: norway, CZ: czechia, FI: finland, PL: poland };

// ---------- Matching ----------

/** The one company that is surely meant, or the reason why we cannot tell. */
function choose({ companies, more, partial }: Answer, asked: RegisterInput, country: string, byNumber: boolean): Company | string {
  const want = readName(asked.name, country);
  const same = companies.filter((c) => {
    const have = readName(c.name, country);
    return !c.person && have.core === want.core && (!want.form || want.form === (have.form || c.form));
  });
  if (byNumber) {
    if (same[0]) return same[0];
    return companies.length ? "Not matched: the register has another name for this number, so we show nothing. Please check both." : "No entry found for this register number. Please check it.";
  }
  const city = asked.city?.trim();
  const fits = city ? same.filter((c) => c.town && sameTown(c.town, city)) : same;
  if (fits.length === 0 && same.length > 0) return "Not matched: this name is registered in another city, which may be a different company.";
  if (fits.length > 1) return "Ambiguous: several register entries could fit this name, so we show none of them. Add the register number.";
  if (more && !(city && fits.length)) return "Not matched: too many similar names. Add the register number.";
  if (fits.length === 0) return partial ? BY_NUMBER : NONE;
  if (!want.form && !city) return "Not matched: add the legal form, the city or the register number so that we can be sure which company is meant.";
  return fits[0];
}

// ---------- Public function ----------

interface Loaded<T> { value: T | null; late: boolean }

/** Never rejects, and gives up on time even when the request ignores the abort signal. */
function load<T>(run: (signal: AbortSignal) => Promise<T>, ms: number): Promise<Loaded<T>> {
  const controller = new AbortController();
  return new Promise((resolve) => {
    const timer = setTimeout(() => { resolve({ value: null, late: true }); controller.abort(); }, ms);
    const done = (value: T | null) => { clearTimeout(timer); resolve({ value, late: false }); };
    Promise.resolve().then(() => run(controller.signal)).then(done, () => done(null));
  });
}
const failed = (source: Loaded<unknown>) => (source.late ? "This source did not answer in time." : "This source could not be reached right now.");

const sharedCache: RegisterCache = new Map();

/**
 * What the official register of the company's country says. Never throws: what we cannot find out is "unknown".
 * Countries without an open register API, such as Germany, only get links.
 */
export async function registerFacts(input: RegisterInput, deps: RegisterDeps = {}): Promise<RegisterResult> {
  const { fetchImpl = fetch, timeoutMs = BUDGET_MS } = deps;
  const cache = deps.cache ?? (deps.fetchImpl ? undefined : sharedCache);
  const key = (deps.companiesHouseKey ?? process.env.COMPANIES_HOUSE_API_KEY)?.trim() || undefined;
  const name = (input.name ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const country = countryCode(input.country ?? "");
  const given = input.registerNumber?.trim() || null;
  const links = linksFor(country);
  const register = Object.hasOwn(REGISTERS, country) ? REGISTERS[country] : null;

  const stop = (value: string, source = "None", sourceUrl: string | null = null): RegisterResult => ({
    facts: [{ label: "Register entry", value, status: "unknown", source, sourceUrl }], filings: [], links,
  });
  if (!name) return stop("Not checked. No company name was given.");
  if (!register) return stop(links.length ? "Not checked automatically, because this register has no open access for programs. You can look the company up yourself." : "Not checked. We do not know the company register of this country.");
  if (!given && !readName(name, country).form && /[\s,]/.test(name))
    return { ...stop("Not checked. This name may belong to a person, and we only check companies. If it is a company, add its legal form or register number."), links: [] };
  const number = given && register.number(given);
  if (given && !number) return stop("Not checked. This does not look like a register number of this country.", register.source, links[0].url);

  const cacheKey = JSON.stringify([country, name.toLowerCase(), number, input.city?.trim().toLowerCase(), country === "GB" && Boolean(key)]);
  const cached = cache?.get(cacheKey);
  if (cached && cached.until > Date.now()) return structuredClone(cached.result);

  const started = Date.now();
  const getWith = (signal: AbortSignal): Get => async (url, init) => {
    const res = await fetchImpl(url, { ...init, headers: { accept: "application/json", ...init?.headers }, signal });
    if (res.status === 404 || res.status === 204) return null;
    if (!res.ok) throw Object.assign(new Error(`${register.source} answered ${res.status}`), { status: res.status });
    return res.json();
  };
  // The choice happens inside, so that an answer in an unexpected shape also ends as "unknown".
  const found = await load(async (signal) => choose(await register.find(getWith(signal), { number, name }, key), { ...input, name }, country, Boolean(number)), timeoutMs);
  const company = found.value;
  let result: RegisterResult;
  let complete = company !== null;
  if (company === null || typeof company === "string") {
    result = stop(company ?? failed(found), register.source, links[0].url);
  } else {
    const accounts = await load((signal) => register.accounts(getWith(signal), company, key), Math.max(0, timeoutMs - (Date.now() - started)));
    complete = accounts.value !== null;
    result = { facts: toFacts(company, register, accounts, Boolean(number), input.city), filings: accounts.value?.filings ?? [], links };
  }
  if (cache && complete) {
    cache.delete(cacheKey);
    if (cache.size >= CACHE_ENTRIES) cache.delete(cache.keys().next().value!);
    cache.set(cacheKey, { until: Date.now() + CACHE_MS, result: structuredClone(result) });
  }
  return result;
}

function toFacts(c: Company, register: Register, accounts: Loaded<Accounts>, byNumber: boolean, city?: string | null): CompanyFact[] {
  const fact = (label: string, value: string, status: CompanyFact["status"] = "ok"): CompanyFact => ({ label, value, status, source: register.source, sourceUrl: c.url });
  const today = new Date().toISOString().slice(0, 10);
  const status = c.trouble ? `The register shows for ${c.name}: ${c.trouble} (read on ${today}).` : `${c.name} is listed as active (read on ${today}).`;
  const doubt = byNumber || city?.trim() ? "" : " Matched by name only, so please confirm the city.";
  const rest: [string, string | null | undefined][] = [
    ["Founded", c.founded], ["In the register since", c.founded ? null : c.since], ["Register number", c.number], ["Seat", c.town], ["Legal form", c.formText], ["Industry code", c.industry], ["Size", c.size],
  ];
  return [
    fact("Register entry", `${status}${c.statusNote && !c.trouble ? ` ${c.statusNote}` : ""}${doubt}`, c.trouble ? "attention" : "ok"),
    ...(c.lookUp ? [{ ...fact(c.lookUp[0], c.lookUp[1], "unknown"), sourceUrl: c.lookUp[2] }] : []),
    ...rest.flatMap(([label, value]) => (value ? [fact(label, value)] : [])),
    accounts.value?.value ? fact("Published accounts", accounts.value.value) : fact("Published accounts", accounts.value ? register.noAccounts : failed(accounts), "unknown"),
  ];
}
