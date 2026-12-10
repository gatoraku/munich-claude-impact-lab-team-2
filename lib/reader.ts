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
const CACHE = new Map<string, { at: number; text: string }>();
const CACHE_MS = 5 * 60_000;

export async function fetchSiteBest(input: string): Promise<string> {
  const key = input.trim().toLowerCase();
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.text;
  const text = await fetchSiteBestUncached(input);
  if (CACHE.size >= 20) CACHE.delete(CACHE.keys().next().value as string);
  CACHE.set(key, { at: Date.now(), text });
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

// ---------- Screenshot ----------
// One real picture of the home page, from the same reader the text comes from (x-respond-with: screenshot),
// so no new third party and no browser on our side. The reader returns a short-lived image URL; we fetch the
// image once, cap its size and only accept an image type, and hand the page a self-contained data URL.
const SHOT_MS = 30_000; // screenshots need media to settle, so a little longer than a text page
const SHOT_MAX_BYTES = 1_500_000; // at most about 1.5 MB, refused otherwise
const SHOT_CACHE_MS = 5 * 60_000;

export interface Screenshot { image: string; width: number; height: number }

/** Width and height of a PNG or JPEG from its header, so the frame can keep the page's shape without guessing. */
function imageSize(type: string, bytes: Uint8Array): { width: number; height: number } {
  if (type.includes("png") && bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { width: dv.getUint32(16), height: dv.getUint32(20) };
  }
  if (type.includes("jpeg") || type.includes("jpg")) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) { i++; continue; }
      const marker = bytes[i + 1]!;
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        return { height: dv.getUint16(i + 5), width: dv.getUint16(i + 7) };
      }
      i += 2 + ((bytes[i + 2]! << 8) | bytes[i + 3]!);
    }
  }
  return { width: 0, height: 0 };
}

async function fetchImage(url: string, deadline: AbortSignal): Promise<Screenshot> {
  const res = await fetch(url, { headers: { Accept: "image/*" }, signal: AbortSignal.any([deadline, AbortSignal.timeout(SHOT_MS)]) });
  if (!res.ok || !res.body) throw new Error(`image HTTP ${res.status}`);
  const type = (res.headers.get("content-type") ?? "").toLowerCase();
  if (!type.startsWith("image/")) throw new Error(`not an image (${type || "no type"})`);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > SHOT_MAX_BYTES) { await reader.cancel().catch(() => {}); throw new Error("image too large"); }
    chunks.push(value);
  }
  const bytes = Buffer.concat(chunks);
  const mime = type.split(";")[0]!.trim();
  const { width, height } = imageSize(mime, bytes);
  return { image: `data:${mime};base64,${bytes.toString("base64")}`, width, height };
}

export async function readScreenshotUncached(input: string): Promise<Screenshot> {
  const home = normalizeUrl(input); // same address checks as the text read
  await assertPublic(home);
  const deadline = AbortSignal.timeout(TOTAL_MS);
  const headers: Record<string, string> = { Accept: "text/plain", "x-respond-with": "screenshot", "x-respond-timing": "media-idle" };
  if (process.env.JINA_API_KEY) headers.Authorization = `Bearer ${process.env.JINA_API_KEY}`;
  // The reader answers with a short-lived image address (a 302, or that address as the body). We fetch the image ourselves.
  const res = await fetch(READER + home.href, { headers, redirect: "manual", signal: AbortSignal.any([deadline, AbortSignal.timeout(SHOT_MS)]) });
  const loc = res.headers.get("location");
  let imageUrl = loc ?? "";
  if (!imageUrl) {
    if (!res.ok) throw new Error(`reader HTTP ${res.status}`);
    imageUrl = (await res.text()).trim().split(/\s/)[0] ?? "";
  }
  if (!/^https:\/\//.test(imageUrl)) throw new Error("no screenshot address");
  // SSRF guard: the screenshot address comes back from the reader, so re-check it resolves to a
  // public IP before we fetch it (same guard the page URL goes through), not just the https prefix.
  let imageTarget: URL;
  try { imageTarget = new URL(imageUrl); } catch { throw new Error("no screenshot address"); }
  await assertPublic(imageTarget);
  return fetchImage(imageUrl, deadline);
}

const SHOTS = new Map<string, { at: number; shot: Promise<Screenshot> }>();

/** Cached like the text: one picture per address for five minutes, shared with the profile call's lifetime. */
export function fetchScreenshot(input: string): Promise<Screenshot> {
  const key = input.trim().toLowerCase();
  const hit = SHOTS.get(key);
  if (hit && Date.now() - hit.at < SHOT_CACHE_MS) return hit.shot;
  const shot = readScreenshotUncached(input);
  if (SHOTS.size >= 20) SHOTS.delete(SHOTS.keys().next().value as string);
  SHOTS.set(key, { at: Date.now(), shot });
  shot.catch(() => { if (SHOTS.get(key)?.shot === shot) SHOTS.delete(key); });
  return shot;
}
