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

/** Sample up to `cap` dots, round-robin per hub so every hub keeps dots, deadline-soon first. Matched items go first. */
function samplePerHub(items: GraphItem[], hubLabel: (it: GraphItem) => string, matched: Set<string>, cap = 600): GraphItem[] {
  const picked: GraphItem[] = [];
  const seen = new Set<string>();
  for (const it of items.filter((i) => matched.has(i.id)).sort(byDeadline)) {
    if (picked.length < cap && !seen.has(it.id)) { picked.push(it); seen.add(it.id); }
  }
  const groups = new Map<string, GraphItem[]>();
  for (const it of items) (groups.get(hubLabel(it)) ?? groups.set(hubLabel(it), []).get(hubLabel(it))!).push(it);
  for (const g of groups.values()) g.sort(byDeadline);
  let added = true;
  while (picked.length < cap && added) {
    added = false;
    for (const g of groups.values()) {
      const next = g.find((i) => !seen.has(i.id));
      if (next && picked.length < cap) { picked.push(next); seen.add(next.id); added = true; }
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
  const primaryLabel = useMemo(() => {
    if (!data) return () => "Other";
    return (it: GraphItem) => data.hubs[it.h[0]]?.label ?? "Other";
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
  const sampled = useMemo(() => samplePerHub(filtered, primaryLabel, matchedIds), [filtered, primaryLabel, matchedIds]);
  const programmes: MapProgramme[] = useMemo(
    () => sampled.map((it) => ({ id: it.id, title: it.t, theme: primaryLabel(it), funder: it.f, deadline: it.d || null })),
    [sampled, primaryLabel],
  );
  const mapThemes = useMemo(() => {
    if (!data) return [];
    const present = new Set(sampled.map(primaryLabel));
    return data.hubs.map((h) => h.label).filter((l) => present.has(l));
  }, [data, sampled, primaryLabel]);
  const matchedThemes = useMemo(
    () => [...new Set(sampled.filter((i) => matchedIds.has(i.id)).map(primaryLabel))],
    [sampled, matchedIds, primaryLabel],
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
        Programmes and tenders in Karolina&apos;s snapshot of 10 Dec 2026, grouped by theme and place. Dots are programmes in that snapshot, not a live count.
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
              caption={`Showing ${sampled.length} of ${filtered.length} programmes. Dots are programmes in Karolina's snapshot of 10 Dec 2026, sampled per theme and place (soonest deadline first), at most 600 dots. Not a live or current count.`}
              onSelect={(p) => setSelected(data.items.find((i) => i.id === p.id) ?? null)}
            />
          </div>

          {selected && (
            <aside aria-label="Programme details" style={{ border: "1px solid var(--line)", borderRadius: "var(--r-md)", background: "var(--surface)", padding: 16, marginTop: 16 }}>
              <h2 style={{ fontFamily: "var(--font-serif)", marginTop: 0 }}>{selected.t}</h2>
              <p>Funder: {selected.f}</p>
              <p>Kind: {KIND_LABEL[selected.k] ?? selected.k}{selected.ty ? ` (${selected.ty})` : ""}</p>
              <p>Deadline: {selected.d || "No fixed date in the snapshot"}</p>
              <p>Hub: {primaryLabel(selected)}</p>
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
      </footer>
    </main>
  );
}
