"use client";
import { Fragment, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Cell, MatrixRow } from "@/lib/matrix";
import { SafeLink, setQuery, StatusMark, statusLabel } from "./ui";

const EXPERT: [keyof MatrixRow["expert"], string][] = [["applicant", "Who may apply"], ["purpose", "Purpose"], ["size", "Size"], ["region", "Region"], ["timing", "Timing"], ["status", "Status"]];
const KEYWORD: [keyof MatrixRow["keyword"], string][] = [["topic", "Topic"], ["region", "Region"], ["size", "Size"], ["timing", "Timing"], ["type", "Funding type"]];

const FILTERS = {
  view: [["expert", "Expert check (grouped automatically)"], ["keyword", "Keywords only"]],
  type: [["all", "Grants and tenders"], ["grant", "Grants"], ["tender", "Tenders"]],
  level: [["all", "All levels"], ["eu", "EU"], ["federal", "Federal"], ["state", "State"]],
  fit: [["all", "Any fit"], ["likely", "Good possible fit"], ["possible", "Possible fit"], ["unlikely", "Probably not a fit"], ["unknown", "Can't tell yet"]],
} as const;
const LEVEL: Record<string, string> = { eu: "EU", federal: "Federal", state: "State" };

// Christoph's eleven recommendations, short form (docs/funding-logic.md on main).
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

export function Matrix({ rows, notes, company, onEdit }: { rows: MatrixRow[]; notes: string[]; company: string; onEdit: () => void }) {
  const q = useSearchParams();
  const pick = <K extends keyof typeof FILTERS>(k: K) => {
    const v = q.get(k);
    return (FILTERS[k] as readonly (readonly [string, string])[]).some(([x]) => x === v) ? v! : FILTERS[k][0][0];
  };
  const view = pick("view"), type = pick("type"), level = pick("level"), fit = pick("fit");
  const fundingTypes = [...new Set(rows.flatMap((r) => r.fundingTypes))].sort();
  const funding = fundingTypes.includes(q.get("funding") ?? "") ? q.get("funding")! : "all";
  const set = (k: string, v: string, dflt: string) => setQuery({ [k]: v === dflt ? null : v });
  const [open, setOpen] = useState<string | null>(null);

  const cols = view === "keyword" ? KEYWORD : EXPERT;
  const shown = rows.filter((r) =>
    (type === "all" || r.kind === type) && (level === "all" || r.level === level) && (fit === "all" || r.fit === fit) && (funding === "all" || r.fundingTypes.includes(funding)));
  const watch = rows.filter((r) => r.warning);
  const daysLeft = Math.ceil((Date.parse(DUE) - Date.parse(new Date().toISOString().slice(0, 10))) / 86_400_000);
  const cellsOf = (r: MatrixRow) => cols.map(([k, label]) => [label, (view === "keyword" ? r.keyword : r.expert)[k as never] as Cell] as const);

  return (
    <div className="matrix-screen">
      <div className="matrix-head">
        <div>
          <h1>Possible fits for {company || "your company"}</h1>
          <p className="lede">Grants and tenders in one table, best first. Paused programmes come last. A possible fit is not a legal or tax decision; check with an adviser before you apply.</p>
        </div>
        <button type="button" className="btn btn-quiet" onClick={onEdit}>Edit the profile</button>
      </div>

      {notes.length > 0 && (
        <div className="notes" role="status">
          <p><strong>Some checks may be missing.</strong></p>
          <ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      )}

      <form className="filters" aria-label="Filter the table" onSubmit={(e) => e.preventDefault()}>
        <Select label="View" value={view} options={FILTERS.view} onChange={(v) => set("view", v, "expert")} />
        <Select label="Type" value={type} options={FILTERS.type} onChange={(v) => set("type", v, "all")} />
        <Select label="Level" value={level} options={FILTERS.level} onChange={(v) => set("level", v, "all")} />
        <Select label="Fit" value={fit} options={FILTERS.fit} onChange={(v) => set("fit", v, "all")} />
        <Select label="Funding type" value={funding} options={[["all", "Any funding type"], ...fundingTypes.map((f) => [f, f[0].toUpperCase() + f.slice(1)] as const)]} onChange={(v) => set("funding", v, "all")} />
      </form>

      {view === "expert" && <p className="hint view-note">The expert columns are grouped automatically from the requirements we found, so a point can sit under the wrong column. Open a row to read the requirement and its quote. A dash means not checked yet, never a pass.</p>}
      <p className="count" aria-live="polite"><span className="num">{shown.length}</span> of <span className="num">{rows.length}</span> shown</p>

      <div className="table-wrap">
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
            {shown.map((r) => {
              const key = r.kind + ":" + r.id, isOpen = open === key, detail = "detail-" + r.kind + "-" + r.id.replace(/[^a-zA-Z0-9-]/g, "");
              return (
                <Fragment key={key}>
                  <tr className={"row" + (isOpen ? " is-open" : "") + (r.warning ? " is-paused" : "")}>
                    <th scope="row" className="c-prog">
                      <button type="button" className="row-toggle" aria-expanded={isOpen} aria-controls={detail} onClick={() => setOpen(isOpen ? null : key)}>
                        <span className="chev" aria-hidden="true">›</span>
                        <span className="title">{r.title}</span>
                      </button>
                      <span className="meta">{r.kind === "grant" ? "Grant" : "Tender"}{r.level ? " · " + LEVEL[r.level] : ""} · {r.org}</span>
                      {r.warning && <span className="flag">Prepare now</span>}
                    </th>
                    <td className="c-fit"><span className={"fit fit-" + r.fit}>{r.headline}</span><span className="score num" title="Match score out of 100">{r.score ?? "–"}</span></td>
                    {cellsOf(r).map(([label, cell]) => <td key={label} className="c-cell"><StatusMark cell={cell} /></td>)}
                    <td className="c-date num">{r.deadline ?? "None given"}</td>
                  </tr>
                  {isOpen && (
                    <tr className="detail-row">
                      <td colSpan={cols.length + 3} id={detail}>
                        <Detail r={r} cells={cellsOf(r)} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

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
          <p><a href="https://www.bescheinigung-forschungszulage.de/" target="_blank" rel="noreferrer">Official Forschungszulage site (BSFZ)</a></p>
        </section>
      </div>

      <details className="recs">
        <summary>Eleven ways to open up more funding</summary>
        <ol>{RECOMMENDATIONS.map(([t, d]) => <li key={t}><strong>{t}.</strong> {d}</li>)}</ol>
      </details>
    </div>
  );
}

function Detail({ r, cells }: { r: MatrixRow; cells: (readonly [string, Cell])[] }) {
  return (
    <div className="detail">
      {r.warning && <p className="warn"><strong>Prepare now, do not apply yet.</strong> {r.warning}</p>}
      <section>
        <h3>Original programme text</h3>
        <p className="muted small">Word for word from the source, in its original language.</p>
        <blockquote className="original" lang="de">{r.original || "The source gives no text."}</blockquote>
        <p className="credit">Source: <SafeLink href={r.url}>{r.url}</SafeLink> · {r.source}</p>
      </section>
      <section>
        <h3>Our summary</h3>
        <p className="muted small">Written by an AI model from the text above. Not the programme's words.</p>
        <p>{r.summary || "No summary yet; this row was not checked by the model."}</p>
      </section>
      <section>
        <h3>Why each column shows what it shows</h3>
        <dl className="reasons">
          {cells.map(([label, c]) => (
            <div key={label}><dt>{label}</dt><dd><StatusMark cell={c} /> <span className="sr-only">{statusLabel(c)}.</span>{c.status !== "info" && <span>{c.note}</span>}</dd></div>
          ))}
        </dl>
      </section>
      <section>
        <h3>Requirements we checked</h3>
        {r.marks.length === 0 ? <p className="muted">None yet. Nothing here counts as met.</p> : (
          <ul className="marks">
            {r.marks.map((m, i) => (
              <li key={i}>
                <StatusMark cell={{ status: m.status, note: m.requirement }} />
                <div>
                  <p><strong>{m.requirement}</strong>{m.mandatory ? " (required)" : ""}</p>
                  {m.quote && <p className="quote">“<span lang="de">{m.quote}</span>”</p>}
                  {m.evidence && <p className="muted small">{m.evidence}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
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
