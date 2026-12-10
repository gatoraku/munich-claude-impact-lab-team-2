import { expect, test } from "bun:test";
import { toPreview } from "./preview";

const site = "## https://example.com/\n# Example GmbH\nWe build [cryostats](https://x.y/z) for **quantum** labs. See https://example.com/more\n\n## https://example.com/impressum\nImpressum\nMünchen, HRB 123\n\n## javascript:alert(1)\nbad";

test("pages become plain short text with their address", () => {
  const p = toPreview(site);
  expect(p.length).toBe(2);
  expect(p[0]!.url).toBe("https://example.com/");
  expect(p[0]!.title).toBe("Example GmbH");
  expect(p[0]!.excerpt).toContain("We build cryostats for quantum labs.");
  expect(p[0]!.excerpt).not.toContain("http");
  expect(p[1]!.excerpt).toContain("HRB 123");
});
test("reader header lines and skip links are dropped", () => {
  const p = toPreview("## https://a.de/\nTitle: A\nURL Source: https://a.de/\nMarkdown Content:\nSkip to content\nHello world");
  expect(p[0]!.excerpt).toBe("Hello world");
});
test("an inline Final URL header does not leak into the title or excerpt", () => {
  const p = toPreview("## https://a.de/\nFinal URL: Zum Inhalt springen AWARE7 Leistungen Offensive Security");
  expect(p[0]!.title).not.toContain("Final URL");
  expect(p[0]!.excerpt).not.toContain("Final URL");
  expect(p[0]!.excerpt).toBe("Zum Inhalt springen AWARE7 Leistungen Offensive Security");
});
test("a non-http address and empty pages are dropped", () => {
  expect(toPreview("## javascript:alert(1)\nx")).toEqual([]);
  expect(toPreview("")).toEqual([]);
});
