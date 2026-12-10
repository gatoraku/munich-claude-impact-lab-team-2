import { expect, test } from "bun:test";
import { pastWins, winsAsReferences } from "./past-wins";
import type { Award } from "./types";

const award = (id: string, name: string, publishedAt = "2025-01-01"): Award =>
  ({ id, title: `Contract ${id}`, buyer: "Stadt Essen", publishedAt, cpv: ["72000000"], winners: [{ name, size: "small", city: null }], bidCounts: [3], url: `https://ted.europa.eu/${id}` });

test("matches the name with or without the legal form, newest first, and ignores strangers", () => {
  const awards = [award("1", "AWARE7 GmbH", "2024-05-01"), award("2", "Aware7", "2026-02-01"), award("3", "Aware Seven AG")];
  expect(pastWins("AWARE7 GmbH", awards).map((a) => a.id)).toEqual(["2", "1"]);
  expect(pastWins("IT AG", [award("4", "IT AG")])).toEqual([]);
});

test("wins become public-sector references", () => {
  expect(winsAsReferences([award("1", "AWARE7 GmbH")])[0]).toMatchObject({ client: "Stadt Essen", publicSector: true });
});

test("the real award data knows the demo companies", () => {
  expect(pastWins("AWARE7 GmbH").length).toBeGreaterThan(0);
  expect(pastWins("DataKustik GmbH").length).toBeGreaterThan(0);
});
