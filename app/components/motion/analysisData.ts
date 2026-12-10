/** Pure helpers for the analysis graph. No network, no rendering. */

export interface GraphItemLike { id: string; t: string; f: string; d: string; h: number[] }
export interface GraphHubLike { id: string; label: string; kind: string }
export interface MembershipLike { item: GraphItemLike; hub: string }

const membershipKey = (m: MembershipLike) => `${m.item.id}::${m.hub}`;

/** Theme-hub labels for one snapshot item, in hub order. Place hubs are left out of this graph. */
export function themeHubsOf(item: GraphItemLike, hubs: GraphHubLike[]): string[] {
  return item.h.map((i) => hubs[i]).filter((h): h is GraphHubLike => Boolean(h) && h.kind === "theme").map((h) => h.label);
}

/**
 * Up to `cap` rendered dots. Matched programmes keep every theme membership first,
 * then the rest is taken round-robin per hub so no hub is silently emptied.
 */
export function sampleMemberships(items: GraphItemLike[], hubs: GraphHubLike[], matchedIds: Set<string>, cap = 600): MembershipLike[] {
  const all = items.flatMap((item) => themeHubsOf(item, hubs).map((hub) => ({ item, hub })));
  const picked: MembershipLike[] = [];
  const seen = new Set<string>();
  const take = (m: MembershipLike) => {
    if (picked.length < cap && !seen.has(membershipKey(m))) { picked.push(m); seen.add(membershipKey(m)); }
  };
  for (const m of all.filter((x) => matchedIds.has(x.item.id))) take(m);
  const groups = new Map<string, MembershipLike[]>();
  for (const m of all) (groups.get(m.hub) ?? groups.set(m.hub, []).get(m.hub)!).push(m);
  let added = true;
  while (picked.length < cap && added) {
    added = false;
    for (const g of groups.values()) {
      const next = g.find((m) => !seen.has(membershipKey(m)));
      if (next && picked.length < cap) { take(next); added = true; }
    }
  }
  return picked;
}

const wordsOf = (s: string) => s.toLowerCase().split(/[^a-zà-ÿ0-9]+/).filter((w) => w.length >= 4);
/** Two words match when one is a prefix of the other (digital / digitalisation), never on short words. */
const sameWord = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));

/** Keyword match only: a hub counts when a service word and a hub-label (or hub-id) word match. */
export function matchedThemesForServices(services: string[], hubs: GraphHubLike[]): string[] {
  const serviceWords = services.flatMap(wordsOf);
  return hubs.filter((h) => h.kind === "theme")
    .filter((h) => [...wordsOf(h.label), ...wordsOf(h.id.replace(/^theme:/, ""))].some((hw) => serviceWords.some((sw) => sameWord(sw, hw))))
    .map((h) => h.label);
}

export interface RowLike { marks: { status: string }[] }

/** Only numbers that exist in the result: total marks, verified (met), still to confirm (ask), not met (missing). */
export function pipelineStats(rows: RowLike[]) {
  const marks = rows.flatMap((r) => r.marks);
  return {
    rows: rows.length,
    marks: marks.length,
    verified: marks.filter((m) => m.status === "met").length,
    toConfirm: marks.filter((m) => m.status === "ask").length,
    notMet: marks.filter((m) => m.status === "missing").length,
  };
}
