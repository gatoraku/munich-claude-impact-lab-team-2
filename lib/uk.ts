// UK public tenders and awards from Find a Tender and Contracts Finder (both publish OCDS), in our own shapes.
// Contact persons, emails and phone numbers are removed from every text before anything is stored.
import type { Award, Tender } from "./types";

export type UkSource = "fts" | "cf"; // Find a Tender, Contracts Finder
type Release = Record<string, any>;

const DAY = 86_400_000;
const arr = (v: any): any[] => (Array.isArray(v) ? v : v == null ? [] : [v]);
const uniq = (a: string[]) => [...new Set(a.map((s) => s.trim()).filter(Boolean))];

// ---------- Removing contact data ----------

const EMAIL = /[\p{L}\p{N}._%+'-]+\s?@\s?[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
/** UK numbers: +44 or a leading 0, then 9 or 10 digits, with the usual spaces, dots, dashes and brackets. */
const PHONE = /(?<![\p{L}\p{N}/£.-])(?:(?:\+|00)\s?44[\s.-]*(?:\(0\)[\s.-]*)?|\(?0)(?:[\s().-]*\d){9,10}(?![\p{N}])/gu;
const DATE = /(?<!\d)20\d\d-\d\d(?!\d)|\d\d[./-]\d\d[./-]\d{2,4}/; // "0900 2026-12-10" is a time and a date
const FOREIGN_PHONE = /(?<![\p{L}\p{N}])\+\d{1,3}(?:[\s().-]*\d){7,12}(?!\d)/gu;
const NAME = "\\p{Lu}[\\p{L}'’-]+";
const TITLED = new RegExp(`(?<!\\p{L})(?:Mr|Mrs|Ms|Miss)\\.?\\s+(?:${NAME}|\\p{Lu}\\.?)(?:\\s+${NAME}){0,2}`, "gu");
/** "Contact: Jane Doe", "for the attention of Jane Doe", "Buyer's name - Jane Doe" */
const INTRODUCED = new RegExp(
  `((?<!\\p{L})(?:[Cc]ontact(?: person| name| officer)?|CONTACT|[Pp]lease (?:contact|email|call)|FAO|[Ff]or the attention of|[Aa]ttention|[Pp]rocurement (?:[Ll]ead|[Oo]fficer|[Mm]anager)|[Bb]uyer(?:'s)? name|[Ll]ead buyer|[Cc]ategory [Mm]anager|[Cc]ontract [Mm]anager)\\s*(?::|-|–|,|is)?\\s+(?:Dr\\.?\\s+)?)(${NAME}\\s+${NAME}(?:-${NAME})?)`,
  "gu",
);

/** Words that show a name belongs to a team, an office or a firm, not to a person. */
const ORGANISATION =
  /\b(deficit|chemicals?|laborator\w*|equipment|supplies|team|procurement|purchasing|council|services?|contracts?|contracting|department|dept|office|officer|manager|commission\w*|buyers?|buying|tenders?|sourcing|category|commercial|limited|ltd|llp|plc|cic|inc|group|trust|nhs|university|college|school|academy|authority|agency|association|housing|homes|partnership|partners|solutions|consult\w*|company|co|uk|the|of|and|for|police|fire|hospital|church|charity|foundation|society|centre|center|support|helpdesk|desk|enquiries|portal|admin\w*|supply|chain|hub|corporate|finance|director\w*|estates?|property|properties|construction|building|transport|travel|coaches|taxis?|cars|care|health|learning|training|systems?|technolog\w*|software|digital|media|design|engineering|environmental|cleaning|security|catering|associates|international|england|scotland|wales|ireland|british|national|county|borough|city|district|parish|town|public|crown|ministry|defence|government|executive|board|e-?tendering|e-?sourcing|mailbox|general|lead|head|unit)\b|&|\d/i;

/** "Jane Doe", "Jane A. Doe", "Dr Jane Doe-Smith" */
const looksPersonal = (name: string) =>
  new RegExp(`^(?:(?:Mr|Mrs|Ms|Miss|Dr|Prof)\\.?\\s+)?${NAME}(?:\\s+\\p{Lu}\\.?)?(?:\\s+${NAME}){1,2}$`, "u").test(name.trim()) && !ORGANISATION.test(name);

/** Common first names. A company number may belong to a sole trader too, so these are always left out as winners. */
const FIRST_NAMES = new Set("aaron abigail adam adrian agnes aidan aileen alan alasdair alastair albert alex alexander alexandra alfred ali alice alison alistair amanda amber amelia amy andrea andrew angela angus anita ann anna anne annette anthony antonia aoife arthur ashley audrey barbara barry ben benjamin bernard beth bethany beverley bill bob brenda brendan brian bridget bruce bryan callum cameron carl carla carol caroline catherine cathy charles charlie charlotte cheryl chloe chris christian christina christine christopher ciara claire clare clive colin connor craig daniel danielle darren dave david dawn dean deborah debbie debra denise dennis derek diana diane dominic donald donna dorothy douglas duncan dylan eddie edward eileen elaine eleanor elizabeth ellen ellie emily emma eric erin ethan eva evan faye felicity fiona frances francis frank fraser gareth gary gavin gemma geoff geoffrey george georgia georgina gerald gerard gillian glen glenn gloria gordon grace graeme graham greg gregory guy hannah harold harriet harry hayley heather helen henry hilary holly howard hugh iain ian isabel isla ivan jack jackie jacqueline jacob jade jake james jamie jan jane janet janice jason jay jayne jean jeff jeffrey jennifer jenny jeremy jessica jill jim joan joanna joanne joe joel john jon jonathan joseph josephine josh joshua joy joyce judith julia julian julie justin karen karl kate katherine kathleen kathryn katie katy keith kelly ken kenneth kerry kevin kieran kim kirsty kyle laura lauren laurence lawrence leah lee leon leonard lesley leslie lewis liam lindsay lindsey linda lisa liz lorraine louis louise lucy luke lynn lynne malcolm marcus margaret maria marie marilyn marion mark martin martyn mary matthew maureen maurice max megan melanie melissa michael michelle mike mohammed molly monica morgan muhammad nadia naomi natalie natasha nathan neil niall nicholas nick nicola nicole nigel nina noel norman oliver olivia owen pamela patricia patrick paul paula pauline penny peter phil philip philippa phillip rachael rachel ralph raymond rebecca rhys richard rob robert robin roger ronald rory rosemary rose ross roy russell ruth ryan sally sam samantha samuel sandra sara sarah scott sean shane shannon sharon shaun sheila simon siobhan sophie stacey stanley stephanie stephen steve steven stewart stuart sue susan suzanne sylvia tanya teresa terence terry theresa thomas tim timothy tina toby tom tony tracey tracy trevor una valerie vanessa veronica vicky victoria vincent wayne wendy william yvonne zoe".split(" "));
/** "See pdf for breakdown" and the like stand where a winner's name should be. */
export const isPlaceholder = (name: string) => /^(see|please see|refer to|various|multiple|withheld|redacted|not applicable|no (award|supplier|bid)|n\/?a$|tbc$|tbd$|none$|unknown$)\b|^withheld/i.test(name.trim());
/** Buyers add lot numbers to the name: "Lot 1 - Example LLP", "Example Ltd a 1 2 3 b 1 2". */
export const withoutLots = (name: string) => name.replace(/^Lot \d+(?: and Lot \d+)* - /i, "").replace(/\s+[a-h](?:\s+\d{1,2})+(?:\s+(?:[a-h]|\d{1,2}))*$/, "").replace(/(?:\s+\d{1,2}){2,}$/, "").trim();
export const isPerson = (name: string) =>
  /^(?:Dr|Prof|Mr|Mrs|Ms|Miss)\.? /i.test(name.trim()) || (looksPersonal(name) && FIRST_NAMES.has(name.trim().split(/\s+/)[0]!.toLowerCase()));

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The people named as contacts in a notice. Only used to find and remove them in its texts, never stored. */
export function contactNames(release: Release): string[] {
  const points = arr(release.parties).flatMap((p) => [p.contactPoint, ...arr(p.additionalContactPoints)]).concat(release.buyer?.contactPoint, release.tender?.contactPoint);
  return uniq(
    points.flatMap((p) => String(p?.name ?? "").split(/[,;/]|\s(?:and|or|&)\s/))
      .map((n) => n.replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim())
      .filter((n) => looksPersonal(n) || /^\p{Ll}[\p{L}'-]+ \p{Ll}[\p{L}'-]+$/u.test(n) && !ORGANISATION.test(n)),
  );
}

/** Plain text without emails, phone numbers and the names of contact persons. */
export function scrub(input: unknown, names: string[] = []): string {
  let s = String(input ?? "")
    .replace(/<br\s*\/?>|<\/(?:p|li|div|h\d)>/gi, "\n").replace(/<\/?[a-z][^<>]*>/gi, " ")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, "&");
  s = s.replace(/mailto:/gi, "").replace(EMAIL, "[email removed]").replace(PHONE, (hit) => (DATE.test(hit) ? hit : "[phone removed]")).replace(FOREIGN_PHONE, "[phone removed]");
  // "notify Jane Doe ([email removed])" and "as agreed with Jane Doe & John Roe"
  s = s.replace(/((?:notify|contact|email|agreed with|attention of) )(\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+)(?: (?:&|and) (\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+))?/gu, (hit, intro: string, a: string, b?: string) =>
    [a, b].some((n) => n && FIRST_NAMES.has(n.split(" ")[0]!.toLowerCase()) && looksPersonal(n)) ? `${intro}[name removed]` : hit);
  for (const name of names) s = s.replace(new RegExp(`(?<!\\p{L})${escape(name).replace(/ /g, "\\s+")}(?!\\p{L})`, "giu"), "[name removed]");
  s = s.replace(TITLED, (hit) => (ORGANISATION.test(hit) ? hit : "[name removed]"));
  s = s.replace(INTRODUCED, (hit, intro: string, name: string) => (looksPersonal(name) ? `${intro}[name removed]` : hit));
  return s.replace(/[ \t ]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

// ---------- Shared parts of a release ----------

const day = (v: any): string => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : "");

/** Contracts Finder ids end in a running number that is not part of the web address. */
const noticeId = (r: Release, source: UkSource) => (source === "cf" ? String(r.id ?? "").replace(/-\d+$/, "") : String(r.id ?? ""));
const noticeUrl = (id: string, source: UkSource) =>
  source === "cf" ? `https://www.contractsfinder.service.gov.uk/Notice/${id}` : `https://www.find-tender.service.gov.uk/Notice/${id}`;

/** All CPV codes, the main one first, each with its English name. */
function categories(t: Release): { id: string; name: string }[] {
  const items = [...arr(t.items), ...arr(t.lots)];
  const all = [t.classification, ...arr(t.additionalClassifications), ...items.flatMap((i) => [i.classification, ...arr(i.additionalClassifications)])];
  const byId = new Map<string, string>();
  for (const c of all) {
    const id = String(c?.id ?? "").slice(0, 8);
    if (/^\d{8}$/.test(id) && (!c.scheme || c.scheme === "CPV") && !byId.has(id)) byId.set(id, String(c.description ?? ""));
  }
  return [...byId].map(([id, name]) => ({ id, name }));
}

function buyerOf(r: Release): { name: string; city: string | null } {
  const party = arr(r.parties).find((p) => p.id === r.buyer?.id) ?? arr(r.parties).find((p) => arr(p.roles).includes("buyer"));
  return { name: scrub(r.buyer?.name ?? party?.name) || "Unknown buyer", city: scrub(party?.address?.locality) || null };
}

/** Contract length in months: the longest lot, from the stated days or else from start and end date. */
function duration(t: Release): number | null {
  const months = [t, ...arr(t.lots)].flatMap(({ contractPeriod: p }) => {
    const days = Number(p?.durationInDays) || (Date.parse(day(p?.endDate)) - Date.parse(day(p?.startDate))) / DAY;
    return days > 0 ? [days / 30.4] : [];
  }).filter((m) => m <= 240);
  return months.length ? Math.max(1, Math.round(Math.max(...months))) : null;
}

// ---------- Notices ----------

/** "See tender documents" names no requirement, so it must not make a notice look checkable. */
const SAYS_SOMETHING = /£|%|\biso\b|insur|turnover|experience|certif|qualif|years?\b|accredit|reference|complian|licen|staff|financial standing/i;
export const pointsElsewhere = (s: string) =>
  s.length < 300 && !SAYS_SOMETHING.test(s) && /\b(see|refer|per|set out|in line with|available|outlined|detailed|details|contained|specified|stated|within|published|documents?|ITT|portal)\b/i.test(s);

/** A list that stays open for years has no length of its own, and the sites then fill in a day or a month. */
const isOpenList = (published: string, deadline: string) => Date.parse(deadline) - Date.parse(published) > 300 * DAY;

/** The value in pounds. 0 and 1 are used as fillers. */
function pounds(t: Release): Tender["estimatedValue"] {
  const amount = Number(t.value?.amount) || arr(t.lots).reduce((sum, l) => sum + (Number(l.value?.amount) || 0), 0);
  const currency = t.value?.currency ?? arr(t.lots)[0]?.value?.currency;
  return amount >= 100 && currency === "GBP" ? { amount: Math.round(amount), currency } : null;
}

/** An open tender in our shape, or null if it is not open on `today` (YYYY-MM-DD). Values are in pounds, so `estimatedValueEur` stays null and `estimatedValue` holds them. */
export function parseUkTender(r: Release, source: UkSource, today: string): Tender | null {
  const t = r.tender ?? {};
  const id = noticeId(r, source);
  // In two-stage procedures only those who ask to take part by the first date may bid.
  const deadline = day(t.expressionOfInterestDeadline) || day(t.tenderPeriod?.endDate);
  // "planningUpdate,tender" is open; "tenderCancellation" and "award,contract" are not.
  const isCall = arr(r.tag).length === 0 || arr(r.tag).some((x) => /^tender(Update|Amendment)?$/.test(x));
  if (!id || !t.title || !isCall || deadline <= today || /cancelled|unsuccessful|withdrawn|complete/.test(t.status ?? "")) return null;
  const names = contactNames(r);
  const clean = (texts: unknown[]) => uniq(texts.map((x) => scrub(x, names)).filter((x) => x !== "[name removed]"));
  const lots = arr(t.lots), cpv = categories(t), title = scrub(t.title, names);
  const criteria = (holder: Release) => [...arr(holder.selectionCriteria?.criteria), ...(holder.selectionCriteria?.description ? [holder.selectionCriteria] : [])];
  const buyer = buyerOf(r);
  return {
    id: `uk-${source}-${id}`,
    title,
    // Same pattern as TED: country, category, title. Search uses the middle part.
    titleEn: `United Kingdom – ${cpv[0]?.name || "Other"} – ${title}`,
    buyer: buyer.name,
    buyerCity: buyer.city,
    publishedAt: day(t.datePublished) || day(r.date),
    deadline,
    cpv: cpv.map((c) => c.id),
    descriptions: clean([t.description, ...lots.flatMap((l) => [lots.length > 1 ? l.title : "", l.description])]),
    selectionCriteria: clean([t, ...lots].flatMap(criteria).flatMap((c) => [c.description, c.minimum])).filter((c) => c.length > 10 && !pointsElsewhere(c)),
    awardCriteria: clean([t, ...lots].flatMap((x) => [...arr(x.awardCriteria?.criteria), ...(x.awardCriteria?.description ? [x.awardCriteria] : [])]).map((c) => [c.name, c.description].filter(Boolean).join(": ") || c.type)),
    estimatedValueEur: null,
    estimatedValue: pounds(t),
    durationMonths: isOpenList(day(t.datePublished) || day(r.date), deadline) ? null : duration(t),
    url: noticeUrl(id, source),
  };
}

/** A past award with at least one winning company, or null. */
export function parseUkAward(r: Release, source: UkSource): Award | null {
  const t = r.tender ?? {}, id = noticeId(r, source);
  const awards = arr(r.awards).filter((a) => !/cancelled|unsuccessful/.test(a.status ?? ""));
  const parties = new Map(arr(r.parties).map((p) => [p.id, p]));
  const winners = new Map<string, Award["winners"][number]>();
  for (const s of awards.flatMap((a) => arr(a.suppliers))) {
    const name = withoutLots(scrub(s.name)), party = parties.get(s.id);
    // People trading under their own name are left out. A company number shows that a person's name is a firm's name.
    if (!name || /removed\]/.test(name) || isPerson(name) || isPlaceholder(name) || (looksPersonal(name) && !party?.identifier?.id)) continue;
    winners.set(name.toLowerCase(), { name, size: party?.details?.scale === "large" ? "large" : "unknown", city: scrub(party?.address?.locality) || null });
  }
  const names = contactNames(r), title = scrub(t.title ?? awards[0]?.title, names);
  if (!id || !title || !winners.size) return null;
  return {
    id: `uk-${source}-${id}`,
    title,
    buyer: buyerOf(r).name,
    publishedAt: day(r.date),
    cpv: categories({ ...t, items: [...arr(t.items), ...awards.flatMap((a) => arr(a.items))] }).map((c) => c.id),
    winners: [...winners.values()],
    bidCounts: arr(r.bids?.statistics).filter((s) => s.measure === "bids").map((s) => Number(s.value)).filter((n) => n > 0 && n < 500),
    url: noticeUrl(id, source),
  };
}

// ---------- Choosing what to keep ----------

/** IT and digital: software, IT services, computers, telecoms, web design. */
export const isDigital = (cpv: string[]) => cpv.some((c) => /^(72|48|302|324|325|642|79822500|80533|79999100)/.test(c));

const sameKey = (x: { title: string; buyer: string }) => `${x.title}|${x.buyer}`.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, "");

/** Larger contracts are often on both sites, and corrected notices appear again. Keeps the first of each, so pass the preferred source first. */
export function oncePerContract<T extends { id: string; title: string; buyer: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((x) => {
    if (seen.has(x.id) || seen.has(sameKey(x))) return false;
    seen.add(x.id).add(sameKey(x));
    return true;
  });
}
