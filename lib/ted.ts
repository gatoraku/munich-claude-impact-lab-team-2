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
    "applications program programme office group client clients customer customers general professional provision supply based audit audits audited secure security testing test " +
    "architecture platform platforms infrastructure hosting technical responsive native mobile assessment assessments review reviews " +
    "installation deutschland dienstleistungen dienstleistung beratung entwicklung lösungen leistungen betrieb wartung planung umsetzung").split(" "),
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

interface Plan { cpv: string[]; title: string[]; body: string[]; names: string[]; building: boolean; it: boolean }

function planSearch(profile: Profile): Plan {
  const services = (profile.services ?? []).slice(0, 12), technologies = (profile.technologies ?? []).slice(0, 20);
  const topicAt = (items: string[], t: Topic) => items.findIndex((s) => t.when.test(s.slice(0, 300)));
  // Services come first and in the company's own order; technologies only count where no service names the topic.
  const rank = (t: Topic) => { const i = topicAt(services, t), j = topicAt(technologies, t); return i >= 0 ? i : j >= 0 ? 100 + j : -1; };
  const topics = TOPICS.map((t) => ({ t, at: rank(t) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at).slice(0, 4).map((x) => x.t);

  // Services we have no translation for: their own words still hit English category names and German profiles.
  const unknown = services.filter((s) => !TOPICS.some((t) => t.when.test(s)));
  const ownWords = splitTerms(unknown).flatMap(mainWord);
  // Other trades: the German words and codes of the purpose search.
  const trades = [...new Set(unknown.flatMap((s) => SUBJECTS.filter(([when]) => when.test(s)).slice(0, 2)))].slice(0, 4).map(([, title, cpv]) => ({ cpv, title, body: title.slice(0, 3) }));
  const fields = [...trades, ...topics];

  return {
    building: trades.some((t) => t.cpv.some(isBuilding)),
    it: !trades.length,
    cpv: interleave(fields.map((t) => t.cpv)).filter((c, i, all) => all.indexOf(c) === i).slice(0, MAX_TERMS),
    title: distinct([...interleave(fields.map((t) => t.title)), ...ownWords.slice(0, 6)], MAX_TERMS + 4),
    body: distinct([...interleave(fields.map((t) => t.body)), ...splitTerms(services).filter((s) => !STANDARD.test(s))], MAX_TERMS + 4),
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
const isBuilding = (code = "") => /^(45|71)/.test(code);

/** The strongest signs of a fit, in one query because TED limits how often we may ask. */
function titleOrCategory(words: string[], cpv: string[], exclude: string): string | 0 {
  const parts = [
    words.length && `(${anyOf(words.flatMap((t) => ["notice-title", "title-lot"].map((f) => clause(f, t, true))))}${exclude})`,
    cpv.length && `classification-cpv IN (${cpv.join(" ")})`,
  ].filter((p): p is string => !!p);
  return parts.length && anyOf(parts);
}

/** The TED queries for a profile, the most important one first. Every profile term passes `safeTerm`, and each OR group is bracketed so the filters always apply. */
function buildQueries(plan: Plan, today: string): string[] {
  const exclude = plan.building ? "" : NO_BUILDING;
  return withFilters([
    titleOrCategory(plan.title, plan.cpv, exclude),
    plan.body.length && `${anyOf(plan.body.map((t) => clause("FT", t, true)))}${exclude}`,
    plan.names.length && `${anyOf(plan.names.map((t) => clause("FT", t, false)))}${exclude}`,
  ], today);
}

function withFilters(parts: (string | 0)[], today: string): string[] {
  const num = (date: string) => date.replaceAll("-", "");
  const since = num(new Date(Date.parse(today) - 365 * DAY).toISOString().slice(0, 10));
  const filters = `buyer-country=DEU AND notice-type=cn-standard AND publication-date>=${since} AND ${openOn(num(today))}`;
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
/** Shared with lib/history.ts and lib/credibility.ts: one "too many requests" pauses every TED call made with this fetch. */
export const tedPaused = isPaused;
export const pauseTed = (f: typeof fetch) => void pausedUntil.set(f, Date.now() + PAUSE_MS);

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
  const isIt = plan.it && tender.cpv.some((c) => /^(72|48)/.test(c)) ? 1 : 0;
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
  [/\bsiem\b|\bsoc\b|security operations|incident response|angriffserkennung|threat detection/i, ["SIEM", "Security Operations Center", "SOC", "Angriffserkennung", "Incident Response", "Detection"], []],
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
  [/software ?-?(dev|eng|entwick|programm)|(develop|entwick|build|writ|programm)\w* (\w+ ){0,3}software|custom software|individualsoftware|fachanwendung|fachverfahren|anwendungsentwicklung|softwarelösung.*entwick/i, ["Softwareentwicklung", "Anwendungsentwicklung", "Individualsoftware", "Fachverfahren", "Fachanwendung", "Weiterentwicklung der Software", "Softwareentwicklungsleistungen"], ["72230000", "72240000", "72262000"]],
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
  [/it[ -]?(consult|beratung|strateg|projekt|project)|enterprise architect|digital(e|er)? (transformation|strateg)|digitalisierungs(strateg|beratung)/i, ["IT-Beratung", "IT-Beratungsleistungen", "Beratungs- und Unterstützungsleistungen", "IT-Dienstleistungen", "IT-Projektmanagement", "Projektleitung", "Projektmanagement", "Enterprise Architecture", "Digitalisierungsstrategie", "IT-Strategie", "Digitale Transformation"], ["72224000", "72246000"]],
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
  [/landscap|garden|gardening|grünpflege|grünfläche|gartenbau|landschaftsbau|galabau|baumpflege|tree care|mowing/i, ["Grünpflege", "Grünflächenpflege", "Baumpflege", "Landschaftspflege", "Gartenpflege"], ["77300000"]],
  [/winterdienst|snow|schnee/i, ["Winterdienst", "Schneeräumung"], ["90620000"]],
  [/school ?bus|schüler(beförderung|verkehr|transport)/i, ["Schülerbeförderung", "Schülerverkehr", "Beförderung von Schülern", "Freistellungsverkehr"], ["60130000"]],
  [/passenger transport|personenbeförderung|\bbus (service|transport|line)|busverkehr|linienverkehr|public transport|öpnv/i, ["Personenbeförderung", "Busverkehr", "Linienverkehr", "Verkehrsleistungen", "ÖPNV"], ["60112000"]],
  [/solar|photovolta|\bpv\b/i, ["Photovoltaik", "Photovoltaikanlage", "PV-Anlage", "Solaranlage"], ["09331200", "45261215"]],
  [/charging (station|point|infra)|ladeinfrastruktur|ladesäule|wallbox/i, ["Ladeinfrastruktur", "Ladesäulen", "Ladestationen"], ["31158000"]],
  [/furniture|möbel|mobiliar|möblierung/i, ["Möbel", "Mobiliar", "Schulmöbel", "Büromöbel", "Möblierung"], ["39100000"]],
  [/recruit|personalgewinnung|headhunt|temporary staff|zeitarbeit|arbeitnehmerüberlassung/i, ["Personalgewinnung", "Personalvermittlung", "Arbeitnehmerüberlassung", "Personalberatung", "Recruiting"], ["79600000"]],
  [/legal (advice|service|counsel)|rechtsberatung|law firm|anwalt|juristisch/i, ["Rechtsberatung", "Juristische Dienstleistungen", "anwaltliche", "Rechtsberatungsleistungen"], ["79110000"]],
  [/(?<!(software|systems?|cloud|it|data|enterprise|solutions?|security|network)[ -])\b(architect(s|ure|ural)? (service|plan|firm|office)|architects? for|architectural|architekt(en|ur))|objektplanung|building design|gebäudeplanung/i, ["Objektplanung", "Architektenleistungen", "Objektplanung Gebäude", "Generalplanung"], ["71200000"]],
  // Building trades and planning
  [/electri(cian|cal (install|work|contract|engineer|system|service))|elektro(install|technik|arbeit|anlage|handwerk|betrieb)|elektriker/i, ["Elektroinstallation", "Elektroinstallationsarbeiten", "Elektroarbeiten", "Elektrotechnik", "Elektrotechnische Anlagen", "Elektroanlagen", "Starkstromanlagen"], ["45310000"]],
  [/plumb|heating|\bhvac\b|ventilation|air[ -]?condition|sanitär|heizung|lüftung|klimatechnik|klimaanlage|\bshk\b/i, ["Heizung", "Heizungsanlage", "Sanitär", "Sanitärarbeiten", "Sanitärinstallation", "Lüftung", "Lüftungsanlagen", "Raumlufttechnische Anlagen", "Wärmeversorgungsanlagen", "HLS"], ["45330000"]],
  [/\broof(ing|er)|dachdeck|dachabdicht|dachsanierung|zimmerer|carpentry/i, ["Dachdeckerarbeiten", "Dachabdichtung", "Dachabdichtungsarbeiten", "Dachsanierung", "Zimmererarbeiten", "Holzbauarbeiten"], ["45261000"]],
  [/\bpaint(er|ing)\b|maler(arbeit|betrieb|meister|$|\b)|lackierarbeit/i, ["Malerarbeiten", "Maler- und Lackierarbeiten", "Anstricharbeiten"], ["45442000"]],
  [/flooring|bodenbel|bodenleger|parkett|fliesen|\btil(er|ing)\b|trockenbau|drywall|plasterer|estrich/i, ["Bodenbelagsarbeiten", "Parkettarbeiten", "Fliesenarbeiten", "Trockenbauarbeiten", "Putzarbeiten", "Estricharbeiten"], ["45430000", "45410000"]],
  [/metal ?(work|construct|fabricat|railing|stair)|(stainless )?steel (stair|construct|structure|fabricat|frame)|locksmith|\brailings?\b|handrail|balustrad|\bfences?\b|fencing|canop(y|ies)\b|bollard|metallbau|stahlbau|schlosser|geländer/i, ["Metallbau", "Metallbauarbeiten", "Schlosserarbeiten", "Stahlbauarbeiten", "Schlosser- und Stahlbauarbeiten", "Geländer", "Stahltreppen", "Zaunanlagen"], ["45262670", "45262680", "45223100"]],
  [/window (install|construct|mak|build)|fensterbau|\bfenster\b|tischler|schreiner|joiner/i, ["Tischlerarbeiten", "Schreinerarbeiten", "Fensterarbeiten", "Fenster", "Türen"], ["45420000"]],
  [/scaffold|gerüst/i, ["Gerüstbau", "Gerüstbauarbeiten", "Gerüstarbeiten"], ["45262100"]],
  [/demolition|abbruch(arbeit|unternehmen)|rückbau|asbest/i, ["Abbrucharbeiten", "Abbruch", "Rückbau", "Schadstoffsanierung"], ["45111000"]],
  [/(road|bridge) (construct|build|work|maint)|straßen(bau|unterhalt)|asphalt|tiefbau|civil (engineering )?works|earthworks|erdarbeit|\bsewer|kanal(bau|sanier)|paving|pflasterarbeit/i, ["Straßenbau", "Straßenbauarbeiten", "Tiefbau", "Tiefbauarbeiten", "Asphaltarbeiten", "Kanalbau", "Kanalsanierung", "Erdarbeiten"], ["45230000", "45112000"]],
  [/general contractor|building construction|construction (work|company)|bricklay|masonry|rohbau|hochbau|maurer|betonarbeit|schlüsselfertig/i, ["Rohbau", "Rohbauarbeiten", "Hochbau", "Maurerarbeiten", "Betonarbeiten", "Stahlbetonarbeiten", "schlüsselfertig"], ["45210000", "45223000", "45262000"]],
  [/structural (engineer|design|analysis)|tragwerksplan|building services (engineer|plan|design)|\btga\b|fachplan|ingenieurbüro|engineering office|bauleitung|site supervision/i, ["Tragwerksplanung", "Fachplanung", "Technische Ausrüstung", "Ingenieurleistungen", "Bauüberwachung", "Objektüberwachung", "TGA"], ["71300000"]],
  [/land survey|vermessung/i, ["Vermessung", "Vermessungsleistungen", "Vermessungsarbeiten"], ["71355000"]],
  // Running and equipping buildings
  [/facility (management|service)|hausmeister|gebäudemanagement|caretaker/i, ["Facility Management", "Gebäudemanagement", "Hausmeisterdienste", "Hausmeister"], ["79993000"]],
  [/\belevators?\b|\blift (maint|install|construct)|aufzug|aufzüge/i, ["Aufzug", "Aufzüge", "Aufzugsanlagen", "Aufzugswartung"], ["50750000", "42416000", "45313000"]],
  [/fire (alarm|protection|safety|extinguish)|brandmelde|brandschutz|sprinkler/i, ["Brandmeldeanlage", "Brandschutz", "Sprinkleranlage", "Feuerlöscher"], ["31625000", "44480000", "45312100"]],
  [/playground|spielplatz|spielplätze|sports? (equipment|facilit|field|ground)|sportplatz|sportgerät/i, ["Spielplatz", "Spielgeräte", "Sportgeräte", "Sportplatz", "Kunstrasen"], ["37400000", "37530000", "45212200"]],
  // Supplies, health, people and transport
  [/medical (device|equipment|technology|suppl)|medizintechnik|medizinprodukt|laboratory (equipment|suppl)|laborgerät/i, ["Medizintechnik", "Medizinprodukte", "Medizingeräte", "Medizintechnische Geräte", "Ultraschall", "Laborgeräte"], ["33100000"]],
  [/pharmaceutic|arzneimittel|\bmedicines?\b/i, ["Arzneimittel", "Impfstoffe", "Medikamente"], ["33600000"]],
  [/vehicle (suppl|dealer|sale|construct|maint|repair)|fahrzeug(bau|handel|liefer|$|e\b)|\btrucks?\b|nutzfahrzeug|\blkw\b|fire engine|löschfahrzeug/i, ["Fahrzeuge", "Nutzfahrzeuge", "Lkw", "Transporter", "Löschfahrzeug", "Pkw"], ["34100000", "50110000"]],
  [/food suppl|lebensmittel|groceries|\bbaker(y|ies)\b|bäckerei|backwaren|fleischwaren/i, ["Lebensmittel", "Backwaren", "Fleischwaren", "Tiefkühlkost", "Obst und Gemüse"], ["15000000"]],
  [/workwear|uniform|dienstkleidung|berufs(be)?kleidung|schutzkleidung|protective clothing/i, ["Dienstkleidung", "Schutzkleidung", "Berufsbekleidung", "Arbeitskleidung", "Einsatzkleidung"], ["18100000"]],
  [/laundry|wäscherei|textilservice|linen (service|rental)/i, ["Wäscherei", "Wäschereileistungen", "Textilservice", "Wäscheversorgung", "Mietwäsche"], ["98310000"]],
  [/office supplies|bürobedarf|büromaterial|stationery|kopierpapier|\btoner\b/i, ["Bürobedarf", "Büromaterial", "Kopierpapier", "Toner"], ["30190000"]],
  [/child ?care|kinderbetreuung|kindertages|ganztag|after-school|youth (welfare|work)|jugendhilfe|social (work|care|service)|sozialarbeit|soziale dienste/i, ["Kinderbetreuung", "Ganztagsbetreuung", "Jugendhilfe", "Schulsozialarbeit", "Sozialarbeit", "Soziale Betreuung"], ["85300000"]],
  [/ambulance|rettungsdienst|krankentransport|patient transport/i, ["Rettungsdienst", "Krankentransport", "Notfallrettung"], ["85143000"]],
  [/vocational|berufs(bildung|ausbildung|vorbereit)|job ?seeker|unemployed|arbeitsmarkt|berufliche (eingliederung|integration|bildung)|umschulung|retraining/i, ["Aktivierung", "Eingliederung", "Arbeitsmarktdienstleistung", "SGB II", "SGB III", "Berufsausbildung", "Berufsvorbereitende", "Berufsorientierung", "Umschulung", "Jobcoaching"], ["80530000"]],
  [/removals? (compan|service)|office moves?|umzug|umzüge|courier|kurierdienst|postal service|briefdienst|parcel|freight|logistics service|spedition/i, ["Umzug", "Umzugsleistungen", "Umzüge", "Kurierdienst", "Postdienstleistungen", "Briefdienstleistungen", "Transportleistungen", "Logistikdienstleistungen"], ["64110000", "64120000", "98392000", "60100000"]],
  [/insurance (broker|cover)|versicherungs(makler|schutz|leistung)/i, ["Versicherung", "Versicherungsleistungen", "Versicherungsschutz", "Gebäudeversicherung"], ["66500000"]],
  [/tax advi[sc]|statutory audit|audit of (annual|financial)|wirtschaftsprüf|steuerberat|jahresabschluss/i, ["Wirtschaftsprüfung", "Jahresabschluss", "Jahresabschlussprüfung", "Steuerberatung"], ["79210000", "79220000"]],
  [/(electricity|natural gas|heating oil) suppl|stromlieferung|gaslieferung|heizöl|holzpellets/i, ["Stromlieferung", "Erdgas", "Erdgaslieferung", "Heizöl", "Holzpellets", "Strom"], ["09100000", "09300000"]],
  [/waste ?water|abwasser|kläranlage|trinkwasser|water (supply|treatment)/i, ["Abwasser", "Kläranlage", "Klärschlamm", "Trinkwasser"], ["90400000", "65100000"]],
  [/forestry|forstwirt|forstarbeit|holzernte|timber harvest/i, ["Holzernte", "Forstarbeiten", "Waldpflege", "Aufforstung", "Holzrückung"], ["77200000"]],
];

/** The subjects before this one are IT. */
const FIRST_OTHER = SUBJECTS.findIndex(([, words]) => words.includes("E-Learning"));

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
// Long words also lose "-er" and "-em": "Datenschutzbeauftragter" finds "Datenschutzbeauftragten". Short ones keep it ("Drucker" is not "Druck").
const stem = (w: string) => (w.length > 6 && w === w.toLocaleLowerCase("de") || /^\p{Lu}\p{Ll}{6,}$/u.test(w) ? w.replace(w.length >= 12 ? /(en|er|em|es|e|n|s)$/u : /(en|es|e|n|s)$/u, "") : w);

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
const GOODS = /lizenz|licen[cs]e|renewal|subscription|subskription|\bliefer|lieferung|\bbezug\b|\bprodukten?\b|wartungsverlängerung|hardware|\btools?\b|\bsuite\b/i;
/** Main codes for goods (divisions 03 to 44), and subject codes for services other than IT. */
const GOODS_CPV = /^(0[3-9]|[123]\d|4[0-4])/, SERVICE_CPV = /^(5|6|7[^2]|8|9)/;
const OTHER_KINDS: [RegExp, RegExp][] = [
  [/licen[cs]|lizenz|hardware|reseller|\bsell|verkauf|liefer|suppl|laptop|notebook|tablet|server|möbel|furniture|software|\btools?\b|einführ|implement|introduc/i, GOODS],
  [/train|schul|teach|coach|course|kurs|fortbildung|weiterbildung|learning platform|lern/i, /schulung|training|kompetenz|qualifizierung|fortbildung/i],
];

interface PurposePlan { subjects: { words: string[]; cpv: string[] }[]; own: string[]; context: string[]; intents: RegExp[]; notWanted: RegExp[]; purpose: string; building: boolean; planning: boolean; it: boolean }

function planPurpose(purpose: string): PurposePlan {
  let matched = SUBJECTS.map((s) => ({ s, at: purpose.search(s[0]) })).filter((m) => m.at >= 0);
  // A chatbot is the subject and "AI" only describes it; e-learning is not training in general.
  const dropIf = (narrow: string, broad: string) => { if (matched.some((m) => m.s[1].includes(narrow))) matched = matched.filter((m) => !m.s[1].includes(broad)); };
  dropIf("Chatbot", "KI");
  dropIf("E-Learning", "Schulung");
  dropIf("Sprachkurse", "Schulung");
  dropIf("EDV-Schulung", "Schulung");
  dropIf("Umschulung", "Schulung");
  matched = matched.sort((a, b) => a.at - b.at).slice(0, 3);
  const subjects = matched.map(({ s }) => ({ words: s[1], cpv: s[2] }));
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
    it: matched.length > 0 && matched.every(({ s }) => SUBJECTS.indexOf(s) < FIRST_OTHER),
    planning: !subjects.length || subjects.some((s) => s.cpv.some((c) => c.startsWith("71"))) || /plan|engineer|ingenieur|architect|architekt|survey|gutachten|laborator|inspect/i.test(purpose),
    notWanted: OTHER_KINDS.filter(([asked]) => !asked.test(purpose)).map(([, title]) => title),
  };
}

function purposeQueries(plan: PurposePlan, today: string): string[] {
  const words = distinct([...interleave(plan.subjects.map((s) => s.words)), ...plan.own.map(stem)], 20);
  const cpv = [...new Set(plan.subjects.flatMap((s) => s.cpv))];
  const exclude = plan.building ? "" : NO_BUILDING;
  return withFilters([
    titleOrCategory(words, cpv, exclude),
    words.length && `${anyOf(words.map((t) => clause("FT", t, true)))}${exclude}`,
  ], today);
}

const INTRO_CHARS = 400; // what is being bought is said at the start of a description
const MIN_PURPOSE_SCORE = 6;
/** For each other word of the purpose that the title names too: "Microsoft" in "Microsoft 365 Lizenzen". */
const CONTEXT_BONUS = 8;

/** The parts of a notice that are compared with the purpose. */
interface NoticeText { main: string; title: string; intro: string; body: string; original: string[] }

function noticeText(tender: Tender, lotTitles: string[] = [], categories: string[] = [tender.titleEn?.split(" – ")[1] ?? ""]): NoticeText {
  // "IT services: consulting, software development ..." is the name of a whole group, not of this contract.
  const named = tender.cpv[0]?.endsWith("000000") ? [] : categories;
  const pad = (parts: string[]) => ` ${normalise(parts.join(" | "))} `;
  return {
    main: pad([tender.title, ...named]),
    title: pad([tender.title, ...named, ...lotTitles]),
    intro: pad(tender.descriptions.map((d) => d.slice(0, INTRO_CHARS))),
    body: pad(tender.descriptions),
    original: [tender.title, ...lotTitles, ...tender.descriptions, ...named],
  };
}

/** Long words also count inside German compounds: "Chatbot" in "Bürgerchatbots". */
function times(term: string, hay: string): number {
  const t = normalise(term);
  return hay.split(matchesLonger(term) ? (t.length >= 6 ? t : ` ${t}`) : ` ${t} `).length - 1;
}

/** The notice's own spelling of the matched terms: "Chatbot" becomes "Bürgerchatbots". */
function asWritten(terms: string[], text: NoticeText): string[] {
  const found = terms.flatMap((term) => {
    const words = normalise(term).split(" ").join("[^\\p{L}\\p{N}]+");
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${matchesLonger(term) && term.length >= 6 ? "\\p{L}*" : ""}${words}${matchesLonger(term) ? "\\p{L}*" : ""}(?![\\p{L}\\p{N}])`, "iu");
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
  const hitsIn = (words: string[], hay: string, as = (w: string) => w) => words.filter((w) => times(as(w), hay) > 0);
  const terms = new Set<string>();
  let category: string | null = null;

  const scores = plan.subjects.map(({ words, cpv }, i) => {
    const code = cpv.find((c) => tender.cpv.some((x) => x.startsWith(cpvStem(c))));
    const mainCode = cpv.some((c) => tender.cpv[0]?.startsWith(cpvStem(c)));
    // A service is not a delivery of goods: the cars rented for an "EU Training Mission" are no training.
    if (!code && cpv.length && cpv.every((c) => SERVICE_CPV.test(c)) && GOODS_CPV.test(tender.cpv[0] ?? "")) return 0;
    const inTitle = hitsIn(words, text.title), inIntro = hitsIn(words, text.intro);
    if (!inTitle.length && !mainCode && !inIntro.length) return 0;
    const inMain = hitsIn(words, text.main).length;
    const mentions = words.reduce((n, w) => n + times(w, text.body), 0);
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
  const isGoods = plan.notWanted.includes(GOODS) && /^(30|32|48)/.test(tender.cpv[0] ?? "") && !/dienst|service|betrieb|beratung|support|entwicklung/i.test(tender.title);
  if (isGoods || plan.notWanted.some((kind) => kind.test(tender.title))) score *= 0.5;
  // A research project with AI in it fits an IT company less than an AI service does.
  if (plan.it && !tender.cpv.some((c) => /^(72|48|3[0-2]|64)/.test(c))) score *= 0.6;
  if (score < MIN_PURPOSE_SCORE) return { score: 0, terms: [], category: null };
  const context = hitsIn(plan.context, text.title, stem);
  for (const w of context) terms.add(stem(w));
  return { score: score + CONTEXT_BONUS * Math.min(2, context.length) + 2 * plan.intents.filter((i) => i.test(tender.title)).length, terms: [...terms], category };
}

/** What to show as the reason: the notice's own words, or its category when only that fits. */
const reasons = (hit: { terms: string[]; category: string | null }, text: NoticeText): string[] => {
  const words = asWritten(hit.terms, text);
  return words.length ? words : hit.category ? [hit.category] : [];
};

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
): { tender: Tender; matched: string[]; score: number }[] {
  const plan = planPurpose(purpose.slice(0, 600));
  const hits = tenders
    .filter((t) => t.deadline > today) // a deadline today is often at noon
    // A new school mentions networks and printing too, so building works only count when they are asked for.
    .filter((t) => plan.building || !isBuilding(t.cpv[0]) || t.cpv.some((c) => c.startsWith("72")))
    // An electrician builds, an engineering office plans.
    .filter((t) => plan.planning || !t.cpv[0]?.startsWith("71") || t.cpv.some((c) => c.startsWith("72")))
    .map((tender) => ({ tender, ...purposeRelevance(tender, savedText(tender), plan) }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score || newestFirst(a.tender, b.tender));
  // The same contract can be saved twice: corrected, or published on two sites. Short titles may be a coincidence.
  const seen = new Set<string>();
  return hits
    .filter(({ tender: t }) => {
      const title = normalise(t.title.replace(/\blos(e|en)?\s*\d+/gi, "")), key = title.length > 25 ? title : `${title}|${normalise(t.buyer)}`; // lots of one tender count once
      return !seen.has(key) && !!seen.add(key);
    })
    .slice(0, Math.max(0, limit))
    .map((h) => ({ tender: h.tender, matched: reasons(h, savedText(h.tender)), score: Math.round(h.score * 10) / 10 }));
}

// ---------- Public functions ----------

export interface FoundTender extends Tender {
  /** Only with `byRelevance`: the words of the notice, or its category, that fit the purpose. */
  matchedTerms?: string[];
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
 */
export async function searchTenders(
  profile: Profile,
  opts: { limit?: number; timeoutMs?: number; fetchImpl?: typeof fetch; today?: string; byRelevance?: boolean } = {},
): Promise<FoundTender[]> {
  const { limit = 60, timeoutMs = 8000, fetchImpl = fetch, today = todayInBerlin(), byRelevance = false } = opts;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    let queries: string[], pick: (found: Raw[]) => FoundTender[];
    if (byRelevance) {
      const plan = planPurpose(profile.services.join(". ").slice(0, 600));
      queries = purposeQueries(plan, today);
      pick = (found) => selectRelevant(found, plan, today, limit);
    } else {
      const plan = planSearch(profile);
      queries = buildQueries(plan, today);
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
    .map((h) => ({ ...h.tender, matchedTerms: reasons(h, h.text) }));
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
    const title = t.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    // Many offices publish "Unterhaltsreinigung" with the same deadline. Only long titles name one contract by themselves.
    const key = `${title}|${t.deadline}|${title.length > 25 ? "" : normalise(t.buyer)}`;
    return !seen.has(key) && seen.add(key);
  });
}
