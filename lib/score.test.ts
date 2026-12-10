/// <reference types="bun" />
import { expect, test } from "bun:test";
import { scoreMatch } from "./score";
import type { MarkStatus, RequirementMark } from "./types";

const mark = (status: MarkStatus, mandatory = true): RequirementMark => ({ requirement: "r", quote: "q", evidence: "e", status, mandatory });

test("no marks, no score", () => expect(scoreMatch([])).toBeNull());

test("all met is 100, all ask is 50, all missing is 0", () => {
  expect(scoreMatch([mark("met"), mark("met", false)])).toBe(100);
  expect(scoreMatch([mark("ask"), mark("ask", false)])).toBe(50);
  expect(scoreMatch([mark("missing", false)])).toBe(0);
});

test("mandatory requirements weigh three times as much", () => {
  expect(scoreMatch([mark("met"), mark("missing", false)])).toBe(75);
  expect(scoreMatch([mark("ask"), mark("met", false)])).toBe(63);
});

test("one missing mandatory requirement caps the score, however good the rest", () => {
  expect(scoreMatch([...Array(7).fill(mark("met")), mark("missing")])).toBe(30);
  expect(scoreMatch([mark("missing"), mark("missing"), mark("missing"), mark("ask")])).toBe(13);
});
