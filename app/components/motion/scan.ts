// Pure helpers for the scanner view: turn the real page excerpts into chunks the lamp can pass over.
// Nothing here invents text: every chunk is a slice of what the reader returned.
import type { PreviewPage } from "@/lib/preview";

export type Mark = "fact" | number; // "fact" = looks like a fact (decoration); a number = the profile slot whose exact value was found here
export interface Part { text: string; mark?: Mark }
export interface ScanPage { url: string; title: string; chunks: Part[][] }
interface Range { start: number; end: number; mark: Mark }

/** Trust boundary: keep only well-formed pages with an http(s) address. */
export function validPages(data: unknown): PreviewPage[] | null {
  const pages = (data as { pages?: unknown } | null)?.pages;
  if (!Array.isArray(pages)) return null;
  const ok = pages.filter((p): p is PreviewPage => !!p && typeof p.url === "string" && /^https?:\/\//.test(p.url)
    && typeof p.title === "string" && typeof p.excerpt === "string" && typeof p.chars === "number");
  return ok.length ? ok : null;
}

// Phrases that look like facts. Decoration only, driven by the real text; the profile comes from the model.
const FACTS = [
  /\b(?:ISO\s?\d{4,5}(?:[-:]\d+)?|DIN\s?EN\s?[\d-]+|EN\s?1090|TÜV|BSI)\b/g,
  /(?:[A-ZÄÖÜ][\w&.-]*\s){0,3}\b(?:GmbH(?: & Co\. KG)?|AG|UG|KG|e\.K\.|SE|Ltd\.?|Inc\.?)(?![\w-])/g,
  /\b\d{5}\s[A-ZÄÖÜ][\wäöüß-]+/g,
  /\b(?:seit|since|founded(?: in)?|gegründet(?: im?)?)\s(?:über\s|more than\s|over\s)?\d{2,4}(?:\s(?:Jahren|years))?\b/gi,
  /\b\d[\d.,]*\+?\s(?:employees|Mitarbeite\w*|people|staff|years|Jahre[n]?)\b/gi,
];

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Some sites scramble the letters of their Impressum in the HTML (a cheap anti-bot trick) and re-order them
 * with CSS, so a sighted visitor reads it fine but the extracted plain text is nonsense. We detect that by the
 * mid-word capitals it leaves behind ("lmWhlie", "oeicauhBsserls") and skip the page rather than show gibberish.
 */
export function looksScrambled(words: string[]): boolean {
  const long = words.filter((w) => w.replace(/[^A-Za-zÄÖÜäöüß]/g, "").length >= 4);
  if (long.length < 5) return false;
  const midCap = long.filter((w) => /[a-zäöüß].*[A-ZÄÖÜ]/.test(w)).length;
  return midCap / long.length >= 0.4;
}

// ponytail: the reader output still carries a few markdown and header leftovers; trimmed here for display. Real fix: lib/preview.ts clean().
const tidy = (s: string) => s.replace(/!?\[([^\]]*)\]\(\s*/g, "$1 ").replace(/^\s*Final URL:\s*/i, "").replace(/\bhttps?\b:?\/*\S*/g, " ").replace(/\s+/g, " ").trim();

/** Words page `b` repeats from the start of page `a` (the site menu), allowing a few different leading words. */
function sharedPrefix(a: string[], b: string[]): number {
  let cut = 0;
  for (let sa = 0; sa <= 3; sa++) for (let sb = 0; sb <= 3; sb++) {
    let n = 0;
    while (sa + n < a.length && sb + n < b.length && a[sa + n] === b[sb + n]) n++;
    if (n >= 8 && sb + n > cut) cut = sb + n;
  }
  return cut;
}

function overlaps(ranges: Range[], start: number, end: number) {
  return ranges.some((r) => r.start < end && start < r.end);
}

function chunk(text: string, ranges: Range[], size: number): Part[][] {
  const out: Part[][] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(text.length, start + size);
    for (;;) { // cut after a space, never inside a marked phrase
      if (end < text.length) { const sp = text.indexOf(" ", end); end = sp < 0 ? text.length : sp + 1; }
      const inside = ranges.find((r) => r.start < end && r.end > end);
      if (!inside) break;
      end = inside.end;
    }
    const parts: Part[] = [];
    let i = start;
    for (const r of ranges) {
      if (r.end <= start || r.start >= end) continue;
      if (r.start > i) parts.push({ text: text.slice(i, r.start) });
      parts.push({ text: text.slice(r.start, r.end), mark: r.mark });
      i = r.end;
    }
    if (i < end) parts.push({ text: text.slice(i, end) });
    out.push(parts);
    start = end;
  }
  return out;
}

/**
 * Pages become chunks of about `size` characters. `slots[n]` are the exact values of profile slot n;
 * each slot is marked at its first case- and whitespace-normalised match, and nowhere if not found.
 */
export function planScan(pages: PreviewPage[], slots: string[][] = [], size = 70): ScanPage[] {
  const seen: string[][] = [];
  const found = new Set<number>();
  const out: ScanPage[] = [];
  for (const p of pages) {
    const full = tidy(p.excerpt);
    let words = full.split(" ").filter(Boolean);
    const cut = Math.max(0, ...seen.map((s) => sharedPrefix(s, words)));
    seen.push(words);
    words = words.slice(cut);
    if (!words.length) continue; // the same text as a page above: nothing new to show
    if (looksScrambled(words)) continue; // the site obfuscates this page (e.g. a scrambled Impressum): skip, do not show nonsense
    const text = words.join(" ");
    const lower = text.toLowerCase();
    const ranges: Range[] = [];
    if (lower.length === text.length) { // ponytail: rare Unicode whose lower case changes length is skipped, so indices stay true
      slots.forEach((values, n) => {
        if (found.has(n)) return;
        for (const v of values.map(norm).filter((v) => v.length >= 3)) {
          const at = lower.indexOf(v);
          if (at >= 0 && !overlaps(ranges, at, at + v.length)) { ranges.push({ start: at, end: at + v.length, mark: n }); found.add(n); return; }
        }
      });
    }
    for (const re of FACTS) for (const m of text.matchAll(re)) {
      const start = m.index, end = start + m[0].trimEnd().length;
      if (end > start && !overlaps(ranges, start, end)) ranges.push({ start, end, mark: "fact" });
    }
    ranges.sort((a, b) => a.start - b.start);
    const title = tidy(p.title);
    // The reader falls back to the opening words as a title; showing them twice adds nothing.
    out.push({ url: p.url, title: full.startsWith(title.slice(0, 40)) ? "" : title, chunks: chunk(text, ranges, size) });
  }
  return out;
}
