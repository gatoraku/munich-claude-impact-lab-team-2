import { expect, test } from "bun:test";
import { parseEuros } from "./buyer-value";

test("reads amounts the way German offices write them", () => {
  const cases: [string, number | null][] = [
    ["800.000", 800_000], ["800.000,50 €", 800_001], ["800000", 800_000], ["EUR 1.250.000", 1_250_000], ["1,5 Mio. Euro", 1_500_000], ["1.5 Mio", 1_500_000],
    ["800 000", 800_000], ["800,000", 800_000], ["850,40", 850], ["", null], ["viel", null], ["1.2.3", null], ["0", null], ["-5", null],
  ];
  for (const [text, euros] of cases) expect([text, parseEuros(text)]).toEqual([text, euros]);
});
