"use client";
// The demo in one page: who you are, what fits, what is missing, and which companies could be partners.
// Saved results show at once and work without wifi. "Check live" runs the real thing.
import { useEffect, useRef, useState } from "react";
import { deadlineFile } from "@/lib/calendar";
import { eligibilityFor } from "@/lib/eligibility";
import type { CoachResponse } from "@/lib/coach";
import type { SavedExample } from "@/lib/examples";
import type { FirstLook } from "@/lib/first-look";
import type { TenderHistory } from "@/lib/history";
import { partnerMessage, type PartnerMessage } from "@/lib/outreach";
import type { PartnersResponse } from "@/lib/partners";
import type { GrantMatch, GrantsResponse, MarkStatus, Profile, TenderMatch } from "@/lib/types";
import css from "./demo.module.css";

interface Form { companyName: string; website: string; city: string; purpose: string; months: string }
const EMPTY: Form = { companyName: "", website: "", city: "", purpose: "", months: "" };

async function call<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

const message = (e: unknown) => (e instanceof TypeError ? "We can't reach the server. Please check the connection." : e instanceof Error ? e.message : "Something went wrong.");
const day = (iso: string | null | undefined) => (iso ? new Date(iso.slice(0, 10)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "not stated");
const bids = (n: number) => (n === 1 ? "1 bid" : Number.isInteger(n) ? `${n} bids` : `${Math.floor(n)} to ${Math.ceil(n)} bids`);
const MARK = { met: ["✓", "You show this"], ask: ["?", "Still open"], missing: ["✗", "Missing"] } as const;
const isTender = (m: TenderMatch | GrantMatch): m is TenderMatch => "tender" in m;
/** The user's own "yes" or "no" per result and requirement. It replaces "still open", and the result is worked out again. */
type Answers = Record<string, Record<string, MarkStatus>>;
function answered<M extends TenderMatch | GrantMatch>(match: M, answers: Answers): M {
  const mine = answers[idOf(match)];
  if (!mine) return match;
  const marks = match.marks.map((m) => (mine[m.requirement] ? { ...m, status: mine[m.requirement]!, evidence: mine[m.requirement] === "met" ? "You told us that you have this." : "You told us that you don't have this." } : m));
  return { ...match, marks, eligibility: eligibilityFor(marks) };
}
const idOf = (m: TenderMatch | GrantMatch) => (isTender(m) ? m.tender.id : m.grant.id);
const reminderFor = (m: TenderMatch | GrantMatch) => deadlineFile(isTender(m) ? { ...m.tender, from: m.tender.buyer } : { ...m.grant, from: m.grant.funder });

function saveFile(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  Object.assign(document.createElement("a"), { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Demo() {
  const [examples, setExamples] = useState<SavedExample[]>([]);
  const [form, setForm] = useState<Form>(EMPTY);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [look, setLook] = useState<FirstLook | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [matches, setMatches] = useState<TenderMatch[] | null>(null);
  const [grants, setGrants] = useState<GrantsResponse | null>(null);
  const [history, setHistory] = useState<Record<string, TenderHistory>>({});
  const [partners, setPartners] = useState<Record<string, PartnersResponse>>({});
  const [coach, setCoach] = useState<Record<string, CoachResponse>>({});
  const [answers, setAnswers] = useState<Answers>({});
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [working, setWorking] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const run = useRef(0); // answers of an earlier search are ignored
  const detail = useRef<HTMLElement>(null);

  useEffect(() => {
    fetch("/api/examples").then((r) => r.json()).then((d) => setExamples(d.examples)).catch(() => setError("The saved examples did not load."));
  }, []);
  useEffect(() => {
    if (!busy) return;
    const start = Date.now();
    const timer = setInterval(() => setSeconds(Math.round((Date.now() - start) / 100) / 10), 100);
    return () => clearInterval(timer);
  }, [busy !== null]);

  const goal = () => ({ purpose: form.purpose.trim(), durationMonths: Number(form.months) || null });

  function reset() {
    setError(null); setLook(null); setProfile(null); setMatches(null); setGrants(null);
    setHistory({}); setPartners({}); setCoach({}); setAnswers({}); setOpen(null); setSavedAt(null); setWorking({}); setSeconds(0);
    return ++run.current;
  }

  function showSaved(x: SavedExample) {
    reset(); setBusy(null);
    setForm({ ...x.input, months: String(x.input.durationMonths ?? "") });
    setSavedAt(x.savedAt); setLook(x.firstLook); setProfile(x.profile); setMatches(x.matches ?? []); setGrants(x.grants);
    setHistory(x.history); setPartners(x.partners); setCoach(x.coach);
    setOpen(x.matches?.[0]?.tender.id ?? x.grants?.grants[0]?.grant.id ?? null);
  }

  async function checkLive(e: React.FormEvent) {
    e.preventDefault();
    const id = reset();
    const mine = <T,>(set: (value: T) => void) => (value: T) => { if (id === run.current) set(value); return value; };
    setBusy("Reading public sources and the website");
    try {
      const lookup = call<FirstLook>("/api/first-look", { companyName: form.companyName, purpose: form.purpose, ...{ durationMonths: goal().durationMonths, website: form.website || null, city: form.city || null } });
      const reading = call<Profile>("/api/profile", { companyName: form.companyName, ...(form.website ? { url: form.website } : { text: `${form.companyName}. ${form.purpose}. Offers services in this field.` }) });
      lookup.then(mine(setLook)).catch(() => {});
      const found = mine(setProfile)(await reading);
      if (id !== run.current) return;
      setBusy("Claude is checking every requirement against the official text");
      const body = { profile: found, goal: goal() };
      const results = await Promise.allSettled([
        call<{ matches: TenderMatch[] }>("/api/match", body).then((r) => { mine(setMatches)(r.matches); if (id === run.current) setOpen((now) => now ?? r.matches[0]?.tender.id ?? null); }),
        call<GrantsResponse>("/api/grants", body).then((r) => { mine(setGrants)(r); }),
      ]);
      const failed = results.find((r) => r.status === "rejected");
      if (failed && id === run.current) setError(message(failed.reason));
    } catch (e) {
      if (id === run.current) setError(message(e));
    } finally {
      if (id === run.current) setBusy(null);
    }
  }

  async function load<T>(key: string, path: string, body: unknown, save: (value: T) => void) {
    const id = run.current;
    setWorking((w) => ({ ...w, [key]: true })); setError(null);
    try { const value = await call<T>(path, body); if (id === run.current) save(value); }
    catch (e) { if (id === run.current) setError(message(e)); }
    finally { if (id === run.current) setWorking((w) => ({ ...w, [key]: false })); }
  }

  const shownTenders = matches?.map((m) => answered(m, answers));
  const shownGrants = grants?.grants.map((g) => answered(g, answers));
  const all: (TenderMatch | GrantMatch)[] = [...(shownTenders ?? []), ...(shownGrants ?? [])];
  function answer(requirement: string, status: MarkStatus) {
    if (!open) return;
    setAnswers((a) => ({ ...a, [open]: { ...a[open], [requirement]: status } }));
    // We did not look for partners for a point that was a "yes" at that time, so offer the search again.
    if (status === "missing") setPartners((all) => {
      const { [open]: found, ...rest } = all;
      return found?.gaps.some((g) => g.requirement === requirement) === false ? rest : all;
    });
  }
  const current = all.find((m) => idOf(m) === open) ?? null;
  const reminder = current && reminderFor(current);
  const urgent = grants?.recommendations.find((r) => r.kind === "urgent");

  function pick(id: string) {
    setOpen(id); setError(null);
    // On a phone the result is below the list, so a tap would seem to do nothing.
    if (matchMedia("(max-width: 760px)").matches) detail.current?.scrollIntoView();
  }

  async function downloadPack(match: TenderMatch | GrantMatch) {
    await load<{ filename: string; markdown: string }>(`pack ${idOf(match)}`, "/api/pack", { profile, goal: goal(), match }, (pack) => saveFile(pack.filename, pack.markdown, "text/markdown"));
  }

  return (
    <main className={css.page}>
      <header className={css.top}>
        <nav className={css.sides}><a aria-current="page">For companies</a><a href="/buyer">For public offices</a><a className={css.phoneLink} href="/phone">On your phone</a></nav>
        <h1>Find public tenders and grants that may fit.</h1>
        <p>See what may fit and what is missing.</p>
        <form onSubmit={checkLive} className={css.form}>
          <label>Company<input required minLength={2} value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} placeholder="Example GmbH" /></label>
          <label>Website<input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="example.de" /></label>
          <label className={css.wide}>What are you looking for?<input required minLength={3} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="penetration testing" /></label>
          <label>For how many months?<input type="number" min={1} max={240} value={form.months} onChange={(e) => setForm({ ...form, months: e.target.value })} placeholder="24" /></label>
          <button disabled={busy !== null}>{busy ? "Checking…" : "Check live"}</button>
        </form>
        <div className={css.examples}>
          <span>Saved examples:</span>
          {examples.map((x) => <button key={x.input.companyName} type="button" onClick={() => showSaved(x)}>{x.input.companyName}</button>)}
        </div>
      </header>

      {error && <p role="alert" className={`${css.error} ${css.inView}`}>{error}</p>}
      {busy && <p role="status" className={css.busy}><i />{busy}… {seconds.toFixed(1)} s</p>}
      {savedAt && <p className={css.saved}>Saved result from {new Date(savedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}, based on public data. Press &ldquo;Check live&rdquo; for a new one.</p>}

      {look && (
        <section className={css.facts} aria-label="Public facts about the company">
          {[...look.company.facts].filter((f) => f.status !== "unknown").sort((a, b) => Number(/contract|won/i.test(b.label)) - Number(/contract|won/i.test(a.label))).slice(0, 3).map((f) => (
            <div key={f.label} data-status={f.status}>
              <small>{f.label}</small><strong>{f.value}</strong>
              {f.sourceUrl && <a href={f.sourceUrl} target="_blank" rel="noreferrer">{f.source}</a>}
            </div>
          ))}
        </section>
      )}

      {(look || matches || grants) && (
        <div className={css.work}>
          <nav className={css.list} aria-label="Results">
            <h2>Tenders</h2>
            {shownTenders ? shownTenders.map((m) => <Row key={m.tender.id} title={m.tender.title} from={m.tender.buyer} until={`Apply by ${day(m.tender.deadline)}`} match={m} on={open === m.tender.id} pick={() => pick(m.tender.id)} />)
              : look?.tenders.map((t) => <div key={t.tender.id} className={css.early}><b>{t.tender.title}</b><span>{t.tender.buyer}</span></div>)}
            {matches?.length === 0 && <p className={css.none}>No open tender fits well today.</p>}
            <h2>Grants</h2>
            {shownGrants ? shownGrants.map((g) => <Row key={g.grant.id} title={g.grant.title} from={g.grant.funder} until={g.grant.deadline ? `Apply by ${day(g.grant.deadline)}` : "Deadline: see programme"} match={g} on={open === g.grant.id} pick={() => pick(g.grant.id)} />)
              : look?.grants.map((g) => <div key={g.grant.id} className={css.early}><b>{g.grant.title}</b><span>{g.grant.funder}</span></div>)}
            {grants?.grants.length === 0 && <p className={css.none}>No open grant fits well today.</p>}
            {urgent && <div className={css.urgent}><b>{urgent.title}</b><span>{urgent.action}</span></div>}
          </nav>

          <article ref={detail} className={css.detail}>
            {!current && <p className={css.none}>{busy ? "These are the first finds. The detailed check appears here in a few seconds." : "Choose a result on the left."}</p>}
            {current && (
              <>
                <p className={css.level} data-level={current.eligibility.level}>{current.eligibility.headline}</p>
                <h2>{isTender(current) ? current.tender.title : current.grant.title}</h2>
                <p className={css.meta}>{isTender(current) ? current.tender.buyer : current.grant.funder} · <a href={isTender(current) ? current.tender.url : current.grant.url} target="_blank" rel="noreferrer">Official page</a></p>
                {reminder && (
                  <p className={css.until}><b>Apply by {day(isTender(current) ? current.tender.deadline : current.grant.deadline)}</b>
                    <button type="button" onClick={() => saveFile(reminder.filename, reminder.text, "text/calendar")}>Add to calendar</button></p>
                )}
                {!isTender(current) && current.money && (
                  <p className={css.money}>
                    {current.money.rate && <span><b>Pays:</b> {current.money.rate}</span>}
                    {current.money.max && <span><b>Amount:</b> {current.money.max}</span>}
                    <small><a href={current.money.sourceUrl} target="_blank" rel="noreferrer">Source</a>, checked {day(current.money.checkedOn)}{!current.money.confirmed && ". Partly from secondary sources, please confirm."}</small>
                  </p>
                )}
                <p>{current.summary}</p>

                {current.marks.length > 0 && <h3>What they ask for</h3>}
                <ul className={css.marks}>
                  {current.marks.map((m) => (
                    <li key={m.requirement} data-status={m.status}>
                      <span title={MARK[m.status][1]} aria-label={MARK[m.status][1]}>{MARK[m.status][0]}</span>
                      <div><b>{m.requirement}</b>{m.mandatory && <em>required</em>}<p>{m.evidence}</p><q lang="de">{m.quote}</q>
                        {(m.status === "ask" || answers[open!]?.[m.requirement]) && (
                          <div className={css.answer} role="group" aria-label={`Do you have this: ${m.requirement}`}>
                            <button type="button" aria-pressed={answers[open!]?.[m.requirement] === "met"} onClick={() => answer(m.requirement, "met")}>Yes, we have this</button>
                            <button type="button" aria-pressed={answers[open!]?.[m.requirement] === "missing"} onClick={() => answer(m.requirement, "missing")}>No</button>
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>

                {isTender(current) && <Tender key={current.tender.id} match={current} profile={profile} history={history[current.tender.id]} partners={partners[current.tender.id]} working={working}
                  findHistory={() => load<TenderHistory>(`history ${current.tender.id}`, "/api/history", { tender: current.tender }, (v) => setHistory((h) => ({ ...h, [current.tender.id]: v })))}
                  findPartners={() => load<PartnersResponse>(`partners ${current.tender.id}`, "/api/partners", { profile, goal: goal(), match: current }, (v) => setPartners((p) => ({ ...p, [current.tender.id]: v })))} />}

                <h3>How to improve</h3>
                {coach[idOf(current)] ? <Coach advice={coach[idOf(current)]!} /> : (
                  <button type="button" className={css.ask} disabled={working[`coach ${idOf(current)}`]} onClick={() => load<CoachResponse>(`coach ${idOf(current)}`, "/api/coach", { profile, goal: goal(), match: current }, (v) => setCoach((c) => ({ ...c, [idOf(current)]: v })))}>
                    {working[`coach ${idOf(current)}`] ? "Claude is writing, about 10 seconds…" : "Ask the application coach"}
                  </button>
                )}
                <button type="button" className={css.quiet} disabled={working[`pack ${idOf(current)}`]} onClick={() => downloadPack(current)}>Download the application pack</button>
              </>
            )}
          </article>
        </div>
      )}
      <footer className={css.foot}>Estimates from public data, not legal advice. Only the buyer or funding body decides. Sources: TED, oeffentlichevergabe.de, Förderdatenbank, EU Funding &amp; Tenders Portal.</footer>
    </main>
  );
}

function Row({ title, from, until, match, on, pick }: { title: string; from: string; until: string; match: TenderMatch | GrantMatch; on: boolean; pick: () => void }) {
  const { met, toConfirm, missing } = match.eligibility;
  return (
    <button type="button" className={css.row} aria-pressed={on} onClick={pick}>
      <b>{title}</b><span>{from}</span>
      <small>{until}{match.marks.length > 0 && <> · {met > 0 && <i data-status="met">{met} met</i>} {toConfirm > 0 && <i data-status="ask">{toConfirm} open</i>} {missing > 0 && <i data-status="missing">{missing} missing</i>}</>}</small>
    </button>
  );
}

function Tender({ match, profile, history, partners, working, findHistory, findPartners }: {
  match: TenderMatch; profile: Profile | null; history?: TenderHistory; partners?: PartnersResponse; working: Record<string, boolean>; findHistory: () => void; findPartners: () => void;
}) {
  const id = match.tender.id;
  const { competition } = match;
  // Without a website the services are only a guess from the search words, so the user fills them in.
  const shown = profile && { ...profile, services: profile.website ? profile.services : [] };
  const [writeTo, setWriteTo] = useState<string | null>(null);
  // Only for what is really missing: an open question is no reason to look for a partner yet.
  const missing = new Set(match.marks.filter((m) => m.status === "missing").map((m) => m.requirement));
  const useful = partners?.partners.map((p) => ({ ...p, mayHelpWith: p.mayHelpWith.filter((h) => missing.has(h.requirement)) })).filter((p) => p.mayHelpWith.length);
  const own = partners?.gaps.filter((g) => !g.partnerCanHelp && missing.has(g.requirement)) ?? [];
  const other = partners?.gaps.filter((g) => g.partnerCanHelp && g.kind !== "references" && missing.has(g.requirement)) ?? [];
  return (
    <>
      <h3>Who won before?</h3>
      {history?.rounds.map((r) => (
        <p key={r.id} className={css.round}><b>{r.winners.join(", ") || "Name not published"}</b>{r.bids.length > 0 && <>, {r.bids.join(", ")} {r.bids.length === 1 && r.bids[0] === 1 ? "bid" : "bids"} received</>}, {day(r.publishedAt)}<br /><a href={r.url} target="_blank" rel="noreferrer">{r.title}</a></p>
      ))}
      {history && <p className={css.note}>{history.note}</p>}
      {!history && <button type="button" className={css.ask} disabled={working[`history ${id}`]} onClick={findHistory}>{working[`history ${id}`] ? "Searching past contracts…" : "Find earlier rounds of this tender"}</button>}
      {competition.typicalBids !== null && !history?.rounds.length && <p className={css.note}>Similar contracts usually get {bids(competition.typicalBids)}. {!!competition.singleBidShare && `${Math.round(competition.singleBidShare * 100)}% got only one.`}</p>}

      {missing.size === 0 && match.marks.some((m) => m.status === "ask") && <p className={css.hint}>Is something missing? Answer &ldquo;No&rdquo; above, and we look for companies with a public record of it.</p>}
      {missing.size > 0 && (
        <section className={css.partners}>
          <h3>Possible partners</h3>
          {!partners && <button type="button" className={css.ask} disabled={working[`partners ${id}`]} onClick={findPartners}>{working[`partners ${id}`] ? "Reading past contracts…" : "Find companies with a matching record"}</button>}
          {partners && (
            <>
              {useful!.length > 0 ? <p>These companies won public contracts like the ones you are missing.</p> : <p>We found no company with a matching public record for this point.</p>}
              <div className={css.cards}>
                {useful!.map((p) => { const draft = shown && partnerMessage({ profile: shown, match, partner: p }); return (
                  <div key={p.name} data-open={writeTo === p.name}>
                    <b>{p.name}</b>
                    <small>{[p.size !== "unknown" && `${p.size} company`, p.city].filter(Boolean).join(", ")}{p.mayCompete && <em>may bid itself</em>}</small>
                    <strong>May help with {p.mayHelpWith.length} missing {p.mayHelpWith.length === 1 ? "point" : "points"}</strong>
                    <p>{p.mayHelpWith[0]?.why}</p>
                    {p.proof.map((x) => <a key={x.url} href={x.url} target="_blank" rel="noreferrer">{x.buyer}, {x.publishedAt.slice(0, 4)}</a>)}
                    {draft && <button type="button" aria-expanded={writeTo === p.name} onClick={() => setWriteTo(writeTo === p.name ? null : p.name)}>{writeTo === p.name ? "Close message" : "Write a message"}</button>}
                    {draft && writeTo === p.name && <Message key={draft.german} draft={draft} />}
                  </div>
                ); })}
              </div>
              {other.map((g) => <p key={g.requirement}><b>{g.requirement}:</b> {g.how}</p>)}
              {own.length > 0 && <p><b>You must bring yourself:</b> {own.map((g) => g.requirement).join("; ")}.</p>}
              <p className={css.note}>{partners.note}</p>
            </>
          )}
        </section>
      )}
    </>
  );
}

/** The user changes, copies and sends it. We never send anything. */
function Message({ draft }: { draft: PartnerMessage }) {
  const [text, setText] = useState(draft.german);
  const [copied, setCopied] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied("Copied."); }
    catch { box.current?.select(); setCopied("Please copy it yourself."); } // without https there is no clipboard
  }
  return (
    <div className={css.message}>
      <label>German message<textarea ref={box} lang="de" rows={16} value={text} onChange={(e) => { setText(e.target.value); setCopied(null); }} /></label>
      <p>Fill in the [ ]. Then send it yourself.</p>
      <button type="button" onClick={copy}>Copy message</button> <span role="status">{copied}</span>
      <details><summary>English version</summary><p>{draft.english}</p></details>
      <details><summary>Before you send</summary><p>Change English words to German.<br />Check the facts about your company.<br />It says what you are missing.<br />Find the contact on their website.</p></details>
    </div>
  );
}

function Coach({ advice }: { advice: CoachResponse }) {
  return (
    <div className={css.coach}>
      <ol>{advice.improvements.map((i) => <li key={i.action}><em>{i.effort}</em><b>{i.action}</b><p>{i.why}</p></li>)}</ol>
      {advice.comparison.summary && <p><b>You and past winners:</b> {advice.comparison.summary}</p>}
      {advice.draft && <details><summary>First paragraph of your application, in German</summary><p lang="de">{advice.draft.german}</p><p>{advice.draft.english}</p></details>}
      <p className={css.note}>{advice.note}</p>
    </div>
  );
}
