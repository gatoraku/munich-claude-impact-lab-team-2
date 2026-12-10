import { expect, test } from "bun:test";
import { matchedThemesForServices, pipelineStats, sampleMemberships } from "./analysisData";

const hubs = [
  { id: "theme:digital", label: "Digital & IT", kind: "theme" },
  { id: "theme:research", label: "Research & innovation", kind: "theme" },
  { id: "place:de", label: "Germany (federal)", kind: "place" },
];

test("keyword match lands only on a shared service and hub word", () => {
  expect(matchedThemesForServices(["Digital consulting", "CNC milling"], hubs)).toEqual(["Digital & IT"]);
  expect(matchedThemesForServices(["Cryostats for quantum technologies"], hubs)).toEqual([]);
});

test("sample keeps matched memberships and never passes the cap", () => {
  const items = Array.from({ length: 900 }, (_, i) => ({ id: "id-" + i, t: "T" + i, f: "F", d: "", h: [i % 2] }));
  const picked = sampleMemberships(items, hubs, new Set(["id-899"]), 600);
  expect(picked.length).toBeLessThanOrEqual(600);
  expect(picked.some((m) => m.item.id === "id-899")).toBe(true);
});

test("pipeline stats count only marks that exist", () => {
  const rows = [{ marks: [{ status: "met" }, { status: "ask" }] }, { marks: [{ status: "missing" }] }, { marks: [] }];
  expect(pipelineStats(rows)).toEqual({ rows: 3, marks: 3, verified: 1, toConfirm: 1, notMet: 1 });
});
