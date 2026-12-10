// Live search of TED, the EU's tender site, driven by the company profile.
// Contact persons, emails and phone numbers are never requested.
import type { Profile, Tender } from "./types";

const API = "https://api.ted.europa.eu/v3/notices/search";
const DAY = 86_400_000;
const PER_QUERY = 150;
const MAX_TERMS = 12; // per query
const MAX_TERM_CHARS = 40;
const ATTEMPT_MS = 4000; // a hung request is given up and tried again
const CACHE_MS = 10 * 60_000;
const CACHE_ENTRIES = 50;

type Raw = Record<string, any>;

// ---------- Parsing (also used by scripts/fetch-ted.ts) ----------

export const FIELDS = [
  "publication-number", "publication-date", "notice-title", "title-proc", "buyer-name", "buyer-city", "classification-cpv",
  "deadline-receipt-tender-date-lot", "deadline-receipt-request-date-lot", "description-lot", "description-proc", "selection-criterion-description-lot",
  "award-criterion-description-lot", "estimated-value-proc", "estimated-value-cur-proc",
  "duration-period-value-lot", "duration-period-unit-lot", "contract-duration-start-date-lot", "contract-duration-end-date-lot",
  "title-lot", "procedure-identifier", // only for ranking and for spotting corrected notices
];

const list = (v: any): string[] => (v == null ? [] : Array.isArray(v) ? v.map(String) : [String(v)]);
/** TED text fields are {lang: string | string[]}. Prefer German, then English, then anything. */
const text = (v: any): string[] => (v && typeof v === "object" && !Array.isArray(v) ? list(v.deu ?? v.eng ?? Object.values(v)[0]) : list(v));
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const clean = (s: string) => s.replace(EMAIL, "").trim();
const uniq = (a: string[]) => [...new Set(a.map(clean).filter(Boolean))];
const days = (v: any) => list(v).map((s) => s.slice(0, 10)).sort();

const MONTHS: Record<string, number> = { DAY: 1 / 30.4, WEEK: 7 / 30.4, MONTH: 1, YEAR: 12 };

/** Contract length in months: the longest lot, from the stated period or else from start and end date. */
function duration(raw: Raw): number | null {
  const values = list(raw["duration-period-value-lot"]), units = list(raw["duration-period-unit-lot"]);
  const stated = values.length === units.length ? values.map((v, i) => Number(v) * (MONTHS[units[i]] ?? NaN)) : [];
  const starts = list(raw["contract-duration-start-date-lot"]), ends = list(raw["contract-duration-end-date-lot"]);
  const dated = starts.length === ends.length ? starts.map((s, i) => (Date.parse(ends[i].slice(0, 10)) - Date.parse(s.slice(0, 10))) / (30.4 * DAY)) : [];
  const valid = (stated.some((m) => m > 0) ? stated : dated).filter((m) => m > 0 && m <= 240);
  return valid.length ? Math.max(1, Math.round(Math.max(...valid))) : null;
}

export function parseTender(raw: Raw): Tender {
  const id = list(raw["publication-number"])[0] ?? "";
  const value = Number(list(raw["estimated-value-proc"])[0]);
  const inEur = list(raw["estimated-value-cur-proc"])[0] === "EUR";
  return {
    id,
    title: uniq(text(raw["title-proc"]))[0] ?? uniq(text(raw["notice-title"]))[0] ?? "",
    titleEn: uniq(list(raw["notice-title"]?.eng))[0] ?? null,
    buyer: uniq(text(raw["buyer-name"]))[0] ?? "Unknown buyer",
    buyerCity: uniq(text(raw["buyer-city"]))[0] ?? null,
    publishedAt: days(raw["publication-date"])[0] ?? "",
    // Two-stage procedures often only give the date for asking to take part.
    deadline: days(raw["deadline-receipt-tender-date-lot"]).at(-1) ?? days(raw["deadline-receipt-request-date-lot"]).at(-1) ?? "",
    cpv: uniq(list(raw["classification-cpv"])),
    descriptions: uniq([...text(raw["description-proc"]), ...text(raw["description-lot"])]),
    selectionCriteria: uniq(text(raw["selection-criterion-description-lot"])),
    awardCriteria: uniq(text(raw["award-criterion-description-lot"])),
    estimatedValueEur: inEur && Number.isFinite(value) && value > 1 ? value : null, // 0 and 1 are used as fillers
    durationMonths: duration(raw),
    url: `https://ted.europa.eu/en/notice/-/detail/${id}`,
  };
}

// ---------- From profile to search terms ----------

interface Topic {
  when: RegExp; // tested against the profile's services and technologies, English or German
  cpv: string[]; // TED also finds every code below these
  title: string[]; // word beginnings that say what is being bought
  body: string[]; // specific enough to look for anywhere in the notice
}

/** Profiles are in English and notices in German, so common services are translated by hand. */
const TOPICS: Topic[] = [
  {
    when: /cloud|kubernetes|k8s|devops|container|docker|openstack|openshift|terraform|hosting|infrastructure|infrastruktur|platform engineering|\baws\b|\bazure\b/i,
    cpv: ["72415000", "72514000", "72250000"],
    title: ["Cloud", "Kubernetes", "Container-Plattform", "Hosting", "Plattformbetrieb", "Plattformservices", "DevOps"],
    body: ["Kubernetes", "Containerisierung", "Cloud-Infrastruktur", "Cloud-Dienste", "DevOps", "OpenShift", "Infrastructure as Code"],
  },
  {
    when: /cyber|pen(etration)?[ -]?test|\b(it|information|network|cloud|application|data)[ -]security|it-sicherheit|informationssicherheit|\bsiem\b|\bsoc\b|\bisms\b|27001|grundschutz|\bnis-?2\b|vulnerabilit|incident response|security (audit|operations|consult|assess|monitor)/i,
    cpv: ["48730000", "72212730", "72810000"],
    title: ["Informationssicherheit", "Cybersicherheit", "Cybersecurity", "Penetrationstest", "Pentest", "IT-Sicherheit", "IT-Security", "IT-Grundschutz", "Sicherheitsuntersuchungen", "SIEM", "ISMS", "Firewall", "Schwachstellen"],
    body: ["Penetrationstest", "Schwachstellenanalyse", "Schwachstellenmanagement", "Security Operations Center", "SIEM", "ISMS", "Incident Response", "Sicherheitskonzept nach BSI"],
  },
  {
    when: /web[ -]?(design|site|seite|dev|entwick|app|portal)|internetauftritt|\bu[xi]\b|user experience|\bcms\b|content management|typo3|wordpress|drupal|accessib|barrierefrei/i,
    cpv: ["72413000", "72212220", "72420000", "79822500"],
    title: ["Website", "Webseite", "Webauftritt", "Webdesign", "Webentwicklung", "Webdienstleistungen", "Internetauftritt", "Internetpräsenz", "Webportal", "Content-Management", "Relaunch"],
    body: ["TYPO3", "WordPress", "Drupal", "Content-Management-System", "Internetauftritt", "Webdesign", "Responsive Design", "UX-Design"],
  },
  {
    when: /brand|graphic|corporate design|marketing|advertis|campaign|social media|grafik|werbung|communication design/i,
    cpv: ["79340000", "79822500"],
    title: ["Kommunikationsleistungen", "Grafik", "Corporate Design", "Werbe", "Kampagne", "Social Media", "Agenturleistungen", "Öffentlichkeitsarbeit"],
    body: ["Corporate Design", "Grafikdesign", "Mediaplanung", "Social-Media-Kampagnen"],
  },
  {
    when: /software (dev|eng)|custom software|softwareentwicklung|individualsoftware|backend|full[ -]?stack|app(lication)? dev|mobile app|api dev|\bjava\b|\.net\b/i,
    cpv: ["72230000", "72212000", "72240000"],
    title: ["Softwareentwicklung", "Anwendungsentwicklung", "App-Entwicklung", "Individualsoftware", "Fachverfahren", "Fachanwendung"],
    body: ["Softwareentwicklung", "agile Entwicklung", "Individualsoftware", "Softwarearchitektur"],
  },
  {
    when: /artificial intelligence|machine learning|\b(ai|ki|llm|nlp)\b|data (science|analy|engineer|platform|warehouse)|business intelligence|\bbi\b|chatbot|künstliche intelligenz|datenanalyse/i,
    cpv: ["72316000", "72330000", "48482000"],
    title: ["Künstliche Intelligenz", "Künstlicher Intelligenz", "KI-", "Chatbot", "Data Warehouse", "Datenanalyse", "Datenplattform", "Business Intelligence", "Dashboard"],
    body: ["Künstliche Intelligenz", "Machine Learning", "Data Warehouse", "Business Intelligence", "Sprachmodelle"],
  },
  {
    when: /\bsap\b|\berp\b|\bcrm\b|s\/4/i,
    cpv: ["48451000", "48445000", "72212451"],
    title: ["SAP", "ERP", "CRM"],
    body: ["S/4HANA", "ERP-System", "CRM-System"],
  },
  {
    when: /help ?desk|service ?desk|it[ -]support|managed (it|service|workplace)|workplace|modern work|user support|anwenderbetreuung/i,
    cpv: ["72253000", "72611000", "72610000"],
    title: ["Service Desk", "Servicedesk", "Helpdesk", "IT-Support", "IT-Betrieb", "Anwendersupport", "Arbeitsplatz-IT"],
    body: ["Service Desk", "First Level Support", "Anwendersupport", "Client Management"],
  },
  {
    when: /network (eng|infra|serv|admin|design|oper|solution)|\bs?d?-?[lw]an\b|wi-?fi|netzwerk/i,
    cpv: ["72700000", "32420000"],
    title: ["Netzwerk", "WLAN", "WAN", "SD-WAN", "LAN"],
    body: ["Netzwerkinfrastruktur", "SD-WAN", "Netzwerkkomponenten"],
  },
  {
    when: /hardware|servers?\b|storage|laptop|notebook|data cent(er|re)|rechenzentrum/i,
    cpv: ["48820000", "30200000"],
    title: ["Hardware", "Server", "Storage", "Notebooks", "Speichersystem"],
    body: ["Serverhardware", "Speichersystem"],
  },
  {
    when: /e-?government|digital (government|transformation|administration|strategy)|digitali[sz]|document management|\bdms\b|workflow|verwaltungsdigital|\bozg\b/i,
    cpv: ["48311000", "72220000", "72512000"],
    title: ["Digitalisierung", "Dokumentenmanagement", "E-Akte", "eAkte", "Serviceportal", "Onlinezugangsgesetz", "Digitale Transformation"],
    body: ["Onlinezugangsgesetz", "Dokumentenmanagementsystem", "elektronische Akte"],
  },
  {
    when: /it[ -]consult|it-beratung|project management|projektmanagement|enterprise architect|it strategy|agile coach/i,
    cpv: ["72220000", "72224000", "72246000"],
    title: ["IT-Beratung", "IT-Projektmanagement", "Projektleitung", "Enterprise Architecture", "IT-Strategie", "Beratungsleistungen"],
    body: ["IT-Projektmanagement", "IT-Beratung", "Enterprise Architecture"],
  },
  {
    when: /software test|quality assurance|test automation|testautomatis/i,
    cpv: ["72254000", "72820000"],
    title: ["Softwaretest", "Testmanagement", "Testautomatisierung"],
    body: ["Testautomatisierung", "Testmanagement"],
  },
  {
    when: /\bgis\b|geo(data|spatial|informat)|mapping/i,
    cpv: ["38221000", "48326000"],
    title: ["Geoinformation", "Geodaten", "GIS"],
    body: ["Geoinformationssystem", "Geodateninfrastruktur"],
  },
  {
    when: /training|e-?learning|workshops?|schulung/i,
    cpv: ["80533000", "80420000"],
    title: ["IT-Schulung", "Schulungen", "E-Learning", "Lernplattform"],
    body: ["E-Learning", "Lernmanagementsystem"],
  },
];

/** Words too common to search for on their own, and words in the titles TED gives whole groups of notices. */
const GENERIC = new Set(
  ("software service services support consulting consultancy consultant development developer solution solutions system systems management managed internet web website cloud digital " +
    "design online network data rest api net core information technology technologies business enterprise public sector company custom project projects product products " +
    "operations operation implementation integration migration maintenance strategy planning quality engineering agile scrum germany german europe european application " +
    "applications program programme office group client clients customer customers general professional training provision supply based audit audits audited secure security testing test " +
    "architecture platform platforms infrastructure hosting research technical marketing printing recruitment responsive native mobile assessment assessments review reviews " +
    "deutschland dienstleistungen dienstleistung beratung entwicklung lösungen leistungen betrieb wartung planung umsetzung").split(" "),
);

/** Lower case words separated by single spaces, so "CI/CD", "ci-cd" and "CI CD" compare as equal. TED does the same. */
const normalise = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Makes profile text safe to put between quotes in a TED query, or returns null if nothing useful is left.
 * Only letters, digits, spaces and . / - survive, so quotes, brackets, wildcards and operators cannot get through.
 */
export function safeTerm(input: string): string | null {
  const words = input.slice(0, 200).normalize("NFC").replace(/[^\p{L}\p{N} ./-]+/gu, " ").split(/\s+/).map((w) => w.replace(/^[./-]+|[./-]+$/g, "")).filter(Boolean);
  let term = "";
  for (const word of words) {
    if (`${term} ${word}`.trim().length > MAX_TERM_CHARS) break;
    term = `${term} ${word}`.trim();
  }
  const plain = normalise(term);
  // Very short names ("C", "Go", "R") match thousands of unrelated notices.
  if (plain.replaceAll(" ", "").length < 3 || /^\d+$/.test(plain)) return null;
  return plain.split(" ").every((w) => GENERIC.has(w)) ? null : term;
}

const VENDOR = /^(microsoft|google|amazon|apache|red hat|hashicorp|vmware|atlassian)\s+(?=\p{L}{3,}$)/iu;
/** "Kubernetes (EKS, AKS)" holds three names; notices often leave out the vendor in "Microsoft Azure". */
const splitTerms = (items: string[]) =>
  items.slice(0, 40).flatMap((s) => s.slice(0, 300).split(/[(),;|&]|\s\/\s|\s(?:and|und|with|mit)\s/i)).flatMap((s) => safeTerm(s.trim().replace(VENDOR, "")) ?? safeTerm(s) ?? []);

/** Standards are a condition in most IT notices, not what is being bought, so they say little about the topic. */
const STANDARD = /^(iso|iec|din|en|bsi|nis)\b/i;

/** The word that says what a service is: "School catering" -> catering, "Translation of contracts" -> Translation. */
const mainWord = (service: string) =>
  service.split(/\s(?:of|for|von|für)\s/i)[0]!.split(/[\s./-]+/).filter((w) => w.length >= 5 && !GENERIC.has(w.toLowerCase())).slice(-1);

const distinct = (terms: string[], max: number) => [...new Map(terms.map((t) => [normalise(t), t])).values()].slice(0, max);

/** Takes one item from each list in turn, so every topic gets a place before the limit is reached. */
const interleave = <T>(lists: T[][]): T[] => Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => l.slice(i, i + 1))).flat();

interface Plan { cpv: string[]; title: string[]; body: string[]; names: string[] }

function planSearch(profile: Profile): Plan {
  const services = (profile.services ?? []).slice(0, 12), technologies = (profile.technologies ?? []).slice(0, 20);
  const topicAt = (items: string[], t: Topic) => items.findIndex((s) => t.when.test(s.slice(0, 300)));
  // Services come first and in the company's own order; technologies only count where no service names the topic.
  const rank = (t: Topic) => { const i = topicAt(services, t), j = topicAt(technologies, t); return i >= 0 ? i : j >= 0 ? 100 + j : -1; };
  const topics = TOPICS.map((t) => ({ t, at: rank(t) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at).slice(0, 4).map((x) => x.t);

  // Services we have no translation for: their own words still hit English category names and German profiles.
  const unknown = services.filter((s) => !TOPICS.some((t) => t.when.test(s)));
  const ownWords = splitTerms(unknown).flatMap(mainWord);

  return {
    cpv: interleave(topics.map((t) => t.cpv)).filter((c, i, all) => all.indexOf(c) === i).slice(0, MAX_TERMS),
    title: distinct([...interleave(topics.map((t) => t.title)), ...ownWords.slice(0, 6)], MAX_TERMS + 4),
    body: distinct([...interleave(topics.map((t) => t.body)), ...splitTerms(services).filter((s) => !STANDARD.test(s))], MAX_TERMS + 4),
    names: distinct(splitTerms(technologies).filter((s) => !STANDARD.test(s)), MAX_TERMS),
  };
}

// ---------- Queries ----------

/** A plain word also matches longer words (Website -> Websites); short ones and phrases must match exactly (SIEM, not Siemens). */
const matchesLonger = (term: string) => /^\p{L}{5,}$/u.test(term);
const clause = (field: string, term: string, prefix: boolean) => (prefix && matchesLonger(term) ? `${field}~${term}*` : `${field}~"${term}"`);
const anyOf = (clauses: string[]) => `(${clauses.join(" OR ")})`;

/** Notices that can still be answered, with an offer or with a request to take part. `date` is YYYYMMDD. */
export const openOn = (date: string) => `(deadline-receipt-tender-date-lot>=${date} OR deadline-receipt-request-date-lot>=${date})`;

// Building works mention almost every term somewhere ("IT-Sicherheit" in a new school), so they are left out of text searches.
const NO_BUILDING = " AND NOT (classification-cpv IN (45000000 71000000))";

/** The strongest signs of a fit, in one query because TED limits how often we may ask. */
function titleOrCategory(words: string[], cpv: string[], exclude: string): string | 0 {
  const parts = [
    words.length && `(${anyOf(words.flatMap((t) => ["notice-title", "title-lot"].map((f) => clause(f, t, true))))}${exclude})`,
    cpv.length && `classification-cpv IN (${cpv.join(" ")})`,
  ].filter((p): p is string => !!p);
  return parts.length && anyOf(parts);
}

/** The TED queries for a profile, the most important one first. Every profile term passes `safeTerm`, and each OR group is bracketed so the filters always apply. */
function buildQueries(plan: Plan, today: string, countries: string[]): string[] {
  return withFilters([
    titleOrCategory(plan.title, plan.cpv, NO_BUILDING),
    plan.body.length && `${anyOf(plan.body.map((t) => clause("FT", t, true)))}${NO_BUILDING}`,
    plan.names.length && `${anyOf(plan.names.map((t) => clause("FT", t, false)))}${NO_BUILDING}`,
  ], today, countries);
}

/** Two-letter to three-letter codes, as TED uses them: the EU, Norway, Iceland, Liechtenstein and Switzerland. UK notices are no longer on TED. */
const COUNTRIES: Record<string, string> = {
  AT: "AUT", BE: "BEL", BG: "BGR", HR: "HRV", CY: "CYP", CZ: "CZE", DK: "DNK", EE: "EST", FI: "FIN", FR: "FRA", DE: "DEU", GR: "GRC", HU: "HUN", IE: "IRL", IT: "ITA",
  LV: "LVA", LT: "LTU", LU: "LUX", MT: "MLT", NL: "NLD", PL: "POL", PT: "PRT", RO: "ROU", SK: "SVK", SI: "SVN", ES: "ESP", SE: "SWE", NO: "NOR", IS: "ISL", LI: "LIE", CH: "CHE",
};
const KNOWN_COUNTRIES = new Set(Object.values(COUNTRIES));
/** Accepts "FR", "fr" or "FRA". Anything unknown is dropped, so nothing else can reach the query. */
const countryCodes = (codes: string[]) => [...new Set(codes.map((c) => c.trim().toUpperCase()).map((c) => COUNTRIES[c] ?? c).filter((c) => KNOWN_COUNTRIES.has(c)))];

function withFilters(parts: (string | 0)[], today: string, countries: string[]): string[] {
  const num = (date: string) => date.replaceAll("-", "");
  const since = num(new Date(Date.parse(today) - 365 * DAY).toISOString().slice(0, 10));
  const filters = `${countries.length === 1 ? `buyer-country=${countries[0]}` : `buyer-country IN (${countries.join(" ")})`} AND notice-type=cn-standard AND publication-date>=${since} AND ${openOn(num(today))}`;
  return parts.filter((p) => !!p).map((p) => `${filters} AND ${p} SORT BY publication-date DESC`);
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => { clearTimeout(timer); signal.removeEventListener("abort", done); resolve(); };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done);
  });

/** When TED says "too many requests", asking again only makes it worse, so all searches pause. Kept per fetch so tests stay apart. */
const PAUSE_MS = 30_000;
const pausedUntil = new WeakMap<typeof fetch, number>();
const isPaused = (f: typeof fetch) => (pausedUntil.get(f) ?? 0) > Date.now();

/** TED sometimes answers with an empty or HTML page, so retry a few times. */
async function runQuery(query: string, fetchImpl: typeof fetch, signal: AbortSignal): Promise<Raw[]> {
  let problem = "no answer in time";
  for (let attempt = 0; attempt < 4 && !signal.aborted; attempt++) {
    if (attempt) await wait(300 * 2 ** attempt + Math.random() * 300, signal);
    if (signal.aborted) break;
    if (isPaused(fetchImpl)) { problem = "paused after too many requests"; break; }
    try {
      const res = await fetchImpl(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, fields: FIELDS, limit: PER_QUERY, page: 1, scope: "ALL" }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(ATTEMPT_MS)]),
      });
      problem = `status ${res.status}`;
      if (res.status === 429) { pausedUntil.set(fetchImpl, Date.now() + PAUSE_MS); break; }
      if (res.status === 400) break; // our query is wrong, retrying will not help
      const body = JSON.parse(await res.text());
      if (res.ok && Array.isArray(body?.notices)) return body.notices;
    } catch (error) {
      problem = `${problem}, ${error instanceof Error ? error.name : "unknown error"}`;
    }
  }
  throw new Error(`TED search failed: ${problem}`);
}

// ---------- Ranking ----------

const cpvStem = (code: string) => code.replace(/0+$/, "");

/** How clearly a notice is about the company's field. Full text search alone also finds passing mentions. */
function relevance(raw: Raw, tender: Tender, plan: Plan): number {
  const title = ` ${normalise([tender.title, tender.titleEn ?? "", ...text(raw["title-lot"])].join(" "))} `;
  const body = ` ${normalise([...tender.descriptions, ...tender.selectionCriteria].join(" "))} `;
  const has = (haystack: string, term: string) => haystack.includes(` ${normalise(term)}${matchesLonger(term) ? "" : " "}`);
  const count = (terms: string[], haystack: string) => new Set(terms.filter((t) => has(haystack, t)).map(normalise)).size;
  const specific = [...plan.body, ...plan.names];
  const titleHits = count([...plan.title, ...specific], title);
  const cpvHits = plan.cpv.filter((c) => tender.cpv.some((x) => x.startsWith(cpvStem(c)))).length;
  const isIt = tender.cpv.some((c) => /^(72|48)/.test(c)) ? 1 : 0;
  return 4 * Math.min(2, titleHits) + 4 * Math.min(2, cpvHits) + 2 * Math.min(4, count(specific, body)) + isIt;
}
const MIN_RELEVANCE = 4; // a category or title hit, or two different mentions in the text

// ---------- Search by purpose ----------

/** [when the purpose is about this, words a fitting notice uses, categories that mean exactly this] */
type Subject = [when: RegExp, words: string[], cpv: string[]];

/** What people ask for in their own words, narrow subjects first. Only used with `byRelevance`. */
const SUBJECTS: Subject[] = [
  // Data and AI
  [/chat ?-?bot|voice ?-?bot|sprachassisten|virtual assistant|(digital|virtuell)er? assistent/i, ["Chatbot", "Bürgerchatbot", "Voicebot", "Sprachassistent", "KI-Assistent", "KI-Assistenz", "virtueller Assistent"], []],
  [/künstliche[rn]? intelligenz|artificial intelligence|machine learning|maschinelle[sn]? lernen|\b(ki|ai|llms?|genai)\b|sprachmodell|language model/i, ["KI", "Künstliche Intelligenz", "Künstlicher Intelligenz", "Artificial Intelligence", "Machine Learning", "Sprachmodelle"], []],
  [/dashboard|business intelligence|\bbi\b|data (warehouse|analy|platform|science|engineer)|daten(analyse|plattform|auswertung|visualisierung)|reporting/i, ["Dashboard", "Business Intelligence", "Data Warehouse", "Datenplattform", "Datenanalyse", "Data Science"], ["48482000", "72316000"]],
  [/noise|lärm|environmental (data|monitor|info|software)|umwelt(daten|monitor|info|software)|air quality|luftqualität/i, ["Lärmkartierung", "Umgebungslärm", "Umweltdaten", "Umweltinformationssystem", "Umweltfachanwendung", "Luftqualität", "Messnetz", "Immissionsschutz"], []],
  [/\bgis\b|geo-?(data|daten|informat|spatial)|noise map|lärmkart/i, ["Geoinformationssystem", "Geodaten", "GIS", "Geoportal"], ["38221000", "48326000"]],
  // Security
  [/pen(etration)?s?[ -]?test|ethical hack|red team|sicherheitsuntersuchung/i, ["Penetrationstest", "Pentest", "IT-Sicherheitsuntersuchungen", "Schwachstellenanalyse", "Red Teaming"], []],
  [/\bsiem\b|\bsoc\b|security operations|incident response|angriffserkennung|threat detection/i, ["SIEM", "Security Operations Center", "SOC", "Angriffserkennung", "Incident Response", "Network Detection"], []],
  [/cyber|\bit[ -]?security|information security|it-?sicherheit|informationssicherheit|\bisms\b|grundschutz|\bnis-?2\b|27001/i, ["Informationssicherheit", "IT-Sicherheit", "IT-Security", "Cybersicherheit", "Cybersecurity", "ISMS", "IT-Grundschutz", "Cyber"], ["72212730"]],
  [/firewall|\bvpn\b|anti-?virus|virenschutz|endpoint (security|protection)/i, ["Firewall", "VPN", "Virenschutz", "Endpoint"], ["48730000", "48760000"]],
  [/identity|access management|\biam\b|single sign|berechtigungsmanagement|identitätsmanagement/i, ["Identity", "Identitätsmanagement", "IAM", "Access Management", "Berechtigungsmanagement"], []],
  // Web, apps, software
  [/web ?-?(site|seite|design|auftritt|entwick|dev|portal)|homepage|internet(auftritt|seite|präsenz)|\bcms\b|content[ -]management|typo3|wordpress|drupal|relaunch/i, ["Website", "Webseite", "Webauftritt", "Webdesign", "Webdienstleistungen", "Webentwicklung", "Webportal", "Internetauftritt", "Content-Management-System", "TYPO3", "WordPress", "Drupal"], ["72413000", "72212220"]],
  [/\bu[xi]\b|user experience|usability|nutzerfreundlich/i, ["UX", "Usability", "User Experience", "UI-Design"], []],
  [/mobile app|smartphone|\b(ios|android)\b|\bapps?\b|app-?entwicklung/i, ["App", "Apps", "App-Entwicklung", "Smartphone-App", "Bürger-App"], []],
  [/online ?-?(antrag|anträge|dienst|service)|(citizen|bürger) ?-?(portal|service|dienste)|e-?government|\bozg\b|serviceportal|onlinezugang|digital public service/i, ["Serviceportal", "Bürgerportal", "Onlinedienste", "Online-Dienste", "Onlinezugangsgesetz", "OZG", "E-Government", "Online-Anträge"], []],
  [/digiti[sz]\w* (\w+ ){0,2}(file|archive|record|document|paper)|digitalisierung (von|der) (\w+ )?\w*(akten|unterlagen|archiv)|\bscan/i, ["Digitalisierung von", "Scandienstleistungen", "Scanstrecke", "Mikrofilm"], ["72252000", "79999100"]],
  [/document management|dokumentenmanagement|\bdms\b|\be-?akte|elektronische[rn]? akte|(digital|electronic) (file|record)s?|archiving|archivierung/i, ["Dokumentenmanagement", "Dokumentenmanagementsystem", "DMS", "E-Akte", "eAkte", "elektronische Akte", "elektronischen Akte", "elektronischer Akte", "Enterprise Content Management"], ["48311000"]],
  [/\bsap\b|s\/4/i, ["SAP", "S/4HANA", "SAP-Dienstleistungen"], []],
  [/\berp\b|finanzsoftware|financ\w* software|accounting software|buchhaltungssoftware/i, ["ERP", "ERP-System", "Finanzsoftware", "Finanzwesen", "S/4HANA"], ["48451000", "48440000"]],
  [/\bcrm\b|customer relationship/i, ["CRM", "CRM-System", "Customer Relationship"], ["48445000"]],
  [/zeiterfassung|time (tracking|recording)|workforce management|personalsoftware|\bhr (software|system)/i, ["Zeiterfassung", "Workforcemanagement", "Personalmanagementsystem"], ["48450000"]],
  [/contact cent(er|re)|call cent(er|re)|telefonanlage|telephon/i, ["Contact Center", "Callcenter", "Telefonanlage", "Telefonie"], ["79510000"]],
  [/leittechnik|\bscada\b|process control|building automation|gebäudeautomation|control (system|room)/i, ["Leittechnik", "Prozessleittechnik", "Gebäudeautomation", "Leitsystem", "SCADA"], []],
  [/software test|test automation|testautomatisierung|testmanagement/i, ["Testautomatisierung", "Softwaretest", "Testmanagement"], ["72254000"]],
  [/software ?-?(dev|eng|entwick|programm)|develop\w* (\w+ ){0,3}software|custom software|individualsoftware|fachanwendung|fachverfahren|anwendungsentwicklung|softwarelösung.*entwick/i, ["Softwareentwicklung", "Anwendungsentwicklung", "Individualsoftware", "Fachverfahren", "Fachanwendung", "Weiterentwicklung der Software", "Softwareentwicklungsleistungen"], ["72230000", "72240000", "72262000"]],
  // Running IT
  [/cloud|kubernetes|openstack|openshift|devops|\b(aws|azure)\b/i, ["Cloud", "Multicloud", "Cloudbasiert", "Cloud-Dienste", "Kubernetes", "OpenStack", "OpenShift", "DevOps"], []],
  [/hosting|rechenzentrum|data cent(er|re)/i, ["Hosting", "Rechenzentrum", "Rechenzentrumsbetrieb", "Rechenzentrumsleistungen", "Colocation"], ["72415000"]],
  [/backup|datensicherung/i, ["Backup", "Datensicherung"], ["48710000"]],
  [/service ?desk|help ?desk|it[ -]support|user support|anwender(support|betreuung)|user help/i, ["Service Desk", "Servicedesk", "Helpdesk", "IT-Support", "Anwendersupport", "User Help Desk"], ["72253000", "72611000"]],
  [/\bw?lan\b|\bwan\b|wi-?fi|netzwerk(technik|infra|betrieb|komponent)|network (infra|equip|oper|eng)/i, ["Netzwerk", "Netzwerkinfrastruktur", "WLAN", "WAN", "SD-WAN"], ["32420000", "72700000"]],
  [/glasfaser|breitband|broadband|fib(re|er)[ -]?optic|gigabit/i, ["Glasfaser", "Breitband", "Gigabitnetz", "Gigabit-RL", "Gigabit", "Wirtschaftlichkeitslückenmodell"], []],
  [/laptop|notebook|tablet|\bpcs?\b|endgeräte|\bhardware/i, ["Notebooks", "Laptops", "Tablets", "Endgeräte", "Monitore", "Hardware"], ["30210000"]],
  [/\bservers?\b|storage|speichersystem|\bhardware/i, ["Server", "Storage", "Speichersystem", "Hardware"], ["48820000"]],
  [/licen[cs]|lizenz|subscription/i, ["Lizenzen", "Softwarelizenzen", "Lizenz", "Subscription"], ["72268000"]],
  [/it[ -]?(consult|beratung|strateg|projekt|project)|enterprise architect|digital(e|er)? (transformation|strateg)|digitalisierungs(strateg|beratung)/i, ["IT-Beratung", "IT-Projektmanagement", "Projektleitung", "Projektmanagement", "Enterprise Architecture", "Digitalisierungsstrategie", "IT-Strategie", "Digitale Transformation"], ["72224000", "72246000"]],
  // Learning and communication
  [/e-?learning|learning (platform|management)|lernplattform|lernmanagement/i, ["E-Learning", "Lernplattform", "Lernmanagementsystem", "LMS"], ["80420000", "48190000"]],
  [/language course|sprachkurs|german (course|lesson|class)|deutschkurs|sprachunterricht/i, ["Sprachkurse", "Deutschkurse", "Sprachkurs", "Integrationskurse", "Sprachunterricht"], ["80580000"]],
  [/\b(it|edv|microsoft|office|365|software|excel|digital)\b.*(training|schulung|(?<!\s(von|für|an|in|der|den|die|alle|und))\sschulen(?=$|[\s,.]))|(training|schulung).*\b(it|edv|microsoft|office|365|software|excel)\b/i, ["IT-Schulung", "IT-Schulungen", "EDV-Schulung", "Softwareschulung", "Anwenderschulung", "Digitalkompetenz"], ["80533000"]],
  // "schulen" is also the plural of school, so only after a word that can be an object.
  [/training|\btrain (staff|employees|teams|people)|schulung|workshop|coaching|fortbildung|weiterbildung|(?<!(^|\s)(von|für|an|in|der|den|die|alle|und))\sschulen(?=$|[\s,.])/i, ["Schulung", "Schulungen", "Fortbildung", "Weiterbildung", "Training", "Coaching"], ["80500000"]],
  [/translat|übersetz/i, ["Übersetzung", "Übersetzungsleistungen", "Übersetzerleistungen", "Translation"], ["79530000"]],
  [/interpret(er|ing)|dolmetsch|sprachmittl/i, ["Dolmetscher", "Dolmetschleistungen", "Gebärdensprachdolmetscher", "Sprachmittler"], ["79540000"]],
  [/social media/i, ["Social Media", "Social-Media"], []],
  [/graphic design|grafik|corporate design|branding|logo\b|gestaltung von (druck|broschüren|flyern)/i, ["Grafikdesign", "grafische Gestaltung", "Corporate Design", "Grafik"], ["79822500"]],
  [/marketing|advertis|campaign|kampagne|werbung|werbe|public relations|öffentlichkeitsarbeit|communication agency|kommunikationsagentur|\bpr\b/i, ["Kampagne", "Werbemaßnahmen", "Öffentlichkeitsarbeit", "Kommunikationsleistungen", "Kommunikationsmaßnahmen", "Agenturleistungen", "Mediaagentur"], ["79340000", "79416000"]],
  [/video|film|photo|foto/i, ["Filmproduktion", "Videoproduktion", "Bewegtbild", "Erklärfilme", "Fotografie", "Videos"], ["92111000", "79960000"]],
  [/event|veranstaltung|conference|konferenz|messe\b|trade fair/i, ["Veranstaltungsmanagement", "Veranstaltungsorganisation", "Organisation von Veranstaltungen", "Konferenz", "Messebau", "Eventagentur"], ["79950000"]],
  [/survey|umfrage|befragung|market research|marktforschung/i, ["Befragung", "Umfrage", "Marktforschung"], ["79310000", "79320000"]],
  [/evaluation|evaluier|programme review/i, ["Evaluation", "Evaluierung", "wissenschaftliche Begleitung"], []],
  [/\bprint|druckerei|druckleistung|druckerzeugnis/i, ["Druckleistungen", "Druckdienstleistungen", "Druckerzeugnisse", "Druck und Versand"], ["79810000"]],
  // Everyday services and supplies
  [/cleaning|reinigung/i, ["Reinigung", "Unterhaltsreinigung", "Glasreinigung", "Gebäudereinigung", "Reinigungsleistungen"], ["90910000"]],
  [/cater|canteen|kantine|mensa|verpflegung|\bmeals?\b|\blunch|mittagessen|\bfood\b/i, ["Verpflegung", "Mittagsverpflegung", "Gemeinschaftsverpflegung", "Schulverpflegung", "Speisenversorgung", "Mittagessen", "Catering", "Kantine"], ["55500000"]],
  [/security guard|guarding|wachdienst|sicherheitsdienst|bewachung|objektschutz|wachschutz/i, ["Sicherheitsdienstleistungen", "Bewachung", "Wachdienst", "Sicherheitsdienst", "Objektschutz", "Wachschutz", "Bewachungsleistungen"], ["79713000", "79714000"]],
  [/waste|recycling|müll|abfall|entsorg/i, ["Abfall", "Abfallentsorgung", "Entsorgung", "Restabfall", "Altpapier", "Sperrmüll"], ["90500000"]],
  [/landscap|garden|gardening|grünpflege|grünfläche|gartenbau|baumpflege|tree care|mowing/i, ["Grünpflege", "Grünflächenpflege", "Baumpflege", "Landschaftspflege", "Gartenpflege"], ["77300000"]],
  [/winterdienst|snow|schnee/i, ["Winterdienst", "Schneeräumung"], ["90620000"]],
  [/school ?bus|schüler(beförderung|verkehr|transport)/i, ["Schülerbeförderung", "Schülerverkehr", "Beförderung von Schülern", "Freistellungsverkehr"], ["60130000"]],
  [/passenger transport|personenbeförderung|\bbus (service|transport|line)|busverkehr|linienverkehr|public transport|öpnv/i, ["Personenbeförderung", "Busverkehr", "Linienverkehr", "Verkehrsleistungen", "ÖPNV"], ["60112000"]],
  [/solar|photovolta|\bpv\b/i, ["Photovoltaik", "Photovoltaikanlage", "PV-Anlage", "Solaranlage"], ["09331200", "45261215"]],
  [/charging (station|point|infra)|ladeinfrastruktur|ladesäule|wallbox/i, ["Ladeinfrastruktur", "Ladesäulen", "Ladestationen"], ["31158000"]],
  [/furniture|möbel|mobiliar|möblierung/i, ["Möbel", "Mobiliar", "Schulmöbel", "Büromöbel", "Möblierung"], ["39100000"]],
  [/recruit|personalgewinnung|headhunt|temporary staff|zeitarbeit|arbeitnehmerüberlassung/i, ["Personalgewinnung", "Personalvermittlung", "Arbeitnehmerüberlassung", "Personalberatung", "Recruiting"], ["79600000"]],
  [/legal (advice|service|counsel)|rechtsberatung|law firm|anwalt|juristisch/i, ["Rechtsberatung", "Juristische Dienstleistungen", "anwaltliche", "Rechtsberatungsleistungen"], ["79110000"]],
  [/architect(s|ure|ural)? (service|plan|for|firm|office)|architekt(en|ur)|objektplanung|building design|gebäudeplanung/i, ["Objektplanung", "Architektenleistungen", "Objektplanung Gebäude", "Generalplanung"], ["71200000"]],
];

/**
 * The same subjects in other languages, keyed by the first German word above: English (also for UK notices), French, Dutch,
 * Polish, Italian and Spanish. `cpv` are wider categories that stand in where the words of a language are missing.
 * Not used for German notices, so their results stay as they are.
 */
const ABROAD: Record<string, { words: string[]; cpv?: string[] }> = {
  Chatbot: { words: ["chatbots", "virtual assistant", "voice bot", "agent conversationnel", "assistant virtuel", "virtuele assistent", "wirtualny asystent", "asistente virtual", "assistente virtuale"] },
  KI: { words: ["AI", "artificial intelligence", "machine learning", "intelligence artificielle", "kunstmatige intelligentie", "sztucznej inteligencji", "sztuczna inteligencja", "intelligenza artificiale", "inteligencia artificial"] },
  Dashboard: { words: ["data analytics", "data platform", "business intelligence", "data warehouse", "tableau de bord", "entrepôt de données", "datawarehouse", "hurtownia danych", "analyse de données"] },
  Lärmkartierung: { words: ["noise mapping", "environmental data", "air quality", "environmental monitoring", "cartographie du bruit", "qualité de l air", "geluidskaart", "luchtkwaliteit", "mapa akustyczna", "jakości powietrza"] },
  Geoinformationssystem: { words: ["geographic information", "geospatial", "mapping data", "SIG", "information géographique", "geo-informatie", "systemu informacji przestrzennej"] },
  Penetrationstest: { words: ["penetration testing", "penetration test", "pen testing", "tests d intrusion", "test d intrusion", "pentests", "penetratietest", "testy penetracyjne", "testów penetracyjnych"] },
  SIEM: { words: ["security operations centre", "managed detection", "incident response", "threat detection"] },
  Informationssicherheit: { words: ["cyber security", "cybersecurity", "information security", "IT security", "cybersécurité", "sécurité informatique", "sécurité des systèmes d information", "informatiebeveiliging", "cyberbeveiliging", "cyberbezpieczeństwa", "cyberbezpieczeństwo", "bezpieczeństwa informacji", "ciberseguridad", "cybersicurezza"], cpv: ["48730000"] },
  Firewall: { words: ["firewalls", "antivirus", "anti-virus", "endpoint protection", "pare-feu", "pare-feux"] },
  Identity: { words: ["identity and access", "gestion des identités", "identiteitsbeheer", "zarządzania tożsamością"] },
  Website: { words: ["websites", "web design", "web development", "website development", "site internet", "sites internet", "site web", "sites web", "webdevelopment", "strony internetowej", "stron internetowych", "portalu internetowego", "sitio web", "sito web"] },
  UX: { words: ["user research", "service design", "user centred design", "expérience utilisateur"] },
  App: { words: ["mobile app", "mobile application", "application mobile", "applications mobiles", "mobiele app", "aplikacji mobilnej", "aplikacja mobilna"], cpv: ["48219100"] },
  Serviceportal: { words: ["citizen portal", "online services", "digital services", "digital platform", "portail citoyen", "téléservices", "démarches en ligne", "digitale dienstverlening", "e-usług", "e-usługi"] },
  "Digitalisierung von": { words: ["scanning services", "document scanning", "digitisation of", "records digitisation", "numérisation", "digitalisering van", "digitalizacja", "digitalizacji"] },
  Dokumentenmanagement: { words: ["document management", "records management", "case management", "electronic records", "gestion électronique", "archivage électronique", "gestion documentaire", "zaaksysteem", "documentbeheer", "elektronicznego zarządzania dokumentacją", "obiegu dokumentów"] },
  SAP: { words: [] },
  ERP: { words: ["finance system", "financial management system", "enterprise resource planning", "logiciel de gestion financière", "gestion financière", "financieel systeem", "zintegrowanego systemu"] },
  CRM: { words: ["customer relationship management", "relation usagers"] },
  Zeiterfassung: { words: ["time recording", "workforce management", "HR system", "payroll system", "gestion des temps"] },
  "Contact Center": { words: ["contact centre", "call centre", "telephony", "centre d appels", "centre de contact", "klantcontactcentrum"] },
  Leittechnik: { words: ["building management system", "telemetry", "SCADA system", "supervision technique", "gestion technique"] },
  Testautomatisierung: { words: ["software testing", "test automation", "quality assurance testing", "recette applicative", "softwaretesten"] },
  Softwareentwicklung: { words: ["software development", "application development", "bespoke software", "developer services", "développement logiciel", "développement d applications", "développement applicatif", "tierce maintenance applicative", "softwareontwikkeling", "maatwerksoftware", "rozwój oprogramowania", "wytworzenie oprogramowania"], cpv: ["72210000"] },
  Cloud: { words: ["cloud hosting", "cloud services", "cloud platform", "informatique en nuage", "cloudplatform", "chmury", "chmurze", "chmurowych"] },
  Hosting: { words: ["data centre", "datacenter", "hébergement", "centre de données", "hostingu", "usługi hostingowe"] },
  Backup: { words: ["data backup", "sauvegarde", "kopii zapasowych"] },
  "Service Desk": { words: ["IT support", "IT helpdesk", "managed IT", "ICT support", "support utilisateurs", "assistance utilisateurs", "centre de services", "ICT-beheer", "werkplekbeheer", "wsparcia użytkowników"] },
  Netzwerk: { words: ["network infrastructure", "network services", "wi-fi", "wifi", "réseau informatique", "infrastructure réseau", "netwerkinfrastructuur", "sieci komputerowej"] },
  Glasfaser: { words: ["broadband", "full fibre", "fibre optique", "très haut débit", "glasvezel", "światłowodowej", "światłowodu"] },
  Notebooks: { words: ["laptops", "end user devices", "IT hardware", "computer equipment", "ordinateurs", "postes de travail", "matériel informatique", "werkplekhardware", "komputerów", "sprzętu komputerowego", "laptopów"] },
  Server: { words: ["servers", "serveurs", "serwerów", "macierzy"] },
  Lizenzen: { words: ["licences", "licenses", "software licences", "licence", "licenties", "licencji"], cpv: ["48000000"] },
  "IT-Beratung": { words: ["IT consultancy", "digital transformation", "project management", "programme management", "digital strategy", "assistance à maîtrise d ouvrage", "conseil informatique", "ICT-advies", "doradztwa informatycznego"] },
  "E-Learning": { words: ["learning management system", "learning platform", "online learning", "plateforme d apprentissage", "leerplatform", "formation en ligne"] },
  Sprachkurse: { words: ["language courses", "ESOL", "English for speakers", "cours de langue", "taalonderwijs", "kursy językowe"] },
  "IT-Schulung": { words: ["IT training", "digital skills", "digital inclusion", "formation bureautique", "formations informatiques"] },
  Schulung: { words: ["training", "courses", "coaching", "formation", "opleiding", "szkolenia", "szkoleń"] },
  Übersetzung: { words: ["translation", "translations", "traduction", "vertaaldiensten", "vertalingen", "tłumaczeń", "tłumaczenia"] },
  Dolmetscher: { words: ["interpreting", "interpretation services", "interpreters", "interprétariat", "tolkdiensten"] },
  "Social Media": { words: ["réseaux sociaux", "sociale media"] },
  Grafikdesign: { words: ["graphic design", "creative services", "branding", "design graphique", "conception graphique", "grafisch ontwerp"] },
  Kampagne: { words: ["campaign", "marketing", "public relations", "communications services", "advertising", "campagne", "kampanii", "promocji"] },
  Filmproduktion: { words: ["video production", "film production", "photography", "production audiovisuelle", "videoproductie", "filmów"] },
  Veranstaltungsmanagement: { words: ["event management", "events services", "conference", "événementiel", "evenementen", "konferencji"] },
  Befragung: { words: ["customer survey", "staff survey", "survey research", "market research", "enquête", "sondage", "marktonderzoek"] },
  Evaluation: { words: ["evaluation of", "independent evaluation", "évaluation", "evaluatie", "ewaluacja"] },
  Druckleistungen: { words: ["printing", "print services", "impression", "drukwerk", "druku"] },
  Reinigung: { words: ["cleaning", "cleaning services", "nettoyage", "propreté", "schoonmaak", "schoonmaakdiensten", "sprzątanie", "sprzątania"] },
  Verpflegung: { words: ["catering", "school meals", "school food", "meals", "restauration scolaire", "restauration collective", "repas", "maaltijden", "posiłków", "żywienia"] },
  Sicherheitsdienstleistungen: { words: ["security guarding", "manned guarding", "security services", "gardiennage", "surveillance humaine", "beveiligingsdiensten", "ochrona osób", "ochrony"] },
  Abfall: { words: ["waste", "recycling", "refuse", "déchets", "afval", "odpadów"] },
  Grünpflege: { words: ["grounds maintenance", "landscaping", "arboricultural", "tree surgery", "espaces verts", "groenonderhoud", "zieleni"] },
  Winterdienst: { words: ["winter maintenance", "gritting", "snow clearance", "déneigement", "viabilité hivernale", "gladheidsbestrijding", "zimowe utrzymanie"] },
  Schülerbeförderung: { words: ["school transport", "home to school", "transport scolaire", "transports scolaires", "leerlingenvervoer", "przewozy szkolne", "dowóz uczniów"] },
  Personenbeförderung: { words: ["bus services", "passenger transport", "transport de voyageurs", "personenvervoer"] },
  Photovoltaik: { words: ["solar PV", "solar panels", "photovoltaïque", "photovoltaïques", "zonnepanelen", "fotowoltaicznej", "fotowoltaiczna"] },
  Ladeinfrastruktur: { words: ["EV charging", "electric vehicle charging", "charge points", "bornes de recharge", "laadpalen", "laadinfrastructuur", "stacji ładowania"] },
  Möbel: { words: ["furniture", "mobilier", "meubilair", "mebli"] },
  Personalgewinnung: { words: ["recruitment", "temporary staff", "agency workers", "recrutement", "travail temporaire", "uitzendkrachten", "inhuur"] },
  Rechtsberatung: { words: ["legal services", "legal advice", "services juridiques", "juridische diensten", "obsługa prawna"] },
  Objektplanung: { words: ["architectural services", "architect", "architects", "maîtrise d oeuvre", "architectendiensten", "dokumentacji projektowej"] },
};

/** Words around the subject in a purpose: what the company wants to do, for whom, and filler. */
const FILLER = new Set(
  ("about above also among want wants wanted would like look looking find finding offer offering provide provides providing deliver delivery build building create creating develop developing run running operate " +
    "operating help helping make making sell selling supply supplying work working with from into that this their them they have which where other more most many some such very well good best small large local " +
    "city cities town towns municipal municipality municipalities authority authorities government public agency agencies state federal administration organisation organization institutions citizens citizen people " +
    "contract contracts tender tenders project projects company companies team munich berlin hamburg bavaria modern secure reliable simple easy using based our your for and the are " +
    "wir ich suchen sucht möchten möchte wollen will würden gerne bieten anbieten liefern erstellen bauen entwickeln betreiben unterstützen helfen machen umsetzen durchführen übernehmen pflegen eine einen einer eines " +
    "einem ein der die das den dem des und oder für von mit bei zum zur aus auf nach über unter sowie auch dass sich sind ist unser unsere unseren ihre ihren ihr durch damit " +
    "stadt städte städten gemeinde gemeinden kommune kommunen kommunal kommunale land bund länder behörde behörden verwaltung verwaltungen öffentliche öffentlichen öffentlicher deutschland auftrag aufträge ausschreibung ausschreibungen " +
    "projekt projekte firma unternehmen angebot angebote neue neuen neuer neues modern moderne modernen große kleine gute dienste introduction einführung beschaffung erstellung bereitstellung durchführung konzeption beispiel example dienste leistung bereich rahmen thema").split(" "),
);

/** "Drohnen" and "bridges" should also find "Drohne" and "bridge". */
const stem = (w: string) => (w.length > 6 && w === w.toLocaleLowerCase("de") || /^\p{Lu}\p{Ll}{6,}$/u.test(w) ? w.replace(/(en|es|e|n|s)$/u, "") : w);

/** Subject words of a text, letters only, so they are safe inside a query. */
function contentWords(s: string): string[] {
  const words = (s.match(/\p{L}+/gu) ?? []).filter((w) => {
    const low = w.toLowerCase();
    return (w.length >= 4 || (w.length === 3 && w === w.toUpperCase())) && w.length <= MAX_TERM_CHARS && !FILLER.has(low) && !GENERIC.has(low);
  });
  // German writes its nouns with a capital, and the nouns carry the subject.
  const nouns = /(^|\s)(für|und|der|die|das|wir|von|mit|einer?|im)\s/i.test(s) ? words.filter((w) => /^\p{Lu}/u.test(w)) : [];
  return [...new Set(nouns.length ? nouns : words)];
}

/** What the company wants to do, and how a German title says it. Only moves fitting tenders up. */
const INTENTS: [RegExp, RegExp][] = [
  [/\b(run|operat|manag|host)|betreib|betrieb/i, /betrieb|managed|operation|hosting|provider/i],
  [/develop|\bbuild|programm|entwickel|entwicklung/i, /entwicklung|development|programmier/i],
  [/advi[sc]|consult|berat/i, /beratung|consult/i],
];

/** Goods, licences and courses on the right subject are still something else, unless the purpose asks for them. */
const GOODS = /lizenz|licen[cs]e|renewal|subscription|subskription|\bliefer|lieferung|\bbezug\b|\bprodukten?\b|wartungsverlängerung|hardware|\btools?\b|\bsuite\b|\bsupply (of|and)\b|\bpurchase of\b/i;
const OTHER_KINDS: [RegExp, RegExp][] = [
  [/licen[cs]|lizenz|hardware|reseller|\bsell|verkauf|liefer|suppl|laptop|notebook|tablet|server|möbel|furniture|software|\btools?\b|einführ|implement|introduc/i, GOODS],
  [/train|schul|teach|coach|course|kurs|fortbildung|weiterbildung|learning platform|lern/i, /schulung|training|kompetenz|qualifizierung|fortbildung|\bformations?\b|opleiding|szkole/i],
];

interface PurposePlan { subjects: { words: string[]; cpv: string[]; abroad: { words: string[]; cpv: string[] } }[]; own: string[]; context: string[]; intents: RegExp[]; notWanted: RegExp[]; purpose: string; building: boolean }

function planPurpose(purpose: string): PurposePlan {
  let matched = SUBJECTS.map((s) => ({ s, at: purpose.search(s[0]) })).filter((m) => m.at >= 0);
  // A chatbot is the subject and "AI" only describes it; e-learning is not training in general.
  const dropIf = (narrow: string, broad: string) => { if (matched.some((m) => m.s[1].includes(narrow))) matched = matched.filter((m) => !m.s[1].includes(broad)); };
  dropIf("Chatbot", "KI");
  dropIf("E-Learning", "Schulung");
  dropIf("Sprachkurse", "Schulung");
  dropIf("EDV-Schulung", "Schulung");
  matched = matched.sort((a, b) => a.at - b.at).slice(0, 3);
  const subjects = matched.map(({ s }) => {
    const other = ABROAD[s[1][0]!];
    return { words: s[1], cpv: s[2], abroad: { words: [...s[1], ...(other?.words ?? [])], cpv: [...s[2], ...(other?.cpv ?? [])] } };
  });
  // Without a known subject, the words before "for ..." say what is offered and the rest for whom.
  const sentence = purpose.split(/\s(?:for|für|in|at|to help|um)\s/i);
  const head = contentWords(sentence.find((part) => contentWords(part).length) ?? "").slice(0, 4);
  const all = contentWords(purpose).filter((w) => !matched.some((m) => m.s[0].test(w) || purpose.match(m.s[0])![0].includes(w)));
  return {
    subjects,
    own: subjects.length ? [] : head,
    context: all.filter((w) => subjects.length || !head.includes(w)).slice(0, 8),
    intents: INTENTS.filter(([asked]) => asked.test(purpose)).map(([, title]) => title),
    purpose,
    building: subjects.some((s) => s.cpv.some((c) => /^(45|71)/.test(c))) || /\b(bau|construct|renovat|sanierung|brücke|bridge|straße|road)/i.test(purpose),
    notWanted: OTHER_KINDS.filter(([asked]) => !asked.test(purpose)).map(([, title]) => title),
  };
}

function purposeQueries(plan: PurposePlan, today: string, countries: string[]): string[] {
  const abroad = countries.some((c) => !GERMAN_SPEAKING.test(c));
  const subjects = plan.subjects.map((s) => (abroad ? s.abroad : s));
  const words = distinct([...interleave(subjects.map((s) => s.words)), ...plan.own.map(stem)], abroad ? 40 : 20);
  const cpv = [...new Set(subjects.flatMap((s) => s.cpv))];
  const exclude = plan.building ? "" : NO_BUILDING;
  return withFilters([
    titleOrCategory(words, cpv, exclude),
    words.length && `${anyOf(words.map((t) => clause("FT", t, true)))}${exclude}`,
  ], today, countries);
}

const INTRO_CHARS = 400; // what is being bought is said at the start of a description
const MIN_PURPOSE_SCORE = 6;

/** As a TED code or at the start of an English title. */
const GERMAN_SPEAKING = /^(DEU|AUT|Germany|Austria)\b/;

/** The parts of a notice that are compared with the purpose. */
interface NoticeText { abroad: boolean; own: string; main: string; title: string; intro: string; body: string; original: string[] }

function noticeText(tender: Tender, lotTitles: string[] = [], categories: string[] = [tender.titleEn?.split(" – ")[1] ?? ""]): NoticeText {
  // "IT services: consulting, software development ..." is the name of a whole group, not of this contract.
  const named = tender.cpv[0]?.endsWith("000000") ? [] : categories;
  const pad = (parts: string[]) => ` ${normalise(parts.join(" | "))} `;
  return {
    // National German notices have no English title; TED and UK titles start with the country.
    abroad: !!tender.titleEn && !GERMAN_SPEAKING.test(tender.titleEn),
    own: pad([tender.title, ...lotTitles]),
    main: pad([tender.title, ...named]),
    title: pad([tender.title, ...named, ...lotTitles]),
    intro: pad(tender.descriptions.map((d) => d.slice(0, INTRO_CHARS))),
    body: pad(tender.descriptions),
    original: [tender.title, ...lotTitles, ...tender.descriptions, ...named],
  };
}

/** With `compounds`, long words also count inside others: "Chatbot" in "Bürgerchatbots". Only for German: French "formation" is not in "information". */
function times(term: string, hay: string, compounds: boolean): number {
  const t = normalise(term);
  return hay.split(matchesLonger(term) ? (compounds && t.length >= 6 ? t : ` ${t}`) : ` ${t} `).length - 1;
}

/** The notice's own spelling of the matched terms: "Chatbot" becomes "Bürgerchatbots". */
function asWritten(terms: string[], text: NoticeText): string[] {
  const found = terms.flatMap((term) => {
    const words = normalise(term).split(" ").join("[^\\p{L}\\p{N}]+");
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${!text.abroad && matchesLonger(term) && term.length >= 6 ? "\\p{L}*" : ""}${words}${matchesLonger(term) ? "\\p{L}*" : ""}(?![\\p{L}\\p{N}])`, "iu");
    for (const part of text.original) {
      const hit = part.match(pattern);
      if (hit) return [hit[0].replace(/\s+/g, " ")];
    }
    return [];
  });
  return distinct(found, 6);
}

/** Scores how far the purpose's subject is what the notice buys. 0 means it is only mentioned, or not at all. */
function purposeRelevance(tender: Tender, text: NoticeText, plan: PurposePlan): { score: number; terms: string[]; category: string | null } {
  const hitsIn = (words: string[], hay: string, as = (w: string) => w) => words.filter((w) => times(as(w), hay, !text.abroad) > 0);
  const terms = new Set<string>();
  let category: string | null = null;

  const scores = plan.subjects.map((subject, i) => {
    const { words, cpv } = text.abroad ? subject.abroad : subject;
    const code = cpv.find((c) => tender.cpv.some((x) => x.startsWith(cpvStem(c))));
    const mainCode = cpv.some((c) => tender.cpv[0]?.startsWith(cpvStem(c)));
    const inTitle = hitsIn(words, text.title), inIntro = hitsIn(words, text.intro);
    if (!inTitle.length && !mainCode && !inIntro.length) return 0;
    const inMain = hitsIn(words, text.main).length;
    const mentions = words.reduce((n, w) => n + times(w, text.body, !text.abroad), 0);
    if (!inTitle.length && !mainCode && !(mentions >= 3 && hitsIn(words, text.body).length >= 2)) return 0;
    for (const w of [...inTitle, ...inIntro]) terms.add(w);
    if (code) category ??= (mainCode && tender.titleEn?.split(" – ")[1]) || `CPV ${code}`;
    const sameWord = inTitle.some((w) => plan.purpose.toLowerCase().includes(w.toLowerCase()));
    return ((inMain ? 9 + Math.min(3, inMain) : inTitle.length ? 6 : 0) + (sameWord ? 3 : 0) + (mainCode ? 7 : code ? 3 : 0) + (inIntro.length ? 4 : 0) + Math.min(3, mentions)) * (1 - 0.25 * i);
  }).sort((a, b) => b - a);

  if (plan.own.length) {
    const inTitle = hitsIn(plan.own, text.title, stem), anywhere = hitsIn(plan.own, text.title + text.intro, stem);
    if (inTitle.length && anywhere.length >= Math.min(2, plan.own.length)) {
      scores.unshift(6 + 3 * anywhere.length);
      for (const w of anywhere) terms.add(stem(w));
    }
  }
  let score = (scores[0] ?? 0) + 0.3 * scores.slice(1).reduce((a, b) => a + b, 0);
  const isGoods = plan.notWanted.includes(GOODS) && /^(3[0-79]|38[^2]|48)/.test(tender.cpv[0] ?? "") && !/dienst|service|betrieb|beratung|support|entwicklung|develop|managed|consult/i.test(tender.title);
  if (isGoods || plan.notWanted.some((kind) => kind.test(tender.title))) score *= 0.5;
  // Insurance against cyber attacks is not IT security.
  if (/^66/.test(tender.cpv[0] ?? "") && !/insur|versicher|financ|finanz|bank|payment|zahlung/i.test(plan.purpose)) score *= 0.3;
  if (score < MIN_PURPOSE_SCORE) return { score: 0, terms: [], category: null };
  const context = hitsIn(plan.context, text.title, stem);
  for (const w of context) terms.add(stem(w));
  return { score: score + 2 * Math.min(2, context.length) + 2 * plan.intents.filter((i) => i.test(tender.title)).length, terms: [...terms], category };
}

/** What to show as the reason: the notice's own words, or its category when only that fits. */
const reasons = (hit: { terms: string[]; category: string | null }, text: NoticeText): string[] => {
  const words = asWritten(hit.terms, text);
  return words.length ? words : hit.category ? [hit.category] : [];
};

/** What made a tender fit: its own title, its description, or only its official category (which works in every language). */
export type FoundBy = "title" | "text" | "category";
const foundBy = (terms: string[], text: NoticeText): FoundBy =>
  terms.some((t) => times(t, text.own, !text.abroad)) ? "title" : terms.some((t) => times(t, text.body, !text.abroad)) ? "text" : "category";

const savedTexts = new WeakMap<Tender, NoticeText>();
const savedText = (t: Tender) => savedTexts.get(t) ?? (savedTexts.set(t, noticeText(t)), savedTexts.get(t)!);

/**
 * Finds the saved tenders that fit a purpose in the user's own words, best fit first. No network.
 * `matched` holds the words of the notice that fit. Returns nothing rather than unrelated tenders.
 */
export function searchSaved(
  purpose: string,
  tenders: Tender[],
  { limit = 60, today = todayInBerlin() }: { limit?: number; today?: string } = {},
): { tender: Tender; matched: string[]; score: number; foundBy: FoundBy }[] {
  const plan = planPurpose(purpose.slice(0, 600));
  const hits = tenders
    .filter((t) => t.deadline >= today)
    .map((tender) => ({ tender, ...purposeRelevance(tender, savedText(tender), plan) }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score || newestFirst(a.tender, b.tender));
  // The same contract can be saved twice: corrected, or published on two sites. Short titles may be a coincidence.
  const seen = new Set<string>();
  return hits
    .filter(({ tender: t }) => {
      const title = normalise(t.title), key = title.length > 25 ? title : `${title}|${normalise(t.buyer)}`;
      return !seen.has(key) && !!seen.add(key);
    })
    .slice(0, Math.max(0, limit))
    .map((h) => ({ tender: h.tender, matched: reasons(h, savedText(h.tender)), score: Math.round(h.score * 10) / 10, foundBy: foundBy(h.terms, savedText(h.tender)) }));
}

// ---------- Public functions ----------

export interface FoundTender extends Tender {
  /** Only with `byRelevance`: the words of the notice, or its category, that fit the purpose. */
  matchedTerms?: string[];
  /** Only with `byRelevance`. */
  foundBy?: FoundBy;
}

const cache = new Map<string, { until: number; tenders: FoundTender[] }>();

const todayInBerlin = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

/** Once the first query is in, the others get this long to follow. */
const GRACE_MS = 1000;
/** Without the first query we wait until here, then use what the others found. */
const PATIENCE_MS = 3800;

/**
 * Searches TED for open German tenders. By default newest first, for a later step to choose from.
 * With `byRelevance` the services are read as the user's own description of what they want: best fit first,
 * with `matchedTerms`, and nothing at all rather than unrelated tenders.
 * `countries` takes ISO codes such as "FR" or "AUT"; without it only German buyers are searched. TED has no new UK notices, see lib/uk.ts.
 */
export async function searchTenders(
  profile: Profile,
  opts: { limit?: number; timeoutMs?: number; fetchImpl?: typeof fetch; today?: string; byRelevance?: boolean; countries?: string[] } = {},
): Promise<FoundTender[]> {
  const { limit = 60, timeoutMs = 8000, fetchImpl = fetch, today = todayInBerlin(), byRelevance = false } = opts;
  const countries = opts.countries?.length ? countryCodes(opts.countries) : ["DEU"];
  if (!countries.length) return []; // better nothing than tenders from a country nobody asked for
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    let queries: string[], pick: (found: Raw[]) => FoundTender[];
    if (byRelevance) {
      const plan = planPurpose(profile.services.join(". ").slice(0, 600));
      queries = purposeQueries(plan, today, countries);
      pick = (found) => selectRelevant(found, plan, today, limit);
    } else {
      const plan = planSearch(profile);
      queries = buildQueries(plan, today, countries);
      pick = (found) => select(found, plan, today, limit);
    }
    if (!queries.length) return [];
    // The purpose itself is part of the key: two purposes can share queries but rank differently.
    const key = JSON.stringify([queries, limit, byRelevance && profile.services]);
    const cached = opts.fetchImpl ? undefined : cache.get(key);
    if (cached && cached.until > Date.now()) return [...cached.tenders];

    if (isPaused(fetchImpl)) return [];

    const found: Raw[] = [];
    const start = Date.now();
    let answered = 0, failed = 0;
    const tenders = await new Promise<FoundTender[]>((resolve, reject) => {
      /** Answers at `ms` after the start. If nothing useful is in by then, the missing queries get the full time. */
      const answerAt = (ms: number) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          try {
            const picked = pick(found);
            if (picked.length || ms >= timeoutMs || answered + failed === queries.length) resolve(picked);
            else answerAt(timeoutMs);
          } catch (error) { reject(error); }
        }, Math.max(0, start + Math.min(ms, timeoutMs) - Date.now()));
      };
      answerAt(PATIENCE_MS);
      queries.forEach((q, i) => {
        runQuery(q, fetchImpl, controller.signal).then(
          (notices) => { found.push(...notices); answered++; },
          (error: Error) => { failed++; if (!controller.signal.aborted) console.warn(error.message); },
        ).then(() => {
          if (answered + failed === queries.length) answerAt(0);
          else if (i === 0) answerAt(Date.now() - start + GRACE_MS);
        });
      });
    });
    if (!opts.fetchImpl && answered === queries.length && tenders.length) {
      if (cache.size >= CACHE_ENTRIES) cache.delete(cache.keys().next().value!);
      cache.set(key, { until: Date.now() + CACHE_MS, tenders });
    }
    return [...tenders];
  } catch (error) {
    console.warn("TED search failed:", error instanceof Error ? error.message : error);
    return [];
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

/** Open tenders, each procedure once. A corrected notice gets a new number but keeps its procedure; only the newest one counts. */
function openTenders(found: Raw[], today: string): { raw: Raw; tender: Tender }[] {
  const byProcedure = new Map<string, { raw: Raw; tender: Tender }>();
  for (const raw of found) {
    const tender = parseTender(raw);
    if (!tender.id || tender.deadline < today) continue;
    const key = list(raw["procedure-identifier"])[0] ?? tender.id;
    const other = byProcedure.get(key);
    if (!other || newestFirst(tender, other.tender) < 0) byProcedure.set(key, { raw, tender });
  }
  return [...byProcedure.values()];
}

/** Keeps the most relevant open tenders, then puts the newest first. */
function select(found: Raw[], plan: Plan, today: string, limit: number): Tender[] {
  return openTenders(found, today)
    .map(({ raw, tender }) => ({ tender, score: relevance(raw, tender, plan) }))
    .filter((x) => x.score >= MIN_RELEVANCE)
    .sort((a, b) => b.score - a.score || newestFirst(a.tender, b.tender))
    .slice(0, Math.max(0, limit))
    .map((x) => x.tender)
    .sort(newestFirst);
}

/** Best fit first. */
function selectRelevant(found: Raw[], plan: PurposePlan, today: string, limit: number): FoundTender[] {
  return openTenders(found, today)
    .map(({ raw, tender }) => {
      const parts = noticeText(tender, text(raw["title-lot"]), [raw["notice-title"]?.eng, raw["notice-title"]?.deu].map((t) => list(t)[0]?.split(" – ")[1] ?? ""));
      return { tender, text: parts, ...purposeRelevance(tender, parts, plan) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || newestFirst(a.tender, b.tender))
    .slice(0, Math.max(0, limit))
    .map((h) => ({ ...h.tender, matchedTerms: reasons(h, h.text), foundBy: foundBy(h.terms, h.text) }));
}

const newestFirst = (a: Tender, b: Tender) => b.publishedAt.localeCompare(a.publishedAt) || b.id.localeCompare(a.id);

/** Live results first, then saved ones we do not have yet. */
export function mergeTenders(live: Tender[], saved: Tender[]): Tender[] {
  const byId = new Map<string, Tender>();
  for (const t of [...live, ...saved]) if (!byId.has(t.id)) byId.set(t.id, t);
  return [...byId.values()];
}

/** The same tender can come from two sources with different ids. The first one wins. */
export function oncePerTitle(list: Tender[]): Tender[] {
  const seen = new Set<string>();
  return list.filter((t) => {
    const key = `${t.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")}|${t.deadline}`;
    return !seen.has(key) && seen.add(key);
  });
}
