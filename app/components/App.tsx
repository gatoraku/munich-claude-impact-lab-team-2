"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import type { MatrixRow } from "@/lib/matrix";
import type { CompanySize, Profile, SearchGoal } from "@/lib/types";
import { sampleProfile, sampleRows } from "./fixture";
import { SAVED_EXAMPLES, SAVED_LABEL, type SavedExample } from "./saved/examples";
import { PreviewSample } from "./saved/PreviewSample";
import { Matrix } from "./Matrix";
import { Star, Stars } from "./Stars";
import { Loading } from "./Loading";
import type { PreviewPage } from "@/lib/preview";
import type { Screenshot } from "@/lib/reader";
import { validPages } from "./motion/scan";
import SAVED_PREVIEWS from "./saved/previews.json";
import SAVED_SHOTS from "./saved/shots.json";
import { Button, SafeLink, setQuery, StatusMark, statusLabel } from "./ui";
import { readSaved, SAVED_VERSION, validateMatrix, validateProfile } from "./validate";
import { HEAD_LINKS } from "./links";

// Christoph's nine purposes (docs/funding-logic.md on main).
const PURPOSES = ["Research & development", "Investment/equipment", "Digitalisation", "Energy/environment", "Consulting", "Hiring/staff", "Founding", "Market entry/export", "Training"];
const SIZES: [CompanySize, string][] = [["unknown", "Not sure yet"], ["micro", "Micro: fewer than 10 people"], ["small", "Small: fewer than 50 people"], ["medium", "Medium: fewer than 250 people"], ["large", "Large: 250 people or more"]];
const PREVIEW_COLS: [keyof MatrixRow["expert"], string][] = [["applicant", "Who"], ["purpose", "Purpose"], ["size", "Size"], ["region", "Region"]];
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

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("We could not reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const err = new Error(data?.error || "Something went wrong. Please try again.") as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

// Public, non-secret label for the disclosure; empty means we do not name one.
const PROVIDER = process.env.NEXT_PUBLIC_LLM_PROVIDER_LABEL?.trim() || "an AI model provider";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const host = (u: string) => { try { return new URL(/^https?:\/\//i.test(u.trim()) ? u.trim() : "https://" + u.trim()).hostname.replace(/^www\./, ""); } catch { return ""; } };
// Demo and offline: the real pages read from the saved examples on 10 Dec 2026.
const savedPreview = (u: string) => validPages({ pages: Object.entries(SAVED_PREVIEWS).find(([k]) => host(k) === host(u))?.[1] });
// Demo and offline: a saved real picture of the home page, labelled as saved, never claimed as live.
const savedShot = (u: string): Screenshot | null => validShot((SAVED_SHOTS as Record<string, Screenshot>)[Object.keys(SAVED_SHOTS).find((k) => host(k) === host(u)) ?? ""]);
// Trust boundary: a screenshot is only shown when it is a data-URL image with sane dimensions.
const validShot = (r: unknown): Screenshot | null => {
  const s = r as Screenshot | null;
  return s && typeof s.image === "string" && /^data:image\//.test(s.image) && typeof s.width === "number" && typeof s.height === "number" ? s : null;
};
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
  const [filledProfile, setFilledProfile] = useState<Profile | null>(null);
  const [pages, setPages] = useState<PreviewPage[] | null | undefined>(undefined);
  const [shot, setShot] = useState<Screenshot | null | undefined>(undefined);
  const abortRef = useRef<AbortController | null>(null);
  const retryRef = useRef<(() => void) | null>(null);
  const timedOutRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  // The profile lives in the browser only (no accounts, no server storage), so a reload keeps the user's work.
  useEffect(() => {
    // Demo never touches the saved session. Anything not of the current version or shape is cleared.
    if (!demo) try { const saved = readSaved<Saved>(sessionStorage.getItem(STORE)); if (saved) setS(saved); else sessionStorage.removeItem(STORE); } catch {}
    setReady(true);
  }, [demo]);
  useEffect(() => { if (ready && !demo) try { sessionStorage.setItem(STORE, JSON.stringify({ v: SAVED_VERSION, ...s })); } catch {} }, [s, ready, demo]);
  const clearData = () => { try { sessionStorage.removeItem(STORE); } catch {} setS(EMPTY); setAskText(false); setSavedLabel(""); go("start"); };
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

  function beginRequest(retry: () => void): AbortSignal {
    retryRef.current = retry;
    timedOutRef.current = false;
    const ctl = new AbortController();
    abortRef.current = ctl;
    setTimeout(() => { timedOutRef.current = true; ctl.abort(); }, 90_000);
    return ctl.signal;
  }
  const abortMessage = () => timedOutRef.current ? "This took longer than 90 seconds, so we stopped waiting. Your entries are still here." : "Stopped waiting. The check may still finish on the server. Your entries are still here.";

  async function readSite(e?: FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setError(""); setBusy("profile");
    const signal = beginRequest(() => readSite());
    // The pages being read, sent at the same time as the profile call; usually back first. Failure is silent: the plain loading list stays.
    const url = start.url.trim();
    setPages(askText || !url ? null : undefined);
    setShot(askText || !url ? null : undefined);
    if (!askText && url) {
      const mine = (r: PreviewPage[] | null) => { if (!signal.aborted && abortRef.current?.signal === signal) setPages(r); };
      const mineShot = (r: Screenshot | null) => { if (!signal.aborted && abortRef.current?.signal === signal) setShot(r); };
      if (demo) {
        wait(1500).then(() => mine(savedPreview(url)));
        wait(1200).then(() => mineShot(savedShot(url)));
      } else {
        post<unknown>("/api/preview", { url }, signal).then((r) => mine(validPages(r)), () => mine(null));
        post<Screenshot>("/api/preview/screenshot", { url }, signal).then((r) => mineShot(validShot(r)), () => mineShot(null));
      }
    }
    const saved = SAVED_EXAMPLES.find((ex) => host(ex.address) === host(url));
    try {
      const body = { companyName: start.companyName.trim().slice(0, 200) || undefined, url: askText ? undefined : start.url.trim().slice(0, 500) || undefined, text: askText ? start.text.trim().slice(0, 20_000) : undefined };
      const profile = demo ? (await wait(params.get("slow") === "1" ? 8000 : 2800), saved && !askText ? saved.profile : { ...sampleProfile, website: start.url || sampleProfile.website, companyName: start.companyName || sampleProfile.companyName }) : await post<Profile>("/api/profile", body, signal);
      if (signal.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
      validateProfile(profile);
      if (!profile.summary.trim() && clean(profile.services).length === 0) {
        setAskText(true);
        throw new Error("We could not read enough from that site. Please paste a short description of the company below.");
      }
      setSavedLabel("");
      setS((p) => ({ ...p, profile, rows: null, notes: [] }));
      setFilledProfile(profile);
      setBusy("");
      if (demo && params.get("stay") === "1") return; // demo only: hold the filled scanner for screenshots
      await wait(650);
      setFilledProfile(null);
      go("review");
      return;
    } catch (err) {
      if ((err as Error).name === "AbortError") { setError(abortMessage()); return; }
      setError((err as Error).message);
      const status = (err as Error & { status?: number }).status;
      // Only the reader failure switches to the pasted description (too little text does so above). Network, 400 and other 422 errors keep the address form.
      // ponytail: lib/http.ts answers 422 for every user error, so match lib/profile.ts wording; a distinct status there is the real fix.
      if (!demo && !askText && status === 422 && /could not read that website/i.test((err as Error).message)) setAskText(true);
    } finally { setBusy(""); abortRef.current = null; }
  }

  async function match(e?: FormEvent) {
    e?.preventDefault();
    if (busy || !s.profile) return;
    setError(""); setBusy("matrix");
    const signal = beginRequest(() => match());
    const a = s.answers;
    const word = (v: YesNo) => (v === "yes" ? "Yes" : v === "no" ? "No" : "Not sure");
    const purpose = [start.purpose, start.purposeText.trim().slice(0, 500)].filter(Boolean).join(": ");
    const asked = ["Purpose", "Project already started", "Partner or linked companies", "De-minimis aid in the last three years"];
    const lim = (v: string) => v.trim().slice(0, 2000);
    const profile: Profile = {
      ...s.profile, companyName: lim(s.profile.companyName), summary: lim(s.profile.summary),
      services: clean(s.profile.services).slice(0, 60), technologies: clean(s.profile.technologies).slice(0, 60), certifications: clean(s.profile.certifications).slice(0, 60),
      city: s.profile.city?.trim().slice(0, 2000) || null, country: s.profile.country?.trim().slice(0, 2000) || null,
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
      if (JSON.stringify({ profile, goal }).length >= 60_000) throw new Error("The profile is too long. Shorten a field and try again.");
      const res = demo ? (await wait(params.get("slow") === "1" ? 8000 : 3400), { rows: sampleRows, notes: ["Demo data: these rows are examples, not a real check."] }) : await post<{ rows: MatrixRow[]; notes: string[] }>("/api/matrix", { profile, goal }, signal);
      if (signal.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
      validateMatrix(res);
      setSavedLabel("");
      setS((p) => ({ ...p, profile, rows: res.rows, notes: res.notes }));
      go("matrix");
    } catch (err) {
      if ((err as Error).name === "AbortError") { setError(abortMessage()); return; }
      setError((err as Error).message);
    } finally { setBusy(""); abortRef.current = null; }
  }

  useEffect(() => { if (ready) headingRef.current?.focus(); }, [ready, step, s.profile?.companyName]);

  if (!ready) return <main className="page" />;
  const screen = step === "matrix" && s.rows && s.profile ? "matrix" : step !== "start" && s.profile ? "review" : "start";
  const progress = busy === "profile" ? "Reading the website and drafting a profile. This can take up to a minute."
    : busy === "matrix" ? "Checking grants and tenders against the profile. This can take up to 90 seconds." : "";

  const stepIndex = screen === "matrix" ? 2 : screen === "review" ? 1 : 0;
  return (
    <main className="page">
      <header className="site-head">
        <a className="brand" href={demo ? "/?demo=1" : "/"}>
          <span className="brand-stars"><Stars size={40} /></span>
          <span>Funding and tender matrix<small className="tagline">Where companies and public offices meet.</small></span>
        </a>
        <nav className="head-links" aria-label="More">
          {HEAD_LINKS.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
          <span className="head-link-disabled" aria-disabled="true">Database map — coming from the data team</span>
        </nav>
        <div className="head-right">
          <ol className="steps" aria-label="Progress">
            {["Website", "Profile", "Matrix"].map((label, i) => (
              <li key={label} aria-current={i === stepIndex ? "step" : undefined} className={i <= stepIndex ? "step-lit" : "step-dim"}>
                <Star size={12} /><span className="sr-only">Step {i + 1} of 3, </span>{label}
              </li>
            ))}
          </ol>
          <p className="data-asof num">Data as of 10 Dec 2026</p>
        </div>
      </header>

      <div className="live" aria-live="polite">
        {progress && (
          <p className="progress"><span>{progress} <span className="num">{seconds} s</span></span>
            <span className="progress-actions"><button type="button" className="btn btn-quiet progress-cancel" onClick={() => abortRef.current?.abort()}>Cancel</button>
              <small className="progress-note">Cancel stops waiting; the check may still finish on the server.</small></span></p>
        )}
        {error && (
          <p className="error"><span aria-hidden="true">✕ </span>{error} {retryRef.current && !busy && <button type="button" className="link-btn error-retry" onClick={() => retryRef.current?.()}>Retry</button>}</p>
        )}
      </div>

      {((busy as string) === "profile" || filledProfile) && <Loading stage="A" address={start.url} seconds={seconds} filled={filledProfile} pages={pages} shot={shot} />}
      {(busy as string) === "matrix" && <Loading stage="B" seconds={seconds} />}

      {screen === "start" && !busy && !filledProfile && (
        <div className="start-grid">
        <form className="start-form" onSubmit={readSite}>
          <div className="start-arc-mobile"><Stars size={160} /></div>
          <h1 className="page-title" ref={headingRef} tabIndex={-1}>Which grants and tenders could fit your company?</h1>
          <p className="lede">Give us your website: we read it, draft a profile you correct, and check it against 1,531 grants and 351 tenders.</p>
          {!askText ? (
            <div className="hero-field">
              <label className="field hero-label">
                <span>Website address</span>
                <input type="url" required maxLength={500} inputMode="url" autoComplete="url" placeholder="https://example.com" value={start.url} onChange={(e) => setStart({ url: e.target.value })} />
              </label>
              <Button type="submit" busy={(busy as string) === "profile"} className="hero-btn">Read the website</Button>
            </div>
          ) : (
            <label className="field">
              <span>Short description of the company</span>
              <textarea required rows={6} minLength={30} maxLength={20_000} value={start.text} onChange={(e) => setStart({ text: e.target.value })} placeholder="What the company does, where it is based, how many people work there." />
              <small className="counter num">{start.text.length} / 20,000 · at least 30</small>
            </label>
          )}
          {!askText && <PreviewSample />}
          {!askText && (
            <div className="examples">
              <p className="examples-label" id="examples-label">Or try an example</p>
              <ul aria-labelledby="examples-label">
                {SAVED_EXAMPLES.map((ex) => (
                  <li key={ex.id} className="example">
                    <button type="button" className="chip" onClick={() => fillExample(ex)} aria-label={"Fill in " + ex.address.replace("https://", "")}>{ex.address.replace("https://", "")}</button>
                    <button type="button" className="link-btn example-saved" onClick={() => showSaved(ex)} aria-label={"Saved result for " + ex.address.replace("https://", "")}>Saved result</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button type="button" className="link-btn mode-switch" onClick={() => { setAskText(!askText); setError(""); }}>
            {askText ? "Use the website address instead" : "No public website? Paste a description instead"}
          </button>
          <button type="button" className="disclosure-btn" aria-expanded={optionalOpen} aria-controls="optional-fields" onClick={() => setOptionalOpen(!optionalOpen)}>
            {optionalOpen ? "▾" : "▸"} Optional details
          </button>
          <div id="optional-fields" hidden={!optionalOpen}>
          <label className="field">
            <span>Company name <small>optional</small></span>
            <input autoComplete="organization" maxLength={200} value={start.companyName} onChange={(e) => setStart({ companyName: e.target.value })} />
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
              <li>Site text, profile fields, answers, purpose → {PROVIDER}.</li>
              <li>Public websites only. No confidential details.</li>
              <li>Nothing stored on our server. This tab keeps your address, description, profile, answers and results until you close it or clear them.</li>
            </ul>
            <button type="button" className="link-btn clear-data" onClick={clearData}>Clear data in this tab</button>
          </div>
          {askText && <Button type="submit" busy={(busy as string) === "profile"}>Draft the profile</Button>}
        </form>
        <aside className="showpiece" aria-label="Example result">
          <div className="showpiece-stars"><Stars size={360} /></div>
          <div className="preview">
            <p className="preview-label">Result preview <span>(example)</span></p>
            <div className="preview-row preview-head" aria-hidden="true">
              <span>Programme</span>
              {PREVIEW_COLS.map(([, label]) => <span key={label} className="preview-col">{label}</span>)}
            </div>
            {sampleRows.slice(0, 3).map((r) => (
              <div key={r.id} className="preview-row">
                <span>
                  <span className="preview-title">{r.title}</span>
                  <span className={"preview-fit fit-" + r.fit}>{r.headline}</span>
                  <span className="preview-score num">{r.score != null ? "Score " + r.score + " / 100" : "No score yet"}</span>
                </span>
                {PREVIEW_COLS.map(([k, label]) => (
                  <span key={k} className="preview-col"><StatusMark cell={r.expert[k]} /><span className="sr-only">{label}: {statusLabel(r.expert[k])}</span></span>
                ))}
              </div>
            ))}
          </div>
        </aside>
        <section className="three-steps" aria-label="How it works">
          {[["Read the site", "The home page and a few pages such as the imprint, as plain text."], ["Check the profile", "You correct the drafted profile before anything is compared."], ["See the matrix", "Each programme's requirements next to your profile, with a link to the original."]].map(([t, d], i) => (
            <div key={t} className="three-step"><Star size={14} /><p><strong>{i + 1}. {t}</strong><span>{d}</span></p></div>
          ))}
        </section>
        <section className="sources" aria-label="Sources we read">
          <h2 className="rule-title"><span>Sources we read</span></h2>
          <p className="sources-line">TED · Förderdatenbank of the federal government · EU Funding &amp; Tenders Portal · State development banks</p>
          <p className="sources-line num">Data as of 10 Dec 2026 · 1,531 grants · 351 tenders</p>
          <p className="sources-line">Independent service. Sources are not partners or endorsers.</p>
        </section>
        </div>
      )}

      {screen === "review" && (busy as string) !== "matrix" && s.profile && (() => {
        const prof = s.profile;
        const readCount = [prof.companyName, prof.summary, prof.services.join(""), prof.technologies.join(""), prof.city ?? "", prof.country ?? "", prof.size !== "unknown" ? "x" : "", prof.certifications.join("")].filter((v) => v.trim()).length;
        const answered = [start.purpose ? 1 : 0, s.answers.started ? 1 : 0, s.answers.group ? 1 : 0, s.answers.deMinimis ? 1 : 0].reduce((a, b) => a + b, 0);
        return (
        <form onSubmit={match}>
          <h1 ref={headingRef} tabIndex={-1}>Check the profile</h1>
          <p className="profile-count num">{readCount} of 8 fields read · {8 - readCount} empty · Source: {prof.website ? <SafeLink href={prof.website}>the website</SafeLink> : "your description"}</p>
          <div className="review-grid">
            <div className="review-fields">
              <section aria-labelledby="rv-company"><h2 id="rv-company" className="rule-title"><span>Company</span></h2>
                <label className="field"><span>Company name</span><input maxLength={2000} value={prof.companyName} onChange={(e) => setProfile({ companyName: e.target.value })} /></label>
                <label className="field"><span>Summary</span><textarea rows={4} maxLength={2000} value={prof.summary} onChange={(e) => setProfile({ summary: e.target.value })} /></label>
              </section>
              <section aria-labelledby="rv-what"><h2 id="rv-what" className="rule-title"><span>What it does</span></h2>
                <label className="field"><span>Services <small>one per line, at most 60</small></span><textarea rows={4} value={prof.services.join("\n")} onChange={(e) => setProfile({ services: lines(e.target.value).slice(0, 60) })} /></label>
                <label className="field"><span>Technologies <small>one per line, at most 60</small></span><textarea rows={3} value={prof.technologies.join("\n")} onChange={(e) => setProfile({ technologies: lines(e.target.value).slice(0, 60) })} /></label>
              </section>
              <section aria-labelledby="rv-where"><h2 id="rv-where" className="rule-title"><span>Where</span></h2>
                <div className="row2">
                  <label className="field"><span>City</span><input maxLength={2000} autoComplete="address-level2" value={prof.city ?? ""} onChange={(e) => setProfile({ city: e.target.value })} /></label>
                  <label className="field"><span>Country</span><input maxLength={2000} autoComplete="country-name" value={prof.country ?? ""} onChange={(e) => setProfile({ country: e.target.value })} /></label>
                </div>
                {!prof.city?.trim() && <p className="hint">No city: region checks show a question mark.</p>}
              </section>
              <section aria-labelledby="rv-cert"><h2 id="rv-cert" className="rule-title"><span>Certifications</span></h2>
                <label className="field"><span>Certifications <small>one per line, at most 60</small></span><textarea rows={2} value={prof.certifications.join("\n")} onChange={(e) => setProfile({ certifications: lines(e.target.value).slice(0, 60) })} /></label>
              </section>
            </div>
            <aside className="review-side">
              <h2 className="rule-title"><span>Four questions</span></h2>
              <p className="answered-count num" aria-live="polite">{answered} of 4 answered</p>
              <div className="q">
                <h3 className="q-title">1. What should be funded?</h3>
                <label className="field"><span>Purpose</span>
                  <select value={start.purpose} onChange={(e) => setStart({ purpose: e.target.value })} required>
                    <option value="">Choose a purpose</option>
                    {PURPOSES.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </label>
                <label className="field"><span>In your own words <small>optional</small></span><input maxLength={500} value={start.purposeText} onChange={(e) => setStart({ purposeText: e.target.value })} /><small className="counter num">{start.purposeText.length} / 500</small></label>
              </div>
              <Choice n={2} title="Has the project already started?" hint="Begun, or contracts signed." value={s.answers.started} onChange={(v) => setAnswers({ started: v })} name="started" />
              <div className="q">
                <h3 className="q-title">3. Size and group</h3>
                <label className="field"><span>Company size</span>
                  <select value={prof.size} onChange={(e) => setProfile({ size: e.target.value as CompanySize })}>
                    {SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <Choice title="Linked to other companies (25% or more)?" value={s.answers.group} onChange={(v) => setAnswers({ group: v })} name="group" />
              </div>
              <Choice n={4} title="De-minimis aid in the last three years?" hint="Cap: €300,000 with linked companies." value={s.answers.deMinimis} onChange={(v) => setAnswers({ deMinimis: v })} name="deminimis" />
              {s.answers.deMinimis === "yes" && (
                <label className="field"><span>Roughly how much? <small>optional</small></span><input maxLength={2000} value={s.answers.deMinimisAmount} onChange={(e) => setAnswers({ deMinimisAmount: e.target.value })} placeholder="e.g. €40,000" /></label>
              )}
              {prof.openQuestions.length > 0 && (
                <section className="open-q" aria-labelledby="openq">
                  <h3 id="openq">Still open</h3>
                  <ul>{prof.openQuestions.map((q) => <li key={q}>{q}</li>)}</ul>
                </section>
              )}
            </aside>
          </div>
          <div className="sticky-bar">
            <span className="sticky-note">Fields, answers and purpose go to {PROVIDER}. No confidential details.</span>
            <button type="button" className="btn btn-quiet" onClick={() => go("start")}>Back</button>
            <Button type="submit" busy={(busy as string) === "matrix"}>Approve and match</Button>
          </div>
        </form>
        );
      })()}

      {screen === "matrix" && s.rows && s.profile && (
        <>
          {savedLabel && <p className="saved-label" role="status">{savedLabel}</p>}
          <Matrix rows={s.rows} notes={s.notes} company={s.profile.companyName} purpose={[start.purpose, start.purposeText].filter(Boolean).join(": ")}
            profileLines={[
              s.profile.city ? "City: " + s.profile.city + (s.profile.country ? ", " + s.profile.country : "") : "",
              "Size: " + (SIZES.find(([v]) => v === s.profile!.size)?.[1] ?? "Not sure yet"),
              clean(s.profile.services).length ? "Services: " + clean(s.profile.services).slice(0, 8).join(", ") : "",
            ].filter(Boolean)} onEdit={() => go("review")} />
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
