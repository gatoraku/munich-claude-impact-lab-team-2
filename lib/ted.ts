// Live search of TED, the EU's tender site, driven by the company profile.
// Contact persons, emails and phone numbers are never requested.
import type { Profile, Tender } from "./types";

const API = "https://api.ted.europa.eu/v3/notices/search";
const DAY = 86_400_000;
const PER_QUERY = 100;
const MAX_TERMS = 12; // per query
const MAX_TERM_CHARS = 40;
const ATTEMPT_MS = 4000; // a hung request is given up and tried again
const CACHE_MS = 10 * 60_000;
const CACHE_ENTRIES = 50;

type Raw = Record<string, any>;

// ---------- Parsing (also used by scripts/fetch-ted.ts) ----------

export const FIELDS = [
  "publication-number", "publication-date", "notice-title", "title-proc", "buyer-name", "buyer-city", "classification-cpv",
  "deadline-receipt-tender-date-lot", "description-lot", "description-proc", "selection-criterion-description-lot",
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
    deadline: days(raw["deadline-receipt-tender-date-lot"]).at(-1) ?? "",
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

/** The TED queries for a profile. Every profile term passes `safeTerm`, and each OR group is bracketed so the filters always apply. */
function buildQueries(plan: Plan, today: string): string[] {
  const since = new Date(Date.parse(today) - 365 * DAY).toISOString().slice(0, 10);
  const num = (date: string) => date.replaceAll("-", "");
  const filters = `buyer-country=DEU AND notice-type=cn-standard AND publication-date>=${num(since)} AND deadline-receipt-tender-date-lot>=${num(today)}`;
  // Building works mention almost every term somewhere ("IT-Sicherheit" in a new school), so they are left out of text searches.
  const noBuilding = "AND NOT (classification-cpv IN (45000000 71000000))";
  const parts = [
    plan.cpv.length && `classification-cpv IN (${plan.cpv.join(" ")})`,
    plan.title.length && `${anyOf(plan.title.flatMap((t) => ["notice-title", "title-lot"].map((f) => clause(f, t, true))))} ${noBuilding}`,
    plan.body.length && `${anyOf(plan.body.map((t) => clause("FT", t, true)))} ${noBuilding}`,
    plan.names.length && `${anyOf(plan.names.map((t) => clause("FT", t, false)))} ${noBuilding}`,
  ].filter((p): p is string => !!p);
  return parts.map((p) => `${filters} AND ${p} SORT BY publication-date DESC`);
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => { clearTimeout(timer); signal.removeEventListener("abort", done); resolve(); };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done);
  });

/** TED sometimes answers with an empty or HTML page, or asks us to slow down, so retry until the time is up. */
async function runQuery(query: string, fetchImpl: typeof fetch, signal: AbortSignal): Promise<Raw[]> {
  let problem = "no answer in time";
  for (let attempt = 0; attempt < 4 && !signal.aborted; attempt++) {
    if (attempt) await wait(300 * 2 ** attempt + Math.random() * 300, signal);
    if (signal.aborted) break;
    try {
      const res = await fetchImpl(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, fields: FIELDS, limit: PER_QUERY, page: 1, scope: "ALL" }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(ATTEMPT_MS)]),
      });
      problem = `status ${res.status}`;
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

// ---------- Public functions ----------

const cache = new Map<string, { until: number; tenders: Tender[] }>();

const todayInBerlin = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

export async function searchTenders(
  profile: Profile,
  opts: { limit?: number; timeoutMs?: number; fetchImpl?: typeof fetch; today?: string } = {},
): Promise<Tender[]> {
  const { limit = 60, timeoutMs = 8000, fetchImpl = fetch, today = todayInBerlin() } = opts;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const plan = planSearch(profile);
    const queries = buildQueries(plan, today);
    if (!queries.length) return [];
    const key = JSON.stringify([queries, limit]);
    const cached = opts.fetchImpl ? undefined : cache.get(key);
    if (cached && cached.until > Date.now()) return [...cached.tenders];

    const found: Raw[] = [];
    let failed = 0;
    const work = Promise.all(queries.map((q) =>
      runQuery(q, fetchImpl, controller.signal).then(
        (notices) => void found.push(...notices),
        (error: Error) => { failed++; console.warn(error.message); },
      )));
    const timeUp = new Promise<"late">((resolve) => { timer = setTimeout(() => resolve("late"), timeoutMs); });
    const late = (await Promise.race([work, timeUp])) === "late";

    const tenders = select(found, plan, today, limit);
    if (!opts.fetchImpl && !late && !failed && tenders.length) {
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

/** Keeps the most relevant open tenders, each procedure once, then puts the newest first. */
function select(found: Raw[], plan: Plan, today: string, limit: number): Tender[] {
  const byProcedure = new Map<string, { tender: Tender; score: number }>();
  for (const raw of found) {
    const tender = parseTender(raw);
    if (!tender.id || tender.deadline < today) continue;
    const score = relevance(raw, tender, plan);
    if (score < MIN_RELEVANCE) continue;
    // A corrected notice gets a new number but keeps its procedure; only the newest one counts.
    const key = list(raw["procedure-identifier"])[0] ?? tender.id;
    const other = byProcedure.get(key);
    if (!other || newestFirst(tender, other.tender) < 0) byProcedure.set(key, { tender, score });
  }
  return [...byProcedure.values()]
    .sort((a, b) => b.score - a.score || newestFirst(a.tender, b.tender))
    .slice(0, Math.max(0, limit))
    .map((x) => x.tender)
    .sort(newestFirst);
}

const newestFirst = (a: Tender, b: Tender) => b.publishedAt.localeCompare(a.publishedAt) || b.id.localeCompare(a.id);

/** Live results first, then saved ones we do not have yet. */
export function mergeTenders(live: Tender[], saved: Tender[]): Tender[] {
  const byId = new Map<string, Tender>();
  for (const t of [...live, ...saved]) if (!byId.has(t.id)) byId.set(t.id, t);
  return [...byId.values()];
}
