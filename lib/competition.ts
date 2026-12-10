import { awardsIn, fieldOf, sameTrade } from "./fields";
import type { Award, Chance, Competition, CompanySize, Competitor, RequirementMark, Tender } from "./types";

// Who won contracts like this one, and what that says about the user's chance.
// Pure code: the same input always gives the same answer.

const MIN_SAMPLE = 10; // stop widening once this many similar awards are found
const MAX_SAMPLE = 30;
const MIN_BID_COUNTS = 8;
const MIN_AWARDS_WITH_BIDS = 4; // and they must come from this many awards
const MAX_LOTS = 5; // lots one procurement may add to the bid numbers
const SUBJECT_MATCH = 0.12; // word overlap from which two contracts share a subject
const COMPOUND = 13; // letters from which a German word is a compound with one clear meaning
const SPECIFIC_CPV = 0.3; // code similarity that can back up a single shared word
/** Similarity needed at each widening step, strictest first. */
const STEPS = [0.6, 0.5, 0.42, 0.35, 0.29, 0.24, 0.2];

// ---------- Company names ----------

const fold = (s: string) =>
  s.toLowerCase().replace(/ß/g, "ss").normalize("NFKD").replace(/\p{M}/gu, "");

/** Same key = same company. The legal form stays in: "Bechtle AG" and "Bechtle GmbH" are two companies. */
export function companyKey(name: string): string {
  return fold(name)
    .replace(/^\s*(fa\.|firma|bieter \d+ -)\s+/, "")
    .replace(/aktiengesellschaft/g, "ag")
    .replace(/gesellschaft mit beschrankter haftung/g, "gmbh")
    .replace(/wirtschaftsprufungsgesellschaft/g, "wpg")
    .replace(/(?<=\s)(und|and)(?=\s)/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

const LEGAL_FORM =
  /(?<![\p{L}\p{N}])(ggmbh|gmbh|mbh|ag|se|kg|kgaa|ohg|ug|gbr|e\.?\s?k|e\.?\s?v|co|inc|ltd|llc|b\.?v|s\.?a|s\.?r\.?l|aktiengesellschaft|haftungsbeschrankt)(?![\p{L}\p{N}])/gu;
export const withoutLegalForm = (name: string) => companyKey(fold(name).replace(LEGAL_FORM, " "));

/** Users often type their name without a legal form. Then, and only then, any legal form matches. */
export function isSameCompany(winner: string, own: string): boolean {
  if (companyKey(winner) === companyKey(own)) return true;
  const ownCore = withoutLegalForm(own);
  const hasNoForm = (name: string, core: string) => companyKey(name) === core;
  return (
    ownCore !== "" &&
    ownCore === withoutLegalForm(winner) &&
    (hasNoForm(own, ownCore) || hasNoForm(winner, ownCore))
  );
}

/**
 * "NetApp Deutschland" joins "NetApp Deutschland GmbH" when that is the only company it can mean.
 * "Bechtle" stays apart, because it could be the AG, the GmbH or the GmbH & Co. KG.
 */
function keysFor(awards: Award[]): (name: string) => string {
  const keys = new Map<string, string>();
  const forms = new Map<string, Set<string>>();
  for (const name of new Set(awards.flatMap((a) => a.winners.map((w) => w.name)))) {
    const key = companyKey(name);
    const core = withoutLegalForm(name);
    keys.set(name, key);
    if (key !== core) forms.set(core, (forms.get(core) ?? new Set()).add(key));
  }
  return (name) => {
    const key = keys.get(name) ?? companyKey(name);
    const full = forms.get(key);
    return full?.size === 1 ? [...full][0] : key;
  };
}

/** Some buyers write "will not be published" where the winner's name belongs. */
const NOT_A_NAME =
  /veröffentlich|keine angabe|^(vertraulich|unbekannt|auftragnehmer|erfolgreicher bieter|[a-z]{0,3}\d+)$|^[^\p{L}]*$/iu;

// ---------- Index over all past awards (built once per awards array) ----------

/**
 * One procurement. Some are published as many notices with the same buyer and day and
 * the same title apart from the lot number (one cloud tender has 39). They count as one.
 */
interface Entry {
  award: Award; // the first notice
  winners: Map<string, { name: string; award: Award }>; // with the notice that names them, our evidence
  bidCounts: number[];
  words: Map<string, number>;
  pairs: Set<string>;
  wordsLength: number;
  buyer: string;
}

interface Index {
  isSubject: (word: string) => boolean; // says what a contract is about, not who buys it or how
  entries: Entry[];
  wordsIn: (text: string) => Map<string, number>;
  cpvWeight: (code: string) => number;
  names: Map<string, { name: string; size: CompanySize; city: string | null }>;
}

const buyerKey = (s: string) => fold(s).replace(/[^\p{L}\p{N}]/gu, "");

/** Lower-case words with German plural and case endings cut, so "Penetrationstests" meets "Penetrationstest". */
function wordsOf(text: string): string[] {
  return (fold(text).match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((w) => w.length > 1 && !/^\d+$/.test(w))
    .map((w) => (w.length > 5 ? w.replace(/(en|er|es|em|e|n|s)$/, "") : w));
}

/** Words found in any kind of contract. They count a little, the subject ("Veeam", "Backup") counts a lot. */
const GENERIC = new Set(
  wordsOf(`
    und für der die das den dem des von im in am an auf aus bei bis mit nach zu zum zur über als ein eine einer eines
    sowie inkl inklusive einschließlich durch the and for of on as to with rv los lose losen rl ex gmbh ag
    rahmenvertrag rahmenvereinbarung vertrag vereinbarung abschluss vergabe vergabeverfahren verfahren ausschreibung
    offenes auftrag miniwettbewerb beschaffung lieferung bereitstellung überlassung erbringung durchführung bezug kauf
    leistung leistungen dienstleistung dienstleistungen dienstleister unterstützung unterstützungsleistungen betreuung
    beratung beratungsleistungen betrieb wartung pflege support supportleistungen service services entwicklung
    entwicklungsleistungen weiterentwicklung entwickler einführung implementierung erstellung installation
    errichtung aufbau umsetzung planung erweiterung verlängerung anpassung nutzung bereich rahmen projekt projekte lösung produkt produkte hersteller
    herstellers system systeme software softwarelösung anwendung anwendungen tool tools umgebung umfeld einsatz
    konzeption konzeptionierung realisierung fortführung mehrere it edv basis jahre jahren extern externe
    technisch technische digital digitale zentral zentrale neue neuer neues neuen bestehende verschiedene stadt gemeinde land landkreis bund
    development implementation maintenance operation provision framework agreement system systems project
  `),
);

const longGeneric = [...GENERIC].filter((w) => w.length >= 5);
/** Also true for compounds of two generic words, such as "Dienstleistungsvertrag". */
const isGeneric = (w: string) =>
  GENERIC.has(w) || (longGeneric.some((g) => w.startsWith(g)) && longGeneric.some((g) => w.endsWith(g)));

/**
 * Words with a meaning, but one that fits too many different contracts ("data", "platform").
 * They help to find similar awards, yet never justify naming a company as a competitor.
 */
const VAGUE_WORDS = `
    management manager managed plattform platform portal infrastruktur infrastructure struktur architektur
    cloud basiert webbasiert cloudbasiert web online internet app mobil client server saas enterprise business center
    core data daten datenbank information informationen informationssystem managementsystem lizenz lizenzen
    softwarelizenzen hardware technik technologie technology security sicher sicherheit schutz datensicherung prüfung
    überprüfung analyse bewertung begleitung leitung steuerung erfassung detektion protokollierung monitoring monitor
    konfiguration administration integration integriert integrator migration modernisierung transformation optimierung
    erneuerung inbetriebnahme instandhaltung zugehörig schulung arbeit arbeitsplatz mitarbeiter mitarbeitende personal
    kunde kunden experte experten anbieter partner fachlich wissenschaftlich konzeptionell gestützt automatisiert
    optional multi universal control modul module komponente komponenten gerät geräte netz netze netzwerk verbindung
    zugang standort strasse strassen schule schulen gesundheit energie verwaltung wirtschaft verkehr druck drucker
    vertrieb video audio finanz finanzen dienst dienste stelle leitstelle level 1st 2nd 3rd roll out one point trend
    application operation self intern international national zentrum ausbau gebiet programm förderprogramm strategie
    wettbewerb europaweit beauftragung zulassung ausstellung erweitert beratend angebot laufzeit monat monate weiter
    weitere weiteren unter damit verbunden drei zwei alle oder ist soll bzw dritte gegenstand zweck form massnahme
    maßnahmen grundlage grundlagen grund vorhaben methode prozess prozesse wissen dokumentation kommunikation
    vorbereitung besondere erforderlich gesamt einrichtung bezogen aktualisierung auswertung qualität einkauf markt
    kompetenz performance suite agreement lifecycle produktion agentur auftritt konzept redaktion social hosting
    secur neuausschreibung projektsteuerung betriebsführung datenerhebung managementberatung wirtschaftlich
    wirtschaftliche abfallwirtschaftlich abfallwirtschaftliche energiewirtschaftlich energiewirtschaftliche next generation
    cyber compliance micro transfer privat private premise anlage anlagen betrieblich ablösung ablösen anbindung
    schnittstelle zwischen dokument dokumente modell mittel fokus programmierung programmi programmierleistungen
    landesverwaltung stadtverwaltung austauschplattform datenaustauschplattform qualitätssicherung serviceportal
    plattformbetrieb elektrotechnisch elektrotechnische elektronisch elektronische cybersicherheit content datenmanagement fachanwendung fachanwendungen fachverfahren verfahren cms media einem einen fortbildung dynamisch beitritt analytics
`;
// Word parts are not stemmed, so both forms are listed.
const VAGUE = new Set([...wordsOf(VAGUE_WORDS), ...fold(VAGUE_WORDS).split(/\s+/)]);

/** Short words with one clear meaning in IT: products and kinds of system. Longer compounds are clear by themselves. */
const CLEAR = new Set(
  wordsOf(`
    sap s4hana 4hana hana oracle cisco citrix netapp veeam vmware atlassian jira confluence gitlab sonatype opentext
    sharepoint openstack kubernetes linux drupal typo3 sophos jamf baramundi servicenow salesforce postgresql
    erp crm dms ecm iam siem soc edr xdr mdm cafm gis geodaten lms wan sdwan vpn firewall chatbot chatbots voicebot
    pentest pentests helpdesk desk website webseite intranet backup datenraum fuhrpark zeiterfassung tagespost
    passwortmanager breitband glasfaser gigabit
  `),
);
/** Compounds that hold two subject words and name the whole contract, so one is enough. */
const NAMES_A_CONTRACT = new Set(
  wordsOf(`
    penetrationstest penetrationstests passwortmanager lernplattform lernmanagementsystem lernmanagementsoftware
    datenschutzbeauftragter datenschutzbeauftragten medientechnik kassensystem zeiterfassung zeiterfassungssystem
    prozessleittechnik gebäudeautomation gebäudeleittechnik netzwerksegmentierung netzwerkkomponenten netzleitsystem
    multifunktionsgeräte breitbandausbau wirtschaftlichkeitslückenmodell patientenakte patientenportal
    dokumentenmanagementsystem geoinformationssystem laborinformationssystem vergabemanagementsystem vergabeplattform
    energiemanagementsystem workforcemanagement arbeitnehmerüberlassung aktendigitalisierung scandienstleistungen
    identifizierungsverfahren sachbezugskarte fuhrparkmanagement webdienstleistungen portalentwicklung
    fahrgastzählsystem virenschutzlösung telematikinfrastruktur abrechnungssystem
  `),
);
const isClear = (w: string) => CLEAR.has(w) || w.length >= COMPOUND;

/** German glues words together: "Bürgerchatbots" also counts as "chatbot" when past titles use that word. */
function withParts(words: string[], known: Map<string, number>): string[] {
  const common = (w: string) => (known.get(w) ?? 0) >= 2 && !isGeneric(w);
  return words.flatMap((w) => {
    const out = [w];
    if (isGeneric(w)) return out;
    for (let n = w.length - 3; n >= 5; n--) if (common(w.slice(0, n))) { out.push(w.slice(0, n)); break; }
    for (let n = w.length - 3; n >= 5; n--) if (common(w.slice(-n))) { out.push(w.slice(-n)); break; }
    return out;
  });
}

function mostCommon<T>(items: T[]): T | undefined {
  const counts = new Map<T, number>();
  for (const i of items) counts.set(i, (counts.get(i) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const cache = new WeakMap<Award[], Index>();

function indexOf(awards: Award[]): Index {
  const cached = cache.get(awards);
  if (cached) return cached;

  const groups = new Map<string, Award[]>();
  for (const a of awards) {
    const title = buyerKey(a.title.replace(/\blos\s*\d+/gi, ""));
    const key = `${buyerKey(a.buyer)}|${title}|${a.publishedAt}`;
    const group = groups.get(key);
    if (group) group.push(a);
    else groups.set(key, [a]);
  }
  const total = groups.size;

  const wordCount = new Map<string, number>();
  const cpvCount = new Map<string, number>();
  const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  const buyersOf = new Map<string, Map<string, number>>();
  for (const [award] of groups.values()) {
    for (const w of new Set(wordsOf(award.title))) {
      bump(wordCount, w);
      if (!buyersOf.has(w)) buyersOf.set(w, new Map());
      bump(buyersOf.get(w)!, buyerKey(award.buyer));
    }
    for (const c of new Set(award.cpv)) bump(cpvCount, c);
  }

  // Rare words say what a contract is about. Words no past title uses are the rarest of all.
  const wordWeight = (word: string) =>
    Math.log(1 + total / (wordCount.get(word) ?? 1)) * (isGeneric(word) ? 0.2 : 1);
  // 0 for general codes such as 72000000 or 72200000, rising towards 1 for rare, specific ones.
  const cpvWeight = (code: string) =>
    /^\d{2,3}0{5,6}$/.test(code)
      ? 0
      : Math.min(1, Math.max(0, Math.log(total / (cpvCount.get(code) ?? 1)) - 1) / 5);

  // Words many buyers have in their names: places and kinds of institution.
  const buyerWords = new Map<string, number>();
  for (const buyer of new Set(awards.map((a) => a.buyer))) for (const w of new Set(wordsOf(buyer))) bump(buyerWords, w);
  // A word that nearly always comes from one buyer is that buyer's house style, such as "ITDZ".
  const isSubject = (word: string) => {
    const n = wordCount.get(word) ?? 0;
    const buyers = buyersOf.get(word);
    const houseStyle = n >= 3 && buyers !== undefined && Math.max(...buyers.values()) >= 0.8 * n;
    return word.length > 2 && !isGeneric(word) && !VAGUE.has(word) && (buyerWords.get(word) ?? 0) < 3 && !houseStyle;
  };

  const wordsIn = (text: string) =>
    new Map(withParts(wordsOf(text), wordCount).map((w) => [w, wordWeight(w)]));

  const keyOf = keysFor(awards);
  const spellings = new Map<string, Award["winners"]>();
  const entries = [...groups.values()].map((group): Entry => {
    const winners: Entry["winners"] = new Map();
    for (const award of group)
      for (const w of award.winners) {
        if (NOT_A_NAME.test(w.name)) continue;
        const key = keyOf(w.name);
        if (!winners.has(key)) winners.set(key, { name: w.name, award });
        const list = spellings.get(key);
        if (list) list.push(w);
        else spellings.set(key, [w]);
      }
    const words = wordsIn(group[0].title);
    return {
      award: group[0],
      winners,
      bidCounts: spread(group.flatMap((a) => a.bidCounts).filter((n) => n > 0)),
      words,
      pairs: pairsIn(group[0].title),
      wordsLength: vectorLength(words),
      buyer: buyerKey(group[0].buyer),
    };
  });

  const names: Index["names"] = new Map();
  for (const [key, list] of spellings) {
    names.set(key, {
      name: (mostCommon(list.map((w) => w.name)) ?? key).replace(/\s+/g, " ").trim(),
      size: mostCommon(list.map((w) => w.size).filter((s) => s !== "unknown")) ?? "unknown",
      city: mostCommon(list.map((w) => w.city).filter((c) => c !== null)) ?? null,
    });
  }

  const index = { entries, isSubject, wordsIn, cpvWeight, names };
  cache.set(awards, index);
  return index;
}

// ---------- Similarity ----------

const vectorLength = (v: Map<string, number>) => Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0));

/** Cosine similarity of two word lists, 0 when only generic words are shared. */
function overlap(a: Map<string, number>, aLength: number, b: Map<string, number>, bLength: number): number {
  let sum = 0;
  let sharesSubject = false;
  for (const [word, weight] of b) {
    if (!a.has(word)) continue;
    sum += weight * weight;
    sharesSubject ||= !isGeneric(word);
  }
  return sharesSubject ? sum / (aLength * bLength) : 0;
}

/**
 * 0 to 1, from how specific the shared codes are. The two best shared codes count, so two
 * network codes in common beat one. Neighbours in the same 5-digit branch count half.
 */
function cpvSimilarity(a: string[], b: string[], weight: Index["cpvWeight"]): number {
  const matches = a.map((x) =>
    Math.max(
      0,
      ...b.map((y) =>
        x === y ? weight(x) : x.slice(0, 5) === y.slice(0, 5) ? 0.5 * Math.min(weight(x), weight(y)) : 0,
      ),
    ),
  );
  const [first = 0, second = 0] = matches.sort((x, y) => y - x);
  return 1 - (1 - first) * (1 - second);
}

/** Neighbouring words, generic ones skipped: "Microsoft 365 Lizenzen" gives "microsoft lizenz". */
function pairsIn(title: string): Set<string> {
  const words = wordsOf(title).filter((w) => !isGeneric(w));
  return new Set(words.slice(1).map((w, i) => `${words[i]} ${w}`));
}

/**
 * Naming a company needs more than a similar award. The award must share a subject word with the
 * tender's title, and one of these must hold:
 *  - a neighbouring word is the same too ("Citrix Lizenzen")
 *  - a second subject word from the title is the same, or one from the description if the title
 *    word is clear by itself ("Drupal", "SIEM")
 *  - the word is clear by itself and the contracts share a specific procurement code
 *  - the word is a compound that names the whole contract ("Penetrationstest")
 * Outside IT a long word such as "Unterhaltsreinigung" is in every other title, so there it never counts as clear by itself.
 */
function isStrong(tender: { title: string[]; all: string[]; pairs: Set<string> }, entry: Entry, cpv: number, it: boolean): boolean {
  const buyer = new Set(wordsOf(entry.award.buyer));
  const inAward = (w: string) => entry.words.has(w) && !buyer.has(w);
  const shared = tender.title.filter(inAward);
  if (shared.length === 0) return false;
  if (shared.some((w) => NAMES_A_CONTRACT.has(w))) return true;
  const clear = it && shared.some(isClear);
  if (clear && cpv >= SPECIFIC_CPV) return true;
  if ([...tender.pairs].some((p) => entry.pairs.has(p) && p.split(" ").some((w) => shared.includes(w)))) return true;
  const words = clear ? tender.all.filter(inAward) : shared;
  // "Chatbot" inside "Bürgerchatbot" is the same word, not a second one.
  return words.filter((w) => !words.some((o) => o !== w && o.includes(w))).length >= 2;
}

interface Similar {
  entry: Entry;
  score: number;
  sameSubject: boolean; // false when only procurement codes match
  strong: boolean; // close enough to name the winner as a competitor
}

/** `close` awards may name competitors. The wider `sample` only feeds the bid numbers. */
function findSimilar(tender: Tender, index: Index, it: boolean): { close: Similar[]; sample: Similar[] } {
  const title = index.wordsIn(tender.title);
  const description = index.wordsIn(tender.descriptions.join(" "));
  // "Bonn" in a title names the buyer, not the subject.
  for (const word of wordsOf(`${tender.buyer} ${tender.buyerCity ?? ""}`)) {
    title.delete(word);
    description.delete(word);
  }
  const titleLength = vectorLength(title);
  const descriptionLength = vectorLength(description);
  const buyer = buyerKey(tender.buyer);
  // "ITDZ Berlin: OV RV Datenschleuse" is about what follows the buyer's own prefix.
  const prefix = /^([^:]{1,40}):/.exec(tender.title)?.[1] ?? "";
  const buyerWords = wordsOf(tender.buyer);
  const housePrefix = new Set(wordsOf(prefix).some((w) => buyerWords.includes(w)) ? wordsOf(prefix) : []);
  const titleSubjects = [...title.keys()].filter((w) => index.isSubject(w) && !housePrefix.has(w));
  const subject = {
    title: titleSubjects,
    all: [...new Set([...titleSubjects, ...[...description.keys()].filter(index.isSubject)])],
    pairs: pairsIn(tender.title),
  };

  const scored: Similar[] = [];
  for (const entry of index.entries) {
    if (entry.award.id === tender.id) continue;
    if (!it && !sameTrade(tender.cpv, entry.award.cpv)) continue;
    const text =
      overlap(title, titleLength, entry.words, entry.wordsLength) +
      0.5 * overlap(description, descriptionLength, entry.words, entry.wordsLength);
    const cpv = cpvSimilarity(tender.cpv, entry.award.cpv, index.cpvWeight);
    // The same buyer strengthens a match but never makes one.
    const base = text + 0.35 * cpv;
    const score = base + (entry.buyer === buyer && base > 0.1 ? 0.1 : 0);
    if (score >= STEPS[STEPS.length - 1]) {
      const strong = isStrong(subject, entry, cpv, it);
      scored.push({ entry, score, sameSubject: text >= SUBJECT_MATCH, strong });
    }
  }
  scored.sort((a, b) => b.score - a.score || b.entry.award.publishedAt.localeCompare(a.entry.award.publishedAt));

  // When one award fits very well, weaker ones next to it only add noise.
  const strong = scored.filter((s) => s.strong && s.entry.winners.size > 0);
  const close = strong.filter((s) => s.score >= strong[0].score / 2).slice(0, MAX_SAMPLE);
  let sample: Similar[] = [];
  for (const step of STEPS) {
    sample = scored.filter((s) => s.sameSubject && s.score >= step);
    if (sample.length >= MIN_SAMPLE) return { close, sample: sample.slice(0, MAX_SAMPLE) };
  }
  // Too few on the same subject: fill up with awards that only share specific codes.
  sample.push(...scored.filter((s) => !s.sameSubject).slice(0, MIN_SAMPLE - sample.length));
  return { close, sample };
}

/** One notice with 41 lots would decide the median alone, so keep a few evenly spaced values of it. */
function spread(counts: number[]): number[] {
  if (counts.length <= MAX_LOTS) return counts;
  const sorted = [...counts].sort((a, b) => a - b);
  return Array.from({ length: MAX_LOTS }, (_, i) => sorted[Math.floor(((i + 0.5) * sorted.length) / MAX_LOTS)]);
}

function median(numbers: number[]): number {
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Past winners of contracts similar to this tender. They are evidence of who is active in
 * this field, not confirmed bidders.
 */
export function competitionFor(
  tender: Tender,
  awards: Award[],
  opts: { excludeCompany?: string } = {},
): Competition {
  // Our past awards are German. Tenders of EU institutions draw bidders from all of Europe.
  if (tender.id.startsWith("eu-tender-"))
    return { competitors: [], typicalBids: null, singleBidShare: null, similarAwards: 0, basis: "We only have past German contracts, so we can't compare this EU tender." };
  const field = fieldOf(tender.cpv);
  const it = !field || field === "it" || field.startsWith("goods-");
  const index = indexOf(awardsIn(field, awards));
  const { close, sample } = findSimilar(tender, index, it);

  const found = new Map<string, { relevance: number; wins: Award[] }>();
  for (const s of close) {
    // A framework with 60 winners says little about each of them, so they share its weight.
    const share = s.score / Math.sqrt(s.entry.winners.size);
    for (const [key, winner] of s.entry.winners) {
      if (opts.excludeCompany && isSameCompany(winner.name, opts.excludeCompany)) continue;
      const c = found.get(key) ?? { relevance: 0, wins: [] };
      c.relevance += share;
      c.wins.push(winner.award); // `close` is sorted, so the best examples come first
      found.set(key, c);
    }
  }

  const competitors = [...found]
    .sort(([, a], [, b]) => b.relevance - a.relevance)
    .slice(0, 5)
    .map(([key, c]): Competitor => ({
      ...index.names.get(key)!,
      wins: c.wins.length,
      examples: differentTitles(c.wins).slice(0, 3).map((award) => ({
        awardId: award.id,
        title: award.title,
        buyer: award.buyer,
        publishedAt: award.publishedAt,
        url: award.url,
      })),
    }));

  const bids = sample.flatMap((s) => s.entry.bidCounts);
  const enough =
    bids.length >= MIN_BID_COUNTS &&
    sample.filter((s) => s.entry.bidCounts.length > 0).length >= MIN_AWARDS_WITH_BIDS;
  return {
    competitors,
    typicalBids: enough ? median(bids) : null,
    singleBidShare: enough ? bids.filter((n) => n === 1).length / bids.length : null,
    similarAwards: sample.length,
    basis: basisFor(competitors.length > 0 ? close.length : 0, sample.length, enough, field === "it"),
  };
}

/** Repeat awards count as wins, but showing the same title three times tells the user nothing. */
function differentTitles(wins: Award[]): Award[] {
  const titles = wins.map((a) => buyerKey(a.title));
  return wins.filter((_, i) => titles.indexOf(titles[i]) === i);
}

function basisFor(close: number, sample: number, hasBids: boolean, it: boolean): string {
  const awards = (n: number) => `${n} past German ${it ? "IT " : ""}${n === 1 ? "award" : "awards"}`;
  const winners =
    close > 0
      ? `The companies won ${close === 1 ? "a closely similar contract" : "closely similar contracts"} (based on ${awards(close)})`
      : "We found no past winners of closely similar contracts";
  return hasBids ? `${winners}; the bid numbers come from a wider sample of ${awards(sample)}.` : `${winners}.`;
}

// ---------- The user's chance ----------

const FEW_BIDS = 3;
const MANY_BIDS = 7;

/**
 * Fixed rules, checked in this order:
 *  1. No marks, or nothing but open questions: unknown.
 *  2. A mandatory requirement is missing: low.
 *  3. Fit = score (or the share of requirements met when there is no score). Below 45: low.
 *  4. Fit of 75 or more, typically 3 bids or fewer, at most a third of the requirements open
 *     and none of those mandatory: high.
 *  5. Fit below 75 where typically 7 or more bids arrive: low.
 *  6. Everything else: medium.
 */
export function chanceFor(marks: RequirementMark[], score: number | null, competition: Competition): Chance {
  const met = marks.filter((m) => m.status === "met").length;
  const open = marks.filter((m) => m.status === "ask");
  const missing = marks.filter((m) => m.status === "missing");
  const blockers = missing.filter((m) => m.mandatory);
  const openMandatory = open.filter((m) => m.mandatory).length;
  const bids = competition.typicalBids;

  const result = (level: Chance["level"], ...reasons: (string | null)[]): Chance => ({
    level,
    reasons: [
      ...reasons.filter((r) => r !== null),
      "This is an estimate from your profile and past awards, not a prediction.",
    ],
  });

  if (marks.length === 0)
    return result("unknown", "The notice lists no requirements we could check.", bidsReason(competition));
  if (open.length === marks.length)
    return result("unknown", "We could not confirm any requirement from your profile yet.", bidsReason(competition));

  // More required points open than confirmed ones: any level would be a guess.
  const tooOpen = blockers.length === 0 && openMandatory > met;
  if (tooOpen)
    return result("unknown", `Only ${met} of ${marks.length} requirements ${met === 1 ? "is" : "are"} confirmed, and ${openMandatory} required ones are still open.`, bidsReason(competition));

  if (blockers.length > 0)
    return result(
      "low",
      blockers.length === 1
        ? `You miss a mandatory requirement: ${blockers[0].requirement.replace(/[.\s]+$/, "")}.`
        : `You miss ${blockers.length} mandatory requirements, for example: ${blockers[0].requirement.replace(/[.\s]+$/, "")}.`,
      bidsReason(competition),
    );

  const fit = score ?? (100 * met) / marks.length;
  const metReason = `You meet ${met} of ${marks.length} requirements we checked.`;
  const openReason =
    open.length === 0
      ? null
      : `${open.length} ${open.length === 1 ? "requirement is" : "requirements are"} still open` +
        (openMandatory > 0 ? `, ${openMandatory} of them mandatory.` : ".");

  let level: Chance["level"] = "medium";
  if (fit < 45) level = "low";
  else if (fit < 75) level = bids !== null && bids >= MANY_BIDS ? "low" : "medium";
  else if (bids !== null && bids <= FEW_BIDS && openMandatory === 0 && open.length * 3 <= marks.length) level = "high";
  return result(level, metReason, openReason, bidsReason(competition));
}

export function bidsReason({ typicalBids: n, singleBidShare }: Competition): string {
  if (n === null) return "We have too few similar past awards to say how many bids are usual.";
  // A median can fall between two numbers.
  const count = Number.isInteger(n) ? `${n}` : `${Math.floor(n)} to ${Math.ceil(n)}`;
  const half = singleBidShare !== null && singleBidShare >= 0.5 && n > 1;
  return `Similar contracts usually get ${count} ${n === 1 ? "bid" : "bids"}${half ? ", and about half get only one" : ""}.`;
}
