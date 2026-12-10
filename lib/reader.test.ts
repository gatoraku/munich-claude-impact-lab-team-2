import { expect, test } from "bun:test";
import { fetchSiteBest, pickPages, readScreenshotUncached, readSite, tidy } from "./reader";

const home = new URL("https://example.de/");

test("picks one page per topic and ignores other hosts", () => {
  const md = "[Impressum](https://example.de/impressum) [Karriere](https://www.example.de/karriere) [Evil](https://evil.com/about) [Produkte](https://example.de/produkte) [Jobs](https://example.de/jobs)";
  const pages = pickPages(md, home);
  expect(pages).toContain("https://example.de/impressum");
  expect(pages).toContain("https://example.de/produkte");
  expect(pages.some((p) => p.includes("evil.com"))).toBe(false);
  expect(pages.filter((p) => /karriere|jobs/.test(p)).length).toBe(1);
});

test("IP literals and private hosts are refused before any request", async () => {
  await expect(readSite("http://127.0.0.1")).rejects.toThrow();
  await expect(readSite("https://[::1]/")).rejects.toThrow();
  await expect(readSite("http://10.0.0.5")).rejects.toThrow();
});

test("two requests at the same moment read a site once, and a failed read may be tried again", async () => {
  let reads = 0;
  const read = async () => { reads++; return "text"; };
  expect(await Promise.all([fetchSiteBest("once.example", read), fetchSiteBest("https://once.example/", read)])).toEqual(["text", "text"]);
  expect(reads).toBe(1);
  await fetchSiteBest("fails.example", async () => { throw new Error("down"); }).catch(() => {});
  expect(await fetchSiteBest("fails.example", read)).toBe("text");
});

test("picks reference and certificate pages too", () => {
  const md = "[Referenzen](https://example.de/referenzen) [Zertifikate](https://example.de/zertifizierungen) [Presse](https://example.de/presse)";
  expect(pickPages(md, home)).toEqual(["https://example.de/referenzen", "https://example.de/zertifizierungen", "https://example.de/presse"]);
});

test("tidy drops menu lines and link targets but keeps badge alt text", () => {
  const md = "[Home](https://x.de/) | [Über uns](https://x.de/about)\nWir prüfen [Webseiten](https://x.de/web) auf Lücken.\n![ISO 27001 zertifiziert](https://x.de/badge.png)";
  expect(tidy(md)).toBe("Wir prüfen Webseiten auf Lücken.\nISO 27001 zertifiziert");
});

test("the screenshot refuses the same private and IP-literal hosts before any request", async () => {
  await expect(readScreenshotUncached("http://127.0.0.1")).rejects.toThrow();
  await expect(readScreenshotUncached("https://[::1]/")).rejects.toThrow();
  await expect(readScreenshotUncached("http://10.0.0.5")).rejects.toThrow();
  await expect(readScreenshotUncached("not a url")).rejects.toThrow();
});
