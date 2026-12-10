"use client";
import { Fragment, useCallback, useMemo, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "next/navigation";
import type { Cell, MatrixRow } from "@/lib/matrix";
import { KEYWORD_HIT, SafeLink, setQuery, StatusMark, statusLabel } from "./ui";
import { langOf, licenceOf } from "./validate";
import { Star } from "./Stars";
import { findQuote } from "./quote";
import { exportFileName, matrixToMarkdown } from "@/lib/export";
import { Analysis } from "./Analysis";

const ICON = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: false } as const;

const EXPERT: [keyof MatrixRow["expert"], string][] = [["applicant", "Who may apply"], ["purpose", "Purpose"], ["size", "Size"], ["region", "Region"], ["timing", "Timing"], ["status", "Status"]];
const KEYWORD: [keyof MatrixRow["keyword"], string][] = [["topic", "Topic"], ["region", "Region"], ["size", "Size"], ["timing", "Timing"], ["type", "Funding type"]];
const HINT_FOR: Partial<Record<keyof MatrixRow["expert"], keyof MatrixRow["keyword"]>> = { purpose: "topic", region: "region", size: "size", timing: "timing" };

const FILTERS = {
  type: [["all", "Grants and tenders"], ["grant", "Grants"], ["tender", "Tenders"]],
  level: [["all", "All levels"], ["eu", "EU"], ["federal", "Federal"], ["state", "State"]],
  fit: [["all", "Any fit"], ["fits", "Likely or possible fit"], ["likely", "Good possible fit"], ["possible", "Possible fit"], ["unlikely", "Probably not a fit"], ["unknown", "Can't tell yet"]],
} as const;
const LEVEL: Record<string, string> = { eu: "EU", federal: "Federal", state: "State" };
const RECOMMENDATIONS: [string, string][] = [
  ["Do research and make it visible", "Run development as planned projects with a novelty claim and a technical risk, and show it publicly."],
  ["Think European", "Find a partner in another European country and check EU calls such as Eurostars alongside German ones."],
  ["Cooperate with a university or research institute", "A research partner opens cooperation projects and innovation vouchers."],
  ["Apply first, then start", "Do not sign supply or service contracts before the application."],
  ["Combine funding", "Stack a grant, a promotional loan and the Forschungszulage, after checking the cumulation rules."],
  ["Plan your de-minimis budget", "Use the €300,000 in three years for the programmes that pay most."],
  ["Protect your inventions", "Patents and utility models open WIPANO and count as R&D evidence."],
  ["Claim the Forschungszulage for past years", "R&D already done can still be claimed; financial year 2022 is due by 31 December 2026."],
  ["Sort out a crisis first", "A company in difficulty is excluded from most aid. Talk to a restructuring adviser first."],
  ["A rejection is not the end", "Ask for the reasons in writing and have them checked by a lawyer."],
  ["After approval, document everything", "Keep timesheets, invoices and the project log from day one, and meet every reporting deadline."],
];
const DUE = "2026-12-31";
const GLYPH: Record<string, string> = { met: "✓", ask: "?", missing: "✕", info: "i" };

/** Expert cell. A still-open (ask, not checked) cell may carry a quiet keyword hint; verified cells never change. */
function ExpertCellView({ row, colKey, cell }: { row: MatrixRow; colKey: keyof MatrixRow["expert"]; cell: Cell }) {
  const hintKey = HINT_FOR[colKey];
  const hint = cell.status === "ask" && cell.note === "Not checked yet" && hintKey ? row.keyword[hintKey] : null;
  return (
    <span className="cell-stack">
      <StatusMark cell={cell} />
      <span className="cell-word">{statusLabel(cell)}</span>
      {hint && hint.status === "met" && <span className="keyword-hint" title={"Keyword view: " + hint.note}>keyword match, not checked</span>}
    </span>
  );
}

export function Matrix({ rows, notes, company, purpose, profileLines, onEdit, source }: { source?: string; rows: MatrixRow[]; notes: string[]; company: string; purpose?: string; profileLines?: string[]; onEdit: () => void }) {
  const q = useSearchParams();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); }, []);
  const pick = <K extends keyof typeof FILTERS>(k: K) => {
    const v = q.get(k);
    return (FILTERS[k] as readonly (readonly [string, string])[]).some(([x]) => x === v) ? v! : FILTERS[k][0][0];
  };
  const view = q.get("view") === "keyword" ? "keyword" : "expert";
  const type = pick("type"), level = pick("level"), fit = pick("fit");
  const fundingTypes = [...new Set(rows.flatMap((r) => r.fundingTypes))].sort();
  const funding = fundingTypes.includes(q.get("funding") ?? "") ? q.get("funding")! : "all";
  const manual = useRef(false);
  const set = (k: string, v: string, dflt: string) => { manual.current = true; setQuery({ [k]: v === dflt ? null : v }); };
  const [open, setOpen] = useState<string | null>(null);
  const [litId, setLitId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [exported, setExported] = useState("");

  // Export everything we have, never only the filtered rows.
  const exportDoc = () => {
    const today = new Date().toLocaleDateString("sv-SE"); // local yyyy-mm-dd
    return { today, md: matrixToMarkdown({ companyName: company, purpose: purpose ?? "", rows, notes, today, profileLines }) };
  };
  const say = (msg: string) => { setExported(msg); setTimeout(() => setExported((m) => (m === msg ? "" : m)), 5000); };
  async function copyMarkdown() {
    const { md } = exportDoc();
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      // No clipboard API (older browser or not a secure origin): select a hidden textarea and copy that.
      const ta = document.createElement("textarea");
      ta.value = md; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      if (!ok) { say("Copying was blocked by the browser. Use Download .md instead."); return; }
    }
    say("Copied as Markdown. All " + rows.length + " rows, not only the filtered ones.");
  }
  function downloadMarkdown() {
    const { md, today } = exportDoc();
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = exportFileName(company, today);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say("Downloaded " + a.download + ".");
  }

  const cols = view === "keyword" ? KEYWORD : EXPERT;
  const shown = useMemo(() => rows.filter((r) =>
    (type === "all" || r.kind === type) && (level === "all" || r.level === level) && (fit === "all" || r.fit === fit || (fit === "fits" && (r.fit === "likely" || r.fit === "possible"))) && (funding === "all" || r.fundingTypes.includes(funding))), [rows, type, level, fit, funding]);
  const land = useCallback(() => {
    const params = new URLSearchParams(location.search);
    if (manual.current || ["type", "level", "fit", "funding"].some(k => params.has(k))) return;
    const shortlist = rows.filter(r => r.fit === "likely" || r.fit === "possible");
    const focus = shortlist.length ? shortlist : rows;
    const first = focus[0];
    if (!first) return;
    setQuery({
      fit: shortlist.length ? "fits" : null,
      type: focus.every(r => r.kind === first.kind) ? first.kind : null,
      level: focus.every(r => r.level === first.level) ? first.level : null,
    });
  }, [rows]);
  const graphFilters = <>
    <Select label="Type" value={type} options={FILTERS.type} onChange={v => set("type", v, "all")} />
    <Select label="Level" value={level} options={FILTERS.level} onChange={v => set("level", v, "all")} />
    <Select label="Fit" value={fit} options={FILTERS.fit} onChange={v => set("fit", v, "all")} />
  </>;
  const watch = rows.filter((r) => r.warning);
  const daysLeft = Math.ceil((Date.parse(DUE) - Date.parse(new Date().toISOString().slice(0, 10))) / 86_400_000);
  const kw = view === "keyword";
  const cellsOf = (r: MatrixRow) => cols.map(([k, label]) => [label, (view === "keyword" ? r.keyword : r.expert)[k as never] as Cell, k] as const);
  const fits = rows.filter((r) => r.fit === "likely" || r.fit === "possible").length;
  const confirm = rows.filter((r) => Object.values(r.expert).some((c) => c.status === "ask")).length;
  const notChecked = rows.filter((r) => r.marks.length === 0).length;

  const onTabKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    set("view", view === "expert" ? "keyword" : "expert", "expert");
    setTimeout(() => document.getElementById(view === "expert" ? "tab-keyword" : "tab-expert")?.focus(), 0);
  };
  const reset = () => { manual.current = true; setQuery({ view: null, type: null, level: null, fit: null, funding: null }); };

  const renderDetail = (r: MatrixRow, detailId: string) => <Detail r={r} cells={cellsOf(r)} keyword={kw} detailId={detailId} />;

  return (
    <div className="matrix-screen">
      <div className="matrix-head">
        <div>
          <h1 ref={headingRef} tabIndex={-1}>Possible fits for {company || "your company"}</h1>
          {purpose && <p className="purpose-line">Purpose: {purpose}</p>}
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-quiet" onClick={copyMarkdown}>
            <svg {...ICON}><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></svg>
            Copy as Markdown
          </button>
          <button type="button" className="btn btn-quiet" onClick={downloadMarkdown}>
            <svg {...ICON}><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M4 21h16" /></svg>
            Download .md
          </button>
          <button type="button" className="btn btn-quiet" onClick={onEdit}>Edit the profile</button>
        </div>
      </div>
      <p className="export-status" role="status" aria-live="polite">{exported && <><span aria-hidden="true">✓ </span>{exported}</>}</p>

      <div className="summary-bar" role="group" aria-label="Summary">
        <span><strong className="num">{fits}</strong> likely or possible fits</span>
        <span><strong className="num">{confirm}</strong> points to confirm</span>
        <span><strong className="num">{watch.length}</strong> paused, prepare now</span>
        <span><strong className="num">{notChecked}</strong> not checked</span>
      </div>

      {rows.length > 0 && <Analysis source={source} filteredRows={shown} filters={graphFilters} onLand={land} company={company} profileLines={profileLines} rows={rows} litId={litId} onLit={setLitId} />}

      {notes.length > 0 && (
        <div className="notes" role="status">
          <p><strong>Some checks may be missing.</strong></p>
          <ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      )}

      <button type="button" className="filters-toggle" aria-expanded={filtersOpen} aria-controls="matrix-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
        {filtersOpen ? "▾" : "▸"} Filters
      </button>
      <div id="matrix-filters" className="filters-sticky" hidden={false}>
      <form className={"filters" + (filtersOpen ? " filters-open" : "")} aria-label="Filter the table" onSubmit={(e) => e.preventDefault()}>
        <div className="view-tabs" role="tablist" aria-label="View" onKeyDown={onTabKey}>
          {(["expert", "keyword"] as const).map((v) => (
            <button key={v} type="button" role="tab" id={"tab-" + v} aria-selected={view === v} tabIndex={view === v ? 0 : -1}
              className={"tab" + (view === v ? " tab-on" : "")} onClick={() => set("view", v, "expert")}>
              {v === "expert" ? "✓ Expert check" : "⌕ Keywords only"}
            </button>
          ))}
        </div>
        <Select label="Type" value={type} options={FILTERS.type} onChange={(v) => set("type", v, "all")} />
        <Select label="Level (grants)" value={level} options={FILTERS.level} onChange={(v) => set("level", v, "all")} />
        <Select label="Fit" value={fit} options={FILTERS.fit} onChange={(v) => set("fit", v, "all")} />
        <Select label="Funding type" value={funding} options={[["all", "Any funding type"], ...fundingTypes.map((f) => [f, f[0].toUpperCase() + f.slice(1)] as const)]} onChange={(v) => set("funding", v, "all")} />
        <button type="button" className="btn btn-quiet reset-btn" onClick={reset}>Reset filters</button>
      </form>
      </div>
      {level !== "all" && <p className="hint view-note">Level applies to grants. Tenders are hidden while a level is chosen.</p>}
      <p className="hint view-note keyword-warning">
        <StatusMark cell={{ status: "met", note: KEYWORD_HIT }} keyword /> <strong>{KEYWORD_HIT}:</strong> a hit from keywords only, never a verified pass.
        {view === "expert" ? " Expert columns are grouped automatically; a dash means not checked yet." : " Switch to Expert check for what the model verified against the text."}
      </p>
      <p className="count" aria-live="polite"><span className="num">{shown.length}</span> of <span className="num">{rows.length}</span> shown</p>

      {rows.length === 0 ? <p className="empty-box">No results were returned for this profile.</p> : (
      <>
      <div className="table-wrap" id="matrix-table">
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col" className="c-prog">Programme or notice</th>
              <th scope="col" className="c-fit">Fit</th>
              {cols.map(([k, label]) => <th scope="col" key={k} className="c-cell">{label}</th>)}
              <th scope="col" className="c-date">Deadline</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={cols.length + 3} className="empty">No rows match these filters.</td></tr>}
            {shown.map((r, ri) => {
              const key = r.kind + ":" + r.id, isOpen = open === key, detail = "detail-" + r.kind + "-" + r.id.replace(/[^a-zA-Z0-9-]/g, "");
              return (
                <Fragment key={key}>
                  <tr className={"row" + (isOpen ? " is-open" : "") + (r.warning ? " is-paused" : "")} style={{ animationDelay: (ri * 30) + "ms" }} onMouseEnter={() => setLitId(r.id)} onMouseLeave={() => setLitId(null)} onFocus={() => setLitId(r.id)} onBlur={() => setLitId(null)}>
                    <th scope="row" className="c-prog">
                      <button type="button" className="row-toggle" aria-expanded={isOpen} aria-controls={detail} onClick={() => setOpen(isOpen ? null : key)}>
                        <span className="chev" aria-hidden="true">›</span>
                        <span className="title">{r.title}</span>
                      </button>
                      <span className="meta">{r.kind === "grant" ? "Grant" : "Tender"}{r.level ? " · " + LEVEL[r.level] : ""} · {r.org}</span>
                      {r.warning && <span className="flag">Prepare now</span>}
                    </th>
                    <td className="c-fit">
                      <span className={"fit fit-" + r.fit}>{r.headline}</span>
                      {r.score != null ? <span className="score num">{r.score} / 100</span> : <span className="score-none">No score yet</span>}
                      <span className="scorebar" aria-hidden="true"><span style={{ width: (r.score ?? 0) + "%" }} /></span>
                    </td>
                    {cellsOf(r).map(([label, cell, k]) => (
                      <td key={label} className="c-cell">
                        {view === "expert" ? <ExpertCellView row={r} colKey={k as keyof MatrixRow["expert"]} cell={cell} /> : <span className="cell-stack"><StatusMark cell={cell} keyword /><span className="cell-word">{statusLabel(cell, true)}</span></span>}
                      </td>
                    ))}
                    <td className="c-date num">{r.deadline ?? "None given"}</td>
                  </tr>
                  <tr className="detail-row" hidden={!isOpen}>
                    <td colSpan={cols.length + 3} id={detail}>
                      {isOpen && renderDetail(r, detail)}
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="cards">
        {shown.length === 0 && <p className="empty-box">No rows match these filters.</p>}
        {shown.map((r) => {
          const key = r.kind + ":" + r.id, isOpen = open === key, detail = "card-" + r.kind + "-" + r.id.replace(/[^a-zA-Z0-9-]/g, "");
          return (
            <article key={key} className="prog-card" onMouseEnter={() => setLitId(r.id)} onMouseLeave={() => setLitId(null)} onFocus={() => setLitId(r.id)} onBlur={() => setLitId(null)}>
              <button type="button" className="row-toggle" aria-expanded={isOpen} aria-controls={detail} onClick={() => setOpen(isOpen ? null : key)}>
                <span className="chev" aria-hidden="true">›</span><span className="title">{r.title}</span>
              </button>
              <p className="meta">{r.kind === "grant" ? "Grant" : "Tender"}{r.level ? " · " + LEVEL[r.level] : ""} · {r.org}</p>
              <p><span className={"fit fit-" + r.fit}>{r.headline}</span> {r.score != null ? <span className="score num">{r.score} / 100</span> : <span className="score-none">No score yet</span>}</p>
              {!isOpen && <p className="card-marks">{cellsOf(r).map(([label, cell]) => <span key={label} className="card-mark"><StatusMark cell={cell} keyword={kw} /> {label}: {statusLabel(cell, kw)}</span>)}</p>}
              <div id={detail} hidden={!isOpen}>{isOpen && renderDetail(r, detail)}</div>
            </article>
          );
        })}
      </div>
      </>
      )}

      <div className="star-divider" aria-hidden="true"><Star size={12} /><Star size={12} /><Star size={12} /></div>

      <div className="below">
        <section className="card" aria-labelledby="watch">
          <h2 id="watch">Watch list: prepare now</h2>
          {watch.length === 0 ? <p className="muted">No paused programmes in these results.</p> : (
            <ul className="watch">
              {watch.map((r) => (
                <li key={r.id}>
                  <SafeLink href={r.url}>{r.title}</SafeLink>
                  <p>{r.warning}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card card-urgent" aria-labelledby="fz">
          <h2 id="fz">Forschungszulage for 2022: claim by 31 December 2026</h2>
          <p>If the company did research and development in financial year 2022, it can still claim the research allowance for that year. The claim must reach the tax office by 31 December 2026{daysLeft > 0 ? <>, in <span className="num">{daysLeft}</span> days</> : ""}.</p>
          <p>A tax adviser makes the claim. We do not give tax advice.</p>
          <p><SafeLink href="https://www.bescheinigung-forschungszulage.de/">Official Forschungszulage site (BSFZ)</SafeLink></p>
        </section>
      </div>

      <details className="recs">
        <summary>Eleven ways to open up more funding</summary>
        <ol>{RECOMMENDATIONS.map(([t, d]) => <li key={t}><strong>{t}.</strong> {d}</li>)}</ol>
      </details>
    </div>
  );
}

function Detail({ r, cells, keyword, detailId }: { r: MatrixRow; cells: readonly (readonly [string, Cell, string])[]; keyword: boolean; detailId: string }) {
  const [active, setActive] = useState(0);
  // English first: a German original opens on a click, as the proof behind our points.
  const german = langOf(r) === "de";
  const [original, setOriginal] = useState(!german);
  const ranges = r.marks.map((m) => (m.quote ? findQuote(r.original, m.quote) : null));
  const segments: { text: string; mark?: number }[] = [];
  const found = ranges.map((range, i) => range ? { ...range, i } : null).filter(Boolean).sort((a, b) => a!.start - b!.start) as { start: number; end: number; i: number }[];
  let pos = 0;
  for (const f of found) {
    if (f.start < pos) continue;
    if (f.start > pos) segments.push({ text: r.original.slice(pos, f.start) });
    segments.push({ text: r.original.slice(f.start, f.end), mark: f.i });
    pos = f.end;
  }
  if (pos < r.original.length) segments.push({ text: r.original.slice(pos) });
  if (segments.length === 0) segments.push({ text: r.original || "The source gives no text." });

  const choose = (i: number) => {
    setActive(i);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (original && ranges[i]) setTimeout(() => document.getElementById(detailId + "-phrase-" + i)?.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" }), 0);
  };
  const licence = licenceOf(r), lang = langOf(r);
  const verdict = r.marks.some((m) => m.status === "missing") ? "A required point is not met." : r.marks.some((m) => m.status === "ask") ? "Some points still need confirming." : r.marks.length ? "All checked points are met." : "No requirements verified.";

  return (
    <div className="detail">
      {r.warning && <p className="warn"><strong>Prepare now, do not apply yet.</strong> {r.warning}</p>}
      <div className="check-strip" role="group" aria-label={keyword ? "Keywords only" : "Expert check"}>
        {cells.map(([label, c]) => (
          <span key={label} className="check-cell"><StatusMark cell={c} keyword={keyword} /><span>{label}: {statusLabel(c, keyword)}</span></span>
        ))}
        <strong className="verdict">{verdict}</strong>
      </div>
      <section>
        <h3>Original programme text</h3>
        <p className="muted small">Word for word from the source{german ? ", in German" : ""}.</p>
        {german && <button type="button" className="btn btn-quiet" aria-expanded={original} onClick={() => setOriginal(!original)}>{original ? "Hide" : "Show"} the German original</button>}
        {original && <blockquote className="original" lang={lang}>
          {segments.map((s, i) => s.mark === undefined
            ? <Fragment key={i}>{s.text}</Fragment>
            : <mark key={i} id={detailId + "-phrase-" + s.mark} className={"phrase" + (active === s.mark ? " phrase-on" : "")}>{s.text}<sup className="phrase-badge">{s.mark + 1}</sup></mark>)}
        </blockquote>}
        <p className="credit">
          Source: <SafeLink href={r.url}>{r.source || "the source page"}</SafeLink> ·{" "}
          {licence ? <>Licence: <SafeLink href={licence.href} showHost={false}>{licence.label}</SafeLink></> : "See the source page for the terms."}
        </p>
      </section>
      <section>
        <h3>Requirements we checked</h3>
        {r.marks.length === 0 ? <p className="muted">No requirements verified. The model returned none, so nothing here counts as met.</p> : (
          <ol className="marks">
            {r.marks.map((m, i) => (
              <li key={i} className={active === i ? "mark-on" : ""}>
                <button type="button" className="mark-btn" aria-pressed={active === i} onClick={() => choose(i)} onFocus={() => choose(i)}>
                  <span className="mark-num num">{i + 1}</span>
                  <StatusMark cell={{ status: m.status, note: m.requirement }} />
                  <span><strong>{m.requirement}</strong>{m.mandatory ? " (required)" : ""} — {m.status === "met" ? "Met" : m.status === "missing" ? "Not met" : "To confirm"}</span>
                </button>
                {original && m.quote && <p className="quote">“<span lang={lang}>{m.quote}</span>”</p>}
                {m.evidence && <p className="muted small">{m.evidence}</p>}
              </li>
            ))}
          </ol>
        )}
        <h3 className="summary-head">Our summary — written by the model</h3>
        <p>{r.summary || "No summary yet; this row was not checked by the model."}</p>
        <dl className="status-list">
          <div><dt>Status</dt><dd>{r.warning ? "Paused — prepare now" : "Open"}</dd></div>
          <div><dt>Deadline</dt><dd className="num">{r.deadline ?? "None given"}</dd></div>
          <div><dt>Level</dt><dd>{r.level ? LEVEL[r.level] : "Tender"}</dd></div>
          <div><dt>Funding type</dt><dd>{r.fundingTypes.join(", ") || "Tender"}</dd></div>
          <div><dt>Source</dt><dd>{r.source}</dd></div>
        </dl>
      </section>
    </div>
  );
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (v: string) => void }) {
  return (
    <label className="field field-inline">
      <span>{label}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
