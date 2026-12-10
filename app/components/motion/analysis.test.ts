import { expect, test } from "bun:test";
import { buildGraphView, type GraphFile, backboneEdges, matchedThemesForServices, pipelineStats, relevanceTier, sampleMemberships, themeHue, topLabels, THEME_HUES } from "./analysisData";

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

test("backbone aggregates one weighted edge per theme pair, place hubs excluded, heaviest first", () => {
  const items = [
    { id: "a", t: "", f: "", d: "", h: [0, 1] }, // digital + research
    { id: "b", t: "", f: "", d: "", h: [0, 1] }, // digital + research
    { id: "c", t: "", f: "", d: "", h: [0, 2] }, // digital + place -> no theme pair
    { id: "d", t: "", f: "", d: "", h: [1] },     // one theme only -> no pair
  ];
  const edges = backboneEdges(items, hubs);
  expect(edges).toEqual([{ a: "Digital & IT", b: "Research & innovation", weight: 2 }]);
});

test("backbone gives the 35 measured theme pairs on the real snapshot, 167 heaviest", async () => {
  const d = (await import("../../../public/data/graph.json")) as unknown as { hubs: typeof hubs; items: { id: string; t: string; f: string; d: string; h: number[] }[] };
  const edges = backboneEdges(d.items, d.hubs);
  expect(edges.length).toBe(35);
  expect(edges[0].weight).toBe(167);
  expect(edges[0].a === "Founding" || edges[0].b === "Founding").toBe(true);
  expect(edges[edges.length - 1].weight).toBeGreaterThanOrEqual(1);
});

test("theme hue is a stable family colour, catch-all for anything unknown", () => {
  expect(themeHue("Digital & IT")).toBe(THEME_HUES["Digital & IT"]);
  expect(themeHue("Not a theme")).toBe("#6B7280");
  expect(Object.keys(THEME_HUES).length).toBe(10);
});


test("the demo retains every snapshot record and keeps unrelated fixture IDs separate", async () => {
  const { sampleRows } = await import("../fixture");
  const { flowLayout } = await import("./flowLayout");
  const snapshot = (await import("../../../public/data/graph.json")).default as GraphFile;
  const graph = buildGraphView(snapshot, [], sampleRows, true);
  expect(graph.programmes.filter(p => !p.external)).toHaveLength(snapshot.items.length);
  expect(new Set(graph.programmes.map(p => p.id)).size).toBe(graph.programmes.length);
  expect(graph.programmes.find(p => p.rowId === "858213-2026")?.external).toBe(true);
  const { points } = flowLayout(graph.programmes, graph.hubs, 358, 475);
  expect(points.filter(p => p.near)).toHaveLength(780);
  expect(points.filter(p => p.near && p.p.rowId)).toHaveLength(sampleRows.length);
});
