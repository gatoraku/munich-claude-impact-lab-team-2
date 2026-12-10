"use client";
// For companies: what public offices are looking for right now. Say "interested", and read the answers everyone gets.
// The profile from /join says who you are. Its key is only in this browser.
import { CalendarClock, ChevronDown, CircleCheck, ExternalLink, Hand, Info, LoaderCircle, Megaphone, MessageCircle, MessageSquareText, TriangleAlert, Undo2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Call } from "@/lib/calls";
import type { Company } from "@/lib/registry";
import { Band } from "../ui/Band";
import { Icon } from "../ui/Icon";
import { Page } from "../ui/Page";
import { Split } from "../ui/Split";
import ui from "../ui/theme.module.css";
import css from "./calls.module.css";

interface Me { companyId: string; companyKey: string }
const STAGE = { "market consultation": "Early talk", "published tender": "Open tender" } as const;
const day = (iso: string) => new Date(iso.slice(0, 10)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

async function send<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method, ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}) }).catch(() => { throw new Error("No connection. Please try again."); });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data;
}

/** The newest profile of this browser that is still published, with the calls it is interested in. */
async function whoAmI(): Promise<{ me: Me; callIds: string[] } | null> {
  const keys = Object.entries(JSON.parse(localStorage.getItem("my-profiles") ?? "{}") as Record<string, string>).reverse();
  for (const [companyId, companyKey] of keys) {
    const me = { companyId, companyKey };
    const mine = await send<{ callIds: string[] }>("POST", "/api/interest/mine", me).catch(() => null);
    if (mine) return { me, callIds: mine.callIds };
  }
  return null;
}

export default function Calls() {
  const [calls, setCalls] = useState<Call[] | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [sent, setSent] = useState<string[]>([]);
  const [picked, setPicked] = useState(""); // the open call, kept in the address
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const read = () => { setPicked(location.hash.slice(1)); setError(null); };
    read();
    addEventListener("hashchange", read);
    // A new call or a new answer shows up without a reload.
    const load = () => send<{ calls: Call[] }>("GET", "/api/calls").then((d) => setCalls(d.calls)).catch(() => setCalls((now) => now ?? []));
    load();
    const timer = setInterval(load, 5000);
    whoAmI().then(async (found) => {
      if (!found) return;
      setMe(found.me); setSent(found.callIds);
      const { companies } = await send<{ companies: Company[] }>("GET", "/api/companies");
      setName(companies.find((c) => c.id === found.me.companyId)?.name ?? null);
    }).catch(() => {});
    return () => { removeEventListener("hashchange", read); clearInterval(timer); };
  }, []);

  async function interest(callId: string, question?: string) {
    setBusy(true); setError(null);
    try {
      await send(question === undefined ? "DELETE" : "POST", "/api/interest", { callId, ...me, ...(question && { question }) });
      setSent((all) => (question === undefined ? all.filter((id) => id !== callId) : [...all, callId]));
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  const current = calls?.find((c) => c.id === picked) ?? calls?.[0];
  return (
    <Page>
      <div className={css.top}><Band title="Public offices are looking." /></div>
      {!calls && <p role="status" className={ui.busy}><Icon of={LoaderCircle} />Loading…</p>}
      {calls && (
        <Split label="Call" back="Open calls" open={calls.some((c) => c.id === picked)} onBack={() => { location.hash = ""; }} list={
          <ul className={`${ui.boxes} ${css.list}`}>
            {calls.map((c) => (
              <li key={c.id}>
                <button type="button" className={`${ui.box} ${ui.pick} ${css.call}`} aria-pressed={c === current} onClick={() => { location.hash = c.id; }}>
                  <b>{c.title}</b>
                  <span className={css.oneLine}>{c.office}</span>
                  <span className={css.meta}>{c.deadline && <span><Icon of={CalendarClock} size={16} />{day(c.deadline)}</span>}{sent.includes(c.id) ? <span className={css.sent}><Icon of={CircleCheck} size={16} />Interest sent</span> : <span>{c.example ? "Example" : STAGE[c.stage]}</span>}</span>
                </button>
              </li>
            ))}
          </ul>
        }>
          {current && (
            <div key={current.id} className={css.open}>
              <header className={css.head}>
                <h2 title={current.title}>{current.title}</h2>
                <p><span className={css.oneLine}>{current.office}</span>{current.deadline && <b><Icon of={CalendarClock} size={16} />{day(current.deadline)}</b>}</p>
              </header>
              <div className={css.body}>
                <p className={css.meta}>
                  <span><Icon of={Info} size={16} />{current.example ? "Invented example" : current.official ? "Official text. Publisher not checked." : "Not checked by us"}</span>
                  {current.noticeUrl && <a href={current.noticeUrl} target="_blank" rel="noreferrer nofollow"><Icon of={ExternalLink} size={16} />Official page</a>}
                </p>
                {error && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />{error}</p>}
                <Interest call={current} me={me} name={name} sent={sent.includes(current.id)} busy={busy} say={(question) => interest(current.id, question)} withdraw={() => interest(current.id)} />
                <details className={css.more}>
                  <summary><Icon of={MessageSquareText} />{STAGE[current.stage]}: what they need<Icon of={ChevronDown} /></summary>
                  <p lang="de">{current.excerpt}{current.excerpt.length >= 400 && "…"}</p>
                </details>
                <h3><Icon of={MessageCircle} />Answers from the office</h3>
                {current.messages.length > 0
                  ? <ul className={ui.boxes}>{current.messages.map((m) => <li key={m.at + m.text} className={ui.box}><p>{m.text}</p><small>{day(m.at)}</small></li>)}</ul>
                  : <p className={ui.note}>No answer yet.</p>}
                <p className={ui.note}>Everyone sees the same answer.</p>
              </div>
            </div>
          )}
        </Split>
      )}
    </Page>
  );
}

function Interest({ call, me, name, sent, busy, say, withdraw }: { call: Call; me: Me | null; name: string | null; sent: boolean; busy: boolean; say: (question: string) => void; withdraw: () => void }) {
  const [question, setQuestion] = useState("");
  if (call.example) return null; // nobody reads an invented call
  if (sent) return (
    <div className={css.act}>
      <p role="status" className={css.big}><Icon of={CircleCheck} size={26} />Interest sent</p>
      <p className={ui.note}>The office sees your profile.</p>
      <button type="button" className={ui.second} disabled={busy} onClick={withdraw}><Icon of={Undo2} />Withdraw</button>
    </div>
  );
  if (!me) return <div className={css.act}><p className={css.big}>Add your profile first</p><Link href="/join" className={ui.button}><Icon of={UserPlus} />Add your profile</Link></div>;
  return (
    <form className={css.act} onSubmit={(e) => { e.preventDefault(); say(question.trim()); }}>
      <label className={ui.field}><span><Icon of={MessageCircle} />Question to the office<small>Optional</small></span><input value={question} maxLength={200} onChange={(e) => setQuestion(e.target.value)} /></label>
      <button className={ui.button} disabled={busy}><Icon of={busy ? LoaderCircle : Hand} />I am interested</button>
      <p className={ui.note}>The office sees {name ? `the profile of ${name}` : "your profile"}.</p>
    </form>
  );
}
