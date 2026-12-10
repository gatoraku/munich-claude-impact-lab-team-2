"use client";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MessageCircleQuestion, Send, ShieldCheck, X } from "lucide-react";
import type { MatrixRow } from "@/lib/matrix";
import type { Profile } from "@/lib/types";
import { Icon } from "../ui/Icon";

// Mirrors lib/ask.ts (kept local so the server model code never ships to the browser).
const MAX_QUESTION_CHARS = 600;
const SESSION_CAP = 12;
/** The server refuses longer texts, so a long profile must not block every question. */
const clip = (all: string[], items: number, chars: number) => all.slice(0, items).map((x) => x.slice(0, chars));
import Max from "./max/Max";
import css from "./AskMax.module.css";

interface Msg { role: "user" | "assistant"; text: string }
const SUGGESTIONS = ["Which programme fits us best?", "What is still missing or open?", "What should we do next?"];
const GREETING = "Hello, I am Max. I can explain your results on this page: which programmes may fit, what is still open, and what to do next. I only use your results — I do not invent programmes.";
export const ASK_FOOTER = "Max gives an estimate from your results, not legal advice. The buyer or funding body decides.";

/** Floating Ask Max chat. Appears only where results exist; answers come from /api/ask, grounded on those results. */
export function AskMax({ profile, rows, demo = false }: { profile: Profile; rows: MatrixRow[]; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", text: GREETING }]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<"live" | "saved" | null>(demo ? "saved" : null);
  const [error, setError] = useState("");
  const bubbleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const asked = msgs.filter((m) => m.role === "user").length;
  const capped = asked >= SESSION_CAP;

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [msgs, busy, open]);

  function close() { setOpen(false); requestAnimationFrame(() => bubbleRef.current?.focus()); }

  // Focus trap + Esc while open.
  function onPanelKey(e: KeyboardEvent) {
    if (e.key === "Escape") { e.stopPropagation(); close(); return; }
    if (e.key !== "Tab" || !panelRef.current) return;
    const focusables = [...panelRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), textarea:not(:disabled), [href]")].filter((el) => !el.hidden && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  async function ask(raw: string) {
    const question = raw.trim().slice(0, MAX_QUESTION_CHARS);
    if (!question || busy || capped) return;
    setError("");
    const history = msgs.slice(-10).map((m) => ({ role: m.role, text: m.text.slice(0, 1_500) }));
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setDraft("");
    setBusy(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          question, demo: demo || undefined, history,
          profile: { companyName: profile.companyName.slice(0, 300), summary: profile.summary.slice(0, 2_000), services: clip(profile.services, 30, 300), city: profile.city?.slice(0, 300) ?? null, country: profile.country?.slice(0, 300) ?? null, size: profile.size, certifications: clip(profile.certifications, 30, 300), openQuestions: clip(profile.openQuestions, 10, 500) },
          rows: rows.slice(0, 30).map((r) => ({ kind: r.kind, title: r.title.slice(0, 300), org: r.org.slice(0, 300), fit: r.fit, headline: r.headline.slice(0, 300), summary: r.summary.slice(0, 1_000), deadline: r.deadline?.slice(0, 40) ?? null })),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.answer) throw new Error(data?.error || "Max could not answer just now. Please try again.");
      setSource(data.source === "live" ? "live" : "saved");
      setMsgs((m) => [...m, { role: "assistant", text: String(data.answer) }]);
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); inputRef.current?.focus(); }
  }

  function submit(e: FormEvent) { e.preventDefault(); void ask(draft); }

  if (!open) {
    return (
      <button ref={bubbleRef} type="button" className={css.bubble} aria-expanded={false} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className={css.bubbleAvatar}><Max pose="wave" size={40} /></span>
        Ask Max
        <span className={css.goldDot} aria-hidden="true" />
      </button>
    );
  }

  return (
    <div ref={panelRef} className={css.panel} role="dialog" aria-modal="false" aria-label="Ask Max about your results" onKeyDown={onPanelKey}>
      <div className={css.head}>
        <span className={css.headAvatar}><Max pose={busy ? "think" : "happy"} size={38} /></span>
        <div className={css.headText}>
          <strong>Ask Max</strong>
          <span>About your results on this page</span>
        </div>
        <button type="button" className={css.iconBtn} onClick={close} aria-label="Close Ask Max"><Icon of={X} size={20} /></button>
      </div>

      <div className={css.messages} ref={listRef} aria-live="polite" aria-label="Messages with Max">
        {msgs.map((m, i) => (
          <div key={i} className={`${css.msg} ${m.role === "user" ? css.userMsg : css.maxMsg}`}><p>{m.text}</p></div>
        ))}
        {busy && <p className={css.thinking}>Max is reading your results…</p>}
        {error && <div className={`${css.msg} ${css.maxMsg}`} role="alert"><p>{error}</p></div>}
      </div>

      {!capped && asked === 0 && (
        <div className={css.suggest} aria-label="Suggested questions">
          {SUGGESTIONS.map((q) => <button key={q} type="button" onClick={() => void ask(q)} disabled={busy}>{q}</button>)}
        </div>
      )}

      {capped ? (
        <p className={css.cap}>You have used your {SESSION_CAP} questions for this visit. Your results stay on the page, and &ldquo;Continue in Claude&rdquo; above can help you go deeper.</p>
      ) : (
        <>
          <form className={css.form} onSubmit={submit}>
            <label className="sr-only" htmlFor="ask-max-input">Your question for Max</label>
            <textarea id="ask-max-input" ref={inputRef} rows={1} maxLength={MAX_QUESTION_CHARS} placeholder="Ask about your results…" value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(draft); } }} />
            <button type="submit" className={css.sendBtn} disabled={busy || !draft.trim()} aria-label="Send question"><Icon of={Send} size={18} /></button>
          </form>
          <p className={css.count}><span className="num">{draft.length} / {MAX_QUESTION_CHARS}</span> · <span className="num">{asked} / {SESSION_CAP}</span> questions used</p>
        </>
      )}

      <div className={css.foot}>
        <p className={css.note}><Icon of={ShieldCheck} size={16} /> {ASK_FOOTER}</p>
        <p className={css.source} role="status">
          {source === "saved" ? "Saved answer from your results on this page. Live check is off." : source === "live" ? "Live answer from your results on this page." : <><Icon of={MessageCircleQuestion} size={14} /> Answers use only your results. Your question goes to Claude.</>}
        </p>
      </div>
    </div>
  );
}
