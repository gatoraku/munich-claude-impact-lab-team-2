// No-key QA: the matrix route without a model key must still answer from keywords.
// Run with: env -u ANTHROPIC_API_KEY -u OPENROUTER_API_KEY -u JINA_API_KEY -u LLM_PROVIDER bun test lib/matrix-route.test.ts
import { expect, test } from "bun:test";
import grantData from "@/data/grants.json";
import { POST } from "@/app/api/matrix/route";
import type { MatrixRow } from "@/lib/matrix";
import type { Grant, Profile } from "@/lib/types";

const profile = (over: Partial<Profile> = {}): Profile => ({
  companyName: "AWARE7 GmbH",
  website: "aware7.com",
  summary: "penetration testing and IT security",
  services: ["penetration testing and IT security"],
  technologies: [],
  city: "Gelsenkirchen",
  country: "Germany",
  size: "small",
  references: [],
  certifications: [],
  languages: ["German"],
  openQuestions: [],
  ...over,
});

async function post(body: unknown) {
  const res = await POST(new Request("http://localhost/api/matrix", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }));
  return { status: res.status, json: (await res.json()) as { rows?: MatrixRow[]; notes?: string[]; error?: string } };
}

const grants = grantData as Grant[];

test("200 with rows and a note that the model could not check the grants", async () => {
  const { status, json } = await post({ profile: profile(), goal: { purpose: "penetration testing and IT security", durationMonths: 24 } });
  expect(status).toBe(200);
  expect(json.error).toBeUndefined();
  expect(json.rows!.length).toBeGreaterThan(0);
  expect(json.notes!.join(" ")).toMatch(/could not check the grants/);
}, 60_000);

test("rows are sorted with paused programmes last", async () => {
  const { json } = await post({ profile: profile(), goal: { purpose: "metal railings for a new factory extension", durationMonths: 12 } });
  const rows = json.rows!;
  const firstWarning = rows.findIndex((r) => r.warning);
  if (firstWarning >= 0) expect(rows.slice(firstWarning).every((r) => r.warning)).toBe(true);
  expect(rows.length).toBeGreaterThan(0);
}, 60_000);

test("every row has both views filled: 6 expert cells and 5 keyword cells", async () => {
  const { json } = await post({ profile: profile(), goal: { purpose: "software for noise mapping and environmental data", durationMonths: null } });
  const rows = json.rows!;
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(Object.keys(row.expert)).toHaveLength(6);
    expect(Object.keys(row.keyword)).toHaveLength(5);
    for (const cell of [...Object.values(row.expert), ...Object.values(row.keyword)]) {
      expect(typeof cell.status).toBe("string");
      expect(typeof cell.note).toBe("string");
    }
  }
}, 60_000);

test("a Berlin company gets no Bavaria-only grant as a region pass", async () => {
  const { json } = await post({ profile: profile({ companyName: "Berlin Test GmbH", city: "Berlin" }), goal: { purpose: "penetration testing and IT security", durationMonths: 24 } });
  for (const row of json.rows!) {
    const grant = grants.find((g) => g.id === row.id);
    if (grant?.regions.includes("Bayern")) expect(row.keyword.region.status).not.toBe("met");
  }
  expect(json.rows!.length).toBeGreaterThan(0);
}, 60_000);

test("an empty goal does not crash", async () => {
  const { status, json } = await post({ profile: profile(), goal: { purpose: "", durationMonths: null } });
  expect(status).toBe(200);
  expect(json.rows).toBeDefined();
}, 60_000);
