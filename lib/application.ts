// Checks the texts of an application before a company sends it. Plain code, no Claude call:
// it finds what nobody should send unseen, such as a number the company never gave us or a gap still open.

export interface ApplicationField { label: string; text: string; maxCharacters?: number }
export interface FieldCheck {
  label: string;
  characters: number;
  problems: string[]; // fix before sending
}

const GAP = /\[[^\]\n]{0,120}\]|\b(?:TODO|TBD|XXX+)\b|_{3,}|\.{4,}|\blorem ipsum\b/gi;
const PROMISE = /\b(?:guarantee[ds]?|100 ?%|always|garantier(?:t|en)|stets|jederzeit)\b/gi;
const CERTIFICATE = /\b(?:ISO(?:\/IEC)?\s?\d{4,5}(?:-\d+)?|TISAX|BSI C5|SOC ?2|IT-Grundschutz|EN\s?\d{4,5})\b/gi;
const NUMBER = /\d+(?:[.,   ]\d{3})+(?:,\d+|\.\d{1,2})?|\d+(?:[.,]\d+)?/g;

/** "250.000", "250,000" and "250 000" are the same number, and so are "2,5" and "2.5". */
function key(raw: string): string {
  const s = raw.replace(/[   ]/g, "");
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(s)) return s.replace(/[.,]/g, "");
  const cents = s.match(/^(\d{1,3}(?:[.,]\d{3})+)[.,](\d{1,2})$/);
  const plain = cents ? `${cents[1]!.replace(/[.,]/g, "")}.${cents[2]}` : s.replace(",", ".");
  return plain.includes(".") ? String(Number(plain)) : plain.replace(/^0+(?=\d)/, "");
}
const numbersIn = (text: string) => [...text.matchAll(NUMBER)].map((m) => ({ raw: m[0], key: key(m[0]) }));
const squash = (text: string) => text.toLowerCase().replace(/\/iec/g, "").replace(/[\s/]/g, "");
const unique = (list: string[]) => [...new Set(list)];

/**
 * `facts` is what the company confirmed. `notice` is the official text: a number from there may be repeated,
 * but it proves nothing about the company, so the two are told apart.
 */
export function checkApplication(fields: ApplicationField[], facts: string, notice = ""): FieldCheck[] {
  const known = new Set(numbersIn(facts).map((n) => n.key)), asked = new Set(numbersIn(notice).map((n) => n.key));
  const factText = squash(facts);
  return fields.map(({ label, text, maxCharacters }) => {
    const problems: string[] = [];
    const characters = [...text].length;
    if (!text.trim()) problems.push("Empty.");
    if (maxCharacters && characters > maxCharacters) problems.push(`Too long: ${characters} of ${maxCharacters} characters.`);
    const gaps = unique([...text.matchAll(GAP)].map((m) => m[0]));
    if (gaps.length) problems.push(`Still open: ${gaps.join(", ")}`);
    const certificates = unique([...text.matchAll(CERTIFICATE)].map((m) => m[0]));
    for (const c of certificates) if (!factText.includes(squash(c))) problems.push(`Certificate not confirmed by the company: ${c}`);
    const rest = text.replace(CERTIFICATE, " ").replace(GAP, " ");
    for (const raw of unique(numbersIn(rest).filter((n) => !known.has(n.key)).map((n) => n.raw)))
      problems.push(asked.has(key(raw)) ? `"${raw}" is what the notice asks for. Does the company really have it?` : `Number not confirmed by the company: ${raw}`);
    const promises = unique([...text.matchAll(PROMISE)].map((m) => m[0]));
    if (promises.length) problems.push(`Strong promise, please check: ${promises.join(", ")}`);
    return { label, characters, problems };
  });
}
