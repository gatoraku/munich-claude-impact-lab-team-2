import { expect, test } from "bun:test";
import { checkApplication } from "./application";

const FACTS = "AWARE7 GmbH, Gelsenkirchen. ISO 27001 certified. Turnover 1.250.000 EUR in 2025. 25 staff.";
const NOTICE = "Der jährliche Umsatz muss mindestens 250.000€ betragen.";
const problems = (text: string, max?: number) => checkApplication([{ label: "Text", text, maxCharacters: max }], FACTS, NOTICE)[0]!.problems;

test("a text that rests on confirmed facts has no problem, however the number is written", () => {
  expect(problems("We are ISO/IEC 27001 certified. Our turnover was EUR 1,250,000 in 2025, with 25 people.")).toEqual([]);
});

test("finds numbers and certificates the company never confirmed", () => {
  expect(problems("We have 40 experts and ISO 9001.")).toEqual(["Certificate not confirmed by the company: ISO 9001", "Number not confirmed by the company: 40"]);
});

test("a number copied from the notice is no proof about the company", () =>
  expect(problems("Our turnover is above 250,000 EUR.")).toEqual(['"250,000" is what the notice asks for. Does the company really have it?']));

test("finds gaps, empty fields, strong promises and texts that are too long", () => {
  expect(problems("Client: [name of the client]")).toEqual(["Still open: [name of the client]"]);
  expect(problems(" ")).toEqual(["Empty."]);
  expect(problems("We guarantee success.")[0]).toContain("guarantee");
  expect(problems("abcdef", 5)).toEqual(["Too long: 6 of 5 characters."]);
});
