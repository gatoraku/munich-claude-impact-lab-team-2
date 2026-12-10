"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import type { MatrixRow } from "@/lib/matrix";
import type { CompanySize, Profile, SearchGoal } from "@/lib/types";
import { sampleProfile, sampleRows } from "./fixture";
import { SAVED_EXAMPLES, SAVED_LABEL, type SavedExample } from "./saved/examples";
import { Matrix } from "./Matrix";
import { Star, Stars } from "./Stars";
import { Button, SafeLink, setQuery } from "./ui";

// Christoph's nine purposes (docs/funding-logic.md on main).
const PURPOSES = ["Research & development", "Investment/equipment", "Digitalisation", "Energy/environment", "Consulting", "Hiring/staff", "Founding", "Market entry/export", "Training"];
const SIZES: [CompanySize, string][] = [["unknown", "Not sure yet"], ["micro", "Micro: fewer than 10 people"], ["small", "Small: fewer than 50 people"], ["medium", "Medium: fewer than 250 people"], ["large", "Large: 250 people or more"]];
const YES_NO = [["no", "No"], ["yes", "Yes"], ["unsure", "Not sure"]] as const;
type YesNo = "" | (typeof YES_NO)[number][0];

interface Start { url: string; companyName: string; purpose: string; purposeText: string; duration: string; text: string }
interface Answers { started: YesNo; group: YesNo; deMinimis: YesNo; deMinimisAmount: string }
interface Saved { start: Start; profile: Profile | null; answers: Answers; rows: MatrixRow[] | null; notes: string[] }

const EMPTY: Saved = {
  start: { url: "", companyName: "", purpose: "", purposeText: "", duration: "", text: "" },
  profile: null, answers: { started: "", group: "", deMinimis: "", deMinimisAmount: "" }, rows: null, notes: [],
};
const STORE = "matrix-session";

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("We could not reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "Something went wrong. Please try again.");
  return data as T;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const lines = (s: string) => s.split("\n");
const clean = (a: string[]) => a.map((x) => x.trim()).filter(Boolean);

export function App() {
  const params = useSearchParams();
  const demo = params.get("demo") === "1";
  const step = params.get("step") ?? "start";
  const [s, setS] = useState<Saved>(EMPTY);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState<"" | "profile" | "matrix">("");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [askText, setAskText] = useState(false);
  const [savedLabel, setSavedLabel] = useState("");
  const [optionalOpen, setOptionalOpen] = useState(true);

  // The profile lives in the browser only (no accounts, no server storage), so a reload keeps the user's work.
  useEffect(() => {
    try { const raw = sessionStorage.getItem(STORE); if (raw) setS({ ...EMPTY, ...JSON.parse(raw) }); } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) sessionStorage.setItem(STORE, JSON.stringify(s)); }, [s, ready]);
  // Demo links straight to a later screen fill in the fixture.
  useEffect(() => {
    if (!ready || !demo) return;
    if (step !== "start" && !s.profile) setS((p) => ({ ...p, profile: sampleProfile }));
    if (step === "matrix" && !s.rows) setS((p) => ({ ...p, rows: sampleRows, notes: ["Demo data: these rows are examples, not a real check."] }));
  }, [ready, demo, step, s.profile, s.rows]);
  useEffect(() => {
    if (!busy) return;
    setSeconds(0);
    const t = setInterval(() => setSeconds((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  const go = (next: string) => { setError(""); setQuery({ step: next === "start" ? null : next }, true); window.scrollTo(0, 0); };
  const fillExample = (ex: SavedExample) => { setAskText(false); setSavedLabel(""); setStart({ url: ex.address, companyName: ex.profile.companyName }); };
  const showSaved = (ex: SavedExample) => {
    const [purpose, ...rest] = ex.goal.purpose.split(": ");
    setS((p) => ({
      ...p, profile: ex.profile, rows: ex.rows, notes: ex.notes,
      start: { ...p.start, url: ex.address, companyName: ex.profile.companyName, purpose: PURPOSES.includes(purpose) ? purpose : "", purposeText: PURPOSES.includes(purpose) ? rest.join(": ") : ex.goal.purpose, duration: ex.goal.durationMonths ? String(ex.goal.durationMonths) : "" },
    }));
    setSavedLabel(SAVED_LABEL);
    go("matrix");
  };
  const start = s.start;
  const setStart = (patch: Partial<Start>) => setS((p) => ({ ...p, start: { ...p.start, ...patch } }));
  const setProfile = (patch: Partial<Profile>) => setS((p) => (p.profile ? { ...p, profile: { ...p.profile, ...patch } } : p));
  const setAnswers = (patch: Partial<Answers>) => setS((p) => ({ ...p, answers: { ...p.answers, ...patch } }));

  async function readSite(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(""); setBusy("profile");
    try {
      const body = { companyName: start.companyName.trim() || undefined, url: askText ? undefined : start.url.trim() || undefined, text: askText ? start.text.trim() : undefined };
      const profile = demo ? (await wait(700), { ...sampleProfile, website: start.url || sampleProfile.website, companyName: start.companyName || sampleProfile.companyName }) : await post<Profile>("/api/profile", body);
      // Never show an empty profile as if it were real: ask for a description instead.
      if (!profile.summary.trim() && clean(profile.services).length === 0) {
        setAskText(true);
        throw new Error("We could not read enough from that site. Please paste a short description of the company below.");
      }
      setS((p) => ({ ...p, profile, rows: null, notes: [] }));
      go("review");
    } catch (err) {
      setError((err as Error).message);
      if (!demo && !askText) setAskText(true);
    } finally { setBusy(""); }
  }

  async function match(e: FormEvent) {
    e.preventDefault();
    if (busy || !s.profile) return;
    setError(""); setBusy("matrix");
    const a = s.answers;
    const word = (v: YesNo) => (v === "yes" ? "Yes" : v === "no" ? "No" : "Not sure");
    const purpose = [start.purpose, start.purposeText.trim()].filter(Boolean).join(": ");
    const asked = ["Purpose", "Project already started", "Partner or linked companies", "De-minimis aid in the last three years"];
    const profile: Profile = {
      ...s.profile,
      services: clean(s.profile.services), technologies: clean(s.profile.technologies), certifications: clean(s.profile.certifications),
      city: s.profile.city?.trim() || null, country: s.profile.country?.trim() || null,
      details: [
        ...(s.profile.details ?? []).filter((d) => !asked.includes(d.topic)),
        { topic: asked[0], detail: purpose || "Not given" },
        { topic: asked[1], detail: word(a.started) },
        { topic: asked[2], detail: word(a.group) },
        { topic: asked[3], detail: word(a.deMinimis) + (a.deMinimis === "yes" && a.deMinimisAmount.trim() ? ", about " + a.deMinimisAmount.trim() : "") },
      ],
    };
    const months = parseInt(start.duration, 10);
    const goal: SearchGoal = { purpose, durationMonths: months >= 1 && months <= 240 ? months : null };
    try {
      const res = demo ? (await wait(900), { rows: sampleRows, notes: ["Demo data: these rows are examples, not a real check."] }) : await post<{ rows: MatrixRow[]; notes: string[] }>("/api/matrix", { profile, goal });
      setS((p) => ({ ...p, profile, rows: res.rows, notes: res.notes }));
      go("matrix");
    } catch (err) { setError((err as Error).message); } finally { setBusy(""); }
  }

  if (!ready) return <main className="page" />;
  const screen = step === "matrix" && s.rows && s.profile ? "matrix" : step !== "start" && s.profile ? "review" : "start";
  const progress = busy === "profile" ? "Reading the website and drafting a profile. This can take up to a minute."
    : busy === "matrix" ? "Checking grants and tenders against the profile. This can take up to two minutes." : "";

  const stepIndex = screen === "matrix" ? 2 : screen === "review" ? 1 : 0;
  return (
    <main className="page">
      <header className="site-head">
        <a className="brand" href={demo ? "/?demo=1" : "/"}>
          <span className="brand-stars"><Stars size={28} /></span>
          <span>Funding and tender matrix<small className="tagline">Where companies and public offices meet.</small></span>
        </a>
        <nav className="head-links" aria-label="More">
          <a href="/demo">Demo</a><a href="/buyer">For public offices</a><a href="/phone">Phone view</a>
          <span className="head-link-disabled" aria-disabled="true">Database map — coming from the data team</span>
        </nav>
        <div className="head-right">
          <ol className="steps" aria-label="Progress">
            {["Website", "Profile", "Matrix"].map((label, i) => (
              <li key={label} aria-current={i === stepIndex ? "step" : undefined} className={i <= stepIndex ? "step-lit" : "step-dim"}>
                <Star size={12} /> {label}
              </li>
            ))}
          </ol>
          <p className="data-asof num">Data as of 10 Dec 2026</p>
        </div>
      </header>

      <div className="live" aria-live="polite">
        {progress && <p className="progress">{progress} <span aria-hidden="true" className="num">{seconds} s</span></p>}
        {error && <p className="error">{error}</p>}
      </div>

      {screen === "start" && (
        <div className="start-grid">
        <form className="start-form" onSubmit={readSite}>
          <h1 className="page-title">Which grants and tenders could fit your company?</h1>
          <p className="lede">Enter a website. We draft the profile. You check it. We compare it with grants and tenders.</p>
          {!askText ? (
            <div className="hero-field">
              <label className="field hero-label">
                <span>Website address</span>
                <input type="url" required inputMode="url" autoComplete="url" placeholder="https://example.com" value={start.url} onChange={(e) => setStart({ url: e.target.value })} />
              </label>
              <Button type="submit" busy={busy === "profile"} className="hero-btn">Read the website</Button>
            </div>
          ) : (
            <label className="field">
              <span>Short description of the company</span>
              <textarea required rows={6} value={start.text} onChange={(e) => setStart({ text: e.target.value })} placeholder="What the company does, where it is based, how many people work there." />
            </label>
          )}
          {!askText && (
            <div className="examples">
              <span className="examples-label">Examples:</span>
              {SAVED_EXAMPLES.map((ex) => (
                <span key={ex.id} className="example">
                  <button type="button" className="chip" onClick={() => fillExample(ex)}>{ex.address.replace("https://", "")}</button>
                  <button type="button" className="link-btn example-saved" onClick={() => showSaved(ex)}>Show the saved result</button>
                </span>
              ))}
            </div>
          )}
          <button type="button" className="link-btn" onClick={() => { setAskText(!askText); setError(""); }}>
            {askText ? "Use the website address instead" : "No public website? Paste a description instead"}
          </button>
          <button type="button" className="disclosure-btn" aria-expanded={optionalOpen} aria-controls="optional-fields" onClick={() => setOptionalOpen(!optionalOpen)}>
            {optionalOpen ? "▾" : "▸"} Optional details
          </button>
          <div id="optional-fields" hidden={!optionalOpen}>
          <label className="field">
            <span>Company name <small>optional</small></span>
            <input autoComplete="organization" value={start.companyName} onChange={(e) => setStart({ companyName: e.target.value })} />
          </label>
          <div className="row2">
            <label className="field">
              <span>What should be funded?</span>
              <select value={start.purpose} onChange={(e) => setStart({ purpose: e.target.value })}>
                <option value="">Choose a purpose</option>
                {PURPOSES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Duration in months <small>optional</small></span>
              <input type="number" inputMode="numeric" min={1} max={240} value={start.duration} onChange={(e) => setStart({ duration: e.target.value })} />
            </label>
          </div>
          <label className="field">
            <span>The project in your own words <small>optional</small></span>
            <input value={start.purposeText} maxLength={500} onChange={(e) => setStart({ purposeText: e.target.value })} placeholder="For example: a new sensor housing made of recycled aluminium" />
            <small className="counter num">{start.purposeText.length} / 500</small>
          </label>
          </div>
          <div className="fineprint" id="privacy">
            <strong>What leaves this page</strong>
            <ul className="short-list">
              <li>Website address → the reader service Jina (Jina Reader, third party).</li>
              <li>Site text, profile fields, answers, purpose → the model provider: Anthropic Claude, or OpenRouter and the model provider behind it when that is configured.</li>
              <li>Public websites only. No confidential details.</li>
              <li>Nothing stored on our server. The profile stays in this tab.</li>
            </ul>
          </div>
          {askText && <Button type="submit" busy={busy === "profile"}>Draft the profile</Button>}
        </form>
        <aside className="showpiece" aria-label="Example result">
          <div className="showpiece-stars"><Stars size={360} /></div>
          <div className="preview">
            <p className="preview-label">Result preview <span>(example)</span></p>
            {sampleRows.slice(0, 3).map((r) => (
              <div key={r.id} className="preview-row">
                <span className="preview-title">{r.title}</span>
                <span className="preview-fit">{r.headline}</span>
                <span className="preview-score num">{r.score != null ? "Score " + r.score : "Score —"}</span>
              </div>
            ))}
          </div>
        </aside>
        <section className="sources" aria-label="Sources we read">
          <h2 className="rule-title"><span>Sources we read</span></h2>
          <p className="sources-line">TED · Förderdatenbank of the federal government · EU Funding &amp; Tenders Portal · State development banks</p>
          <p className="sources-line num">Data as of 10 Dec 2026 · 1,531 grants · 351 tenders</p>
        </section>
        <section className="three-steps" aria-label="How it works">
          {["Read the site", "Check the profile", "See the matrix"].map((t, i) => (
            <div key={t} className="three-step"><Star size={14} /><strong>{i + 1}. {t}</strong></div>
          ))}
        </section>
        </div>
      )}

      {screen === "review" && s.profile && (
        <form className="panel" onSubmit={match}>
          <h1>Check the profile</h1>
          <p className="lede">This is what we read from {s.profile.website ? <SafeLink href={s.profile.website}>the website</SafeLink> : "your description"}. Correct anything that is wrong, then answer the four questions below.</p>
          <div className="cols">
            <fieldset>
              <legend>Company</legend>
              <label className="field"><span>Company name</span><input value={s.profile.companyName} onChange={(e) => setProfile({ companyName: e.target.value })} /></label>
              <label className="field"><span>Summary</span><textarea rows={5} value={s.profile.summary} onChange={(e) => setProfile({ summary: e.target.value })} /></label>
              <label className="field"><span>Services <small>one per line</small></span><textarea rows={4} value={s.profile.services.join("\n")} onChange={(e) => setProfile({ services: lines(e.target.value) })} /></label>
              <label className="field"><span>Technologies <small>one per line</small></span><textarea rows={3} value={s.profile.technologies.join("\n")} onChange={(e) => setProfile({ technologies: lines(e.target.value) })} /></label>
              <div className="row2">
                <label className="field"><span>City</span><input autoComplete="address-level2" value={s.profile.city ?? ""} onChange={(e) => setProfile({ city: e.target.value })} /></label>
                <label className="field"><span>Country</span><input autoComplete="country-name" value={s.profile.country ?? ""} onChange={(e) => setProfile({ country: e.target.value })} /></label>
              </div>
              {!s.profile.city?.trim() && <p className="hint">Without a city, region checks show a question mark. We never guess it.</p>}
              <label className="field"><span>Certifications <small>one per line</small></span><textarea rows={2} value={s.profile.certifications.join("\n")} onChange={(e) => setProfile({ certifications: lines(e.target.value) })} /></label>
            </fieldset>

            <fieldset>
              <legend>Four questions the website cannot answer</legend>
              <div className="q">
                <h2 className="q-title">1. What should be funded?</h2>
                <label className="field"><span>Purpose</span>
                  <select value={start.purpose} onChange={(e) => setStart({ purpose: e.target.value })} required>
                    <option value="">Choose a purpose</option>
                    {PURPOSES.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </label>
                <label className="field"><span>In your own words <small>optional</small></span><input value={start.purposeText} onChange={(e) => setStart({ purposeText: e.target.value })} /></label>
              </div>
              <Choice n={2} title="Has the project already started?" hint="Begun, or supply contracts already signed. Most grants need the application first." value={s.answers.started} onChange={(v) => setAnswers({ started: v })} name="started" />
              <div className="q">
                <h2 className="q-title">3. Size and group</h2>
                <label className="field"><span>Company size</span>
                  <select value={s.profile.size} onChange={(e) => setProfile({ size: e.target.value as CompanySize })}>
                    {SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <Choice title="Is the company linked to or partnered with other companies (25% or more)?" value={s.answers.group} onChange={(v) => setAnswers({ group: v })} name="group" />
              </div>
              <Choice n={4} title="Has the company received de-minimis aid in the last three years?" hint="The cap is €300,000 for all companies linked by control." value={s.answers.deMinimis} onChange={(v) => setAnswers({ deMinimis: v })} name="deminimis" />
              {s.answers.deMinimis === "yes" && (
                <label className="field"><span>Roughly how much? <small>optional</small></span><input value={s.answers.deMinimisAmount} onChange={(e) => setAnswers({ deMinimisAmount: e.target.value })} placeholder="e.g. €40,000" /></label>
              )}
            </fieldset>
          </div>

          {s.profile.openQuestions.length > 0 && (
            <section className="open-q" aria-labelledby="openq">
              <h2 id="openq">Questions the website left open</h2>
              <ul>{s.profile.openQuestions.map((q) => <li key={q}>{q}</li>)}</ul>
            </section>
          )}

          <p className="fineprint">When you approve, the fields above, your answers and the purpose are sent to the AI model provider (Anthropic's Claude) to check them against grants and tenders. Do not enter confidential details.</p>
          <div className="actions">
            <button type="button" className="btn btn-quiet" onClick={() => go("start")}>Back</button>
            <Button type="submit" busy={busy === "matrix"}>Approve and match</Button>
          </div>
        </form>
      )}

      {screen === "matrix" && s.rows && s.profile && (
        <>
          {savedLabel && <p className="saved-label" role="status">{savedLabel}</p>}
          <Matrix rows={s.rows} notes={s.notes} company={s.profile.companyName} onEdit={() => go("review")} />
        </>
      )}
      <footer className="site-foot">
        <div className="foot-stars" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map((i) => <Star key={i} size={10} />)}</div>
        <p>Independent service. Not affiliated with the European Union or any funding body. Results are a first reading, not advice.</p>
        <p className="foot-links"><a href="/imprint">Imprint</a> · <a href="/imprint#privacy">Privacy note</a></p>
      </footer>
    </main>
  );
}

function Choice({ n, title, hint, name, value, onChange }: { n?: number; title: string; hint?: string; name: string; value: YesNo; onChange: (v: YesNo) => void }) {
  return (
    <fieldset className="q choice">
      <legend className="q-title">{n ? n + ". " : ""}{title}</legend>
      {hint && <p className="hint">{hint}</p>}
      <div className="radios">
        {YES_NO.map(([v, l], i) => (
          <label key={v} className="radio">
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} required={i === 0} />
            {l}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
