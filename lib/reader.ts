// Reads a company site through the Jina Reader API (a hosted reader that runs the JavaScript for us, so no browser on our side).
// Home page plus the few pages that say most about the company. Falls back to the built-in reader in website.ts.
import { fetchSite as fetchPlain, normalizeUrl } from "./website";

const READER = "https://r.jina.ai/";
const PAGE_MS = 25_000;
const MAX_PAGES = 4;
const MAX_PER_PAGE = 6_000;
const MAX_CHARS = 20_000;
const MIN_CHARS = 300;
// Pages that tell what the company does, who it is and whether it grows. First match per topic wins.
const TOPICS = [/impressum|imprint|legal-notice/, /about|ueber-uns|unternehmen|company|who-we-are/, /leistung|produkt|product|solution|loesung|service/, /karriere|career|jobs/];

async function read(url: string): Promise<string> {
  const headers: Record<string, string> = { Accept: "text/plain", "X-Return-Format": "markdown" };
  if (process.env.JINA_API_KEY) headers.Authorization = `Bearer ${process.env.JINA_API_KEY}`;
  const res = await fetch(READER + url, { headers, signal: AbortSignal.timeout(PAGE_MS) });
  if (!res.ok) throw new Error(`reader HTTP ${res.status}`);
  return (await res.text()).slice(0, MAX_PER_PAGE);
}

/** Internal links of the home page worth reading, at most one per topic. */
export function pickPages(markdown: string, home: URL): string[] {
  const host = home.hostname.replace(/^www\./, "");
  const links = [...markdown.matchAll(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g)].flatMap(([, text, href]) => {
    try {
      const u = new URL(href);
      return u.hostname.replace(/^www\./, "") === host && u.pathname.length > 1 ? [{ url: u.origin + u.pathname, hay: `${u.pathname} ${text}`.toLowerCase() }] : [];
    } catch { return []; }
  });
  const picked: string[] = [];
  for (const topic of TOPICS) {
    const hit = links.find((l) => topic.test(l.hay) && !picked.includes(l.url));
    if (hit) picked.push(hit.url);
  }
  return picked.slice(0, MAX_PAGES);
}

/** First of the usual Impressum paths that answers with a page that looks like one. Returns it already read, marked with "## ". */
async function findImpressum(home: URL): Promise<string[]> {
  for (const path of ["/impressum", "/imprint", "/legal-notice", "/de/impressum"]) {
    const url = home.origin + path;
    try {
      const text = await read(url);
      if (text.length > 300 && /impressum|imprint|legal notice|registergericht|handelsregister|HRB/i.test(text)) return [`## ${url}\n${text}`];
    } catch { /* try the next path */ }
  }
  return [];
}

export async function readSite(input: string): Promise<string> {
  const home = normalizeUrl(input); // refuses private and odd addresses before anything is sent out
  const first = await read(home.href);
  const picked = pickPages(first, home);
  // The home page markdown often has no footer links, so try the usual Impressum paths (research/06) when none was found.
  if (!picked.some((u) => /impressum|imprint|legal-notice/i.test(u))) picked.unshift(...(await findImpressum(home)));
  const extra = await Promise.allSettled(picked.map(async (u) => (u.startsWith("## ") ? u : `## ${u}\n${await read(u)}`)));
  const parts = [`## ${home.href}\n${first}`, ...extra.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))];
  return parts.join("\n\n").slice(0, MAX_CHARS);
}

export async function fetchSiteBest(input: string): Promise<string> {
  try {
    const text = await readSite(input);
    if (text.length >= MIN_CHARS) return text;
  } catch (error) {
    console.error("reader failed, using the built-in one:", error instanceof Error ? error.message : error);
  }
  return fetchPlain(input);
}
