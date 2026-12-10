import { describe, expect, test } from "bun:test";
import { answerDetails, withAnswers, type Answers } from "./answers";
import { FACT_TOPICS, standardCheck, watchList } from "./funding";
import { overview } from "./standard-cards";
import type { Profile } from "./types";

const no: Answers = { started: "no", group: "no", deMinimis: "no", deMinimisAmount: "" };
const company = (answers: Answers, purpose = "Digitalisation: a new shop system", more: Partial<Profile> = {}): Profile => ({
  companyName: "Muster GmbH", website: null, summary: "", services: ["Metal parts"], technologies: [], city: "München", country: "Germany", size: "unknown", references: [], certifications: [], languages: [], openQuestions: [],
  details: [{ topic: "Staff", detail: "12" }, { topic: "Yearly turnover", detail: "2 million euros" }, ...answerDetails(answers, purpose)], ...more,
});
const check = (p: Profile, id: string) => standardCheck(p).find((c) => c.id === id)!;

describe("the four answers reach the funding rules", () => {
  test("the topics are the ones the rules read, and older names are replaced", () => {
    for (const { topic } of answerDetails(no, "x")) expect(FACT_TOPICS as readonly string[]).toContain(topic);
    const details = withAnswers([{ topic: "Project already started", detail: "Yes" }, { topic: "Staff", detail: "5" }], no, "x");
    expect(details.map((d) => d.topic)).toEqual(["Staff", "Purpose", "Project start", "Linked companies", "Earlier public funding"]);
  });
  test("three times no settles timing, group and De-minimis", () => {
    expect(check(company(no), "state-digital-grant").status).toBe("fits");
    expect(check(company(no), "promotional-loan").status).toBe("fits");
  });
  test("an open answer is never a pass, and a yes without an amount stays open", () => {
    for (const open of [{ started: "unsure" }, { deMinimis: "unsure" }, { deMinimis: "yes" }, { started: "" }, { deMinimis: "" }] as Partial<Answers>[])
      expect(check(company({ ...no, ...open }), "state-digital-grant").status).toBe("ask");
    for (const group of ["yes", "unsure", ""] as const) expect(check(company({ ...no, group }), "promotional-loan").status).toBe("ask");
    expect(check(company({ ...no, deMinimis: "yes", deMinimisAmount: "€40,000" }), "state-digital-grant").status).toBe("fits");
    expect(check(company({ ...no, deMinimis: "yes", deMinimisAmount: "€300,000" }), "state-digital-grant").status).toBe("ask");
  });
  test("a started project rules the state grant out, but not the loan, because the answer may only mean signed contracts", () => {
    expect(check(company({ ...no, started: "yes" }), "state-digital-grant").status).toBe("does not fit");
    expect(check(company({ ...no, started: "yes" }), "promotional-loan").status).toBe("ask");
  });
  test("the R&D tax credit stays open until the company says it does research", () => {
    expect(check(company(no, "Research & development: a new alloy"), "research-allowance").status).toBe("ask");
  });
});

describe("overview", () => {
  test("four short cards with an official link, and the watch list of the company's state", () => {
    const bavaria = overview(company(no), undefined, "Checked.");
    expect(bavaria.standard.map((c) => [c.name, c.word])).toEqual([["R&D tax credit", "To confirm"], ["Consulting grant (BAFA)", "To confirm"], ["Loan from KfW or LfA Förderbank Bayern", "Basics match"], ["Digital bonus Bavaria", "Basics match"]]);
    for (const c of bavaria.standard) expect(c.link).toStartWith("https://");
    expect(bavaria.watch.map((w) => w.id)).toContain("bayvfp-digital");
    const nrw = overview(company(no, undefined, { city: "Gelsenkirchen" }), undefined, "");
    expect(nrw.watch.map((w) => w.id)).not.toContain("bayvfp-digital");
    expect(nrw.watch[0]!.when).toBe("aims for early 2027");
  });
  test("a grant that is closed says so, and shows no amount", () => {
    const hesse = overview(company(no, undefined, { city: "Frankfurt am Main" }), undefined, "").standard[3]!;
    expect([hesse.word, hesse.amount]).toEqual(["Not open", null]);
  });
  test("every watch item has a short name", () => {
    const all = watchList().map((w) => w.name).filter((name) => /\(/.test(name));
    for (const city of ["Bremen", "Magdeburg", "München"]) for (const w of overview(company(no, undefined, { city }), undefined, "").watch) expect(all).not.toContain(w.name);
  });
});
