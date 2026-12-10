// QA lane: what works with no model key. Run: env -u ANTHROPIC_API_KEY -u OPENROUTER_API_KEY -u JINA_API_KEY -u LLM_PROVIDER bun scripts/qa-nokey.ts
// Needs the dev server already running on PORT (default 3401) with no keys.
import { readSite } from "../lib/reader";
import type { Profile } from "../lib/types";

const BASE = `http://localhost:${process.env.PORT ?? "3401"}`;
const SITES = ["kiutra.com", "wilhelm-bauschlosserei.de", "comena.ai", "sitefire.ai", "yasp.ai"];

console.log("=== readSite (Jina reader, no keys) ===");
for (const site of SITES) {
  const t0 = Date.now();
  try {
    const text = await readSite(site);
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    const pages = text.match(/^## https?:\/\/[^\s]+/gm) ?? [];
    const impressum = /impressum|imprint|legal-notice|legal notice|registergericht|handelsregister|HRB/i.test(text);
    const head = pages.map((p) => p.replace(/^## /, "")).join("; ") || "none";
    console.log(`${site}: pages=${pages.length} chars=${text.length} impressum=${impressum ? "yes" : "no"} secs=${secs} heads=[${head}]`);
  } catch (e) {
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(`${site}: ERROR ${e instanceof Error ? e.message : String(e)} secs=${secs}`);
  }
}

console.log("\n=== matrix API (no keys, keyword fallback) ===");
type SavedExample = {
  input: { companyName: string; website: string; city: string; purpose: string; durationMonths: number | null };
  profile: Profile | null;
};
const { examples } = (await (await fetch(`${BASE}/api/examples`)).json()) as { examples: SavedExample[] };
console.log(`examples returned: ${examples.map((e) => e.input.companyName).join(", ")}`);

// The saved examples were written without a key, so profile is null and the
// script builds the smallest valid Profile from the saved input.
const profiles: { name: string; profile: Profile; goal: { purpose: string; durationMonths: number | null } }[] = examples.map((e) => ({
  name: e.input.companyName,
  profile: e.profile ?? {
    companyName: e.input.companyName,
    website: e.input.website,
    summary: e.input.purpose,
    services: [e.input.purpose],
    technologies: [],
    city: e.input.city,
    country: "Germany",
    size: "small",
    references: [],
    certifications: [],
    languages: ["German"],
    openQuestions: [],
  },
  goal: { purpose: e.input.purpose, durationMonths: e.input.durationMonths },
}));
profiles.push({
  name: "Munich metalwork (hand-written)",
  profile: {
    companyName: "Münchner Metallschlosserei (example)",
    website: null,
    summary: "Metalwork firm that designs and installs metal railings for homes and public buildings",
    services: ["metal railings"],
    technologies: [],
    city: "Munich",
    country: "Germany",
    size: "small",
    references: [],
    certifications: [],
    languages: ["German"],
    openQuestions: [],
  },
  goal: { purpose: "metal railings for a new factory extension", durationMonths: 12 },
});

for (const { name, profile, goal } of profiles) {
  const res = await fetch(`${BASE}/api/matrix`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ profile, goal }),
  });
  const body = (await res.json()) as {
    rows?: {
      title: string; level: string | null; score: number | null; fit: string;
      keyword: Record<string, { status: string }>;
    }[];
    notes?: string[];
    error?: string;
  };
  console.log(`\n--- ${name} (goal: ${goal.purpose}) HTTP ${res.status} ---`);
  if (body.error) {
    console.log(`ERROR: ${body.error}`);
    continue;
  }
  console.log(`rows=${body.rows?.length ?? 0} notes=${JSON.stringify(body.notes ?? [])}`);
  for (const [i, row] of (body.rows ?? []).slice(0, 3).entries()) {
    const cells = Object.entries(row.keyword).map(([col, cell]) => `${col}=${cell.status}`).join(" ");
    console.log(` ${i + 1}. ${row.title} | level=${row.level} score=${row.score} fit=${row.fit} | ${cells}`);
  }
}
