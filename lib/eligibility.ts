// Says in plain words how well the company fits the conditions. We never say "eligible": only the buyer or funding body decides.
// Only code decides, from the checked requirements.
import type { Eligibility, RequirementMark } from "./types";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function eligibilityFor(marks: RequirementMark[]): Eligibility {
  const met = marks.filter((m) => m.status === "met").length;
  const toConfirm = marks.filter((m) => m.status === "ask").length;
  const missing = marks.filter((m) => m.status === "missing").length;
  const numbers = { met, toConfirm, missing };
  const must = marks.filter((m) => m.mandatory);
  const blocking = must.filter((m) => m.status === "missing").map((m) => m.requirement);

  if (!marks.length)
    return { ...numbers, level: "unknown", headline: "We can't tell yet", reason: "The notice lists no requirements we can check. Please read the official documents.", blocking };
  if (blocking.length)
    return { ...numbers, level: "unlikely", headline: "Probably not a fit yet", reason: `${count(blocking.length, "required condition is", "required conditions are")} missing from your profile.`, blocking };
  // Everything open is not a pass: nothing has been checked yet.
  if (!met && !missing)
    return { ...numbers, level: "unknown", headline: "Not checked yet", reason: `${toConfirm === 1 ? "The only point is" : `All ${toConfirm} points are`} still open. This is not a pass.`, blocking };
  if (must.some((m) => m.status === "ask") || met === 0)
    return { ...numbers, level: "possible", headline: "Possible fit, some points open", reason: met
      ? `${count(met, "requirement", "requirements")} met, ${toConfirm} still to confirm${missing ? `, ${missing} optional missing` : ""}.`
      : `Nothing is confirmed yet. ${count(toConfirm, "point is", "points are")} still open, so please add more about your company.`, blocking };
  return { ...numbers, level: "likely", headline: "Good possible fit", reason: `You meet ${must.length ? `the ${count(must.length, "required condition", "required conditions")}` : `${met} of ${marks.length} requirements`} we checked. The official documents may ask for more.`, blocking };
}
