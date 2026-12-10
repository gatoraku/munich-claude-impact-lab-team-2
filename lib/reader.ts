// Reads a company site through the Jina Reader API (a hosted reader that runs the JavaScript for us, so no browser on our side).
// Home page plus the few pages that say most about the company. Falls back to the built-in reader in website.ts.
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { fetchSite as fetchPlain, isPublicIp, normalizeUrl } from "./website";

const READER = "https://r.jina.ai/";
const PAGE_MS = 20_000;
const TOTAL_MS = 40_000; // one deadline for everything the reader does for a site
const MAX_BYTES = 80_000; // read no more than this from any one page
const MAX_PAGES = 4;
const MAX_PER_PAGE = 6_000;
const MAX_CHARS = 20_000;
const MIN_CHARS = 300;
// Pages that tell what the company does, who it is and whether it grows. First match per topic wins.
const TOPICS = [/impressum|imprint|legal-notice/, /about|ueber-uns|unternehmen|company|who-we-are/, /leistung|produkt|product|solution|loesung|service/, /karriere|career|jobs/];

/** Only public hosts go to the reader: no IP literals, nothing that resolves to a private or reserved address. */
async function assertPublic(url: URL): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) throw new Error("IP addresses are not read");
  const addresses = await lookup(host, { all: true });
  if (!addresses.length || !addresses.every((a) => isPublicIp(a.address))) throw new Error("not a public address");
}

async function read(url: string, deadline: AbortSignal): Promise<string> {
  const headers: Record<string, string> = { Accept: "text/plain", "X-Return-Format": "markdown" };
  if (process.env.JINA_API_KEY) headers.Authorization = `Bearer ${process.env.JINA_API_KEY}`;
  const res = await fetch(READER + url, { headers, signal: AbortSignal.any([deadline, AbortSignal.timeout(PAGE_MS)]) });
  if (!res.ok || !res.body) throw new Error(`reader HTTP ${res.status}`);
  // Stop reading at MAX_BYTES, so a huge page cannot fill memory before we cut it.
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  await reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks)).slice(0, MAX_PER_PAGE);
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

const IMPRESSUM = /impressum|imprint|legal notice|registergericht|handelsregister|HRB/i;

/** The usual Impressum paths, tried at the same time. Returns the first one, in path order, that looks like an Impressum. */
async function findImpressum(home: URL, deadline: AbortSignal): Promise<string[]> {
  const urls = ["/impressum", "/imprint", "/legal-notice", "/de/impressum"].map((p) => home.origin + p);
  const pages = await Promise.all(urls.map((u) => read(u, deadline).catch(() => "")));
  // A 404 page of a menu-heavy site still mentions "Impressum" in its footer, so it must be refused first.
  const i = pages.findIndex((t) => t.length > 300 && IMPRESSUM.test(t) && !/returned error 4\d\d|page not found|seite nicht gefunden/i.test(t.slice(0, 400)));
  return i < 0 ? [] : [`## ${urls[i]}\n${pages[i]}`];
}

export async function readSite(input: string): Promise<string> {
  const home = normalizeUrl(input); // refuses odd addresses before anything is sent out
  await assertPublic(home);
  const deadline = AbortSignal.timeout(TOTAL_MS);
  const first = await read(home.href, deadline);
  const picked = pickPages(first, home);
  const readOthers = Promise.allSettled(picked.map(async (u) => `## ${u}\n${await read(u, deadline)}`));
  // The home page markdown often has no footer links, so look for the usual Impressum paths (research/06) when none was linked.
  const impressum = picked.some((u) => /impressum|imprint|legal-notice/i.test(u)) ? Promise.resolve([]) : findImpressum(home, deadline);
  const [others, legal] = await Promise.all([readOthers, impressum]);
  const parts = [`## ${home.href}\n${first}`, ...legal, ...others.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))];
  return parts.join("\n\n").slice(0, MAX_CHARS);
}

// ponytail: in-memory, per server instance, 5 minutes, so the preview call and the profile call read the site once. Upgrade path: a shared cache.
const CACHE = new Map<string, { at: number; text: Promise<string> }>();
const CACHE_MS = 5 * 60_000;

/** Keeps the running read, not only the finished text: the preview and the profile ask for the same site at the same moment. */
export function fetchSiteBest(input: string, read: (input: string) => Promise<string> = fetchSiteBestUncached): Promise<string> {
  let key: string;
  try { key = normalizeUrl(input).href; } catch { key = input.trim().toLowerCase(); }
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.text;
  const text = read(input);
  if (CACHE.size >= 20) CACHE.delete(CACHE.keys().next().value as string);
  CACHE.set(key, { at: Date.now(), text });
  text.catch(() => { if (CACHE.get(key)?.text === text) CACHE.delete(key); }); // a failed read may be tried again
  return text;
}

async function fetchSiteBestUncached(input: string): Promise<string> {
  try {
    const text = await readSite(input);
    if (text.length >= MIN_CHARS) return text;
  } catch (error) {
    console.error("reader failed, using the built-in one:", error instanceof Error ? error.message : error);
  }
  return fetchPlain(input);
}
