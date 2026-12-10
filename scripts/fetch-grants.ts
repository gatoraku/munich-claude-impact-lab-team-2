// Downloads German funding programmes and open EU calls into data/grants.json. Run: bun scripts/fetch-grants.ts
// Also runs under Node 22.18+ (node scripts/fetch-grants.ts), because the deployment build may use it.
// Contact columns are never read, and emails, phone numbers and named contacts are cut from the texts.
import { writeFile } from "node:fs/promises";
import type { Grant } from "../lib/types";

// A weekly CSV copy of the official export at https://www.foerderdatenbank.de/FDB/WS/export
const FDB_CSV = "https://fdb.cdl.correlaid.org/data/programme.csv";
// "SEDIA" is the public key the EU portal's own search page uses, not a secret.
const EU_API = "https://api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA&text=***&pageSize=100";
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

async function download<T>(name: string, url: string, read: (res: Response) => Promise<T>, init?: () => RequestInit): Promise<T> {
  let problem = "";
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 3000 * 2 ** (attempt - 1)));
    try {
      const res = await fetch(url, { ...init?.(), signal: AbortSignal.timeout(180_000) });
      if (res.ok) return await read(res);
      problem = `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`;
      if (res.status >= 400 && res.status < 500 && res.status !== 429 && res.status !== 408) break; // retrying will not help
    } catch (e) {
      problem = String(e);
    }
  }
  throw new Error(`Could not download ${name} from ${url}. ${problem}`);
}

// ---------- Text helpers ----------

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function htmlToText(html: string): string {
  return html
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<br\b[^>]*>|<\/(?:p|div|h\d|ul|ol|tr|table)>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " ")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
      hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : (ENTITIES[name.toLowerCase()] ?? all));
}

/** The German export lost its dashes and quotation marks; each arrives as "?". Only unmistakable cases are repaired. */
function repairMarks(text: string): string {
  return text
    .replace(/([aouAOU])\?(?=[a-zß])/g, "$1\u0308").normalize("NFC") // "la?sst" was "lässt" with a separate accent
    .replace(/(\d)\? %/g, "$1 %")
    .replace(/(?<=\S) \? (?=\S)/g, " – ")
    .replace(/(\d\.?)\?(?=\d)/g, "$1–")
    .replace(/(^|[\s(])\?(?=[^\s?])([^?"\n]{1,60})"/g, "$1„$2“")
    .replace(/(^|[\s(\[\/-])\?(?=[^\s?])([^?]{1,200}?)(?<=[^\s?(])\?(?=$|[\s.,;:)\]\/-])/g, "$1„$2“");
}

const EMAIL = /(?:mailto:)?[\w.+-]+\s?(?:@|\(at\)|\[at\])\s?[\w-]+(?:\.[\w-]+)+/gi;
const PHONE = /(?:\b(?:Tel|Telefon|Telefonnummer|Telefax|Fax|Fon|Phone|Hotline|Rufnummer|Mobil)\b[.:\s]*(?:unter\s)?|(?=\+\d))[+(]{0,2}\d[\d\s()\/–-]{5,}\d/gi;
const PERSON = /\b(?:Herrn?|Frau|Mrs?\.?|Ms\.?|(?:Prof|Dr)\.(?!\s?(?:h\.|-)))\s(?:(?:Prof|Dr|Dipl)\.(?:-\p{L}+\.?)?\s)*\p{Lu}[\p{L}-]+(?:\s\p{Lu}[\p{L}-]+)?/gu;

const LABELLED_NAME = /\b((?:Ansprechpartner(?:in)?|Ansprechperson|Kontaktperson|Kontakt|Contact(?: person)?)\s?:\s?)\p{Lu}\p{Ll}+(?:-\p{Lu}\p{Ll}+)?\s\p{Lu}\p{Ll}+(?:-\p{Lu}\p{Ll}+)?(?=\s?(?:[,.;(|]|$))/gmu;
const CONTACTS: [string, RegExp][] = [["emails", EMAIL], ["phone numbers", PHONE], ["names", PERSON], ["names", LABELLED_NAME]];
const removed: Record<string, Set<string>> = { emails: new Set(), "phone numbers": new Set(), names: new Set() };

/** Cuts contact details and remembers what was cut, so the run can report it. */
function withoutContacts(text: string): string {
  // An address such as anna.muster@... gives away the name that stands next to it.
  for (const [, first, last] of text.matchAll(/\b(\p{L}{2,})\.(\p{L}[\p{L}-]+)\d?@/gu)) {
    const spelled = (part: string) => part.replace(/ae|oe|ue|ss/gi, (pair) => `(?:${pair}|${{ ae: "ä", oe: "ö", ue: "ü", ss: "ß" }[pair.toLowerCase()]})`);
    text = text.replace(new RegExp(`(?<!\\p{L})${spelled(first!)}\\s${spelled(last!)}(?!\\p{L})`, "giu"), (hit) => (removed.names!.add(hit), ""));
  }
  return CONTACTS.reduce((t, [kind, pattern]) => t.replace(pattern, (hit, label) => (removed[kind]!.add(hit), pattern === LABELLED_NAME ? label : "")), text);
}

const clean = (text: string) =>
  withoutContacts(text).replace(/[­﻿​]/g, "").replace(/[^\S\n]+/g, " ").replace(/ ?\n[\s]*/g, "\n").trim();
const uniq = (items: string[]) => [...new Set(items.map((s) => s.trim()).filter(Boolean))];

/** The first whole sentences, up to `max` characters. */
function opening(text: string, max = 450): string {
  const flat = text.replace(/\s+/g, " ");
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  return end > 120 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))} …`;
}

// ---------- German programmes ----------

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]];
  for (let at = 0; at < text.length; ) {
    let value = "";
    if (text[at] === '"') {
      for (let from = at + 1; ; ) {
        const quote = text.indexOf('"', from);
        if (quote < 0) throw new Error("The programme CSV ends inside a quoted value; the download is incomplete.");
        value += text.slice(from, quote);
        at = quote + 1;
        if (text[at] !== '"') break;
        value += '"';
        from = at + 1;
      }
    } else {
      const start = at;
      while (at < text.length && text[at] !== "," && text[at] !== "\n" && text[at] !== "\r") at++;
      value = text.slice(start, at);
    }
    rows.at(-1)!.push(value);
    if (text[at] === "\r") at++;
    if (text[at] === "\n" && at + 1 < text.length) rows.push([]);
    at++;
  }
  const header = rows.shift()!;
  return rows.filter((r) => r.length === header.length).map((r) => Object.fromEntries(header.map((name, i) => [name, r[i]!])));
}

const STATES: Record<string, string> = {
  baden_wuerttemberg: "Baden-Württemberg", bayern: "Bayern", berlin: "Berlin", brandenburg: "Brandenburg", bremen: "Bremen", hamburg: "Hamburg",
  hessen: "Hessen", mecklenburg_vorpommern: "Mecklenburg-Vorpommern", de_ni: "Niedersachsen", nordrhein_westfalen: "Nordrhein-Westfalen",
  rheinland_pfalz: "Rheinland-Pfalz", saarland: "Saarland", sachsen: "Sachsen", de_st: "Sachsen-Anhalt", schlesig_holstein: "Schleswig-Holstein",
  thueringen: "Thüringen",
};
const FUNDING_TYPES: Record<string, string> = { zuschuss: "grant", darlehen: "loan", buergschaft: "guarantee", garantie: "guarantee", beteiligung: "equity", sonstige: "other" };
const FEDERAL_FUNDERS: [string, string][] = [
  ["bmwe-", "Bundesministerium für Wirtschaft und Energie (BMWE)"],
  ["bmftr-", "Bundesministerium für Forschung, Technologie und Raumfahrt (BMFTR)"],
  ["bkm", "Beauftragter der Bundesregierung für Kultur und Medien (BKM)"],
  ["bmv-", "Bundesministerium für Verkehr (BMV)"],
  ["bmleh", "Bundesministerium für Landwirtschaft, Ernährung und Heimat (BMLEH)"],
  ["bmukn-", "Bundesministerium für Umwelt, Klimaschutz, Naturschutz und nukleare Sicherheit (BMUKN)"],
  ["bmwsb-", "Bundesministerium für Wohnen, Stadtentwicklung und Bauwesen (BMWSB)"],
  ["bmas-", "Bundesministerium für Arbeit und Soziales (BMAS)"],
  ["bmz-", "Bundesministerium für wirtschaftliche Zusammenarbeit und Entwicklung (BMZ)"],
  ["bmds-", "Bundesministerium für Digitales und Staatsmodernisierung (BMDS)"],
  ["bm_bildung", "Bundesministerium für Bildung, Familie, Senioren, Frauen und Jugend (BMBFSFJ)"],
  ["kfw", "Kreditanstalt für Wiederaufbau (KfW)"],
];
// The database's own classification. Grant has no fields for it, so it travels as prefixed keywords after the real ones.
const AREAS: Record<string, string> = {
  arbeit: "Arbeit", aus_weiterbildung: "Aus- & Weiterbildung", aussenwirtschaft: "Außenwirtschaft", beratung: "Beratung", digitalisierung: "Digitalisierung",
  energieeffizienz_erneuerbare_energien: "Energieeffizienz & Erneuerbare Energien", existenzgruendung_festigung: "Existenzgründung & -festigung",
  forschung_innovation_themenoffen: "Forschung & Innovation (themenoffen)", forschung_innovation_themenspezifisch: "Forschung & Innovation (themenspezifisch)",
  "forschung_innovation_themenspezifisch.information_kommunikation": "Information & Kommunikation",
  frauenfoerderung: "Frauenförderung", gesundheit_soziales: "Gesundheit & Soziales", infrastruktur: "Infrastruktur", kultur_medien_sport: "Kultur, Medien & Sport",
  landwirtschaft_laendliche_entwicklung: "Landwirtschaft & Ländliche Entwicklung", messen_ausstellungen: "Messen & Ausstellungen", mobilitaet: "Mobilität",
  regionalfoerderung: "Regionalförderung", smart_cities_regionen: "Smart Cities & Regionen", staedtebau_stadterneuerung: "Städtebau & Stadterneuerung",
  umwelt_naturschutz: "Umwelt- & Naturschutz", unternehmensfinanzierung: "Unternehmensfinanzierung", wohnungsbau_modernisierung: "Wohnungsbau & Modernisierung",
};
const SECTORS: Record<string, string> = {
  dienstleistungen: "Dienstleistungen", freie_berufe: "Freie Berufe", gastgewerbe_tourismus: "Gastgewerbe & Tourismus", handel: "Handel", handwerk: "Handwerk",
  kultur_kreativwirtschaft: "Kultur- & Kreativwirtschaft", land_forst_fischwirtschaft: "Land-, Forst- & Fischwirtschaft", produzierendes_gewerbe: "Produzierendes Gewerbe",
};
const SIZES: Record<string, string> = {
  kleinstunternehmen: "Kleinstunternehmen", kleines_unternehmen: "Kleines Unternehmen", mittleres_unternehmen: "Mittleres Unternehmen", grosses_unternehmen: "Großes Unternehmen",
};

const jsonList = (value = ""): string[] => (value.startsWith("[") ? (JSON.parse(value) as unknown[]).map(String) : []);
const labels = (prefix: string, names: Record<string, string>, ids: string[]) => uniq(ids.flatMap((id) => names[id] ?? [])).map((name) => `${prefix}: ${name}`);

const MONTHS = ["januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember"];
const DATE = `\\d{1,2}\\.\\s?(?:\\d{1,2}\\.\\s?|(?:${MONTHS.join("|")})\\s)20\\d\\d`;
/** Dates given as an end, as in "bis spätestens zum 31.12.2027" or "die Frist endet am 31.12.2027". */
const UNTIL = new RegExp(`\\b(?:bis|spätestens|frist\\s(?:[^.]{0,120}\\s)?endet)\\s(?:(?:bis|spätestens|einschließlich|zum|zu|am|den|dem|mit|Ablauf|des|\\p{L}+tag,)\\s)*(${DATE})`, "giu");
const APPLYING = /vorlagefrist|antr[aä]g|skizze|einreich|einzureich|bewerb|vorzulegen|interessen?s?bekundung|einsend/i;
const VALIDITY = /gültig|geltungsdauer|laufzeit|außer kraft|in kraft|förderzeitraum|abgeschlossen|bewilligungszeitraum|durchgeführt|verwendungsnachweis|zwischennachweis|beg(?:onnen|innen)|abrechn|auszahl|mittelabruf|stattfinde|zusagen/i;
const RECURRING = /laufend|jederzeit|jährlich|jedes jahr|jeden jahres|eines jahres|jeweils|folgejahr|wiederkehrend|nächste|weitere (?:förder)?aufruf|fortlaufend|verspätet|regelmäßig/i;
const sentences = (text: string) => text.split(/(?<=[\p{L})“]\s?[.!])\s+(?=\p{Lu})/u);

function isoDate(german: string): string {
  const [day, month, year] = german.toLowerCase().replace(/\./g, " ").split(/\s+/) as [string, string, string];
  const number = MONTHS.indexOf(month) + 1 || Number(month);
  return `${year}-${String(number).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** Closing dates for applications named in a text, skipping dates that only say how long a guideline or project runs. */
function closingDates(text: string): string[] {
  const dates = sentences(text)
    .filter((s) => APPLYING.test(s) && !VALIDITY.test(s))
    .flatMap((s) => [...s.matchAll(UNTIL)].map((m) => isoDate(m[1]!)));
  return uniq(dates).sort();
}

const BEFORE_START = /bevor sie mit (?:dem|ihrem|der|ihrer) (?:vorhaben|projekt|maßnahme|investition) (?:beginnen|starten)[^.]{0,80}(?:antrag|beantrag|einreich)|(?:antrag|antr[äa]g\w*|beantrag\w*|einreich\w*|einzureich\w*|antragstellung)[^.]{0,120}(?:vor (?:dem )?(?:(?:projekt|vorhaben|vorhabens|maßnahmen?|investitions)-?(?:beginn|start)|(?:beginn|start) (?:des|der|ihre[sr]|eines|einer)\s(?:\S+\s){0,3}?(?:vorhaben|projekt|maßnahme|investition|arbeit|beratung|ausbildung|leistung)))/i;

const closed: string[] = [];

function programme(row: Record<string, string>): Grant[] {
  const field = (name: string) => clean(repairMarks(row[name] ?? ""));
  const path = new URL(row.url!).pathname.replace(/^.*\/Foerderprogramm\//, "").replace(/\.html$/, "");
  const locations = jsonList(row.funding_location);
  const folder = path.match(/^Land\/([^/]+)/)?.[1]?.replaceAll("-", "").toLowerCase();
  const ownState = Object.values(STATES).filter((s) => folder === "nrw" ? s === "Nordrhein-Westfalen" : folder === s.toLowerCase().replace("ü", "ue").replace("-", ""));
  const named = uniq(locations.flatMap((l) => STATES[l] ?? []));
  const regions = locations.includes("_bundesweit") && !folder ? [] : named.length ? named : ownState;
  const body = jsonList(row.funding_body);
  const level = path.startsWith("Land/") ? "state" : body.includes("eu") && !body.includes("bund") ? "eu" : "federal";

  // Some programmes have only their short legal note. The long guidelines of the others are left out: too big, and full of contacts.
  const main = field("description");
  const fallback = main ? "" : field("legal_basis").replace(/^Rechtsgrundlage /, "");
  const procedure = field("procedure");
  const description = uniq([main || fallback, main.includes(procedure) ? "" : procedure]).join("\n\n");
  const requirements = field("legal_requirements");

  const timing = field("deadlines");
  const ownTiming = timing.length > 5 ? timing : sentences(`${procedure} ${fallback}`).filter((s) => closingDates(s).length).join(" ");
  const dates = closingDates(ownTiming);
  const upcoming = dates.filter((d) => d >= today);
  const recurring = RECURRING.test(ownTiming);
  const title = field("title");
  if (dates.length && !upcoming.length && !recurring) return closed.push(`${title} (${dates.at(-1)})`), [];

  const organisations = jsonList(row.funding_organisation);
  const office = field("contact_info_institution"); // an organisation, never a person
  const federal = organisations.flatMap((o) => FEDERAL_FUNDERS.filter(([id]) => o.startsWith(id)).map(([, name]) => name))[0];
  const funder = level === "federal" ? federal ?? (office || "Bund")
    : level === "eu" ? "Europäische Union"
    : regions.length === 1 ? `Land ${regions[0]}${office ? `, ${office}` : ""}` : office || "Länder";

  return [{
    id: `fdb-${path.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    title, funder, level, regions,
    fundingTypes: uniq(jsonList(row.funding_type).map((t) => FUNDING_TYPES[t] ?? "other")),
    summary: field("short_description") || opening(main || fallback),
    description, requirements,
    // With an earlier date already past, a first application step may have closed, so the date is not clear-cut.
    deadline: dates.length === 1 && upcoming.length === 1 && !recurring ? upcoming[0]! : null,
    deadlineNote: ownTiming,
    keywords: uniq([
      ...jsonList(row.keywords_extracted).map((k) => clean(repairMarks(k))),
      ...labels("Bereich", AREAS, [...jsonList(row.funding_area), ...jsonList(row.funding_subarea)]),
      ...labels("Branche", SECTORS, jsonList(row.applicant_sector).map((s) => s.split(".")[1] ?? "")),
      ...labels("Größe", SIZES, jsonList(row.unternehmensgroesse)),
    ]),
    applyBeforeStart: BEFORE_START.test([description, requirements, ownTiming].join(" ")),
    url: row.url!,
    source: "Förderdatenbank des Bundes, BMWE",
  }];
}

async function germanProgrammes(): Promise<Grant[]> {
  const rows = parseCsv(await download("the German programmes", FDB_CSV, (res) => res.text()));
  for (const column of ["url", "title", "description", "absent", "eligible_applicants", "status_note", "funding_location"])
    if (!rows[0] || !(column in rows[0])) throw new Error(`The German programme CSV has no "${column}" column any more; its format has changed.`);
  return rows
    .filter((r) => r.absent === "false" && !/nicht|ausgelaufen/i.test(r.status_note!))
    .filter((r) => jsonList(r.eligible_applicants).some((a) => a === "unternehmen" || a === "existenzgruenderin"))
    .flatMap(programme);
}

// ---------- EU calls ----------

const EU_PROGRAMMES: Record<string, string> = {
  HORIZON: "Horizon Europe", DIGITAL: "Digital Europe Programme", LIFE: "LIFE Programme", CREA: "Creative Europe", ERASMUS: "Erasmus+", EU4H: "EU4Health",
  INNOVFUND: "Innovation Fund", CERV: "Citizens, Equality, Rights and Values Programme", CEF: "Connecting Europe Facility", EDF: "European Defence Fund",
  JUST: "Justice Programme", SMP: "Single Market Programme", I3: "Interregional Innovation Investments",
};

type Meta = Record<string, string[] | undefined>;

/** Only the parts on who may apply; the rest is about page limits, scoring and templates. */
function eligibility(conditions: string): string {
  const parts = conditions.split(/(?=<h4>)/i).filter((p) => /^<h4>[^<]*(?:eligib|capacity|specific conditions)/i.test(p));
  return clean(htmlToText(parts.join("\n")));
}

function call(meta: Meta): Grant[] {
  const first = (name: string) => meta[name]?.[0] ?? "";
  const id = first("identifier");
  const dates = uniq((meta.deadlineDate ?? []).map((d) => d.slice(0, 10))).sort();
  const upcoming = dates.filter((d) => d >= today);
  const twoStage = first("deadlineModel") === "two-stage";
  // New proposals for a two-stage call must be in by the first date.
  if (!id || !upcoming.length || (twoStage && dates[0]! < today)) return [];

  const description = clean(htmlToText(first("descriptionByte")));
  const action = first("typesOfAction").replace(/\s+/g, " ").trim();
  const keywords = (meta.keywords ?? []).flatMap((k) => (k.startsWith("[") ? jsonList(k) : [k])).map((k) => clean(htmlToText(k)));
  const callTitle = clean(htmlToText(first("callTitle")));
  const ownTitle = clean(htmlToText(first("title")));
  // Some titles say nothing on their own, such as a bare call number or "Short proposal".
  const vague = ownTitle.length < 20 || ownTitle.startsWith(id.split("-")[0]!);
  const context = callTitle !== ownTitle ? callTitle : /-EIC-\d+-ACCELERATOR/i.test(id) ? "EIC Accelerator" : "";
  const title = vague && context ? `${context}: ${ownTitle}` : ownTitle;
  const programmeName = EU_PROGRAMMES[id.split("-")[0]!.toUpperCase()];
  return [{
    id: `eu-${id.toLowerCase()}`,
    title,
    funder: programmeName ? `European Union, ${programmeName}` : "European Union",
    level: "eu",
    regions: [],
    fundingTypes: /Equity Only/i.test(action) ? ["equity"] : /Blended/i.test(action) ? ["grant", "equity"] : /Prize|Charter|Label/i.test(action) ? ["other"] : ["grant"],
    summary: opening(description.replace(/^(?:(?:Expected (?:Outcome|Impact)|Scope|Objective)s?:?\s*)+/i, "")),
    description,
    requirements: eligibility(first("topicConditions")),
    deadline: upcoming[0]!,
    deadlineNote: [first("deadlineModel"), upcoming.join(", ")].filter(Boolean).join(": "),
    keywords: uniq([...keywords.filter((k) => !id.startsWith(k)), callTitle, action]),
    applyBeforeStart: false, // the calls do not say so in their own text
    url: `https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/topic-details/${id}`,
    source: "EU Funding & Tenders Portal, European Commission",
  }];
}

async function euCalls(): Promise<Grant[]> {
  const part = (value: unknown) => new Blob([JSON.stringify(value)], { type: "application/json" });
  const found = new Map<string, Grant>();
  let seen = 0;
  for (let page = 1; page <= 30; page++) {
    const body = await download("the EU calls", `${EU_API}&pageNumber=${page}`, (res) => res.json() as Promise<any>, () => {
      const form = new FormData();
      form.append("query", part({ bool: { must: [{ terms: { type: ["1"] } }, { terms: { status: ["31094502"] } }] } }));
      form.append("languages", part(["en"]));
      return { method: "POST", body: form };
    });
    if (!Array.isArray(body.results)) throw new Error("The EU portal sent an answer without results; its format has changed.");
    seen += body.results.length;
    for (const result of body.results) for (const grant of call(result.metadata)) found.set(grant.id, grant);
    if (!body.results.length || seen >= body.totalResults) break;
  }
  return [...found.values()];
}

// ---------- Write ----------

const [german, eu] = await Promise.all([germanProgrammes(), euCalls()]);
// Far fewer than usual means a source has changed. Better to stop than to publish a half-empty list.
if (german.length < 500 || eu.length < 30) throw new Error(`Only ${german.length} German programmes and ${eu.length} EU calls were usable. Not writing data/grants.json.`);
const grants = [...german, ...eu].sort((a, b) => (a.id < b.id ? -1 : 1));
if (new Set(grants.map((g) => g.id)).size !== grants.length) throw new Error("Two grants share one id. Not writing data/grants.json.");

// The file is public, so look once more, with looser patterns than the ones that did the cutting.
const left: [string, RegExp][] = [
  ["email addresses", /[\w.+-]+\s?(?:@|\(at\)|\[at\])\s?[\w-]+\.[a-z]{2,}/i],
  ["phone numbers", /\+\d{2}[\s(\d]|(?:^|[\s(])0[1-9]\d{1,3}\)?\s?[\/ –-]\s?\d{3,}|\b(?:tel|telefon|fax|phone)\w*\W{0,4}\d{3,}/i],
  ["named contacts", /\b(?:Herrn?|Frau|Dr\.|Prof\.|Mrs?\.|Ms\.)\s\p{Lu}\p{Ll}+|(?:Ansprechpartner(?:in)?|Kontaktperson|Contact person)\s?:\s?\p{Lu}\p{Ll}+\s\p{Lu}\p{Ll}+/u],
];
const texts = grants.flatMap((g) => [g.title, g.funder, g.summary, g.description, g.requirements, g.deadlineNote, ...g.keywords].map((text) => ({ id: g.id, text })));
for (const [kind, pattern] of left) {
  const hits = texts.flatMap(({ id, text }) => { const m = text.match(pattern); return m ? [`${id}: ${m[0]}`] : []; });
  if (hits.length) throw new Error(`Possible ${kind} in ${hits.length} texts. Not writing data/grants.json.\n${hits.slice(0, 20).join("\n")}`);
}

// One grant per line keeps changes readable in git.
await writeFile(new URL("../data/grants.json", import.meta.url), `[\n${grants.map((g) => JSON.stringify(g)).join(",\n")}\n]\n`);
console.log(`Contact details cut: ${Object.entries(removed).map(([kind, hits]) => `${hits.size} ${kind}`).join(", ")}. Found in the final check: 0.`);
const share = (list: Grant[], has: (g: Grant) => unknown) => `${Math.round((100 * list.filter(has).length) / list.length)}%`;
for (const [name, list] of [["German programmes", german], ["EU calls", eu]] as const)
  console.log(`${list.length} ${name}: description ${share(list, (g) => g.description)}, requirements ${share(list, (g) => g.requirements)}, deadline ${share(list, (g) => g.deadline)}, deadline note ${share(list, (g) => g.deadlineNote)}`);
console.log(`Left out ${closed.length} German programmes whose own text gives only past closing dates.`);
if (process.env.DEBUG) console.log([...closed, ...Object.values(removed).flatMap((hits) => [...hits])].join("\n"));
