// Public tenders, awards and grants from the USA and Canada, in our own shapes. Used by scripts/fetch-us.ts and scripts/fetch-canada.ts.
// Contact persons, emails and phone numbers are removed from every text before anything is stored.
// Dollar amounts are never put into a euro field: `estimatedValueEur` stays null.
import type { Award, Grant, Tender } from "./types";

/** Show these wherever the notices are shown. */
export const CANADA_CREDIT = "Contains information licensed under the Open Government Licence – Canada.";
export const CANADA_LICENCE_URL = "https://open.canada.ca/en/open-government-licence-canada";
export const US_CREDIT = "Source: SAM.gov, USAspending.gov and Grants.gov, U.S. Government, public domain.";

/** Other files with national programmes outside Germany use the same level. */
export type NationalGrant = Omit<Grant, "level"> & { level: "national" };
export type Row = Record<string, string>;

const MAX_TEXT = 3000;
const uniq = (a: string[]) => [...new Set(a.map((s) => s.trim()).filter(Boolean))];
const isoDay = (s = "") => (/^20\d\d-\d\d-\d\d/.test(s ?? "") ? s.slice(0, 10) : "");

// ---------- CSV ----------

/** Reads CSV piece by piece, with quoted commas, quotes and line breaks. Gives one object per row. */
export async function* readCsv(chunks: AsyncIterable<string> | Iterable<string>): AsyncGenerator<Row> {
  let head: string[] | null = null, cells: string[] = [], cell = "", quoted = false, quoteBefore = false;
  const endRow = (): Row | null => {
    cells.push(cell);
    cell = "";
    const row = cells;
    cells = [];
    if (!head) { head = row.map((h) => h.replace(/^﻿/, "").trim()); return null; }
    return row.length > 1 ? Object.fromEntries(head.map((h, i) => [h, row[i] ?? ""])) : null;
  };
  for await (const chunk of chunks) {
    for (const c of chunk) {
      if (quoteBefore) { // a quote inside quotes: doubled means a real quote, otherwise the cell is over
        quoteBefore = false;
        if (c === '"') { cell += c; continue; }
        quoted = false;
      }
      if (quoted) { if (c === '"') quoteBefore = true; else cell += c; }
      else if (c === '"' && !cell) quoted = true;
      else if (c === ",") { cells.push(cell); cell = ""; }
      else if (c === "\n") { const row = endRow(); if (row) yield row; }
      else if (c !== "\r") cell += c;
    }
  }
  if (cell || cells.length) { const row = endRow(); if (row) yield row; }
}

// ---------- Removing contact data ----------

const EMAIL = /[\p{L}\p{N}._%+'-]+\s?(?:@|\[at\]|\(at\))\s?[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/giu;
/** (613) 555-0123, 613-555-0123, 613.555.0123, +1 613 555 0123. Part numbers such as 4720-01-602 do not fit. */
const PHONE = /(?<![\p{L}\p{N}-])(?:\+?1[\s.-]{0,2})?(?:\(\s?[2-9]\d{2}\s?\)[\s.-]{0,3}|[2-9]\d{2}[.\s–-]{1,3})\d{3}[.\s–-]{1,3}\d{4}(?![\p{N}-])(?:\s*(?:ext|x|extension)\.?\s*\d+)?/giu;
const LABELLED_PHONE = /\b(phone|telephone|tel|fax|cell|mobile|commercial|DSN)(\s*(?:number|no)?\s*[.:#-]*\s*)\+?[\d(][\d\s().-]{6,}\d/gi;
const FOREIGN_PHONE = /(?<![\p{L}\p{N}])\+\d{1,3}(?:[\s().-]*\d){7,12}(?!\d)/gu;
/** Text that matches with small or capital first letters, while names next to it still need capitals. */
const anyCase = (phrases: string) => phrases.split("|").map((p) => p.split(" ").map((w) => `(?:[${w[0]!.toUpperCase()}${w[0]}]${w.slice(1)}|${w.toUpperCase()})`).join("\\s+")).join("|");
const NAME = "\\p{Lu}[\\p{L}'’-]+";
const FULL = `(?:${NAME},\\s+${NAME}(?:\\s+\\p{Lu}\\.?)?(?!\\p{L})|${NAME}(?:\\s+\\p{Lu}\\.?)?\\s+${NAME})`;
const ROLE = anyCase("contracting officer|contract specialist|contract administrator|contracting specialist|contracting authority|procurement officer|procurement specialist|procurement agent|purchasing agent|buyer|program manager|program officer|project manager|project officer|project authority|grants officer|grants specialist|agreement specialist|agreements specialist|agreements officer|realty specialist|leasing specialist|supply officer|supply specialist");
const CONTACT_WORD = anyCase("point of contact|points of contact|poc|pocs|contact|contacts|contact person|contact name|attn");
const TITLED = new RegExp(`(?<!\\p{L})(?:Mr|Mrs|Ms|Miss|Mme|Dr|Prof|Capt|Maj|Lt|Sgt|MSgt|TSgt|SSgt|Col)\\.?\\s+(?:\\p{Lu}\\.?\\s+)?${NAME}(?:\\s+${NAME}){0,2}`, "gu");
/** "Name: Jane Doe", but not "Brand Name: Square D" */
const LABEL = `(?<!(?:[Bb]rand|[Ii]tem|[Ee]ntity|[Vv]endor|[Cc]ompany|[Pp]roject|[Tt]rade|[Pp]roduct|[Ff]acility|[Ss]ite|BRAND|ITEM|PROJECT) )(?:${anyCase("name|attention")})(?=\\s*:)`;
/** "Point of contact: Jane Doe", "Attention: Doe, Jane" */
const INTRODUCED = new RegExp(`((?<!\\p{L})(?:${LABEL}|${CONTACT_WORD}|${ROLE})\\s*(?:\\([^)]{0,12}\\))?\\s*(?:(?::|-|–|,|is|are|at|to)\\s+|\\s))(${FULL})`, "gu");
/** "Jane Doe, Contract Specialist" and "Jane Doe at [email removed]" */
const FOLLOWED = new RegExp(`${FULL}(?=\\s*(?:,|-|–|\\(|at|via|by email at|or|and)?\\s*(?:\\[(?:email|phone) removed\\]|(?:${ROLE})(?!\\p{L})))`, "gu");
/** What is left of a longer name in front of an address: "[name removed] J. Larson at [email removed]" */
const REST_OF_NAME = /(\[name removed\])\s+(?!at\b|or\b|and\b|via\b|by\b)(?:[\p{L}(][\p{L}.)'’-]*\s*){1,3}?(?=\s*(?:at\s|,|:|\/|\(|-)?\s*\[(?:email|phone) removed\])/gu;
/** A list line that is only a name, in a text that lists the specialists in charge. */
const NAME_LINE = new RegExp(`^(- )?${FULL}$`, "gmu");
/** Words that show a name belongs to an office, a place or a firm, not to a person. */
const ORGANISATION = /\b(offices?|officers?|contract\w*|specialists?|department|division|agency|services?|government|canada|states?|federal|national|army|navy|air|force|base|center|centre|district|engineers?|engineering|command|bureau|team|procurement|purchasing|supply|buyers?|email|e-mail|questions?|quot\w+|proposals?|offers?|offerors?|all|please|the|any|no|inc|llc|ltd|corp\w*|company|group|university|college|hospital|projects?|programs?|programme|systems?|management|information|technical|solicitation|requests?|building|street|avenue|north|south|east|west|fort|new|san|united|public|works|defen[cs]e|veterans|health|affairs|attachment|section|amendment|primary|secondary|point|contact|phone|fax|post|award|notice|bids?|bidders|vendors?|suppliers?|submit|submission|subject|via|january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday)\b/i;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The people a notice names as contacts. Only used to find and remove them in its texts, never stored. */
export function personNames(fields: string[]): string[] {
  const names = fields.flatMap((f) => (f.length > 120 ? [] : f.split(/[;/&]|\s(?:and|or|et)\s/i))).flatMap((raw) => {
    const n = raw.replace(/\(.*?\)|\d+/g, " ").replace(/^\s*(?:Mr|Mrs|Ms|Mme|Dr|Capt|Maj|Lt|Sgt|MSgt|TSgt|SSgt|Col|Cpl|WO|PO2?)\.?\s+(?=\p{L})/iu, "").replace(/\s+/g, " ").trim();
    const m = n.match(/^([\p{L}'’.-]+(?: [\p{L}'’.-]+)?), ([\p{L}'’.-]+)/u);
    const words = m ? [m[2]!, m[1]!] : n.split(" ").filter((w) => w.replace(/\W/g, "").length > 1);
    if (words.length < 2 || words.length > 4 || ORGANISATION.test(n) || !/^[\p{L}'’. -]+$/u.test(words.join(" "))) return [];
    return [n.replace(/,$/, ""), `(${words.at(-1)})`, words.join(" "), `${words[0]} ${words.at(-1)}`, `${words.at(-1)}, ${words[0]}`];
  });
  return uniq(names).filter((n) => n.length > 4).sort((a, b) => b.length - a.length);
}

const ENTITIES: Row = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", bull: "•", middot: "·", eacute: "é", Eacute: "É", egrave: "è", agrave: "à", ccedil: "ç", ecirc: "ê", ocirc: "ô", sect: "§", deg: "°", reg: "®", trade: "™", frac12: "½" };
const decode = (s: string) =>
  s.replace(/&(?:#x([\da-f]{1,5})|#(\d{1,6})|(\w+));/gi, (all, hex, dec, name) => (hex ? String.fromCodePoint(parseInt(hex, 16) || 32) : dec ? String.fromCodePoint(Number(dec) || 32) : (ENTITIES[name] ?? all)));

/** Plain text without emails, phone numbers and the names of contact persons. */
export function scrub(input: unknown, names: string[] = []): string {
  let s = decode(String(input ?? "")).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "").replace(/<li\b[^>]*>/gi, "\n- ").replace(/<br\s*\/?>|<\/(?:p|div|h\d|ul|ol|tr)>/gi, "\n").replace(/<\/?[a-z][^<>]*>/gi, " ");
  s = decode(s).replace(/ /g, " ").replace(/mailto:/gi, "");
  s = s.replace(EMAIL, "[email removed]").replace(PHONE, "[phone removed]").replace(LABELLED_PHONE, "$1$2[phone removed]").replace(FOREIGN_PHONE, "[phone removed]");
  // Between the parts there may be an initial or a nickname: "Kirk A. Middleton", "William (Ted) Schaeffer".
  for (const name of names) s = s.replace(new RegExp(`(?<!\\p{L})${escape(name).replace(/ /g, "\\s+(?:\\p{Lu}\\.?\\s+|\\(\\p{L}+\\)\\s+)?")}(?!\\p{L})`, "giu"), "[name removed]");
  s = s.replace(TITLED, (hit) => (ORGANISATION.test(hit) ? hit : "[name removed]"));
  s = s.replace(INTRODUCED, (hit, intro: string, name: string) => (ORGANISATION.test(name) ? hit : `${intro}[name removed]`));
  s = s.replace(FOLLOWED, (hit) => (ORGANISATION.test(hit) ? hit : "[name removed]")).replace(REST_OF_NAME, "$1 ");
  if (/(?:agreements?|grants) specialist/i.test(s)) s = s.replace(NAME_LINE, (hit, dash = "") => (ORGANISATION.test(hit) ? hit : `${dash}[name removed]`));
  return s.replace(/[ \t\r\f\v]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Long texts are cut at the end of a sentence or word, and say so. */
export function cut(text: string, max = MAX_TEXT, mark = "\n[...]"): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max), end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("\n"));
  return `${head.slice(0, end > max / 2 ? end + 1 : head.lastIndexOf(" ")).trim()}${mark}`;
}

// ---------- People and firms ----------

const FIRM = /\b(inc|incorporated|llc|llp|lp|ltd|limited|lt[ée]e|corp|corporation|co|compan(?:y|ies)|gmbh|s\.?a\.?|sarl|s\.?r\.?l|bv|plc|pllc|pc|ulc|groupe?|services?|solutions?|systems?|technolog(?:y|ies)|enterprises?|industries|industrial|consult\w*|associates|partners|partnership|construction|contract(?:ors|ing)|engineering|university|college|institute|laborator\w+|labs?|hospital|medical|foundation|association|society|centre|center|international|global|canada|america|american|usa|holdings?|logistics|supply|supplies|products|energ\w+|electric|security|software|research|aviation|marine|equipment|motors?|foods?|hotel|marriott|hilton|design|media|communications?|networks?|manufacturing|trading|management|cooperative|authority|agency|council|board|joint venture|jv)\b|l\.l\.c|\d|&/i;
/** One-person businesses under a private name are left out. When in doubt, we leave the name out. */
export const isFirm = (name: string) => FIRM.test(name) && !/miscellaneous|redacted|undisclosed|not applicable|various|multiple/i.test(name) && name.length > 3;

// ---------- United States: categories ----------

/** The buyer's product and service code (PSC) in short plain words. Codes not listed fall back to their first two characters, then the first letter. */
const PSC: Row = {
  S1: "Utility services", S201: "Cleaning services (custodial and janitorial)", S202: "Fire protection services", S203: "Catering and food services", S205: "Waste collection services", S206: "Security guarding services", S207: "Pest control services",
  S208: "Landscaping and grounds maintenance services", S209: "Laundry services", S214: "Cleaning services (carpets)", S215: "Warehousing and storage services", S216: "Facilities operations support services", S218: "Snow clearance services", S222: "Waste treatment services", S: "Housekeeping services",
  DA: "IT services, business applications and application development", DA10: "IT services, business software as a service", DB: "IT services, computing", DC: "IT services, data centre", DD: "IT services, service delivery", DE: "IT services, end user support", DF: "IT services, IT management", DG: "IT services, networks and telecoms", DH: "IT services, platforms",
  DJ: "IT services, IT security and compliance", DK: "IT services, storage", D302: "IT services, systems development", D308: "IT services, programming", D310: "IT services, cyber security and backup", D: "IT services",
  "7A": "Software, business applications", "7B": "IT equipment, computing", "7C": "IT equipment, data centre", "7E": "IT equipment, end user devices", "7F": "IT management software", "7G": "IT equipment, networks", "7H": "Platform software", "7J": "IT security products", "7K": "IT equipment, storage",
  R408: "Programme management support services", R410: "Programme evaluation services", R418: "Legal services", R422: "Market research services", R425: "Engineering and technical support services", R426: "Communications services", R428: "Industrial hygiene services",
  R6: "Administrative support services", R608: "Translation and interpreting services", R7: "Management support services", R701: "Advertising services", R702: "Data collection services", R703: "Accounting services", R704: "Auditing services", R708: "Public relations services", R: "Professional support services",
  T006: "Film and video production services", T: "Photography, mapping, printing and publication services",
  A: "Research and development", B: "Special studies and analysis", C1: "Architectural and engineering services, buildings", C: "Architectural and engineering services", E: "Purchase of buildings", F: "Environmental and natural resources services", G: "Social services", H: "Quality control, testing and inspection services",
  J: "Maintenance and repair of equipment", K: "Modification of equipment", L: "Technical representative services", M: "Operation of government facilities", N: "Installation of equipment", P: "Salvage and demolition services", Q: "Medical services", U: "Training and education services", V: "Transport, travel and relocation services",
  W: "Rental of equipment", X: "Rental of buildings and space", Y: "Construction of buildings and structures", Z1: "Building maintenance", Z2: "Construction, repair and alteration of buildings", Z: "Maintenance, repair and alteration of buildings",
  "10": "Weapons", "12": "Fire control equipment", "13": "Ammunition and explosives", "14": "Guided missiles", "15": "Aircraft and airframe components", "16": "Aircraft components and accessories", "17": "Aircraft ground handling equipment", "18": "Space vehicles", "19": "Ships and boats", "20": "Ship and marine equipment",
  "22": "Railway equipment", "23": "Vehicles and trailers", "24": "Tractors", "25": "Vehicle components", "26": "Tyres and tubes", "28": "Engines and turbines", "29": "Engine accessories", "30": "Mechanical power transmission equipment", "31": "Bearings", "32": "Woodworking machinery", "34": "Metalworking machinery",
  "35": "Service and trade equipment", "36": "Special industry machinery", "37": "Agricultural machinery", "38": "Earthmoving and road machinery", "39": "Materials handling equipment", "40": "Rope, cable and chain", "41": "Refrigeration and air conditioning equipment", "42": "Fire fighting, rescue and safety equipment",
  "43": "Pumps and compressors", "44": "Furnaces and boilers", "45": "Plumbing and heating equipment", "46": "Water purification equipment", "47": "Pipes, hoses and fittings", "48": "Valves", "49": "Workshop equipment", "51": "Hand tools", "52": "Measuring tools", "53": "Screws, fasteners and abrasives",
  "54": "Prefabricated structures and scaffolding", "55": "Lumber and wood panels", "56": "Building materials", "58": "Communication and detection equipment", "59": "Electrical and electronic components", "60": "Fibre optic components", "61": "Electric power equipment", "62": "Lighting", "63": "Alarm and signal systems",
  "65": "Medical and dental equipment and supplies", "66": "Instruments and laboratory equipment", "67": "Photographic equipment", "68": "Chemicals", "69": "Instructional aids and devices", "70": "IT equipment", "71": "Furniture", "72": "Furnishings and appliances", "73": "Kitchen equipment", "74": "Office machines", "75": "Office supplies",
  "76": "Books, maps and publications", "77": "Musical instruments and home audio", "78": "Sports and recreation equipment", "79": "Janitorial equipment and supplies", "80": "Brushes, paints and adhesives", "81": "Containers and packaging", "83": "Textiles and leather", "84": "Clothing and protective equipment", "85": "Toiletries",
  "87": "Agricultural supplies", "88": "Live animals", "89": "Food", "91": "Fuels and lubricants", "93": "Non-metallic fabricated materials", "94": "Non-metallic raw materials", "95": "Metal bars, sheets and shapes", "96": "Ores and minerals", "99": "Miscellaneous goods",
};
export const pscName = (code: string) => PSC[code] ?? PSC[code.slice(0, 2)] ?? (/^[A-Z]/.test(code) ? PSC[code[0]!] : undefined) ?? "";

/**
 * US and Canadian codes are not CPV codes. Only three groups mean the same in both lists, so only these are translated.
 * Everything else is found through the English category name in `titleEn`.
 */
const SAME_AS_CPV: Record<string, string> = { S201: "90910000", S208: "77300000", S218: "90620000" };
export const cpvForPsc = (code: string): string[] => (SAME_AS_CPV[code] ? [SAME_AS_CPV[code]] : []);

const SMALL = /^(of|the|and|for|to|in|a|an|on|at|by|or|with)$/i;
const KEEP_UPPER = /^(\([A-Z]{2,6}\)|AFB|JBSA|IT|US|USA|VA|HVAC|UPS|NASA|USDA|FBI|DLA|II|III|IV|NSN|RFQ|RFP|IDIQ|BPA|UAS|USCG|USACE|GIS|LAN|WAN|LED|FY\d*|[A-Z]*\d[\dA-Z/-]*)$/;
/** "GROUNDS MAINTENANCE SERVICES" is hard to read; texts with small letters stay as they are. */
export const readable = (s: string) =>
  /\p{Ll}/u.test(s.replace(/\[\w+ removed\]/g, "")) ? s : s.split(" ").map((w, i) => (KEEP_UPPER.test(w) ? w : i && SMALL.test(w) ? w.toLowerCase() : w.toLowerCase().replace(/(^|[-/(,])\p{L}/gu, (c) => c.toUpperCase()))).join(" ");

// ---------- United States: notices ----------

/** "COMMERCE, DEPARTMENT OF" and "DEPT OF DEFENSE" as people say them. */
const agency = (s: string) => readable(s.replace(/^(.+), (DEPARTMENT|DEPT) OF( THE)?$/i, "DEPARTMENT OF$3 $1").replace(/\bDEPT OF\b/gi, "DEPARTMENT OF"));
/** The buyer has already chosen the company and only says so in public. */
const ONE_SUPPLIER = /sole[- ]source[^.]{0,60}\bto\b|(?:intends?|intent) to (?:award|negotiate|issue)[^.]{0,120}(?:sole[- ]source|only one)|notice of intent to sole/i;

const CALLS = new Set(["Solicitation", "Combined Synopsis/Solicitation"]);
/** Automatic orders for single spare parts. They have no real description and would fill the whole file. */
const SPARE_PART = /proposed procurement for NSN|automated IDC|\|{4,}/i;
const CANCELLED = /\bcancell?ed\b|\bcancellation\b/i;

export function parseUsTender(r: Row, earliest: string): Tender | null {
  const deadline = isoDay(r.ResponseDeadLine), id = r.NoticeId ?? "", psc = (r.ClassificationCode ?? "").trim(), raw = r.Description ?? "";
  if (!id || r.Active !== "Yes" || !CALLS.has(r.Type ?? "") || deadline < earliest || SPARE_PART.test(raw) || ONE_SUPPLIER.test(raw) || CANCELLED.test(`${r.Title} ${raw.slice(0, 300)}`)) return null;
  const names = personNames([r.PrimaryContactFullname ?? "", r.SecondaryContactFullname ?? ""]);
  const title = readable(scrub((r.Title ?? "").replace(/^[A-Z0-9]{1,4}--/, ""), names));
  const description = cut(scrub(raw, names));
  const category = pscName(psc);
  if (description.length < 200 || title.length < 5 || !category) return null;
  const setAside = scrub(r.SetASide);
  const place = [r.PopCity, r.PopState, r.PopCountry].map((s) => scrub(s)).filter(Boolean).join(", ");
  return {
    id: `us-${id}`,
    title,
    titleEn: `United States – ${category} – ${title}`, // same pattern as TED: country, category, title. Search uses the middle part.
    buyer: uniq([r["Department/Ind.Agency"], r["Sub-Tier"], r.Office].map((s) => agency(scrub(s, names)))).slice(0, 2).join(", ") || "Unknown buyer",
    buyerCity: readable(scrub(r.City)) || null,
    publishedAt: isoDay(r.PostedDate),
    deadline,
    cpv: cpvForPsc(psc),
    descriptions: [description, ...(place ? [`Place of performance: ${place}`] : [])],
    selectionCriteria: setAside && !/^no(ne)? set/i.test(setAside) ? [`Set-aside: ${setAside}`] : [],
    awardCriteria: [],
    estimatedValueEur: null,
    durationMonths: null,
    url: /^https:\/\/sam\.gov\//.test(r.Link ?? "") ? r.Link! : `https://sam.gov/opp/${id}/view`,
  };
}

/** One result of USAspending's award search. */
export function parseUsAward(r: Record<string, any>): Award | null {
  const name = scrub(r["Recipient Name"]), description = scrub(r.Description), key = r.generated_internal_id;
  if (!key || !isFirm(name) || /removed\]/.test(name) || description.length < 12 || !description.includes(" ")) return null;
  return {
    id: `us-${key}`,
    title: cut(readable(description), 220, " ..."),
    buyer: uniq([scrub(r["Awarding Agency"]), scrub(r["Awarding Sub Agency"])]).join(", ") || "Unknown buyer",
    publishedAt: isoDay(r["Base Obligation Date"]),
    cpv: cpvForPsc(String(r.PSC?.code ?? "")),
    winners: [{ name, size: "unknown", city: readable(scrub(r["Recipient Location"]?.city_name)) || null }],
    bidCounts: [],
    url: `https://www.usaspending.gov/award/${encodeURIComponent(key)}`,
  };
}

// ---------- United States: grants ----------

/** Official applicant types: 22 and 23 are companies, 99 is open to all. */
const COMPANY_TYPES = new Set(["22", "23", "99"]);
/** Some entries tick every box and then name only universities, states or public bodies in the text. */
const NAMES_COMPANIES = /for[- ]profit org|small business|businesses|compan(?:y|ies)|commercial|industr(?:y|ial)|any type of entity|SBIR|STTR/i;
const NOT_FOR_COMPANIES = /(?:\bonly|limited to|restricted to)\b[^.]{0,80}(?:universit|institutions? of higher|states?\b|tribal|tribes|nonprofit|non-profit|governments?|current (?:grantees|recipients|awardees))|for-profit[^.]{0,60}(?:not eligible|ineligible)/i;

export function parseUsGrant(d: Record<string, any>, earliest: string): NationalGrant | null {
  const s = d?.synopsis;
  const types: { id: string; description: string }[] = s?.applicantTypes ?? [];
  if (!s || !types.some((t) => COMPANY_TYPES.has(t.id))) return null;
  const names = personNames([s.agencyContactName ?? ""]);
  const clean = (x: unknown) => cut(scrub(x, names), 3500);
  const description = clean(s.synopsisDesc), more = clean(s.applicantEligibilityDesc), title = scrub(d.opportunityTitle, names), deadline = isoDay(s.responseDateStr);
  if (description.length < 200 || (deadline && deadline < earliest) || CANCELLED.test(title)) return null;
  if (NOT_FOR_COMPANIES.test(`${more} ${title}`) && !NAMES_COMPANIES.test(more)) return null;
  // Open programmes carry a date decades away because the form needs one.
  const noRealEnd = deadline > `${Number(earliest.slice(0, 4)) + 4}`;
  const instruments: string[] = (s.fundingInstruments ?? []).map((i: { id: string }) => i.id);
  const categories: string[] = (s.fundingActivityCategories ?? []).map((c: { description: string }) => c.description);
  return {
    id: `us-gg-${d.id}`,
    title,
    funder: scrub(s.agencyDetails?.agencyName || s.agencyName || d.agencyDetails?.agencyName) || "U.S. Government",
    level: "national",
    regions: [],
    fundingTypes: instruments.some((i) => i === "G" || i === "CA") ? ["grant"] : ["other"],
    summary: cut(description.split("\n").find((p) => p.length > 80) ?? description, 400, " ..."),
    description,
    requirements: [`Eligible applicants: ${types.map((t) => t.description).join("; ")}.`, more].filter(Boolean).join("\n"),
    deadline: noRealEnd ? null : deadline || null,
    deadlineNote: cut([noRealEnd ? `Closing date on Grants.gov: ${deadline}` : "", scrub(s.responseDateDesc, names)].filter(Boolean).join("\n"), 500),
    keywords: uniq(categories.filter((c) => !/^Other/.test(c))),
    applyBeforeStart: false,
    url: `https://www.grants.gov/search-results-detail/${d.id}`,
    source: "Grants.gov, U.S. Government, public domain",
  };
}

// ---------- Canada ----------

const KINDS: Row = { "*CNST": "Construction", "*GD": "Goods", "*SRV": "Services", "*SRVTGD": "Services related to goods" };
/** Column names hold English and French in one, so we look them up by their start. */
const column = (r: Row) => {
  const keys = Object.keys(r);
  return (start: string) => (r[keys.find((k) => k.startsWith(start)) ?? ""] ?? "").trim();
};
/** "*Chairs\n*Desks" -> ["Chairs", "Desks"] */
const starred = (s: string) => uniq(s.split("\n").map((x) => x.replace(/^\*/, "")));

function canadaCategory(get: (s: string) => string): string {
  const names = starred(get("unspscDescription")).concat(starred(get("gsinDescription"))).slice(0, 4);
  const kinds = uniq(get("procurementCategory").split("\n").map((c) => KINDS[c.trim()] ?? ""));
  // " – " separates the parts of the title, so it must not be inside the category.
  return scrub([...(kinds.includes("Construction") || !names.length ? kinds : []), ...names].join(", ")).replace(/\s[–-]\s/g, ", ") || "Other";
}

/** The notice's own page on CanadaBuys. We are not sure of the page address for ids of older systems, so these get their own link or a search link. */
function canadaUrl(kind: "tender-notice" | "award-notice", id: string, notice: string, number: string): string {
  const page = kind === "award-notice" ? id.replaceAll("/", "") : id; // E0225-150875/001/PWB has the page e0225-150875001pwb
  if (kind === "award-notice" ? /^[a-z\d-]+$/i.test(page) : /^(cb|mx|ws)[\w-]+$/i.test(id)) return `https://canadabuys.canada.ca/en/tender-opportunities/${kind}/${page.toLowerCase()}`;
  return /^https:\/\/\S+$/.test(notice) ? notice : `https://canadabuys.canada.ca/en/tender-opportunities?words=${encodeURIComponent(number || id)}`;
}

const NOT_A_CALL = /information|advance contract award|directed contract|letter of interest/i;

export function parseCanadaTender(r: Row, earliest: string): Tender | null {
  const get = column(r);
  const id = get("referenceNumber"), deadline = isoDay(get("tenderClosingDate"));
  if (!id || deadline < earliest || get("tenderStatus") !== "Open" || NOT_A_CALL.test(get("noticeType")) || /^(advance|non-comp)/i.test(get("procurementMethod"))) return null;
  const names = personNames([get("contactInfoName")]);
  const title = scrub(get("title-titre-eng") || get("title-titre-fra"), names);
  const description = cut(scrub(get("tenderDescription-descriptionAppelOffres-eng") || get("tenderDescription-descriptionAppelOffres-fra"), names));
  if (title.length < 5 || description.length < 200 || CANCELLED.test(title) || /^(RFI|request for information)\b/i.test(title) || /no longer accepting|this is not a bid solicitation/i.test(description)) return null;
  const starts = Date.parse(isoDay(get("expectedContractStartDate"))), ends = Date.parse(isoDay(get("expectedContractEndDate")));
  const months = Math.round((ends - starts) / (30.4 * 86_400_000));
  const method = scrub(get("selectionCriteria-criteresSelection-eng"));
  return {
    id: `ca-${id.replace(/[^\w-]+/g, "-")}`,
    title,
    titleEn: `Canada – ${canadaCategory(get)} – ${title}`,
    buyer: scrub(get("contractingEntityName")) || "Unknown buyer",
    buyerCity: scrub(get("contractingEntityAddressCity")) || null,
    publishedAt: isoDay(get("publicationDate")),
    deadline,
    cpv: [],
    descriptions: [description],
    // "Selective tendering" is only open to suppliers that are already on the named list or supply arrangement.
    selectionCriteria: /selective/i.test(get("procurementMethod")) ? [`Procurement method: ${get("procurementMethod-methodeApprovisionnement-eng")}`] : [],
    awardCriteria: method && !/^not applicable/i.test(method) ? [method] : [],
    estimatedValueEur: null,
    durationMonths: months >= 1 && months <= 240 ? months : null,
    url: canadaUrl("tender-notice", id, get("noticeURL"), get("solicitationNumber")),
  };
}

export function parseCanadaAward(r: Row): Award | null {
  const get = column(r);
  const id = get("referenceNumber"), names = personNames([get("contactInfoName")]);
  const name = scrub(get("supplierLegalName")), title = scrub(get("title-titre-eng") || get("title-titre-fra"), names);
  if (!id || get("awardStatus") === "Cancelled" || !isFirm(name) || /removed\]/.test(name) || title.length < 5) return null;
  return {
    id: `ca-${id.replace(/[^\w-]+/g, "-")}`,
    title,
    buyer: scrub(get("contractingEntityName")) || "Unknown buyer",
    publishedAt: isoDay(get("publicationDate")),
    cpv: [],
    winners: [{ name, size: "unknown", city: scrub(get("supplierAddressCity")) || null }],
    bidCounts: [],
    url: canadaUrl("award-notice", id, "", get("solicitationNumber")),
  };
}

// ---------- Choosing what to keep ----------

const sameKey = (x: { title: string; buyer: string }) => `${x.title}|${x.buyer}`.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, "");

/** Each contract once. Pass the newest first. */
export function onceEach<T extends { id: string; title: string; buyer: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((x) => !seen.has(x.id) && !seen.has(sameKey(x)) && !!seen.add(x.id).add(sameKey(x)));
}

/** Takes one item from each group in turn, so that no sector fills the whole list. */
export function spread<T>(items: T[], group: (item: T) => string, max: number): T[] {
  const groups = new Map<string, T[]>();
  for (const x of items) {
    const key = group(x), list = groups.get(key);
    if (list) list.push(x);
    else groups.set(key, [x]);
  }
  const lists = [...groups.values()], longest = Math.max(0, ...lists.map((l) => l.length));
  return Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l.slice(i, i + 1))).flat().slice(0, max);
}

const LEFTOVER = new RegExp(`${EMAIL.source}|${PHONE.source}`, "iu");
/** Stops a download when an email address or phone number is still in a text. */
export function assertNoContacts(items: { id: string; url: string }[]): void {
  for (const { id, url: _, ...rest } of items) {
    const texts = Object.values(rest).flat().map((v) => (typeof v === "string" ? v : Object.values(v ?? {}).join("\n")));
    const hit = texts.join("\n\n\n\n").match(LEFTOVER);
    if (hit) throw new Error(`Contact details left in ${id}: ${hit[0]}`);
  }
}
