import { expect, test } from "bun:test";
import { entitlementKind, isProcessStep } from "./facts";
import { bestFirst, entitlementFirst, judge } from "./pipeline";
import type { MarkStatus, RequirementMark } from "./types";

const mark = (status: MarkStatus, mandatory = true, requirement = "r", quote = "q"): RequirementMark => ({ requirement, quote, evidence: "e", status, mandatory });
const FZULG = "fdb-bund-bmbf-zulage-forschung-entwicklung";

test("a grant with as many open required points as met ones gets no score yet", () => {
  expect(judge([mark("met"), mark("ask")], [], "grant").score).toBeNull();
  expect(judge([mark("met"), mark("met"), mark("ask")], [], "grant").score).not.toBeNull();
  // Tenders keep their score.
  expect(judge([mark("met"), mark("ask")], []).score).toBe(75);
});

test("a grant with every point open reads 'Not checked yet', without a score", () => {
  const { score, eligibility } = judge([mark("ask"), mark("ask")], [], "grant");
  expect(score).toBeNull();
  expect(eligibility.level).toBe("unknown");
});

test("rows with nothing checked come after 'possible', and before missing ones", () => {
  const row = (level: "likely" | "possible" | "unlikely" | "unknown") => ({ fit: "partial" as const, eligibility: { level } });
  const sorted = [row("unlikely"), row("unknown"), row("possible")].sort(bestFirst);
  expect(sorted.map((r) => r.eligibility.level)).toEqual(["possible", "unknown", "unlikely"]);
});

test("the Forschungszulage is a tax credit and a legal entitlement, and comes first", () => {
  expect(entitlementKind(FZULG)).toBe("Tax credit · legal entitlement");
  expect(entitlementKind("no-such-grant")).toBeNull();
  const list = [{ id: "a" }, { id: "b" }, { id: "fz", kind: "Tax credit · legal entitlement" }];
  expect(entitlementFirst(list).map((g) => g.id)).toEqual(["fz", "a", "b"]);
});

test("process steps and profit are not conditions of an entitlement", () => {
  expect(isProcessStep(mark("ask", true, "Registered on the BSFZ portal"))).toBe(true);
  expect(isProcessStep(mark("ask", true, "Application submitted"))).toBe(true);
  expect(isProcessStep(mark("ask", true, "Earns income", "Steuerpflichtige mit Einkünften aus Gewerbebetrieb"))).toBe(true);
  expect(isProcessStep(mark("ask", true, "R&D project with a technical risk", "Forschungs- und Entwicklungsvorhaben"))).toBe(false);
});

test("a registered office in Germany is a real condition, registering on the portal is not", () => {
  expect(isProcessStep({ requirement: "Registered office or tax liability in Germany", quote: "in Deutschland steuerpflichtig" })).toBe(false);
  expect(isProcessStep({ requirement: "Registered on the BSFZ portal", quote: "" })).toBe(true);
  expect(isProcessStep({ requirement: "Register with the portal first", quote: "" })).toBe(true);
});
