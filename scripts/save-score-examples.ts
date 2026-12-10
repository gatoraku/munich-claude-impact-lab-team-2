// Saves the example results of the application score. Run: bun --env-file=.env scripts/save-score-examples.ts
// The companies are invented. The tender and the grant are real.
import { readScoreRequest, scoreApplication } from "../lib/application-score";

const EXAMPLES = [
  { id: "826634-2026", text: `Muster Security GmbH is an IT security company in Nuremberg with 18 employees.

We have much experience with penetration tests and work to a high standard.

Reference 1: In 2025 we tested the citizen portal of a German city. The project took 14 person-days, ran in Germany and in German, and is finished.

Reference 2: In 2024 we tested the online banking of a savings bank in Bavaria in 9 person-days, also in German. The project is finished.

Our yearly net turnover with penetration tests was 290,000 euros in 2023, 310,000 euros in 2024 and 340,000 euros in 2025.

We have business liability insurance.` },
  { id: "fdb-bund-bmds-digital-to-tech-products", text: `Muster Robotics GmbH is a young company in Dresden with 12 employees.

We want to turn our research on safe robot arms into a product. The software already works in our laboratory.

With the funding we will build a first version for customers and test it with a partner. The project will take 18 months.

Our product is innovative and has a large market.` },
];

const examples = [];
for (const e of EXAMPLES) {
  const result = await scoreApplication(readScoreRequest(e));
  console.log(result.programme.title, result.score, "->", result.afterFixes, result.points.map((p) => `${p.status}: ${p.requirement}`), result.forms.map((f) => f.name));
  examples.push({ ...e, result });
}
await Bun.write(new URL("../data/score-examples.json", import.meta.url), JSON.stringify({ savedAt: new Date().toISOString(), examples }, null, 1) + "\n");
