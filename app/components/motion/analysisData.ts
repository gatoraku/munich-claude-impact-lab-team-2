import type { MatrixRow } from "@/lib/matrix";
/** Pure helpers for the analysis graph. No network, no rendering. */

/** Programme type from the snapshot: grant, tender or cascade call. Drives the node SHAPE. */
export type ItemType = "g" | "t" | "c";
export interface GraphItemLike { id: string; t: string; f: string; d: string; h: number[]; u?: string; k?: ItemType }
export interface GraphHubLike { id: string; label: string; kind: string }
export interface MembershipLike { item: GraphItemLike; hub: string }

/**
 * Ten theme-hue fills for the REST state, chosen for perceptual separation at low saturation
 * (see docs/ui-notes/database-view-proposal.md §3). These group by theme family; they are never
 * a ranking. The graph overrides theme colour with blue when a result is selected.
 */
export const THEME_HUES: Record<string, string> = {
  "Digital & IT": "#2E6F9E",
  "Research & innovation": "#5B4B9E",
  "Energy & environment": "#2F7D57",
  "Consulting & services": "#9E6B2F",
  "Training & education": "#8A4F7D",
  "Founding": "#B05545",
  "Investment & equipment": "#4A7A2E",
  "Hiring & staff": "#2F7E86",
  "Export & markets": "#9E8A2E",
  "Other supplies & services": "#6B7280",
};
/** The catch-all hue, used when a hub label is not one of the ten themes. */
export const THEME_HUE_FALLBACK = "#6B7280";
export const themeHue = (label: string): string => THEME_HUES[label] ?? THEME_HUE_FALLBACK;

/** One aggregated cross-theme edge: N programmes sit in BOTH `a` and `b`. Honest by construction. */
export interface BackboneEdge { a: string; b: string; weight: number }

/**
 * The real cross-theme backbone: one edge per distinct theme-pair, weight = number of items that
 * sit in both themes. Place hubs are excluded (this graph is theme-only), so this returns the 35
 * theme-pair edges measured in the proposal doc, never one line per shared item. Deterministic:
 * sorted heaviest-first so stroke-width scaling and screenshots are reproducible.
 */
export function backboneEdges(items: GraphItemLike[], hubs: GraphHubLike[]): BackboneEdge[] {
  const labelOf = new Map<number, string>();
  hubs.forEach((h, i) => { if (h.kind === "theme") labelOf.set(i, h.label); });
  const weight = new Map<string, number>();
  for (const it of items) {
    const themes = [...new Set(it.h.filter((i) => labelOf.has(i)))].sort((x, y) => x - y);
    for (let a = 0; a < themes.length; a++)
      for (let b = a + 1; b < themes.length; b++) {
        const key = themes[a] + "," + themes[b];
        weight.set(key, (weight.get(key) ?? 0) + 1);
      }
  }
  return [...weight.entries()]
    .map(([key, w]) => { const [a, b] = key.split(",").map(Number); return { a: labelOf.get(a)!, b: labelOf.get(b)!, weight: w }; })
    .sort((x, y) => y.weight - x.weight);
}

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

export type Heat = 0 | 1 | 2 | 3;

/**
 * Graded relevance of one snapshot item to the approved profile, honest signals only:
 * 3 = the programme is in the result rows; 2 = a service word matches its title word;
 * 1 = a service word matches its hub word, or it sits at a hub a matched programme uses; 0 = neither.
 * Colour from this is keyword closeness, never the checked fit from the table.
 */
export function relevanceTier(item: GraphItemLike, hubs: GraphHubLike[], services: string[], matchedIds: Set<string>, matchedHubs: Set<string>): Heat {
  if (matchedIds.has(item.id)) return 3;
  const serviceWords = services.flatMap(wordsOf);
  if (serviceWords.some((sw) => wordsOf(item.t).some((iw) => sameWord(sw, iw)))) return 2;
  const hubWords = item.h.flatMap((i) => { const h = hubs[i]; return h ? [...wordsOf(h.label), ...wordsOf(h.id.replace(/^theme:/, ""))] : []; });
  if (serviceWords.some((sw) => hubWords.some((iw) => sameWord(sw, iw)))) return 1;
  if (themeHubsOf(item, hubs).some((h) => matchedHubs.has(h))) return 1;
  return 0;
}

const FIT_RANK: Record<string, number> = { likely: 0, possible: 1, unknown: 2, unlikely: 3 };
/** Strongest first, stable; only these get a drawn label, the rest stay on hover, focus and the list. */
export function topLabels<T extends { fit: string }>(highlights: T[], count = 3): T[] {
  return [...highlights].sort((a, b) => (FIT_RANK[a.fit] ?? 4) - (FIT_RANK[b.fit] ?? 4)).slice(0, count);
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

export interface Programme {
  id: string; rowId?: string; external?: boolean; title: string; funder: string;
  deadline?: string | null; url?: string; type: ItemType; hub: string; hubs: string[]; heat: Heat;
}

export interface GraphFile { built: string; counts: { grants: number; cascade: number; tenders: number }; hubs: GraphHubLike[]; items: GraphItemLike[] }

export function buildGraphView(data: GraphFile, services: string[], rows: MatrixRow[], demo = false) {
  const byId = new Map(rows.map(row => [row.id, row]));
  const joined = new Set<MatrixRow>();
  const programmes: Programme[] = data.items.map((it, i) => {
    const row = byId.get(it.id);
    // Example IDs can coincide with unrelated snapshot records.
    const match = row && !joined.has(row) && (!demo || it.t === row.title || it.u === row.url) ? row : undefined;
    if (match) joined.add(match);
    return {
      id: 'item-' + i, rowId: match?.id, title: match?.title ?? it.t,
      funder: it.f, deadline: it.d, url: it.u, type: it.k ?? "g",
      hub: themeHubsOf(it, data.hubs)[0] ?? "", hubs: it.h.map(h => data.hubs[h].label),
      heat: relevanceTier(it, data.hubs, services, EMPTY_IDS, EMPTY_IDS),
    };
  });
  for (const r of rows) {
    if (!joined.has(r)) programmes.push({
      id: 'row-' + r.id, rowId: r.id, title: r.title, funder: r.org, deadline: r.deadline,
      url: r.url, type: r.kind === "grant" ? "g" : "t", hub: "", hubs: [], external: true,
      heat: relevanceTier({id: r.id, t: r.title, f: r.org, d: "", h: []}, data.hubs, services, EMPTY_IDS, EMPTY_IDS),
    });
  }
  return { programmes, hubs: data.hubs.filter(h => h.kind === "theme").map(h => h.label),
    backbone: backboneEdges(data.items, data.hubs) };
}
const EMPTY_IDS = new Set<string>();
