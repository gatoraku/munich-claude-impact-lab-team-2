import { expect, test } from "bun:test";
import { Readable } from "node:stream";
import { fetchSite, isPublicIp, normalizeUrl, pickPages, readHtml, type Net } from "./website";

type Page = { status?: number; headers?: Record<string, string>; body?: string };

/** A pretend internet: pages by URL, every host on a public IP unless listed. */
function fakeNet(pages: Record<string, Page | "hang">, dns: Record<string, string[]> = {}) {
  const requested: string[] = [];
  const net: Net = {
    resolve: async (host) => dns[host] ?? ["93.184.216.34"],
    request: async (url) => {
      requested.push(url.href);
      const page = pages[url.href];
      if (page === "hang") return new Promise(() => {});
      return {
        status: page ? (page.status ?? 200) : 404,
        headers: { "content-type": "text/html; charset=utf-8", ...page?.headers },
        body: Readable.from([Buffer.from(page?.body ?? "")]),
      };
    },
  };
  return { net, requested };
}

test("accepts bare domains and rejects everything but plain web addresses", () => {
  expect(normalizeUrl(" example.de ").href).toBe("https://example.de/");
  expect(normalizeUrl("http://example.de:80/x#y").href).toBe("http://example.de/x");
  for (const bad of ["", "not a url", "localhost", "http://localhost./", "example.de:8080", "ftp://example.de", "file:///etc/passwd",
    "https://user:pw@example.de", "https://db.internal", "https://printer.local"])
    expect(() => normalizeUrl(bad)).toThrow();
});

test("only public IP addresses pass", () => {
  for (const ip of ["93.184.216.34", "172.32.0.1", "2a00:1450:4001:82a::200e"]) expect([ip, isPublicIp(ip)]).toEqual([ip, true]);
  for (const ip of ["0.0.0.0", "10.1.2.3", "100.64.0.1", "127.0.0.1", "169.254.169.254", "172.31.255.255", "192.168.1.1", "198.18.0.1",
    "224.0.0.1", "255.255.255.255", "::", "::1", "::ffff:127.0.0.1", "::ffff:5db8:d822", "64:ff9b::a00:1", "fc00::1", "fd12::1",
    "fe80::1", "ff02::1", "2001:db8::1", "2002:7f00:1::", "nonsense"])
    expect([ip, isPublicIp(ip)]).toEqual([ip, false]);
});

test("never connects to a private address, directly, by DNS or by redirect", async () => {
  const redirect = (location: string) => ({ status: 302, headers: { location } });
  for (const url of ["http://127.0.0.1/", "http://2130706433/", "http://[::ffff:127.0.0.1]/", "https://evil.example/"]) {
    const { net, requested } = fakeNet({}, { "evil.example": ["93.184.216.34", "10.0.0.5"] });
    await expect(fetchSite(url, net)).rejects.toThrow();
    expect(requested).toEqual([]);
  }
  for (const target of ["http://169.254.169.254/latest/meta-data", "https://inside.example/", "https://a.example:8443/"]) {
    const { net, requested } = fakeNet({ "https://a.example/": redirect(target) }, { "inside.example": ["192.168.0.2"] });
    await expect(fetchSite("a.example", net)).rejects.toThrow();
    expect(requested).toEqual(["https://a.example/"]);
  }
  const loop = fakeNet({ "https://a.example/": redirect("/") });
  await expect(fetchSite("a.example", loop.net)).rejects.toThrow("too many redirects");
  expect(loop.requested.length).toBe(5);
});

test("turns HTML into readable lines and survives broken markup", () => {
  const { text, links } = readHtml(
    `<title>M&uuml;ller IT</title><style>p{}</style><script>if (a<b) "<p>no</p>"</script><!-- <p>no</p> -->
     <p>Wir <b>bau­en</b>\n Software &#8211; gern</p><a href='/referenzen'><span>Unsere</span> Kunden</a><img alt="Stadt Köln"><p>3 < 5 Tage</p>`,
  );
  expect(text).toBe("Müller IT\nWir bauen Software – gern\nUnsere Kunden Stadt Köln\n3 < 5 Tage");
  expect(links).toEqual([{ href: "/referenzen", label: "Unsere Kunden" }]);
  const started = Date.now();
  for (const junk of ["<", "<script>", "<a href=\"", "<!--", "&", "<p "]) readHtml(junk.repeat(1_500_000 / junk.length));
  expect(Date.now() - started).toBeLessThan(3_000);
});

test("picks one same-site page per topic, preferring overviews", () => {
  const hrefs = ["/", "/leistungen/cloud/migration", "/leistungen", "/%C3%BCber-uns", "/referenzen/", "/zertifikate", "/impressum", "/datenschutz",
    "/leistungen.pdf", "https://other.example/referenzen", "mailto:a@b.de", "tel:+49", "javascript:void(0)", "/%E0%A4%A"];
  const picked = pickPages(hrefs.map((href) => ({ href, label: "" })), new URL("https://www.example.de/"));
  expect(picked.map((p) => [p.topic, decodeURI(p.url.pathname)])).toEqual([
    ["services", "/leistungen"], ["about", "/über-uns"], ["references", "/referenzen/"], ["certifications", "/zertifikate"], ["imprint", "/impressum"],
  ]);
});

test("broken and slow subpages do not fail the site; repeated menus are dropped", async () => {
  const menu = `<li><a href="/leistungen">Leistungen</a></li><li><a href="/referenzen">Referenzen</a></li><li><a href="/impressum">Impressum</a></li>`;
  const { net } = fakeNet({
    "https://a.example/": { status: 301, headers: { location: "https://www.a.example/" } },
    "https://www.a.example/": { body: `${menu}<p>Willkommen</p>` },
    "https://www.a.example/leistungen": "hang",
    "https://www.a.example/impressum": { body: `${menu}<p>A GmbH, Köln</p>` },
  });
  expect(await fetchSite("a.example", net, 200)).toBe(
    "[home page: https://www.a.example/]\nLeistungen\nReferenzen\nImpressum\nWillkommen\n\n[imprint page: https://www.a.example/impressum]\nA GmbH, Köln",
  );
});

test("refuses files that are not text", async () => {
  const { net } = fakeNet({ "https://a.example/": { headers: { "content-type": "application/pdf" } } });
  await expect(fetchSite("a.example", net)).rejects.toThrow("not a text page");
});
