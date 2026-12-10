// Saves complete results for a few real companies, so the demo still works if the wifi or a source fails.
// Run: bun run data:examples re-creates all of them. To add or refresh only some and leave the others untouched,
// name their websites: bun scripts/save-examples.ts kiutra.com
// The first look needs no key; profile, tenders and grants are added once ANTHROPIC_API_KEY is set.
import { readFile, writeFile } from "node:fs/promises";
import { enrichProfile } from "../lib/credibility";
import { firstLook } from "../lib/first-look";
import { coach } from "../lib/coach";
import { findPartners } from "../lib/partners";
import { previousRounds } from "../lib/history";
import { matchGrants, matchProfile } from "../lib/pipeline";
import { buildProfile } from "../lib/profile";
import type { SavedExample } from "../lib/examples";

const INPUTS: SavedExample["input"][] = [
  { companyName: "AWARE7 GmbH", website: "aware7.com", city: "Gelsenkirchen", purpose: "penetration testing and IT security", durationMonths: 24 },
  { companyName: "Hallo Welt! GmbH", website: "hallowelt.com", city: "Regensburg", purpose: "Intranet", durationMonths: 36 },
  { companyName: "DataKustik GmbH", website: "datakustik.com", city: "Gilching", purpose: "software for noise mapping and environmental data", durationMonths: null },
  { companyName: "kiutra GmbH", website: "kiutra.com", city: "Munich", purpose: "funding for a research project on helium-free cooling for quantum technologies", durationMonths: 36 },
  { companyName: "planqc GmbH", website: "planqc.eu", city: "Garching", purpose: "funding for a research project on neutral-atom quantum computers", durationMonths: 36 },
];

const FILE = "data/examples.json";
const chosen = process.argv.slice(2);
const unknown = chosen.filter((site) => !INPUTS.some((i) => i.website === site));
if (unknown.length) throw new Error(`Not in the list above: ${unknown.join(", ")}`);

// With chosen companies we start from the saved file and only replace or add those.
const examples: SavedExample[] = chosen.length ? JSON.parse(await readFile(FILE, "utf8")) : [];
for (const input of INPUTS.filter((i) => !chosen.length || chosen.includes(i.website))) {
  let look = await firstLook(input);
  // TED sometimes turns requests away. Wait and try again rather than saving a gap.
  for (let i = 0; i < 3 && (!look.tenders.length || look.company.facts.some((f) => /could not be reached|did not answer/.test(f.value))); i++) {
    await new Promise((r) => setTimeout(r, 20_000));
    look = await firstLook(input);
  }
  const example: SavedExample = { input, savedAt: new Date().toISOString(), firstLook: look, profile: null, matches: null, grants: null, history: {}, partners: {}, coach: {} };
  if (process.env.ANTHROPIC_API_KEY) {
    example.profile = enrichProfile(await buildProfile({ companyName: input.companyName, url: input.website }), look.company);
    const goal = { purpose: input.purpose, durationMonths: input.durationMonths };
    const [tenders, grants] = await Promise.all([matchProfile(example.profile, goal), matchGrants(example.profile, goal)]);
    example.matches = tenders.matches;
    example.grants = grants;
  }
  for (const { tender } of [...look.tenders, ...(example.matches ?? [])]) {
    if (example.history[tender.id]) continue;
    const history = await previousRounds(tender);
    if (history.rounds.length) example.history[tender.id] = history;
    await new Promise((r) => setTimeout(r, 1500)); // TED refuses fast callers
  }
  const { profile } = example;
  for (const match of (example.matches ?? []).filter((m) => m.marks.some((k) => k.status !== "met")).slice(0, 2)) {
    if (!profile) break;
    const request = { profile, goal: { purpose: input.purpose, durationMonths: input.durationMonths }, match };
    [example.partners[match.tender.id], example.coach[match.tender.id]] = await Promise.all([findPartners(request), coach(request)]);
  }
  const at = examples.findIndex((e) => e.input.website === input.website);
  if (at >= 0) examples[at] = example;
  else examples.push(example);
  console.log(`${input.companyName}: ${look.company.facts.length} facts, ${look.tenders.length} tenders, ${look.grants.length} grants, full check: ${example.profile ? "yes" : "no key"}`);
}
await writeFile(FILE, JSON.stringify(examples, null, 1));
