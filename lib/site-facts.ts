// Hard facts read from a company's website text by plain code: no AI, so they are fast, free and repeatable.
// The Impressum must state the seat, legal form and register entry (§ 5 DDG), so those are looked for there first.
// These are hints: the profile step shows them to Claude next to the text, and fills a gap only where code is sure.
import { stateOf } from "./places";

export interface SiteFacts {
  postcode: string | null;
  town: string | null;
  /** German state of the seat, from the postcode (or the register court). */
  state: string | null;
  registerCourt: string | null;
  registerNumber: string | null;
  legalForm: string | null;
  foundedYear: number | null;
  employees: number | null;
  /** Certificates named on the site, each with the sentence around it so Claude can judge whether the company holds it. */
  certifications: { name: string; context: string }[];
  /** Sentences that mention public funding, e.g. "Gefördert durch das BMBF". */
  funding: string[];
  /** The words about the company's own liability insurance in its Impressum. Never an amount we worked out. */
  insurance: string | null;
}

/** Christoph's fixed list (#23), most specific first, so "GmbH & Co. KG" is not read as "GmbH". */
const LEGAL_FORMS: [string, RegExp][] = [
  ["GmbH & Co. KG", /gmbh\s*(?:&|und)\s*co\.?\s*kg/i],
  ["UG (haftungsbeschränkt)", /\bUG\s*\(haftungsbeschr(?:ä|ae)nkt\)|\bUG\b/],
  ["gGmbH", /\bgGmbH\b|gemeinn(?:ü|ue)tzige\s+GmbH/i],
  ["GmbH", /\bGmbH\b|Gesellschaft mit beschr(?:ä|ae)nkter Haftung/i],
  ["SE", /\b(?:SE|Societas Europaea)\b/],
  ["AG", /\bAG\b|Aktiengesellschaft/],
  ["OHG", /\bOHG\b/],
  ["KG", /\bKG\b/],
  ["GbR", /\bGbR\b/],
  ["e.K.", /\be\.\s?K(?:fm|fr)?\./],
  ["eG", /\beG\b/],
  ["e.V.", /\be\.\s?V\./],
];

const CERTS: [string, RegExp][] = [
  ["ISO 9001", /ISO\s?9001/i], ["ISO 14001", /ISO\s?14001/i], ["ISO 45001", /ISO\s?45001/i], ["ISO 50001", /ISO\s?50001/i],
  ["ISO/IEC 27001", /ISO(?:\/IEC)?\s?27001/i], ["ISO/IEC 20000-1", /ISO(?:\/IEC)?\s?20000/i], ["ISO 22301", /ISO\s?22301/i],
  ["TISAX", /\bTISAX\b/], ["BSI C5", /\bBSI[\s-]?C5\b|\bC5[\s-]Testat/i], ["BSI IT-Grundschutz", /IT-Grundschutz/i],
  ["ISAE 3402", /ISAE\s?3402/i], ["SOC 2", /\bSOC\s?2\b/], ["DIN EN 1090", /EN\s?1090/i], ["Meisterbetrieb", /Meisterbetrieb/i],
];

const FUNDING = /gef(?:ö|oe)rdert (?:durch|vo[mn])|funded by|co-funded|kofinanziert|F(?:ö|oe)rderkennzeichen|grant agreement|\b(?:BMBF|BMWK|BMWE|BMFTR|EFRE|ERDF|EXIST|ZIM|Horizon (?:2020|Europe)|EIC Accelerator)\b/i;

/** The Impressum part of the reader's output ("## https://…/impressum"), or "" when it has none. */
function impressumOf(text: string): string {
  const parts = text.split(/^## (?=https?:\/\/)/m);
  return parts.find((p) => /^\S*(?:impressum|imprint|legal-notice)/i.test(p)) ?? "";
}

const sentences = (text: string) => text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.replace(/\s+/g, " ").trim()).filter((s) => s.length > 8 && s.length < 400);

/** "45886 Gelsenkirchen", but not register or tax numbers such as "HRB 12345 Amtsgericht". */
function seat(text: string): { postcode: string; town: string } | null {
  const re = /(?<![\d\p{L}])(?<!HR[AB]\s?)(?<!Nr\.?\s?)(?:D-)?(\d{5})\s+([A-ZÄÖÜ][\p{L}]+(?:[ -](?:a\.|an der|am|im|in der|bei|b\.|i\.|ob der|vor der|\(?[A-ZÄÖÜ][\p{L}.]*\)?)){0,3})/gu;
  for (const m of text.matchAll(re)) {
    // A five-digit standard number is not a postcode: "ISO 27001 Managementsystem" would otherwise win over the seat.
    if (/(?:ISO(?:\/IEC)?|DIN(?: EN)?|EN)\s?$/.test(text.slice(Math.max(0, m.index - 12), m.index))) continue;
    const town = m[2]!.replace(/\s+(?:Tel|Telefon|Fon|Phone|Fax|E-Mail|Email|Deutschland|Germany|Geschäftsführ\p{L}*|Vertreten|Registergericht|Amtsgericht|USt\p{L}*)\b.*$/u, "").trim();
    if (/^(?:Amtsgericht|Registergericht|Euro|EUR|Mitarbeiter)/.test(town)) continue;
    if (stateOf({ postcode: m[1] })) return { postcode: m[1]!, town };
  }
  return null;
}

export function siteFacts(text: string, today = new Date()): SiteFacts {
  const imprint = impressumOf(text);
  // Footers often repeat the Impressum, so the whole text is the fallback.
  const legal = imprint || text;
  const place = seat(legal) ?? (imprint ? seat(text) : null);

  const court = legal.match(/(?:Amtsgericht|Registergericht|Register court|Registry court|Local court)\s*:?\s*(?:Amtsgericht\s+)?([A-ZÄÖÜ][\p{L}-]+(?:\s(?:am Main|an der \p{L}+|\(\p{L}+\)|i\.\s?\p{L}+))?)/u)?.[1] ?? null;
  const number = legal.match(/\b(HR[AB])\s*(?:Nr\.?|No\.?|-)?\s*(\d{1,6}(?:\s?[A-Z]{1,2}\b)?)/)?.slice(1, 3).join(" ") ?? null;

  // The legal form that comes first in the Impressum belongs to the company named at its top.
  const forms = LEGAL_FORMS.flatMap(([name, re]) => { const at = legal.search(re); return at < 0 ? [] : [{ name, at }]; });
  const legalForm = forms.sort((a, b) => a.at - b.at || 0)[0]?.name ?? null;

  const year = today.getFullYear();
  const years = (re: RegExp) => [...text.matchAll(re)].map((m) => Number(m[1])).filter((y) => y <= year);
  // "gegründet 2007", "im Jahr 2007 das Unternehmen gegründet", "founded in 2007". "Seit 2010 entwickeln wir …" is often
  // something else that started then, so "seit" and "since" count only when nothing says "founded".
  const sure = [
    ...years(/(?:gegr(?:ü|ue)ndet|Gr(?:ü|ue)ndung(?:sjahr)?|founded|established|est\.)\s*:?\s*(?:im Jahr(?:e)?|in)?\s*((?:18|19|20)\d{2})\b/gi),
    ...years(/\b((?:18|19|20)\d{2})\b[^.\n\d]{0,50}?(?:gegr(?:ü|ue)ndet|founded)/gi),
  ];
  const founded = sure.length ? sure : years(/\b(?:seit|since)\s+(?:dem Jahr\s+)?((?:18|19|20)\d{2})\b/gi);
  const staff = [...text.matchAll(/(\d{1,3}(?:[.,]\d{3})?)\s*\+?\s*(?:engagierte |qualifizierte |erfahrene |feste |motivierte )?(?:Mitarbeiter(?:innen|\*innen|:innen)?|Mitarbeitende[n]?|Beschäftigte[n]?|Angestellte[n]?|employees)\b/gi)]
    .map((m) => Number(m[1]!.replace(/[.,]/g, ""))).filter((n) => n > 0 && n < 500_000);

  const all = sentences(text);
  // The context shown to Claude decides whether the company holds the certificate, so prefer a sentence that
  // says someone is certified over an earlier mention that may be a partner's certificate or advice to clients.
  const holds = /zertifiziert|certified|akkreditiert|accredited/i;
  const certifications = CERTS.flatMap(([name, re]) => { const hits = all.filter((x) => re.test(x)); const s = hits.find((x) => holds.test(x)) ?? hits[0]; return s ? [{ name, context: s.slice(0, 220) }] : []; });
  const funding = [...new Set(all.filter((s) => FUNDING.test(s)).map((s) => s.slice(0, 220)))].slice(0, 5);

  // "Angaben zur Berufshaftpflichtversicherung" is a heading, so the lines after it say with whom and where. Only the Impressum counts: elsewhere it may be a product.
  const insurance = imprint.match(/(?:Berufs|Betriebs|Vermögensschaden)-?\s?haftpflicht[\s\S]{0,260}/i)?.[0].split(/\n(?=#|(?:Streit|EU-Streit|Haftung|Verantwortlich|Datenschutz|Copyright|Urheber|Stand))/)[0]!
    .replace(/[#*_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 220) ?? null;

  return {
    postcode: place?.postcode ?? null,
    town: place?.town ?? null,
    state: stateOf({ postcode: place?.postcode, city: place?.town, registerCity: court }),
    registerCourt: court,
    registerNumber: number,
    legalForm,
    foundedYear: founded.length ? Math.min(...founded) : null,
    employees: new Set(staff).size === 1 ? staff[0]! : null, // two different numbers may mean clients or a group, so the user is asked
    certifications,
    funding,
    insurance,
  };
}

/** The facts as short lines for Claude to read next to the website text. Empty when code found nothing. */
export function factLines(f: SiteFacts): string[] {
  return [
    f.postcode && `Seat: ${f.postcode} ${f.town ?? ""}${f.state ? ` (${f.state})` : ""}`.trim(),
    f.legalForm && `Legal form: ${f.legalForm}`,
    (f.registerNumber || f.registerCourt) && `Register entry: ${[f.registerNumber, f.registerCourt && `register court ${f.registerCourt}`].filter(Boolean).join(", ")}`,
    f.foundedYear && `Founded: ${f.foundedYear}`,
    f.employees && `Headcount stated on the site: ${f.employees}`,
    ...f.certifications.map((c) => `Certificate named: ${c.name}. Context: "${c.context}"`),
    f.insurance && `Liability insurance in the Impressum: "${f.insurance}"`,
    ...f.funding.map((s) => `Public funding mentioned: "${s}"`),
  ].filter((x): x is string => !!x);
}
