// Saves the buyer check for two open tenders, so the demo works without wifi. Needs the API key.
// Run: bun scripts/save-buyer-examples.ts
import { writeFile } from "node:fs/promises";
import { checkTenderForBuyer, readBuyerRequest } from "../lib/buyer";

const IDS = ["826634-2026", "857653-2026"]; // Bundesbank penetration tests, the same tender as in the AWARE7 story; Leipzig AI platform
const checks = await Promise.all(IDS.map((tenderId) => checkTenderForBuyer(readBuyerRequest({ tenderId }))));
await writeFile(new URL("../data/buyer-examples.json", import.meta.url), `${JSON.stringify({ savedAt: new Date().toISOString(), checks }, null, 1)}\n`);
for (const c of checks) console.log(`${c.tender.title}: ${c.hurdles.length} hurdles, ${c.alreadyGood.length} good points`);
