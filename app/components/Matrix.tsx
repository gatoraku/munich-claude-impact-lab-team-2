"use client";
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "next/navigation";
import type { Overview } from "@/lib/standard-cards";
import { RowFacts, StandardStrip } from "./StandardStrip";
import { AskOffice } from "./AskOffice";
import type { Cell, MatrixRow } from "@/lib/matrix";
import { KEYWORD_HIT, SafeLink, setQuery, StatusMark, statusLabel } from "./ui";
import { langOf, licenceOf } from "./validate";
import { Star } from "./Stars";
import { CalendarClock, Copy, Download, ExternalLink, Gauge, Hourglass, Languages, Pencil, SearchCheck, SlidersHorizontal, TextSearch, CircleHelp, Info, Lightbulb } from "lucide-react";
import { Icon } from "../ui/Icon";
import { findQuote } from "./quote";
import { exportFileName, matrixToMarkdown } from "@/lib/export";
import { Analysis } from "./Analysis";

const EXPERT: [keyof MatrixRow["expert"], string][] = [["applicant", "Who may apply"], ["purpose", "Purpose"], ["size", "Size"], ["region", "Region"], ["timing", "Timing"], ["status", "Status"]];
const KEYWORD: [keyof MatrixRow["keyword"], string][] = [["topic", "Topic"], ["region", "Region"], ["size", "Size"], ["timing", "Timing"], ["type", "Funding type"]];

const FILTERS = {
  type: [["all", "All types"], ["grant", "Grants"], ["tender", "Tenders"]],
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

function ExpertCellView({ cell }: { cell: Cell }) {
  return <span className="cell-stack"><StatusMark cell={cell} /><span className="cell-word">{statusLabel(cell)}</span></span>;
}

/** "2026-12-29" as "29 Dec 2026". */
const shortDate = (iso: string | null) => (iso ? new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "None given");

/** "Bundesministerium für … (BMFTR)" reads as "BMFTR"; the full name stays as a tooltip and in the detail. */
const shortOrg = (org: string) => org.match(/\(([A-ZÄÖÜ]{3,8})\)/)?.[1] ?? org;
/** The marks beside it already show the open points. */
const shortFit = (headline: string) => headline.replace(", some points open", "");

export function Matrix({ rows, notes, overview, company, purpose, profileLines, onEdit }: { rows: MatrixRow[]; notes: string[]; overview?: Overview | null; company: string; purpose?: string; profileLines?: string[]; onEdit: () => void }) {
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
  const set = (k: string, v: string, dflt: string) => setQuery({ [k]: v === dflt ? null : v });
  const [open, setOpen] = useState<string | null>(null);
  const [litId, setLitId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [exported, setExported] = useState("");
  const [exportOk, setExportOk] = useState(true);

  // Export everything we have, never only the filtered rows.
  const exportDoc = () => {
    const today = new Date().toLocaleDateString("sv-SE"); // local yyyy-mm-dd
    return { today, md: matrixToMarkdown({ companyName: company, purpose: purpose ?? "", rows, notes, today, profileLines }) };
  };
  const say = (msg: string, ok = true) => { setExportOk(ok); setExported(msg); setTimeout(() => setExported((m) => (m === msg ? "" : m)), 5000); };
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
      if (!ok) { say("Copying was blocked by the browser. Use Download instead.", false); return; }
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
  const reset = () => { setQuery({ view: null, type: null, level: null, fit: null, funding: null }); };

  const renderDetail = (r: MatrixRow, detailId: string) => <Detail r={r} company={company} cells={cellsOf(r)} keyword={kw} detailId={detailId} />;

  return (
    <div className="matrix-screen">
      <div className="matrix-head">
        <div>
          <h1 ref={headingRef} tabIndex={-1}>Possible fits for {company || "your company"}</h1>
          {purpose && <p className="purpose-line">Purpose: {purpose}</p>}
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-quiet" onClick={copyMarkdown}>
            <Icon of={Copy} /> Copy
          </button>
          <button type="button" className="btn btn-quiet" onClick={downloadMarkdown}>
            <Icon of={Download} /> Download
          </button>
          <button type="button" className="btn btn-quiet" onClick={onEdit}><Icon of={Pencil} /> Edit the profile</button>
        </div>
      </div>
      <p className={"export-status" + (exportOk ? "" : " export-failed")} role="status" aria-live="polite">{exported && <><span aria-hidden="true">{exportOk ? "✓ " : "✕ "}</span>{exported}</>}</p>

      <div className="summary-bar" role="group" aria-label="Summary">
        <span><Icon of={SearchCheck} size={20} /><strong className="num">{fits}</strong> possible fits</span>
        <span><Icon of={CircleHelp} size={20} /><strong className="num">{confirm}</strong> with open points</span>
        {watch.length > 0 && <span><strong className="num">{watch.length}</strong> paused, prepare now</span>}
        {notChecked > 0 && <span><strong className="num">{notChecked}</strong> without checked points</span>}
      </div>

      {notes.length > 0 && (
        <div className="notes" role="status">
          <Icon of={Info} size={18} />
          <ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      )}

      <StandardStrip overview={overview} />

      <button type="button" className="filters-toggle" aria-expanded={filtersOpen} aria-controls="matrix-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
        <Icon of={SlidersHorizontal} /> Filters
      </button>
      <div id="matrix-filters" className="filters-sticky" hidden={false}>
      <form className={"filters" + (filtersOpen ? " filters-open" : "")} aria-label="Filter the table" onSubmit={(e) => e.preventDefault()}>
        <div className="view-tabs" role="tablist" aria-label="View" onKeyDown={onTabKey}>
          {(["expert", "keyword"] as const).map((v) => (
            <button key={v} type="button" role="tab" id={"tab-" + v} aria-selected={view === v} tabIndex={view === v ? 0 : -1}
              className={"tab" + (view === v ? " tab-on" : "")} onClick={() => set("view", v, "expert")}>
              {v === "expert" ? <><Icon of={SearchCheck} /> Checked by AI</> : <><Icon of={TextSearch} /> Keyword search</>}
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
      {kw && <p className="hint view-note keyword-warning">
        <StatusMark cell={{ status: "met", note: KEYWORD_HIT }} keyword /> <strong>{KEYWORD_HIT}:</strong> a hit from keywords only, never a verified pass. Switch to Checked by AI for what the model verified against the text.
      </p>}
      <p className="count" aria-live="polite"><span className="num">{shown.length}</span> of <span className="num">{rows.length}</span> shown{!kw && <span className="mark-key"><span><StatusMark cell={{ status: "met", note: "Met" }} /> Met</span><span><StatusMark cell={{ status: "ask", note: "To confirm" }} /> To confirm</span><span>– Not checked</span></span>}</p>

      {rows.length === 0 ? <p className="empty-box">No results were returned for this profile.</p> : (
      <>
      <div className="table-wrap" id="matrix-table">
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col" className="c-prog">Programme or notice</th>
              <th scope="col" className="c-fit">Fit</th>
              {cols.map(([k, label]) => <th scope="col" key={k} className="c-cell">{label}</th>)}
              <th scope="col" className="c-date"><Icon of={CalendarClock} size={16} /> Deadline</th>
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
                      <span className="meta">{r.kind === "grant" ? "Grant" : "Tender"}{r.level ? " · " + LEVEL[r.level] : ""} · <span title={r.org}>{shortOrg(r.org)}</span></span>
                      <RowFacts row={r} />
                      {r.warning && <span className="flag"><Icon of={Hourglass} size={14} /> Prepare now</span>}
                    </th>
                    <td className="c-fit">
                      <span className={"fit fit-" + r.fit}>{shortFit(r.headline)}</span>
                      {r.score != null && <><span className="score num">{r.score} / 100</span><span className="scorebar" aria-hidden="true"><span style={{ width: r.score + "%" }} /></span></>}
                    </td>
                    {cellsOf(r).map(([label, cell]) => (
                      <td key={label} className="c-cell">
                        {view === "expert" ? <ExpertCellView cell={cell} /> : <span className="cell-stack"><StatusMark cell={cell} keyword /><span className="cell-word">{statusLabel(cell, true)}</span></span>}
                      </td>
                    ))}
                    <td className="c-date num">{shortDate(r.deadline)}</td>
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
              <p className="meta">{r.kind === "grant" ? "Grant" : "Tender"}{r.level ? " · " + LEVEL[r.level] : ""} · <span title={r.org}>{shortOrg(r.org)}</span></p>
              <RowFacts row={r} />
              <p><span className={"fit fit-" + r.fit}>{shortFit(r.headline)}</span> {r.score != null && <span className="score num">{r.score} / 100</span>}</p>
              <p className="card-deadline"><Icon of={CalendarClock} size={16} /> Deadline: {shortDate(r.deadline)}</p>
              {!isOpen && <p className="card-marks">{cellsOf(r).map(([label, cell]) => <span key={label} className="card-mark"><StatusMark cell={cell} keyword={kw} /> {label}: {statusLabel(cell, kw)}</span>)}</p>}
              <div id={detail} hidden={!isOpen}>{isOpen && renderDetail(r, detail)}</div>
            </article>
          );
        })}
      </div>
      </>
      )}

      {rows.length > 0 && <Analysis filteredRows={shown} company={company} profileLines={profileLines} rows={rows} litId={litId} onLit={setLitId} />}

      <div className="star-divider" aria-hidden="true"><Star size={12} /><Star size={12} /><Star size={12} /></div>

      <div className="below">
        {watch.length > 0 && (
        <section className="card" aria-labelledby="watch">
          <h2 id="watch"><Icon of={Hourglass} /> Watch list: prepare now</h2>
                      <ul className="watch">
              {watch.map((r) => (
                <li key={r.id}>
                  <SafeLink href={r.url}>{r.title}</SafeLink>
                  <p>{r.warning}</p>
                </li>
              ))}
            </ul>
        </section>
        )}
        <section className="card card-urgent" aria-labelledby="fz">
          <h2 id="fz"><Icon of={CalendarClock} /> R&amp;D in 2022? Claim by 31 December 2026</h2>
          <p>The research allowance (Forschungszulage) for 2022 can still be claimed{daysLeft > 0 ? <>, for <span className="num">{daysLeft}</span> more days</> : null}. A tax adviser makes the claim.</p>
          <p><SafeLink href="https://www.bescheinigung-forschungszulage.de/">Official site</SafeLink></p>
        </section>
      </div>

      <details className="recs">
        <summary><Icon of={Lightbulb} /> Eleven more ways to find funding</summary>
        <ol>{RECOMMENDATIONS.map(([t, d]) => <li key={t}><strong>{t}.</strong> {d}</li>)}</ol>
      </details>
    </div>
  );
}

function Detail({ r, company, cells, keyword, detailId }: { r: MatrixRow; company: string; cells: readonly (readonly [string, Cell, string])[]; keyword: boolean; detailId: string }) {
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
      <div className="check-strip" role="group" aria-label={keyword ? "Keyword search" : "Checked by AI"}>
        {cells.map(([label, c]) => (
          <span key={label} className="check-cell"><StatusMark cell={c} keyword={keyword} /><span>{label}: {statusLabel(c, keyword)}</span></span>
        ))}
        <strong className="verdict">{verdict}</strong>
      </div>
      <section>
        <h3>Original programme text</h3>
        <p className="muted small">Word for word from the source{german ? ", in German" : ""}.</p>
        {german && <button type="button" className="btn btn-quiet" aria-expanded={original} onClick={() => setOriginal(!original)}><Icon of={Languages} /> {original ? "Hide" : "Show"} the German original</button>}
        {original && <blockquote className="original" lang={lang}>
          {segments.map((s, i) => s.mark === undefined
            ? <Fragment key={i}>{s.text}</Fragment>
            : <mark key={i} id={detailId + "-phrase-" + s.mark} className={"phrase" + (active === s.mark ? " phrase-on" : "")}>{s.text}<sup className="phrase-badge">{s.mark + 1}</sup></mark>)}
        </blockquote>}
        <p className="credit">
          <Icon of={ExternalLink} size={16} /> Source: <SafeLink href={r.url}>{r.source || "the source page"}</SafeLink> ·{" "}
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
          <div><dt>Deadline</dt><dd className="num">{shortDate(r.deadline)}</dd></div>
          <div><dt>Level</dt><dd>{r.level ? LEVEL[r.level] : "Tender"}</dd></div>
          <div><dt>Funding type</dt><dd>{r.fundingTypes.join(", ") || "Tender"}</dd></div>
          <div><dt>Source</dt><dd>{r.source}</dd></div>
        </dl>
      </section>
      <p className="score-link"><a className="btn" href={"/score?id=" + encodeURIComponent(r.id)}><Gauge size={18} aria-hidden /> Score my application</a> <span className="muted">Already have a draft? See what is missing.</span></p>
      <AskOffice row={r} company={company} />
    </div>
  );
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (v: string) => void }) {
  return (
    <label className="field field-inline">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
