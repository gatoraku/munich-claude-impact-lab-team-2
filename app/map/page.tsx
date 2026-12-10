"use client";
import { useEffect, useMemo, useState } from "react";
import { DatabaseMap, type MapProgramme } from "../components/motion/DatabaseMap";
import { readMatrixCompany, type CompanyMarker } from "../components/motion/companyMarker";

interface GraphItem { id: string; t: string; k: string; f: string; d: string; u: string; ty?: string; h: number[] }
interface GraphCompany { name: string; city?: string; matches: { id: string }[] }
interface GraphFile {
  built: string;
  counts: { grants: number; cascade: number; tenders: number };
  hubs: { id: string; label: string; kind: string }[];
  items: GraphItem[];
  companies: GraphCompany[];
}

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
      <header className="site-head">
        <a className="brand" href="/">Funding and tender matrix</a>
        <ol className="steps" aria-label="Progress">
          {["Website", "Profile", "Matrix"].map((label) => <li key={label}>{label}</li>)}
        </ol>
      </header>

      <h1 style={{ fontFamily: "var(--font-serif)" }}>Database map</h1>
      <p style={{ color: "var(--ink-2)", maxWidth: "65ch" }}>
        Programmes and tenders in Karolina&apos;s snapshot of 10 Dec 2026, grouped by theme and place. One dot stands for one programme at one hub it is linked to, so a programme can appear at several hubs. Not a live count.
      </p>
      {data && (
        <p style={{ fontVariantNumeric: "tabular-nums" }}>
          In the snapshot (built {data.built}): {data.counts.grants.toLocaleString("en-GB")} grants, {data.counts.cascade} cascade calls, {data.counts.tenders} tenders.
          {" "}<a href="/data/graph-credit.txt">Data credit</a>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading the map data…</p>}

      {data && (
        <>
          <form style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", margin: "16px 0" }} onSubmit={(e) => e.preventDefault()}>
            <label style={{ display: "grid", gap: 4 }}>Theme
              <select value={theme} onChange={(e) => setTheme(e.target.value)} style={{ fontSize: 16, padding: "8px" }}>
                <option value="all">All themes</option>
                {themeHubs.map((h) => <option key={h.index} value={h.index}>{h.label}</option>)}
              </select>
            </label>
            <label style={{ display: "grid", gap: 4 }}>Kind
              <select value={kind} onChange={(e) => setKind(e.target.value)} style={{ fontSize: 16, padding: "8px" }}>
                <option value="all">All kinds</option>
                <option value="g">Grant</option>
                <option value="t">Tender</option>
                <option value="c">EU cascade call</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 4 }}>Search by title
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} style={{ fontSize: 16, padding: "8px" }} placeholder="Title words" />
            </label>
          </form>

          {!company && (
            <p style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              Demo companies:
              {data.companies.map((c) => (
                <button key={c.name} type="button" onClick={() => setCompany({ name: c.name, ids: c.matches.map((m) => m.id) })}
                  style={{ padding: "8px 12px", minHeight: 44, cursor: "pointer" }}>
                  {c.name} (demo company)
                </button>
              ))}
            </p>
          )}
          {company && (
            <p>
              Company marker: <strong>{company.name}</strong> — {matchedIds.size} matched programmes, their themes are highlighted in green.
              {" "}<button type="button" onClick={() => setCompany(null)} style={{ padding: "8px 12px", minHeight: 44, cursor: "pointer" }}>Clear marker</button>
            </p>
          )}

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
            <aside aria-label="Programme details" style={{ border: "1px solid var(--line)", borderRadius: "var(--r-md)", background: "var(--surface)", padding: 16, marginTop: 16 }}>
              <h2 style={{ fontFamily: "var(--font-serif)", marginTop: 0 }}>{selected.t}</h2>
              <p>Funder: {selected.f}</p>
              <p>Kind: {KIND_LABEL[selected.k] ?? selected.k}{selected.ty ? ` (${selected.ty})` : ""}</p>
              <p>Deadline: {selected.d || "No fixed date in the snapshot"}</p>
              <p>Hubs: {hubsOf(selected).join(", ") || "None in the snapshot"}</p>
              {safeUrl(selected.u)
                ? <p><a href={safeUrl(selected.u)!} target="_blank" rel="noreferrer noopener">Open the programme page</a></p>
                : <p>Link not available as a web address.</p>}
              <button type="button" onClick={() => setSelected(null)} style={{ padding: "8px 12px", minHeight: 44, cursor: "pointer" }}>Close details</button>
            </aside>
          )}

          <section aria-labelledby="top-ten" style={{ marginTop: 24 }}>
            <h2 id="top-ten" style={{ fontFamily: "var(--font-serif)" }}>Next deadlines in this selection (text list)</h2>
            <ol>
              {topTen.map((it) => (
                <li key={it.id} style={{ marginBottom: 6 }}>
                  {safeUrl(it.u)
                    ? <a href={safeUrl(it.u)!} target="_blank" rel="noreferrer noopener">{it.t}</a>
                    : it.t}
                  {" — "}{it.f}{it.d ? ` — deadline ${it.d}` : " — no fixed date"}
                </li>
              ))}
            </ol>
            {topTen.length === 0 && <p>No programmes match these filters.</p>}
          </section>
        </>
      )}

      <footer style={{ borderTop: "1px solid var(--line)", marginTop: 40, paddingTop: 16, color: "var(--ink-2)" }}>
        <p>Independent service. Not affiliated with the European Union or any funding body. Results are a first reading, not advice.</p>
        <p>Map data and idea: Karolina (issue 31, branch data-graph), snapshot built 2026-12-10. The marker just appears; nothing moves under reduced motion.</p>
        <p><a href="/imprint">Imprint</a> · <a href="/imprint#privacy">Privacy note</a></p>
      </footer>
    </main>
  );
}
