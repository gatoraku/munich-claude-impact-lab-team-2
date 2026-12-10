// Reads a company website into plain text. The address comes from the public, so
// every hop is checked before we connect (see `checkedAddress`).
import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import type { Readable } from "node:stream";
import { UserError } from "./claude";

const BUDGET_MS = 6_000; // the home page must arrive in this time; slower subpages are left out
const MAX_REDIRECTS = 4;
const MAX_BYTES = 1_500_000;
const MAX_PAGE_CHARS = 12_000;
const MAX_IMPRINT_CHARS = 4_000;
const MAX_SITE_CHARS = 45_000;

// ---------- Addresses ----------

/** Accepts "example.de" as well as full http(s) addresses on the default port. */
export function normalizeUrl(input: string): URL {
  const raw = input.trim();
  const bad = () => new UserError("That does not look like a website address. Try something like example.de, or paste a short description of the company instead.");
  let url: URL;
  try {
    url = new URL(raw.includes("://") ? raw : `https://${raw}`);
  } catch {
    throw bad();
  }
  const host = url.hostname.replace(/\.$/, "");
  const allowed =
    (url.protocol === "https:" || url.protocol === "http:") &&
    url.port === "" && // URL drops the port when it is the default one
    !url.username &&
    !url.password &&
    (host.includes(".") || host.startsWith("[")) &&
    !/\.(localhost|local|internal|home\.arpa)$/.test(host);
  if (!allowed) throw bad();
  url.hash = "";
  return url;
}

const blockedV4 = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) blockedV4.addSubnet(net, bits, "ipv4");

// IPv6 is an allow list: only global unicast (2000::/3) is public. That already rules out loopback,
// link-local, private, multicast, IPv4-mapped/-compatible and NAT64 addresses.
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
const blockedV6 = new BlockList();
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const)
  blockedV6.addSubnet(net, bits, "ipv6");

export function isPublicIp(ip: string): boolean {
  if (isIP(ip) === 4) return !blockedV4.check(ip, "ipv4");
  if (isIP(ip) === 6) return globalV6.check(ip, "ipv6") && !blockedV6.check(ip, "ipv6");
  return false;
}

// ---------- Fetching ----------

interface PageResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Readable;
}

/** Network access, replaceable in tests. */
export interface Net {
  resolve: (host: string) => Promise<string[]>;
  request: (url: URL, ip: string, signal: AbortSignal) => Promise<PageResponse>;
}

const realNet: Net = {
  resolve: async (host) => (await lookup(host, { all: true })).map((a) => a.address),
  request: (url, ip, signal) =>
    new Promise((resolve, reject) => {
      const options: https.RequestOptions = {
        host: ip, // the address we checked, so no second DNS lookup happens
        path: url.pathname + url.search,
        agent: false,
        signal,
        headers: {
          Host: url.host,
          "User-Agent": "Mozilla/5.0 (compatible; CompanyProfileReader/1.0)",
          Accept: "text/html,text/plain;q=0.8",
          "Accept-Language": "de,en;q=0.8",
          "Accept-Encoding": "identity",
        },
      };
      const onResponse = (res: http.IncomingMessage) => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: res });
      const req =
        url.protocol === "https:"
          ? // The certificate is still checked against the host name, not the IP.
            https.request({ ...options, servername: isIP(url.hostname) ? undefined : url.hostname }, onResponse)
          : http.request(options, onResponse);
      req.on("error", reject);
      req.end();
    }),
};

/**
 * Resolves the host and returns one address to connect to, or throws if any address is not public.
 * We then connect to exactly that IP, so a name that changes its DNS answer between check and
 * connection (DNS rebinding) gains nothing. What remains: public addresses are trusted as public,
 * so a service reachable on a public IP only from our own network would not be caught.
 */
async function checkedAddress(url: URL, net: Net): Promise<string> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(host) ? [host] : await net.resolve(host);
  if (!ips.length || !ips.every(isPublicIp)) throw new Error("address not allowed");
  return ips.find((ip) => isIP(ip) === 4) ?? ips[0];
}

/** Rejects when the time budget is used up, even if the work itself cannot be cancelled (DNS). */
function within<T>(signal: AbortSignal, work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(new Error("out of time"));
    if (signal.aborted) stop();
    signal.addEventListener("abort", stop, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}

async function fetchPage(start: URL, signal: AbortSignal, net: Net): Promise<{ url: URL; html: string }> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const ip = await checkedAddress(url, net);
    const { status, headers, body } = await net.request(url, ip, signal);
    try {
      if (status >= 300 && status < 400 && headers.location) {
        url = normalizeUrl(new URL(headers.location, url).href);
        continue;
      }
      if (status !== 200) throw new Error(`status ${status}`);
      const type = headers["content-type"] ?? "";
      if (!/^(text\/(html|plain)|application\/xhtml\+xml)\b/i.test(type)) throw new Error("not a text page");
      if (!/^(identity)?$/i.test(headers["content-encoding"] ?? "")) throw new Error("compressed page");
      return { url, html: decode(await readCapped(body), type) };
    } finally {
      body.on("error", () => {}); // destroying an unfinished response may still emit one
      body.destroy();
    }
  }
  throw new Error("too many redirects");
}

async function readCapped(body: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of body) {
    chunks.push(Buffer.from(chunk));
    size += chunk.length;
    if (size >= MAX_BYTES) break; // the start of a huge page is enough
  }
  return Buffer.concat(chunks).subarray(0, MAX_BYTES);
}

function decode(bytes: Buffer, contentType: string): string {
  const charset =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]{0,200}charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 4096).toString("latin1"))?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8").decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

// ---------- HTML to text ----------

export interface Link {
  href: string;
  label: string;
}

const SKIPPED = /^(script|style|noscript|svg|template|iframe|textarea|select)$/;
const INLINE = /^(a|abbr|b|bdi|cite|code|em|font|i|img|mark|q|s|small|span|strong|sub|sup|time|u|wbr)$/;

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", shy: "", auml: "ä", ouml: "ö", uuml: "ü",
  Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß", ndash: "–", mdash: "—", bdquo: "„", ldquo: "“", rdquo: "”",
  lsquo: "‘", rsquo: "’", hellip: "…", bull: "•", middot: "·", copy: "©", reg: "®", trade: "™", euro: "€",
  eacute: "é", sect: "§",
};

function unescape(text: string): string {
  return text.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (whole, name: string) => {
    if (name[0] !== "#") return ENTITIES[name] ?? whole;
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

const attribute = (tag: string, name: string) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(tag);
  return m ? unescape(m[1] ?? m[2] ?? m[3]).trim() : "";
};

/**
 * Readable lines and links from a page. A single forward scan rather than regexes over the whole
 * page, so that hostile markup cannot make it slow.
 */
export function readHtml(html: string): { text: string; links: Link[] } {
  let out = "";
  const links: Link[] = [];
  let open: { href: string; from: number } | null = null;
  let pos = 0;
  while (pos < html.length) {
    const lt = html.indexOf("<", pos);
    out += unescape(html.slice(pos, lt < 0 ? undefined : lt).replace(/\s+/g, " "));
    if (lt < 0) break;
    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      if (end < 0) break;
      pos = end + 3;
      continue;
    }
    if (!/[a-z/!?]/i.test(html[lt + 1] ?? "")) {
      out += "<";
      pos = lt + 1;
      continue;
    }
    const gt = html.indexOf(">", lt);
    if (gt < 0) break;
    pos = gt + 1;
    const tag = html.slice(lt, Math.min(gt, lt + 4_000));
    const name = /^<\/?([a-z][a-z0-9-]*)/i.exec(tag)?.[1].toLowerCase() ?? "";
    const closing = tag[1] === "/";

    if (SKIPPED.test(name) && !closing && html[gt - 1] !== "/") {
      const end = new RegExp(`</${name}`, "gi");
      end.lastIndex = pos;
      const found = end.exec(html);
      if (!found) break;
      pos = found.index;
      continue;
    }
    if (name === "a") {
      if (open) links.push({ href: open.href, label: out.slice(open.from).replace(/\s+/g, " ").trim() });
      open = closing ? null : { href: attribute(tag, "href"), from: out.length };
    }
    // Customer logos and certificate badges often carry their name only here.
    if (name === "img") out += ` ${attribute(tag, "alt")} `;
    if (name === "meta" && /^description$/i.test(attribute(tag, "name"))) out += `\n${attribute(tag, "content")}\n`;
    if (!INLINE.test(name)) out += "\n";
  }
  const text = out
    .split("\n")
    .map((line) => line.replace(/[­​-‍﻿]/g, "").replace(/\s+/g, " ").trim()) // soft hyphens split words
    .filter((line) => /[\p{L}\p{N}]{2}/u.test(line))
    .join("\n");
  return { text, links };
}

// ---------- Page selection ----------

const TOPICS: [topic: string, pattern: RegExp][] = [
  ["services", /leistung|service|solution|loesung|angebot|portfolio|expertise|kompetenz|was-wir|what-we-do/],
  ["about", /ueber-|uber-uns|about|unternehmen|company|wer-wir|who-we-are/],
  ["references", /referen[zc]|kunden|customer|clients|projekt(?!manage)|project(?!-?manage)|case-stud|stories|erfolgsgeschicht/],
  ["certifications", /zertifi|certifi|iso-?27001|iso-?9001|tisax|qualitaetsmanagement/],
  ["imprint", /impressum|imprint|legal-notice/],
];
const USELESS = /datenschutz|privacy|agb|login|portal|karriere|career|jobs|stellen|blog|news|presse|event|webinar|support|kontakt|\/(organe|management|team|vorstand)\/?$|\.(pdf|jpe?g|png|svg|webp|zip|docx?|xml|mp4)$/;

const fold = (s: string) =>
  s.normalize("NFC").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[\s_]+/g, "-");
const site = (url: URL) => url.hostname.replace(/^www\./, "");

/** The best same-site page for each topic: at most five, never the home page itself. */
export function pickPages(links: Link[], home: URL): { topic: string; url: URL }[] {
  const candidates = new Map<string, { url: URL; path: string; label: string }>();
  for (const { href, label } of links) {
    let url: URL;
    let path: string;
    try {
      url = normalizeUrl(new URL(href, home).href);
      path = fold(decodeURIComponent(url.pathname));
    } catch {
      continue; // mailto:, tel:, broken links, other ports
    }
    const key = url.pathname.replace(/\/$/, "");
    if (site(url) !== site(home) || key === home.pathname.replace(/\/$/, "") || USELESS.test(path)) continue;
    if (!candidates.has(key)) candidates.set(key, { url, path, label: fold(label) });
  }
  const picked: { topic: string; url: URL }[] = [];
  for (const [topic, pattern] of TOPICS) {
    const score = (c: { path: string; label: string }) => {
      const last = c.path.split("/").filter(Boolean).pop() ?? "";
      if (!pattern.test(c.path) && !(c.label.length <= 40 && pattern.test(c.label))) return Infinity;
      // Overview pages sit near the top of the site and name the topic in the last path segment.
      return c.path.split("/").filter(Boolean).length * 20 + last.length + (pattern.test(last) ? 0 : 15);
    };
    const [best] = [...candidates.values()]
      .filter((c) => score(c) < Infinity && !picked.some((p) => p.url.pathname === c.url.pathname))
      .sort((a, b) => score(a) - score(b));
    if (best) picked.push({ topic, url: best.url });
  }
  return picked;
}

// ---------- The whole site ----------

/** Home page plus up to five useful subpages as labelled plain text. Throws if the home page cannot be read. */
export async function fetchSite(input: string, net: Net = realNet, budgetMs = BUDGET_MS): Promise<string> {
  const start = normalizeUrl(input);
  const signal = AbortSignal.timeout(budgetMs);
  const home = await within(signal, fetchPage(start, signal, net));
  const { text, links } = readHtml(home.html);
  const pages = [{ topic: "home", url: home.url, text }];

  const results = await Promise.allSettled(
    pickPages(links, home.url).map(async ({ topic, url }) => {
      const page = await within(signal, fetchPage(url, signal, net));
      if (site(page.url) !== site(home.url)) throw new Error("left the site");
      return { topic, url: page.url, text: readHtml(page.html).text };
    }),
  );
  for (const r of results) if (r.status === "fulfilled") pages.push(r.value);

  const seen = new Set<string>(); // drops menus and footers repeated on every page
  return pages
    .map((page) => {
      const lines = page.text.split("\n").filter((line) => !seen.has(line) && seen.add(line));
      const body = lines.join("\n").slice(0, page.topic === "imprint" ? MAX_IMPRINT_CHARS : MAX_PAGE_CHARS);
      return body && `[${page.topic} page: ${page.url.origin}${page.url.pathname}]\n${body}`;
    })
    .filter(Boolean)
    .join("\n\n")
    .slice(0, MAX_SITE_CHARS);
}
