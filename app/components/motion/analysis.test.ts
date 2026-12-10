import { expect, test } from "bun:test";
import { matchedThemesForServices, pipelineStats, relevanceTier, sampleMemberships, topLabels } from "./analysisData";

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

test("relevance grades matched, keyword, hub-neighbour and the rest", () => {
  const items = [
    { id: "m", t: "Digital grant", f: "F", d: "", h: [0] },
    { id: "k", t: "Digital tools", f: "F", d: "", h: [1] },
    { id: "n", t: "Boats", f: "F", d: "", h: [0] },
    { id: "z", t: "Boats", f: "F", d: "", h: [1] },
  ];
  const args = (it: (typeof items)[number]) => relevanceTier(it, hubs, ["Digital consulting"], new Set(["m"]), new Set(["Digital & IT"]));
  expect(items.map(args)).toEqual([3, 2, 1, 0]);
});

test("only the three strongest highlights get labels", () => {
  const hs = [{ fit: "unlikely" }, { fit: "likely" }, { fit: "possible" }, { fit: "unknown" }, { fit: "likely" }];
  expect(topLabels(hs).map((h) => h.fit)).toEqual(["likely", "likely", "possible"]);
});
