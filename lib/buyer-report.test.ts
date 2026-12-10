import { expect, test } from "bun:test";
import type { BuyerCheck, Hurdle } from "./buyer";
import type { BestFits } from "./buyer-fits";
import { buyerReport } from "./buyer-report";

const hurdle = (requirement: string, over: Partial<Hurdle> = {}): Hurdle =>
  ({ requirement, quote: `Zitat ${requirement}`, kind: "references", effect: "high", why: "Why.", suggestion: "Accept more.", wordingDe: "Es genügt [..].", law: null, turnoverTimesValue: null, ...over });
const check: BuyerCheck = {
  tender: { id: "1", title: "Prüfung der Webseite", buyer: "Stadt Beispiel", deadline: "", estimatedValueEur: null, url: "https://example.org/1" },
  summary: "Fairly open. <img src=x>", alreadyGood: [],
  hurdles: [hurdle("Old references", { law: { name: "§ 46 (3) no. 1 VgV", says: "Three years at most.", url: "https://example.org/law" } }), hurdle("Only public clients")],
  market: { typicalBids: 4, singleBidShare: 0.2, winners: { small: 1, medium: 1, large: 1 }, ownHistory: { lots: 81, singleBidShare: 0.395 } },
  note: "A suggestion, not legal advice.",
};

const fits: BestFits = {
  joined: [{ id: "1", name: "Testfuchs GmbH", website: null, city: "Jena", size: "small", example: true, openToPartners: true, level: "some points open", why: "It tests.", interest: "Tests",
    fits: [{ requirement: "Web tests", quote: "Prüfung der Webseite", wrote: "We test </p> sites" }], open: [{ requirement: "Insurance", quote: "Nachweis der Versicherung" }] }],
  notAsked: [{ name: "Klein | Partner GmbH", size: "small", city: null, contract: { title: "Alte [Webseite]", buyer: "Stadt Muster", publishedAt: "2026-02-01", url: "javascript:alert(1)" } }],
  problem: null,
};

test("puts the chosen points, the numbers and the note into the report", () => {
  const { filename, markdown } = buyerReport(check, [check.hurdles[0]!], fits, "10 December 2026");
  expect(filename).toBe("tender-check-prufung-der-webseite.md");
  for (const part of ["### 1. Old references", '"Zitat Old references"', "> Es genügt \\[..\\].", "[§ 46 (3) no. 1 VgV](https://example.org/law)", "40% of this office's 81", "left 1 of 2 points out", check.note, "Testfuchs GmbH (example, not a real company)", "Please ask: Insurance", "Treat all companies equally"]) expect(markdown).toContain(part);
  expect(markdown).not.toContain("Only public clients");
  expect(markdown).not.toContain("of 3 past winners"); // too few to say anything
});

test("keeps outside text harmless", () => {
  const { markdown } = buyerReport(check, check.hurdles, fits, "10 December 2026");
  expect(markdown).toContain("\\<img src=x\\>");
  expect(markdown).toContain("| Klein \\| Partner GmbH | Small | Not stated | Alte \\[Webseite\\], 2026-02-01 |");
  expect(markdown).not.toContain("javascript:");
});
