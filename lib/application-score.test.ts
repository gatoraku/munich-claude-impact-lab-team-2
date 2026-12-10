import { expect, test } from "bun:test";
import examples from "../data/score-examples.json";
import { addUp, findProgrammes, programmeById, readScoreRequest, scoreApplication, scoreOf, type ApplicationScore } from "./application-score";

const saved = examples.examples as unknown as { id: string; result: ApplicationScore }[];

const quote = "bei dem die Leistung sowohl innerhalb der Europäischen Union als auch in englischer Sprache erbracht wurde";
const turnover = "Der jährliche Umsatz für vergleichbare Leistungen muss mindestens 250.000€ (netto) betragen";
const text = "We tested the portal of a city in English in 2025. Our yearly turnover with tests is 310,000 euros, net.";
const point = (over: object) => ({ pointNumber: 0, requirement: "One reference in English", quote, must: true, evidence: "", status: "missing", why: "w", fix: "f", example: "e [year]", ...over });
const run = (points: object[], asked?: { requirement: string; quote: string; must: boolean }[]) =>
  scoreApplication(readScoreRequest({ id: "826634-2026", text, points: asked }), { ask: (async () => ({ points, forms: [] })) as never });

test("a required point counts three times and a partly shown one half", () => {
  expect(scoreOf([{ must: true, status: "shown" }, { must: false, status: "missing" }])).toBe(75);
  expect(scoreOf([{ must: true, status: "partly" }, { must: true, status: "missing" }])).toBe(25);
  expect(scoreOf([])).toBe(0);
});

test("each fix shows its gain, and a missing required point is never nearly ready", () => {
  const base = { quote: "", evidence: "", why: "", fix: "", example: "" };
  const r = addUp([{ ...base, requirement: "a", must: true, status: "missing" }, ...Array.from({ length: 9 }, (_, i) => ({ ...base, requirement: `b${i}`, must: true, status: "shown" as const }))]);
  expect(r).toMatchObject({ score: 90, afterFixes: 100, fixes: 1, verdict: "required point missing" });
  expect(r.points[0]).toMatchObject({ requirement: "a", gain: 10 });
});

test("words that are not in the notice or not in the draft never count", async () => {
  const r = await run([
    point({ quote: "mindestens 900 Mitarbeitende", status: "shown", evidence: "We tested the portal" }),
    point({ status: "shown", evidence: "We have five English projects" }),
    point({ requirement: "EUR 250,000 turnover", quote: turnover, status: "shown", evidence: "yearly turnover with tests is 310,000 euros" }),
  ]);
  expect(r.points.map((p) => [p.requirement, p.status])).toEqual([["One reference in English", "missing"], ["EUR 250,000 turnover", "shown"]]);
  expect(r.score).toBe(50);
  expect(r.note).toContain("not your chance of winning");
});

test("a second check uses the same points, and one that is left out counts as missing", async () => {
  const asked = [{ requirement: "One reference in English", quote, must: true }, { requirement: "EUR 250,000 turnover", quote: turnover, must: true }];
  const r = await run([point({ pointNumber: 1, requirement: "Something else", status: "shown", evidence: "in English in 2025" })], asked);
  expect(r.points.map((p) => [p.requirement, p.status])).toEqual([["EUR 250,000 turnover", "missing"], ["One reference in English", "shown"]]);
});

test("finds programmes by word and by number, and reads pasted ones", () => {
  expect(findProgrammes("826634-2026")[0]?.id).toBe("826634-2026");
  expect(findProgrammes("digital").length).toBeGreaterThan(3);
  expect(findProgrammes(" ")).toEqual([]);
  expect(() => readScoreRequest({ id: "nope", text })).toThrow("choose a tender or grant");
  expect(() => readScoreRequest({ id: "826634-2026", text: "short" })).toThrow("80 characters");
  expect(readScoreRequest({ official: "x".repeat(200), text }).notice.id).toBe("pasted");
});

test("the saved examples belong to programmes we still have, and their score adds up", () => {
  expect(saved.length).toBe(2);
  for (const e of saved) {
    expect(programmeById(e.id)).not.toBeNull();
    expect(scoreOf(e.result.points)).toBe(e.result.score);
  }
});
