// Earlier rounds of an open tender: past award notices where the same buyer bought the same service.
// Award notices name the winner, hardly ever the companies that lost, so this is never a list of applicants.
import awardData from "../data/awards.json";
import { awardsLike, fieldOf, otherTrade } from "./fields";
import { abroadOf } from "./countries";
import { parseTender, pauseTed, tedPaused } from "./ted";
import type { Award, Tender } from "./types";

export interface PastRound {
  id: string; // TED publication number
  publishedAt: string; // YYYY-MM-DD, when the award was published
  title: string;
  buyer: string;
  winners: string[]; // company names only
  /** Winners we leave out: private individuals, and names the buyer chose not to publish. */
  winnersNotShown: number;
  /** Companies the notice names as bidders without calling them winners. Nearly always empty. */
  otherBidders: string[];
  /** Number of bids, one entry per lot that reports it. Empty when not stated. */
  bids: number[];
  valueEur: number | null; // for all lots together; null when not stated
  durationMonths: number | null; // the longest lot; null when not stated
  url: string;
  confidence: "same service" | "similar service by the same buyer";
}

export interface TenderHistory {
  rounds: PastRound[]; // newest first, max 5
  note: string; // plain English, safe to show to the user
}

type Raw = Record<string, any>;

const API = "https://api.ted.europa.eu/v3/notices/search";
const DAY = 86_400_000;
const MAX_ROUNDS = 5;
const ATTEMPT_MS = 2500;
const XML_ATTEMPT_MS = 1500;
const MAX_XML = 6; // old notices opened per tender
const XML_AT_ONCE = 3; // TED refuses more than about five a second
const MAX_QUERY_WORDS = 10;

const list = (v: any): string[] => (v == null ? [] : Array.isArray(v) ? v.map(String) : [String(v)]);
/** TED text fields are {lang: string | string[]}. Prefer German, then English, then anything. */
const text = (v: any): string[] => (v && typeof v === "object" && !Array.isArray(v) ? list(v.deu ?? v.eng ?? Object.values(v)[0]) : list(v));
const uniq = <T>(a: T[]) => [...new Set(a)];

// ---------- Words ----------

const fold = (s: string) => s.toLowerCase().replace(/ß/g, "ss").normalize("NFKD").replace(/\p{M}/gu, "");

/** The same thing under different names, brought to one form before comparing. The last part is what to search for. */
const SAME_THING: [RegExp, string, string[]][] = [
  [/\b(web ?sites?|web ?seiten?|web ?auftritte?s?|web ?präsenz(en)?|internet ?auftritte?s?|internet ?präsenz(en)?|internet ?seiten?|homepage)(?![\p{L}])/giu, "website", ["website", "webseite", "webauftritt", "internetauftritt", "webpräsenz"]],
  [/\b(user |it[- ])?(service|help)[ -]?desks?\b/gi, "servicedesk", ["servicedesk", "service desk", "helpdesk", "help desk"]],
  [/\b(penetrations?[- ]?tests?|pen[- ]?tests?|(it-)?sicherheitsuntersuchung(en)?)\b/gi, "penetrationstest", ["penetrationstest", "pentest", "sicherheitsuntersuchung"]],
  [/\b(wide area network|sd-?wan|wan)\b/gi, "weitverkehrsnetz", ["wide area network", "wan", "sd-wan"]],
  [/\b(lms|lern(management|plattform)\p{L}*|learning[- ]management[- ]system)(?![\p{L}])/giu, "lernplattform", ["lernmanagement", "lernplattform", "lms", "learning management"]],
  [/\b(dms|dokumenten[- ]?management[- ]?systeme?s?)\b/gi, "dokumentenmanagementsystem", ["dms", "dokumentenmanagement", "dokumenten-management"]],
  [/\bs\s?\/\s?4[- ]?(hana)?\b/gi, "s4hana", ["s/4hana", "s/4 hana"]],
  [/\b(ki|künstlicher? intelligenz)(?![\p{L}])/giu, "ki", ["ki", "künstliche intelligenz", "künstlicher intelligenz"]],
];
const unify = (s: string) => SAME_THING.reduce((t, [find, one]) => t.replace(find, ` ${one} `), s);

const stem = (w: string) => (w.length > 5 ? w.replace(/(en|er|es|em|e|n|s)$/, "") : w);
/** Reference codes such as "PR1273094-9789-I", "ECA-2026-093" or "BD26002". */
const CODE = /\b[A-ZÄÖÜ]{1,6}[- ]?\d{4,}[\w-]*|\b[A-Z]{2,6}-\d{2,}[\w-]*/g;
/** Words as written, without numbers and reference codes. */
const rawWords = (s: string) =>
  (unify(s.replace(CODE, " ")).toLowerCase().normalize("NFC").match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => (w.length > 2 || /^(ki|bi)$/.test(w)) && (w === "s4hana" || !/\d{3}|^\d+$|^\d+\p{L}$/u.test(w)));
const wordsOf = (s: string) => rawWords(s).map((w) => stem(fold(w)));

interface Weights { of: (word: string) => number }
const weightCache = new WeakMap<Award[], Weights>();

/**
 * How much a word says about what is being bought, learned from past titles: "Rahmenvertrag" and "Lieferung"
 * are everywhere and weigh nothing, "Support" weighs little, "Penetrationstest" a lot.
 */
function weightsFrom(awards: Award[]): Weights {
  const cached = weightCache.get(awards);
  if (cached) return cached;
  // Counted once per buyer, so one buyer's 40 lots do not make a word look common.
  const buyers = new Map<string, Set<string>>();
  for (const a of awards) for (const w of new Set(wordsOf(a.title))) buyers.set(w, (buyers.get(w) ?? new Set()).add(a.buyer));
  const total = Math.max(1000, new Set(awards.map((a) => a.buyer)).size);
  const plain = (w: string) => (EMPTY.has(w) ? 0 : Math.max(0, Math.log(total / (buyers.get(w)?.size ?? 1)) - 2.4));
  // "Supportverlängerung" is rare, but made of two common words, so it says as little as they do.
  const common = [...buyers.keys()].filter((w) => w.length >= 5 && plain(w) < 1.2);
  const memo = new Map<string, number>();
  const weights = {
    of: (w: string) => {
      let weight = memo.get(w);
      if (weight === undefined) {
        const front = common.filter((c) => w.length > c.length && w.startsWith(c)), back = common.filter((c) => w.length > c.length && w.endsWith(c));
        weight = front.length && back.length ? Math.min(plain(w), Math.max(...front.map(plain), ...back.map(plain))) : plain(w);
        memo.set(w, weight);
      }
      return weight;
    },
  };
  weightCache.set(awards, weights);
  return weights;
}

/** Contract words in all their forms, so rare spellings do not count as a subject either. */
const EMPTY = new Set(
  ("rahmenvertrag rahmenverträge rahmenvereinbarung rahmenvereinbarungen vertrag vertrages vereinbarung abschluss vergabe vergabeverfahren verfahren ausschreibung europaweite " +
    "offenes auftrag aufträge auftraggeber auftragnehmer los lose losen rv ov ea eu beschaffung lieferung bereitstellung erbringung durchführung leistung leistungen dienstleistung dienstleistungen " +
    "dienstleister werkleistungen unterstützung unterstützungsleistungen neuausschreibung ausgeschrieben vertragsschließung bekanntmachung gemäß sowie einschließlich inklusive inkl ggf der die das und " +
    "für von vom zum zur mit im in an auf bei durch nach einer eines einem einen ein eine verschiedene diverse weitere bereich bereiche montage niederlassung vergebener vergebene auftrags bekanntgabe ex post zuschlag europaweit " +
    "vollständig vollständige neue neuen neuer neues jahr jahre bis über rahmen extern externe externer technisch technische technischer zwei drei vier fünf anschlussvertrag nachtrag verlängerung " +
    "konzeption konzept realisierung umsetzung einführung implementierung betreuung erstellung entwicklungen weiterentwicklungen nrw hessen bayern sachsen brandenburg berlin hamburg bremen saarland thüringen niedersachsen the and for of").split(" ").map((w) => stem(fold(w))),
);

/** Share of the two titles' meaning that is the same (0 to 1), and how much meaning that is. */
function compare(a: string[], b: string[], weights: Weights): { share: number; shared: number } {
  const sum = (words: string[]) => words.reduce((s, w) => s + weights.of(w), 0);
  const score = (w: string, others: string[]) => {
    if (others.includes(w)) return weights.of(w);
    // German glues words together: "Softwarepflege" and "Pflege", "Bürgerchatbot" and "Chatbot".
    const part = others.filter((o) => Math.min(o.length, w.length) >= 7 && (o.includes(w) || w.includes(o))).map((o) => Math.min(weights.of(o), weights.of(w)));
    return 0.55 * Math.max(0, ...part);
  };
  const [sumA, sumB] = [sum(a), sum(b)];
  if (!sumA || !sumB) return { share: 0, shared: 0 };
  const ab = a.reduce((s, w) => s + score(w, b), 0), ba = b.reduce((s, w) => s + score(w, a), 0);
  const both = (ab + ba) / (sumA + sumB);
  // A short title that the longer one holds in full, such as "Atlassian Lizenzen", is a match too. It is only
  // called the same service when the rest of the longer title is not too different.
  const held = 0.65 * Math.max(ab / sumA, ba / sumB);
  return { share: both >= SIMILAR ? Math.max(both, held) : Math.max(both, Math.min(held, SAME - 0.01)), shared: Math.min(ab, ba) };
}

const MIN_SHARED = 2; // at least one rare word, or several fairly common ones
const hasSubject = (words: string[], weights: Weights) => words.reduce((s, w) => s + weights.of(w), 0) >= MIN_SHARED;
const SAME = 0.6;
const SIMILAR = 0.4;

// ---------- Buyers ----------

/** Words that say nothing about who the buyer is: legal forms, departments, "represented by". */
const BUYER_NOISE = new Set(
  ("gmbh ggmbh mbh ag aör kg co se ev kdör anstalt körperschaft stiftung öffentlichen rechts des der die das dem den für und im in am an zu zum zur von vom als bei mit durch ihr ihre sein " +
    "vertreten dieses diese dieser vertr endvertreten bundesrepublik deutschland deutsche deutscher deutsches land freistaat zentrale zentraler zentrales zentral vergabestelle vergabestellen vergabe vergabedienste " +
    "vergabemanagement beschaffung beschaffungen beschaffungsmanagement beschaffungsamt bmi beschaffungsstelle einkauf einkaufs submission submissionsbüro submissionsstelle zentralbereich abteilung abt referat bereich fachbereich " +
    "dezernat sachgebiet team sg amt hauptamt personalamt haupt personal hauptverwaltung allgemeiner allgemeine service dienste stelle niederlassung nl büro vorstand landrat oberbürgermeister bürgermeister " +
    "präsident kanzler eigenbetrieb verwaltung kreisverwaltung stadtverwaltung gemeindeverwaltung rechtsdienstleistungen liefer dienstleistungen bundes").split(" ").map((w) => stem(fold(w))),
);
const CITY = /\b(landeshaupt|bundes|hanse|kreis|universitäts)?stadt\b|\blandeshauptstadt\b|\bmagistrat\b/giu;
/** Different kinds of institution in the same place are different buyers. */
const KINDS = /universit|hochschul|klinik|krankenhaus|stadtwerk|jobcenter|sparkass|landkreis|landratsamt|gericht|polizei|kriminalamt|ministeri|helmholtz|fraunhofer|max-planck|leibniz|energie|verkehr|strassenbahn|schule|messe|theater|wohn|handelskammer|flughafen|bank|institut|akademie|regierungsprasidium|feuerwehr|abfall|stadtreinigung|wasser/g;

interface Buyer { core: string[]; kinds: string; acronyms: string[] } // acronyms as given in brackets: "(ITZBund)"

function readBuyer(name: string): Buyer {
  const plain = name.normalize("NFC").replace(CITY, " stadt ");
  // Departments come after a comma, dash or bar. For "Land X, represented by Y" the buyer is Y.
  const agent = plain.split(/vertreten durch|vertr\. d\.|\bim Auftrag\b|endvertreten/i).map((s) => s.trim()).filter(Boolean);
  const head = (agent.find((s, i) => i > 0 && significant(s).length) ?? agent[0] ?? plain).split(/\s[-–—|]\s|,\s*(?=Abt|Referat|Bereich|Amt|Zentral|Haupt|Vergabe|Einkauf|Bauverw|Dezernat|Fach)/i);
  const core = uniq(head.map(significant).find((words) => words.length) ?? []);
  return {
    core,
    kinds: uniq(fold(core.join(" ")).match(KINDS) ?? []).sort().join(),
    acronyms: [...name.matchAll(/\(([A-ZÄÖÜ][A-Za-zÄÖÜ]{2,11})\)/g)].map((m) => m[1]!).filter((a) => /[A-ZÄÖÜ]{2}/.test(a) && !/^(gk|kd)?aör$/i.test(a)),
  };
}
function significant(s: string): string[] {
  return (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 1).map((w) => stem(fold(w))).filter((w) => !BUYER_NOISE.has(w));
}

/** One buyer may appear under several spellings, so one name must hold all of the other's words that matter. */
function isSameBuyer(a: Buyer, b: Buyer): boolean {
  const calledBy = (x: Buyer, y: Buyer) => x.acronyms.some((n) => y.acronyms.includes(n) || y.core.join() === fold(n));
  if (calledBy(a, b) || calledBy(b, a)) return true;
  if (!a.core.length || !b.core.length || a.kinds !== b.kinds) return false;
  const [small, large] = a.core.length <= b.core.length ? [a.core, b.core] : [b.core, a.core];
  return small.every((w) => large.includes(w)) && small.some((w) => w !== "stadt");
}

// ---------- Company names ----------

const NOT_PUBLISHED = /ver(ö|oe)ffentlich|keine angabe|geheim|not published|^(vertraulich|unbekannt|anonym|auftragnehmer|bieter|erfolgreicher bieter|n\.?\s?[anv]\.?|siehe .*|[a-z]{0,3}\d+)$|^[^\p{L}]*$/iu;
/** Common first names. A bare "first name, last name" is a private person; anything more is a business name. */
const FIRST_NAMES = new Set(
  ("achim adrian albert alexander alexandra alfred ali andrea andreas andrej angela angelika anika anja anke ann anna anne annette anton antje armin arne arnold axel barbara bastian beate ben benedikt benjamin bernd bernhard " +
    "bettina bianca birgit bjoern bjorn boris brigitte britta carl carmen carolin carsten caroline catrin christa christian christiane christina christine christof christoph christopher claudia claus clemens constantin cornelia corinna " +
    "daniel daniela david dennis detlef dieter dietmar dirk dominik doris dorothea dorte eberhard eckhard eduard elena elisabeth elke emil eric erich erik erika ernst erwin eva evelyn fabian felix ferdinand florian frank franz franziska " +
    "friedrich fritz gabriel gabriela gabriele georg gerald gerd gerhard gerold gisela gregor gudrun guido gunnar gunter gunther hannah hannes hans harald hartmut heike heiko heinrich heinz helga helge helmut hendrik henning henrik " +
    "henry herbert hermann holger horst hubert hugo ines inga ingo ingrid irene iris isabel isabelle jakob jan jana janine jens jennifer joachim jochen johann johanna johannes jonas jorg jorn josef josefine joseph judith julia julian " +
    "juliane jurgen jutta kai karen karin karl karla karsten katharina kathrin katja katrin kerstin kevin kirsten klaus konrad konstantin kristin kristina kurt lars laura lea lena leon leonhard linda lisa lothar louis ludwig lukas lutz " +
    "maik manfred manuel manuela marc marcel marco marcus maren margarete maria marie marina mario marion marius mark marko markus marlene marta martin martina mathias matthias max maximilian melanie michael michaela mike miriam mirko " +
    "monika moritz nadine nadja natalie natascha nicola nicole niklas nils nina norbert olaf oliver olga oskar otto pascal patricia patrick paul paula peter petra philip philipp pia rainer ralf ralph ramona raphael rebecca regina reiner " +
    "reinhard reinhold renate rene richard rita robert robin roland rolf roman ronald ronny rudiger rudolf ruth sabine sabrina sandra sara sarah sascha sebastian siegfried sigrid silke silvia simon simone sonja sophie stefan stefanie steffen " +
    "stephan stephanie susanne sven svenja sybille sylvia tanja theo theresa thomas thorsten tim timo tina tobias tom torsten udo ulf uli ulrich ulrike ursula uta ute uwe vanessa vera verena veronika viktor viktoria volker walter werner " +
    "wilfried wilhelm wolfgang yvonne").split(" "),
);
const BUSINESS_WORD =
  /^(gmbh|mbh|ges\.?.*|ag|kg|ohg|se|ug|gbr|e\.?k\.?|e\.?v\.?|inc|ltd|it|edv|design|media|digital|data|partner|group|labs?|systems?|solutions?|services?|consult.*|software.*|web-.*|universität|hochschule|institut)$|(beratung|agentur|technik|systeme|verlag|entwicklung|gruppe|dienste?|dienstleistungen|studio|werke?)$/iu;
export function isPrivatePerson(name: string): boolean {
  const words = name.replace(/(?<!\p{L})(prof|dr|dipl|ing|inf|med|phil|rer|nat|m\.?\s?sc|b\.?\s?sc|m\.?\s?a)\b\.?-?/giu, " ").replace(/,/g, " ").trim().split(/\s+/);
  if (words.some((w) => BUSINESS_WORD.test(w))) return false;
  if (/^(herrn?|frau)$/i.test(words[0]!)) return words.length <= 5;
  if (words.length < 2 || words.length > 4 || !words.every((w) => /^(\p{Lu}[\p{L}'’.-]*|von|van|de|der|zu)$/u.test(w))) return false;
  const isFirstName = (w: string) => FIRST_NAMES.has(fold(w).split("-")[0]!);
  return isFirstName(words[0]!) || (words.length === 2 && isFirstName(words[1]!)); // also "Weber, Claudia"
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const companyKey = (name: string) => fold(name).replace(/[^\p{L}\p{N}]/gu, "");

/** Company names once each, and how many names we may not or should not show. */
function companies(names: string[]): { shown: string[]; hidden: number } {
  const all = [...new Map(names.map((n) => n.replace(EMAIL, "").replace(/\s+/g, " ").trim()).filter(Boolean).map((n) => [companyKey(n), n])).values()];
  const shown = all.filter((n) => n.length <= 150 && !NOT_PUBLISHED.test(n) && !isPrivatePerson(n));
  return { shown, hidden: all.length - shown.length };
}

// ---------- Notices ----------

interface Found extends Omit<PastRound, "confidence"> { procedure: string | null; awarded: boolean }

const euros = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 100 ? n : null; }; // 0.01 and 1 are used as fillers
const plausibleBids = (n: number) => Number.isInteger(n) && n > 0 && n < 500; // -1 and 999 are used as fillers

/** Notices since the switch to eForms (late 2023) have every field in the search result. */
function fromSearch(raw: Raw): Found {
  const t = parseTender(raw);
  const won = text(raw["winner-name"]);
  const { shown, hidden } = companies(won);
  const wonKeys = new Set(won.map(companyKey));
  // Without a marked winner the listed bidder is probably the winner, so it cannot be called anything else.
  const others = won.length ? companies(text(raw["organisation-name-tenderer"]).filter((n) => !wonKeys.has(companyKey(n)))).shown : [];
  const counts = list(raw["BT-759-LotResult"]).map(Number), types = list(raw["BT-760-LotResult"]);
  const status = list(raw["winner-selection-status"]);
  const currencies = uniq(list(raw["total-value-cur"]));
  return {
    id: t.id, publishedAt: t.publishedAt, title: t.title, buyer: t.buyer, url: t.url, durationMonths: t.durationMonths ?? null,
    winners: shown, winnersNotShown: hidden, otherBidders: others,
    bids: counts.length === types.length ? counts.filter((n, i) => types[i] === "tenders" && plausibleBids(n)) : [],
    valueEur: currencies.length === 1 && currencies[0] === "EUR" ? euros(list(raw["total-value"])[0]) : null,
    procedure: list(raw["procedure-identifier"])[0] ?? null,
    awarded: won.length > 0 || status.includes("selec-w"),
  };
}

const unescapeXml = (s: string) =>
  s.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const tags = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => m[1]!);

interface OldNotice { title: string; winners: string[]; bids: number[]; valueEur: number | null; awarded: boolean; unread?: boolean }

/** Older notices hold winner, bids and value only in their XML. Nothing but these fields is read from it. */
export function readOldNotice(xml: string): OldNotice | null {
  const form = /<(F\d\d_2014)\s[^>]*CATEGORY="ORIGINAL"[^>]*>([\s\S]*?)<\/\1>/.exec(xml)?.[2]?.replace(/<(\w+)\s[^>]*PUBLICATION="NO"[^>]*>[\s\S]*?<\/\1>/g, "");
  if (!form) return null;
  const contract = tags(form, "OBJECT_CONTRACT")[0] ?? "";
  const lots = tags(form, "AWARD_CONTRACT");
  const money = (part: string) => euros(/<VAL_TOTAL\s[^>]*CURRENCY="EUR"[^>]*>([\d.]+)</.exec(part)?.[1]);
  const perLot = new Map<string, number>(); // a framework with three winners repeats its lot three times
  lots.forEach((lot, i) => {
    const bids = Number(tags(lot, "NB_TENDERS_RECEIVED")[0]);
    if (plausibleBids(bids)) perLot.set(tags(lot, "LOT_NO")[0] ?? tags(lot, "TITLE")[0] ?? String(i), bids);
  });
  return {
    title: unescapeXml(tags(contract, "TITLE")[0] ?? ""),
    winners: lots.flatMap((lot) => tags(lot, "CONTRACTOR").flatMap((c) => tags(c, "OFFICIALNAME").slice(0, 1))).map(unescapeXml),
    bids: [...perLot.values()],
    valueEur: money(contract.split("<OBJECT_DESCR")[0]!) ?? (lots.length === 1 ? money(lots[0]!) : null),
    awarded: lots.some((lot) => lot.includes("<AWARDED_CONTRACT")),
  };
}

// ---------- TED ----------

const NEW_FIELDS = [
  "publication-number", "publication-date", "title-proc", "notice-title", "buyer-name", "classification-cpv", "procedure-identifier", "winner-name", "organisation-name-tenderer",
  "winner-selection-status", "BT-759-LotResult", "BT-760-LotResult", "total-value", "total-value-cur",
  "duration-period-value-lot", "duration-period-unit-lot", "contract-duration-start-date-lot", "contract-duration-end-date-lot",
];
/** Older notices keep their real title only in the full text (FT). It stays in memory and only titles are read from it. */
const OLD_FIELDS = ["publication-number", "publication-date", "buyer-name", "title-proc", "FT"];

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => { clearTimeout(timer); signal.removeEventListener("abort", done); resolve(); };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done);
  });

/** Runs a request until it works or the time is up. TED answers 429 or an empty page when it is busy. */
async function keepTrying<T>(request: (signal: AbortSignal) => Promise<T | null>, attemptMs: number, signal: AbortSignal, stop: () => boolean = () => false): Promise<T | null> {
  for (let attempt = 0; attempt < 4 && !signal.aborted && !stop(); attempt++) {
    if (attempt) await pause(250 * 2 ** attempt + Math.random() * 250, signal);
    if (signal.aborted || stop()) break;
    try {
      const answer = await request(AbortSignal.any([signal, AbortSignal.timeout(attemptMs)]));
      if (answer !== null) return answer;
    } catch { /* try again */ }
  }
  return null;
}

const search = (query: string, fields: string[], limit: number, fetchImpl: typeof fetch, signal: AbortSignal) =>
  keepTrying<Raw[]>(async (s) => {
    const res = await fetchImpl(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, fields, limit, page: 1, scope: "ALL" }), signal: s });
    if (res.status === 429) pauseTed(fetchImpl); // asking again only makes it worse, see lib/ted.ts
    const body = JSON.parse(await res.text());
    return res.ok && Array.isArray(body?.notices) ? body.notices : null;
  }, ATTEMPT_MS, signal, () => tedPaused(fetchImpl));

const openOld = (id: string, fetchImpl: typeof fetch, signal: AbortSignal) =>
  keepTrying<OldNotice>(async (s) => {
    const res = await fetchImpl(`https://ted.europa.eu/en/notice/${id}/xml`, { signal: s });
    if (res.status === 429) pauseTed(fetchImpl);
    return res.ok ? (readOldNotice(await res.text()) ?? { title: "", winners: [], bids: [], valueEur: null, awarded: true, unread: true }) : null;
  }, XML_ATTEMPT_MS, signal, () => tedPaused(fetchImpl));

/** Only letters and digits get into a query, so nothing in a title can change what it asks for. */
const clause = (field: string, word: string) => (/^\p{L}{5,}$/u.test(word) ? `${field}~${word}*` : `${field}~"${word.replace(/[^\p{L}\p{N} -]/gu, " ")}"`);

/** `null` when the title or the buyer's name says too little to search with. */
function searchFor(tender: Tender, buyer: Buyer, weights: Weights, ignore: Set<string>): string | null {
  const written = uniq(rawWords(tender.title));
  const words = written.map((w) => ({ w, weight: ignore.has(stem(fold(w))) ? 0 : weights.of(stem(fold(w))) })).filter((x, _, all) => x.weight > (all.some((y) => y.weight >= MIN_SHARED) ? 1 : 0.5)).sort((a, b) => b.weight - a.weight).slice(0, MAX_QUERY_WORDS);
  const terms = words.flatMap(({ w }) => SAME_THING.find(([, one]) => one === w)?.[2] ?? [stemKeepingUmlauts(w)]);
  // The buyer's words as the buyer writes them; "stadt" is left out because cities also write "Landeshauptstadt".
  const names = uniq((tender.buyer.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => buyer.core.includes(stem(fold(w))) && !/stadt$|^magistrat$/.test(w))).slice(0, 4);
  if (!terms.length || !names.length) return null;
  const german = tender.buyer.match(/\b(European|International|Commission|Agency)\b/) ? "" : " AND buyer-country=DEU";
  const byName = names.map((w) => clause("buyer-name", stemKeepingUmlauts(w))).join(" AND ");
  const byAcronym = buyer.acronyms.slice(0, 2).map((a) => clause("buyer-name", a));
  return `form-type=result${german} AND (${[`(${byName})`, ...byAcronym].join(" OR ")}) AND (${terms.map((t) => clause("FT", t)).join(" OR ")})`;
}
const stemKeepingUmlauts = (w: string) => (w.length > 6 ? w.replace(/(en|er|es|em|e|n|s)$/, "") : w);

// ---------- Public function ----------

const emptyNote = "We found no earlier round of this contract. The buyer may be buying it for the first time, may have described it differently, or may not have published the result on TED.";
const offlineNote = "We could not reach TED in time, so we do not know whether there was an earlier round.";
const foundNote = "These are past contracts by the same buyer. The notices name who won, not everyone who applied.";

export async function previousRounds(
  tender: Tender,
  deps: { fetchImpl?: typeof fetch; timeoutMs?: number; awards?: Award[] } = {},
): Promise<TenderHistory> {
  const { fetchImpl = fetch, timeoutMs = 5000, awards = awardData as Award[] } = deps;
  const abroad = abroadOf(tender.id);
  if (abroad) return { rounds: [], note: `We cannot look up earlier rounds in ${abroad.name} yet: our saved award notices only cover recent months.` };
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeoutMs);
  try {
    return await findRounds(tender, awards, fetchImpl, stop.signal);
  } catch (error) {
    console.warn("Looking up earlier rounds failed:", error instanceof Error ? error.name : "unknown error");
    return { rounds: [], note: offlineNote };
  } finally {
    clearTimeout(timer);
    stop.abort();
  }
}

/** In one field the same words are in every title, so a small or uniform field is weighed against everything we have. */
const weighingAwards = (tender: Tender, awards: Award[]) => (fieldOf(tender.cpv) === "it" ? awardsLike(tender, awards) : awards);

async function findRounds(tender: Tender, awards: Award[], fetchImpl: typeof fetch, signal: AbortSignal): Promise<TenderHistory> {
  const weights = weightsFrom(weighingAwards(tender, awards));
  const buyer = readBuyer(tender.buyer);
  const ignore = new Set(wordsOf(`${tender.buyer} ${tender.buyerCity ?? ""}`)); // the buyer's own name is not a subject
  const subject = (title: string) => uniq(wordsOf(title)).filter((w) => !ignore.has(w));
  // "ITDZ Berlin: Drucksystem" is about what follows the buyer's own prefix.
  const prefix = wordsOf(/^([^:]{1,40}):/.exec(tender.title)?.[1] ?? "");
  if (prefix.some((w) => ignore.has(w))) for (const w of prefix) ignore.add(w);
  // So are the buyer's initials: "LWV" for "Landeswohlfahrtsverband".
  for (const word of tender.title.match(/\b[A-ZÄÖÜ]{3,5}\b/g) ?? []) {
    const spelled = new RegExp(`^${[...fold(word)].join("\\p{L}{2,}")}\\p{L}{2,}$`, "u");
    if (buyer.core.some((w) => spelled.test(w))) ignore.add(stem(fold(word)));
  }
  const query = searchFor(tender, buyer, weights, ignore);
  const [recent, older] = query
    ? await Promise.all([
        search(`${query} AND publication-date>=20221101 SORT BY publication-date DESC`, NEW_FIELDS, 100, fetchImpl, signal),
        search(`${query} AND publication-date<20240301 SORT BY publication-date DESC`, OLD_FIELDS, 60, fetchImpl, signal),
      ])
    : [[], []];

  // Older notices are in the second answer, where their real title can be read.
  const isBuyer = (name: string) => isSameBuyer(buyer, readBuyer(name));
  const newNotices = (recent ?? []).filter((raw) => raw["title-proc"] && !otherTrade(tender.cpv, list(raw["classification-cpv"]))).map(fromSearch).filter((n) => isBuyer(n.buyer));
  const oldNotices = (older ?? []).filter((raw) => !raw["title-proc"]).map((raw) => ({ base: parseTender(raw), lines: linesOf(raw) })).filter((n) => isBuyer(n.base.buyer));

  const titles = [...newNotices.map((n) => n.title), ...oldNotices.map((n) => bestLine(n.lines, (l) => compare(subject(tender.title), subject(l), weights).share).title)];
  for (const w of houseWords(subject(tender.title), titles.map(subject), weights)) ignore.add(w);
  const wanted = subject(tender.title);
  const initials = new Set((tender.title.match(/\b[A-ZÄÖÜ]{3,}\b/g) ?? []).map((w) => stem(fold(w))));
  const match = (title: string) => {
    // "External support as part of the security tests" buys something around them, not the tests themselves.
    if (/\bim Rahmen (der|des|von)\b/i.test(title) && !/\bim Rahmen (der|des|von)\b/i.test(tender.title)) return 0;
    const words = subject(title);
    const { share, shared } = compare(wanted, words, weights);
    if (share < SIMILAR || shared < MIN_SHARED) return 0;
    // A shared abbreviation is often the office the contract is for, so the past title may not have a subject of its own.
    const common = words.filter((w) => wanted.includes(w) && weights.of(w) >= 1);
    const onlyInitials = common.length > 0 && common.every((w) => initials.has(w));
    return onlyInitials && hasSubject(words.filter((w) => !wanted.includes(w)), weights) ? 0 : share;
  };
  const isEarlier = (id: string, date: string) => id !== tender.id && (!tender.publishedAt || date < tender.publishedAt);

  const rounds: { found: Found; share: number }[] = [];
  const failed: string[] = []; // dates of earlier attempts that ended without a contract
  const keep = (found: Found) => {
    const share = match(found.title);
    if (!share || !isEarlier(found.id, found.publishedAt) || !isBuyer(found.buyer)) return;
    if (found.awarded) rounds.push({ found, share });
    else if (share >= SAME) failed.push(found.publishedAt);
  };

  for (const notice of newNotices) keep(notice);
  const candidates = oldNotices
    .map(({ base, lines }) => ({ base, ...bestLine(lines, match) }))
    .filter((c) => c.share && isEarlier(c.base.id, c.base.publishedAt))
    .sort((a, b) => b.share - a.share)
    .slice(0, MAX_XML);
  let next = 0;
  let unread = false; // an old notice we found but could not open: its round is shown without winner and bids
  await Promise.all(Array.from({ length: XML_AT_ONCE }, async () => {
    for (let c = candidates[next++]; c; c = candidates[next++]) {
      const notice = await openOld(c.base.id, fetchImpl, signal);
      if (!notice || notice.unread) unread = true;
      const { shown, hidden } = companies(notice?.winners ?? []);
      keep({
        id: c.base.id, publishedAt: c.base.publishedAt, buyer: c.base.buyer, url: c.base.url, title: notice?.title || c.title.replace(EMAIL, "").trim(),
        winners: shown, winnersNotShown: hidden, otherBidders: [], bids: notice?.bids ?? [], valueEur: notice?.valueEur ?? null, durationMonths: null,
        procedure: null, awarded: notice?.awarded ?? true,
      });
    }
  }));

  // The saved awards start in 2025 and stand in when TED does not answer.
  for (const a of awardsLike(tender, awards)) {
    if (!a.winners.length || otherTrade(tender.cpv, a.cpv) || rounds.some((r) => r.found.id === a.id)) continue;
    const { shown, hidden } = companies(a.winners.map((w) => w.name));
    if (!match(a.title)) continue;
    keep({ id: a.id, publishedAt: a.publishedAt, title: a.title, buyer: a.buyer, url: a.url, winners: shown, winnersNotShown: hidden, otherBidders: [], bids: a.bidCounts.filter(plausibleBids), valueEur: null, durationMonths: null, procedure: null, awarded: true });
  }

  const result = mergeRounds(rounds).slice(0, MAX_ROUNDS);
  const incomplete = recent === null || older === null || unread;
  const failedNote = failed.length ? ` An earlier attempt to buy this ended without a contract (notice of ${failed.sort().at(-1)}).` : "";
  if (failedNote && !result.length) return { rounds: [], note: `We found no earlier round with a winner.${failedNote}` };
  return { rounds: result, note: result.length ? (incomplete ? `${foundNote} TED did not answer in full, so there may be more.` : foundNote) + failedNote : incomplete ? offlineNote : emptyNote };
}

/** The German text of an older notice, line by line. Titles are short lines. */
const linesOf = (raw: Raw) =>
  uniq((Array.isArray(raw.FT) ? raw.FT : []).flatMap((x: Raw) => text(x?.deu ?? x?.eng)).join("\n").split("\n")).filter((l) => l.length >= 5 && l.length <= 250);
const bestLine = (lines: string[], score: (line: string) => number) =>
  lines.reduce((best, title) => { const share = score(title); return share > best.share ? { title, share } : best; }, { title: "", share: 0 });

/**
 * Words this buyer puts into titles of very different contracts, such as its own initials or a main system.
 * They say who buys, not what, so sharing only them makes no match.
 */
function houseWords(wanted: string[], titles: string[][], weights: Weights): string[] {
  return wanted.filter((w) => {
    if (!weights.of(w)) return false;
    const rest = titles.filter((t) => t.includes(w)).map((t) => t.filter((o) => o !== w)).filter((t) => hasSubject(t, weights));
    if (rest.length < 3) return false;
    const pairs = rest.flatMap((a, i) => rest.slice(i + 1).map((b) => compare(a, b, weights).share));
    return pairs.reduce((s, x) => s + x, 0) / pairs.length < 0.2;
  });
}

/** One round may be published as several notices, one per lot or corrected later. Newest round first. */
function mergeRounds(rounds: { found: Found; share: number }[]): PastRound[] {
  const key = (title: string) => companyKey(title.replace(/\blos\s*\d+/gi, ""));
  const merged: { found: Found; share: number }[] = [];
  for (const r of [...rounds].sort((a, b) => b.found.publishedAt.localeCompare(a.found.publishedAt) || b.found.id.localeCompare(a.found.id))) {
    const same = merged.find(({ found: f }) =>
      (f.procedure !== null && f.procedure === r.found.procedure) ||
      (key(f.title) === key(r.found.title) && Date.parse(f.publishedAt) - Date.parse(r.found.publishedAt) < 120 * DAY));
    if (!same) { merged.push({ ...r, found: { ...r.found } }); continue; }
    const f = same.found, o = r.found;
    const repeat = f.winners.join() === o.winners.join() && f.bids.join() === o.bids.join(); // the same result published twice
    f.winners = companies([...f.winners, ...o.winners]).shown;
    f.winnersNotShown = Math.max(f.winnersNotShown, o.winnersNotShown);
    f.otherBidders = companies([...f.otherBidders, ...o.otherBidders]).shown.filter((n) => !f.winners.includes(n));
    if (!repeat) {
      f.bids = [...f.bids, ...o.bids];
      if (f.valueEur !== o.valueEur) f.valueEur = null; // each notice may state its own lot or the total, so no sum is safe
    }
    f.durationMonths ??= o.durationMonths;
    same.share = Math.max(same.share, r.share);
  }
  return merged.map(({ found: { procedure: _p, awarded: _a, ...round }, share }) => ({ ...round, confidence: share >= SAME ? "same service" : "similar service by the same buyer" }));
}
