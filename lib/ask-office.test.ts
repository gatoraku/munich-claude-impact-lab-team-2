import { expect, test } from "bun:test";
import examples from "../data/buyer-examples.json";
import type { BuyerCheck } from "./buyer";
import { askPoints, officeQuestion } from "./ask-office";
import { SUGGESTIONS } from "./ask-office-words";
import type { RequirementMark } from "./types";

const bank = examples.checks[0] as unknown as BuyerCheck;
const mark = (over: Partial<RequirementMark>): RequirementMark => ({ requirement: "ISO 27001 certificate", quote: "Zertifikat nach ISO 27001 ist vorzulegen.", status: "ask", mandatory: true, evidence: "", ...over }) as RequirementMark;
const tender = { id: "826634-2026", buyer: "Deutsche Bundesbank" };

test("a saved office check gives its rules, each with the tender's words", () => {
  const points = askPoints({ kind: "tender", marks: [] }, bank);
  expect(points).toHaveLength(bank.hurdles.length);
  const text = officeQuestion(tender, points.filter((p) => p.label === "One reference in English"), "AWARE7 GmbH", "de");
  expect(text).toContain("Bieterfrage zur Bekanntmachung 826634-2026");
  expect(text).toContain("in englischer Sprache erbracht wurde");
  expect(text).toContain("Nachweise über die Englischkenntnisse");
  expect(text).toContain("AWARE7 GmbH");
  expect(text).toContain("eine Frage");
});

test("a draft with a gap is never sent as it is", () => {
  const text = officeQuestion(tender, askPoints({ kind: "tender", marks: [] }, bank), "", "de");
  expect(text).not.toContain("[..]");
  expect(text).toContain("geringere Anforderung");
  expect(text).toContain("folgende Fragen");
  expect(text).toContain("[Name der Firma]");
});

test("without an office check, only points that are not met are asked", () => {
  const points = askPoints({ kind: "tender", marks: [mark({}), mark({ requirement: "Has won audits", status: "met" }), mark({ requirement: "50 staff", status: "missing", quote: "" })] });
  expect(points.map((p) => p.label)).toEqual(["ISO 27001 certificate"]);
  expect(officeQuestion({ id: "x", buyer: "" }, points, "", "de")).toContain("Welche anderen gleichwertigen Nachweise");
  expect(officeQuestion({ id: "x", buyer: "" }, points, "", "en")).toContain("Which other equivalent proof");
  expect(officeQuestion({ id: "x", buyer: "" }, points, "", "de")).not.toContain("Bekanntmachung x");
});

test("grants have no office to ask, and nothing chosen gives no text", () => {
  expect(askPoints({ kind: "grant", marks: [mark({})] }, null)).toEqual([]);
  expect(officeQuestion(tender, [], "A", "de")).toBe("");
});

test("French, Italian and Spanish know the fairer rule of every saved office check", () => {
  for (const check of examples.checks) for (const h of check.hurdles) expect(Object.keys(SUGGESTIONS[h.suggestion] ?? {})).toEqual(["fr", "it", "es"]);
  const points = askPoints({ kind: "tender", marks: [] }, bank).slice(1, 2);
  expect(officeQuestion(tender, points, "", "fr")).toContain("compétences en anglais du personnel au lieu d'un projet en anglais ?");
  expect(officeQuestion(tender, points, "", "es")).toContain("¿Sería posible aceptar");
  expect(officeQuestion({ id: "x", buyer: "" }, askPoints({ kind: "tender", marks: [mark({})] }), "", "it")).toContain("Quali altre prove equivalenti");
});
