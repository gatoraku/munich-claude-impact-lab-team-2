import { expect, test } from "bun:test";
import { findQuote } from "./quote";

test("finds a quote after normalising case and whitespace", () => {
  const text = "Gefördert werden kleine und mittlere Unternehmen in Bayern.";
  const found = findQuote(text, "KLEINE  UND   mittlere Unternehmen");
  expect(found).not.toBeNull();
  expect(text.slice(found!.start, found!.end)).toBe("kleine und mittlere Unternehmen");
});

test("a repeated phrase highlights the first occurrence", () => {
  const text = "Bayern zuerst. Und noch einmal Bayern.";
  const found = findQuote(text, "Bayern");
  expect(found!.start).toBe(0);
});

test("falls back to the first 40 characters", () => {
  const quote = "kleine und mittlere Unternehmen der gewerblichen Wirtschaft EXTRA";
  const text = "Es gelten kleine und mittlere Unternehmen der gewerblichen Wirtschaft.";
  expect(findQuote(text, quote)).not.toBeNull();
});

test("a quote that is not in the text gives no match", () => {
  expect(findQuote("Nur dieser Text.", "etwas ganz anderes hier")).toBeNull();
});
