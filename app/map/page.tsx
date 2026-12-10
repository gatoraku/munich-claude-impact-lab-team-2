"use client";
import { SiteFoot } from "../components/SiteFoot";
import { SiteHead } from "../components/SiteHead";
import { useEffect, useMemo, useState } from "react";
import { DatabaseMap, type MapProgramme } from "../components/motion/DatabaseMap";
import { readMatrixCompany, type CompanyMarker } from "../components/motion/companyMarker";
import { Building2, CalendarClock, Coins, FileText, Landmark, Megaphone, Search, Tag, X } from "lucide-react";
import css from "./map.module.css";
import { Icon } from "../ui/Icon";

interface GraphItem { id: string; t: string; k: string; f: string; d: string; u: string; ty?: string; h: number[] }
interface GraphCompany { name: string; city?: string; matches: { id: string }[] }
interface GraphFile {
  built: string;
  counts: { grants: number; cascade: number; tenders: number };
  hubs: { id: string; label: string; kind: string }[];
  items: GraphItem[];
  companies: GraphCompany[];
}

const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : iso);
const KIND_LABEL: Record<string, string> = { g: "Grant", t: "Tender", c: "EU cascade call" };
const safeUrl = (u: string) => (/^https?:\/\//i.test(u.trim()) ? u.trim() : null);

/** Soonest deadline first; items without a deadline go last, then by title. */
function byDeadline(a: GraphItem, b: GraphItem) {
  if (a.d && b.d) return a.d.localeCompare(b.d);
  if (a.d) return -1;
  if (b.d) return 1;
  return a.t.localeCompare(b.t);
}

/** One rendered dot per programme-to-hub membership: an item linked to three hubs can appear at all three. */
export interface Membership { item: GraphItem; hub: string }
const membershipKey = (m: Membership) => `${m.item.id}::${m.hub}`;

/**
 * Sample up to `cap` rendered dots from actual hub memberships, round-robin per hub so
 * every hub keeps dots, deadline-soon first. Memberships of matched items go first.
 * The cap counts rendered dots; a programme may account for several of them.
 */
function samplePerHub(items: GraphItem[], hubsOf: (it: GraphItem) => string[], matched: Set<string>, cap = 600): Membership[] {
  const memberships = items.flatMap((item) => hubsOf(item).map((hub) => ({ item, hub })));
  const picked: Membership[] = [];
  const seen = new Set<string>();
  const take = (m: Membership) => {
    if (picked.length < cap && !seen.has(membershipKey(m))) { picked.push(m); seen.add(membershipKey(m)); }
  };
  for (const m of memberships.filter((x) => matched.has(x.item.id)).sort((a, b) => byDeadline(a.item, b.item))) take(m);
  const groups = new Map<string, Membership[]>();
  for (const m of memberships) (groups.get(m.hub) ?? groups.set(m.hub, []).get(m.hub)!).push(m);
  for (const g of groups.values()) g.sort((a, b) => byDeadline(a.item, b.item));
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

export default function MapPage() {
  const [data, setData] = useState<GraphFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState("all");
  const [kind, setKind] = useState("all");
  const [query, setQuery] = useState("");
  const [company, setCompany] = useState<CompanyMarker | null>(null);
  const [selected, setSelected] = useState<GraphItem | null>(null);

  useEffect(() => {
    fetch("/data/graph.json")
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d: GraphFile) => setData(d))
      .catch(() => setError("The database map data could not be loaded. Please try again."));
    setCompany(readMatrixCompany());
  }, []);

  const themeHubs = useMemo(() => (data ? data.hubs.map((h, i) => ({ ...h, index: i })).filter((h) => h.kind === "theme") : []), [data]);
  /** Every hub an item is linked to, in graph order: theme hubs and place hubs alike. Nothing is dropped. */
  const hubsOf = useMemo(() => {
    if (!data) return (_it: GraphItem): string[] => [];
    return (it: GraphItem) => it.h.map((idx) => data.hubs[idx]?.label).filter((l): l is string => Boolean(l));
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.items.filter((it) =>
      (kind === "all" || it.k === kind) &&
      (theme === "all" || it.h.includes(Number(theme))) &&
      (!q || it.t.toLowerCase().includes(q)));
  }, [data, kind, theme, query]);

  const matchedIds = useMemo(() => new Set(company?.ids ?? []), [company]);
  const sampled = useMemo(() => samplePerHub(filtered, hubsOf, matchedIds), [filtered, hubsOf, matchedIds]);
  /** Defined counts: rendered dots are memberships; unique programmes are distinct item ids behind them. */
  const uniqueSampled = useMemo(() => new Set(sampled.map((m) => m.item.id)).size, [sampled]);
  /** Distinct item ids, not rows: the snapshot holds 2,043 rows but fewer distinct ids, so "unique" counts ids. */
  const uniqueFiltered = useMemo(() => new Set(filtered.map((it) => it.id)).size, [filtered]);
  const totalMemberships = useMemo(
    () => filtered.reduce((n, it) => n + hubsOf(it).length, 0),
    [filtered, hubsOf],
  );
  const programmes: MapProgramme[] = useMemo(
    () => sampled.map((m) => ({ id: m.item.id, title: m.item.t, theme: m.hub, funder: m.item.f, deadline: m.item.d || null })),
    [sampled],
  );
  const mapThemes = useMemo(() => {
    if (!data) return [];
    const present = new Set(sampled.map((m) => m.hub));
    return data.hubs.map((h) => h.label).filter((l) => present.has(l));
  }, [data, sampled]);
  const matchedThemes = useMemo(
    () => [...new Set(sampled.filter((m) => matchedIds.has(m.item.id)).map((m) => m.hub))],
    [sampled, matchedIds],
  );
  const topTen = useMemo(() => [...filtered].sort(byDeadline).slice(0, 10), [filtered]);

  return (
    <main className="page">
      <SiteHead />

      <h1 className="page-title">Database map</h1>
      <p className={css.intro}>Every dot is a grant or a tender. They are grouped by theme and by place.</p>
      {data && (
        <ul className={css.stats}>
          <li><span className={css.badge}><Coins size={20} aria-hidden="true" /></span><span><b>{data.counts.grants.toLocaleString("en-GB")}</b>grants</span></li>
          <li><span className={css.badge}><FileText size={20} aria-hidden="true" /></span><span><b>{data.counts.tenders.toLocaleString("en-GB")}</b>tenders on this map</span></li>
          <li><span className={css.badge}><Megaphone size={20} aria-hidden="true" /></span><span><b>{data.counts.cascade}</b>calls from EU projects</span></li>
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading the map data…</p>}

      {data && (
        <>
          <form className={css.tools} onSubmit={(e) => e.preventDefault()}>
            <div className={css.filters}>
              <label><span><Icon of={Search} size={16} />Search</span>
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Words in the title" />
              </label>
              <label><span><Icon of={Tag} size={16} />Theme</span>
                <select value={theme} onChange={(e) => setTheme(e.target.value)}>
                  <option value="all">All themes</option>
                  {themeHubs.map((h) => <option key={h.index} value={h.index}>{h.label}</option>)}
                </select>
              </label>
              <label><span><Icon of={Landmark} size={16} />Kind</span>
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option value="all">All kinds</option>
                  <option value="g">Grant</option>
                  <option value="t">Tender</option>
                  <option value="c">EU project call</option>
                </select>
              </label>
            </div>
            {company
              ? <p className={css.who}><b>{company.name}</b> {matchedIds.size} matches. Their themes are green. <button type="button" className={css.chip} onClick={() => setCompany(null)}><X size={16} aria-hidden="true" />Clear</button></p>
              : <p className={css.who}>Show matches for an example {data.companies.map((c) => (
                <button key={c.name} type="button" className={css.chip} onClick={() => setCompany({ name: c.name, ids: c.matches.map((m) => m.id) })}><Building2 size={16} aria-hidden="true" />{c.name}</button>
              ))}</p>}
          </form>

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
            <DatabaseMap
              programmes={programmes}
              themes={mapThemes}
              matchedThemes={matchedThemes}
              companyLabel={company ? company.name : "No company selected"}
              caption={`Showing ${sampled.length} dots for ${uniqueSampled} unique programmes, sampled from ${totalMemberships} programme-to-hub links across ${uniqueFiltered} unique programmes matching the filters. One dot stands for one programme at one hub it is linked to, so a programme can appear at several hubs. Snapshot of 10 Dec 2026, at most 600 dots, not a live or current count.`}
              onSelect={(p) => setSelected(data.items.find((i) => i.id === p.id) ?? null)}
            />
          </div>

          {selected && (
            <aside aria-label="Programme details" className={css.card}>
              <h2>{selected.t}</h2>
              <p>Funder: {selected.f}</p>
              <p>Kind: {KIND_LABEL[selected.k] ?? selected.k}{selected.ty ? ` (${selected.ty})` : ""}</p>
              <p>Deadline: {selected.d ? day(selected.d) : "No fixed date in the snapshot"}</p>
              <p>Hubs: {hubsOf(selected).join(", ") || "None in the snapshot"}</p>
              {safeUrl(selected.u)
                ? <p><a href={safeUrl(selected.u)!} target="_blank" rel="noreferrer noopener">Open the programme page</a></p>
                : <p>Link not available as a web address.</p>}
              <button type="button" className="btn btn-quiet" onClick={() => setSelected(null)}>Close details</button>
            </aside>
          )}

          <section aria-labelledby="top-ten" className={css.card}>
            <h2 id="top-ten"><CalendarClock size={20} aria-hidden="true" />Next deadlines</h2>
            <ol className={css.list}>
              {topTen.map((it) => (
                <li key={it.id}>
                  {safeUrl(it.u) ? <a href={safeUrl(it.u)!} target="_blank" rel="noreferrer noopener">{it.t}</a> : <span>{it.t}</span>}
                  <time>{it.d ? day(it.d) : "No fixed date"}</time>
                  <small>{it.f}</small>
                </li>
              ))}
            </ol>
            {topTen.length === 0 && <p>No programmes match these filters.</p>}
          </section>
          <p className={css.credit}>Saved on 10 December 2026, not a live count. <a href="/data/graph-credit.txt">Data credit</a></p>
        </>
      )}

      <SiteFoot />
    </main>
  );
}
