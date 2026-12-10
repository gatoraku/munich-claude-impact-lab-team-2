// Spike for issue #18: run Jev on 2 programmes × 3 made-up companies and print ✓ / ✗ / ? per criterion,
// so our funding expert can compare it with their own judgement.
//   bun scripts/jev-spike.ts          needs TYPESAFE_API_KEY in .env
//   bun scripts/jev-spike.ts --dry    prints the first request, no key needed
import { readFileSync } from "node:fs";
import { eligibilityFor } from "../lib/eligibility";
import { askJev, buildRequest, criteriaFor, marksFrom, yesProbabilities, type FundingAnswers } from "../lib/jev";
import type { Grant, Profile, SearchGoal } from "../lib/types";

const PROGRAMMES = ["fdb-bund-bmbf-zulage-forschung-entwicklung", "fdb-land-bayern-digitalbonus"];

const base = { website: null, technologies: [], country: "Germany", references: [], certifications: [], languages: [], openQuestions: [] };

/** Made-up companies. Each one is built to test a different criterion. */
const CASES: { profile: Profile; goal: SearchGoal; answers: FundingAnswers; expert: string }[] = [
  {
    profile: { ...base, companyName: "Beispiel Kältetechnik GmbH", summary: "Family business building industrial cooling systems, 12 staff.", services: ["cooling systems", "maintenance"], city: "Augsburg", size: "small" },
    goal: { purpose: "Introduce an ERP system and IT security for the workshop", durationMonths: 12 },
    answers: { alreadyStarted: false, employees: 12, turnoverEur: 2_500_000, partOfGroup: false, deMinimisLast3YearsEur: 0 },
    expert: "Digitalbonus: yes. Forschungszulage: no (no R&D).",
  },
  {
    profile: { ...base, companyName: "Beispiel Sensorik GmbH", summary: "Develops a new low-power gas sensor with a technical university; prototypes, no product yet.", services: ["sensor R&D"], technologies: ["MEMS", "embedded"], city: "Nürnberg", size: "small" },
    goal: { purpose: "Develop the next sensor generation; technical outcome uncertain", durationMonths: 24 },
    answers: { alreadyStarted: true, employees: 25, turnoverEur: 1_800_000, partOfGroup: false, deMinimisLast3YearsEur: 50_000 },
    expert: "Forschungszulage: yes (may start before). Digitalbonus: no (wrong purpose; already started).",
  },
  {
    profile: { ...base, companyName: "Beispiel Logistik AG", summary: "Logistics group with 1,200 staff across Germany.", services: ["logistics"], city: "Berlin", size: "large" },
    goal: { purpose: "Digitalise the warehouse management", durationMonths: 18 },
    answers: { alreadyStarted: false, employees: 1200, turnoverEur: 300_000_000, partOfGroup: true, deMinimisLast3YearsEur: null },
    expert: "Digitalbonus: no (not Bavaria, not SME). Forschungszulage: no (no R&D purpose).",
  },
];

const grants: Grant[] = JSON.parse(readFileSync(new URL("../data/grants.json", import.meta.url), "utf8"));
const dry = process.argv.includes("--dry");
const icon = { met: "✓", missing: "✗", ask: "?" } as const;

for (const id of PROGRAMMES) {
  const grant = grants.find((g) => g.id === id);
  if (!grant) { console.log(`Programme ${id} is not in data/grants.json – skipped.`); continue; }
  console.log(`\n=== ${grant.title}`);
  for (const c of CASES) {
    const request = buildRequest(grant, c.profile, c.goal, c.answers);
    if (dry) { console.log(JSON.stringify(request, null, 2)); process.exit(0); }
    const marks = marksFrom(criteriaFor(grant), yesProbabilities(await askJev(request)));
    console.log(`\n${c.profile.companyName}: ${eligibilityFor(marks).headline}`);
    for (const m of marks) console.log(`  ${icon[m.status]} ${m.requirement} (${m.evidence})`);
    console.log(`  Expert expects: ${c.expert}`);
  }
}
