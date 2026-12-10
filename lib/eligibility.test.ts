import { expect, test } from "bun:test";
import { eligibilityFor } from "./eligibility";
import type { RequirementMark } from "./types";

const mark = (status: RequirementMark["status"], mandatory = true): RequirementMark => ({ requirement: "ISO 27001", status, mandatory, quote: "q", evidence: "e" });

test("one missing required condition decides it, however much else is met", () => {
  const e = eligibilityFor([mark("met"), mark("met"), mark("missing")]);
  expect(e.level).toBe("unlikely");
  expect(e.blocking).toEqual(["ISO 27001"]);
});
test("an open required condition is never 'likely'", () => expect(eligibilityFor([mark("met"), mark("ask")]).level).toBe("possible"));
test("everything open is not checked yet, never a pass", () => {
  const e = eligibilityFor([mark("ask"), mark("ask"), mark("ask", false)]);
  expect(e.level).toBe("unknown");
  expect(e.headline).toBe("Not checked yet");
  expect(e.reason).toBe("All 3 points are still open. This is not a pass.");
});
test("only open or only optional gaps", () => {
  expect(eligibilityFor([mark("ask", false)]).level).toBe("unknown");
  expect(eligibilityFor([mark("ask", false), mark("missing", false)]).level).toBe("possible");
  expect(eligibilityFor([mark("met"), mark("missing", false)]).level).toBe("likely");
});
test("no requirements means unknown, not eligible", () => expect(eligibilityFor([]).level).toBe("unknown"));
