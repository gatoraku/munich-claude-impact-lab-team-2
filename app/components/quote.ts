/** Finds a verified quote in the source text. Normalises Unicode form, case and whitespace.
 *  Falls back to the first 40 characters of the quote. Returns original-text indices, or null. */

interface Norm { text: string; map: number[] }

function norm(s: string): Norm {
  const out: string[] = []; const map: number[] = [];
  let pendingSpace = -1;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i].normalize("NFC").toLowerCase();
    if (/\s/.test(ch)) { if (out.length && pendingSpace < 0) pendingSpace = i; continue; }
    if (pendingSpace >= 0) { out.push(" "); map.push(pendingSpace); pendingSpace = -1; }
    for (const c of ch) { out.push(c); map.push(i); }
  }
  return { text: out.join(""), map };
}

export function findQuote(text: string, quote: string): { start: number; end: number } | null {
  if (!text || !quote.trim()) return null;
  const t = norm(text);
  for (const candidate of [quote, quote.slice(0, 40)]) {
    const q = norm(candidate).text;
    if (!q) continue;
    const at = t.text.indexOf(q);
    if (at >= 0) return { start: t.map[at], end: t.map[at + q.length - 1] + 1 };
  }
  return null;
}
