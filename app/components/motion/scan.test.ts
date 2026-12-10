import { expect, test } from "bun:test";
import { planScan, validPages } from "./scan";

const page = (url: string, excerpt: string) => ({ url, title: "T", excerpt, chars: excerpt.length });
const menu = "Home Leistungen Stahlbau Treppen Zäune Über uns Team Jobs Kontakt";

test("chunks keep every character, in order, and never split a marked phrase", () => {
  const text = "Wilhelm Bauschlosserei GmbH in 81829 München, Meisterbetrieb seit 1946, zertifiziert nach EN 1090 und ISO 9001 mit 25 Mitarbeitern.";
  const [p] = planScan([page("https://a.de/", text)], [["wilhelm bauschlosserei  gmbh"], ["Berlin"]], 20);
  expect(p!.chunks.flat().map((x) => x.text).join("")).toBe(text);
  const marks = p!.chunks.flat().filter((x) => x.mark !== undefined);
  expect(marks[0]).toEqual({ text: "Wilhelm Bauschlosserei GmbH", mark: 0 }); // slot found despite case and spaces
  expect(marks.some((m) => m.mark === 1)).toBe(false); // not in the text: no mark
  expect(marks.map((m) => m.text)).toEqual(expect.arrayContaining(["81829 München", "seit 1946", "EN 1090", "ISO 9001", "25 Mitarbeitern"]));
});

test("a repeated site menu is cut from later pages; a page with nothing new is dropped", () => {
  const pages = planScan([page("https://a.de/", menu + " Willkommen"), page("https://a.de/impressum", "Final URL: " + menu + " Impressum HRB 1"), page("https://a.de/x", menu + " Willkommen")]);
  expect(pages.map((p) => p.url)).toEqual(["https://a.de/", "https://a.de/impressum"]);
  expect(pages[1]!.chunks.flat().map((x) => x.text).join("")).toBe("Impressum HRB 1");
});

test("only well-formed http(s) pages pass", () => {
  expect(validPages({ pages: [page("javascript:x", "a"), { url: "https://a.de" }, page("https://a.de/", "ok")] })).toEqual([page("https://a.de/", "ok")]);
  expect(validPages(null)).toBeNull();
  expect(validPages({ pages: [] })).toBeNull();
});

test("a page the site scrambles (letter-shuffled Impressum) is skipped, not shown as nonsense", () => {
  const real = "Wilhelm Bauschlosserei GmbH Reiffensteinstraße 6 85622 Feldkirchen bei München Deutschland Meisterbetrieb seit 1946";
  const scrambled = "Seitenbetreiber lmWhlie oeicauhBsserls rssteRfneifieaßa encrklFhdei nhcüMne nDtlsudchea";
  const pages = planScan([page("https://a.de/", real), page("https://a.de/impressum", scrambled)]);
  expect(pages.map((p) => p.url)).toEqual(["https://a.de/"]); // the scrambled page is dropped
});
