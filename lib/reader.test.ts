import { expect, test } from "bun:test";
import { pickPages, readScreenshotUncached, readSite } from "./reader";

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

test("the screenshot refuses the same private and IP-literal hosts before any request", async () => {
  await expect(readScreenshotUncached("http://127.0.0.1")).rejects.toThrow();
  await expect(readScreenshotUncached("https://[::1]/")).rejects.toThrow();
  await expect(readScreenshotUncached("http://10.0.0.5")).rejects.toThrow();
  await expect(readScreenshotUncached("not a url")).rejects.toThrow();
});
