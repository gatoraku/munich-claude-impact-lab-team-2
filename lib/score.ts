import type { RequirementMark } from "./types";

const POINTS = { met: 1, ask: 0.5, missing: 0 };
const MISSING_MANDATORY_CAP = 30;

/**
 * 0..100: the weighted share of requirements covered. Mandatory ones count three times as much as
 * optional ones; "ask" earns half. One missing mandatory requirement would exclude the bidder, so it
 * caps the score at 30. Null when there is nothing to score.
 */
export function scoreMatch(marks: RequirementMark[]): number | null {
  if (!marks.length) return null;
  let earned = 0;
  let total = 0;
  for (const m of marks) {
    const weight = m.mandatory ? 3 : 1;
    total += weight;
    earned += weight * POINTS[m.status];
  }
  const score = Math.round((100 * earned) / total);
  return marks.some((m) => m.mandatory && m.status === "missing") ? Math.min(score, MISSING_MANDATORY_CAP) : score;
}
