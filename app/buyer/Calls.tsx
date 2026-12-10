// A call is a tender that the office published here. Companies say "interested", and the office answers everyone at once.
import { Building2, ChevronRight, CircleCheck, Copy, Globe, Handshake, Info, MapPin, Megaphone, MessageSquare, Trash2, TriangleAlert, UserPlus, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { SIZE } from "@/lib/buyer-report";
import type { Call, CallMessage, CallStage, InterestedCompany } from "@/lib/calls";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import ui from "../ui/theme.module.css";
import css from "./buyer.module.css";
import { load } from "./load";

/** A call that this browser published. Only the key opens it, so we keep it here. `body` is what we checked, so the office can open it again. */
export interface MyCall { callId: string; key: string; tenderId: string | null; title: string; office: string; body: object }

const LOOK_EVERY_MS = 3000;
const JUST_NOW_MS = 2 * 60_000;
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

export function useMyCalls() {
  const [calls, setCalls] = useState<MyCall[]>([]);
  useEffect(() => { try { setCalls(JSON.parse(localStorage.getItem("my-calls") ?? "[]")); } catch { /* start with none */ } }, []);
  const save = (next: MyCall[]) => { setCalls(next); localStorage.setItem("my-calls", JSON.stringify(next)); };
  return { calls, add: (call: MyCall) => save([call, ...calls]), forget: (callId: string) => save(calls.filter((c) => c.callId !== callId)) };
}

/** Who is interested, looked up every 3 seconds while `on` and while the page is visible. */
export function useInterested(mine: MyCall | undefined, on: boolean) {
  const [state, setState] = useState<{ callId: string; companies: InterestedCompany[] | null; error: string | null } | null>(null);
  const { callId, key } = mine ?? {};
  useEffect(() => {
    if (!callId || !on) return;
    const stop = new AbortController();
    let busy = false;
    const look = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const { companies } = await load<{ companies: InterestedCompany[] }>("/api/calls/interested", { body: { id: callId, key }, signal: stop.signal });
        if (!stop.signal.aborted) setState({ callId, companies, error: null });
      } catch (e) {
        if (!stop.signal.aborted) setState((before) => ({ callId, companies: before?.callId === callId ? before.companies : null, error: (e as Error).message }));
      } finally { busy = false; }
    };
    look();
    const id = setInterval(look, LOOK_EVERY_MS);
    document.addEventListener("visibilitychange", look);
    return () => { stop.abort(); clearInterval(id); document.removeEventListener("visibilitychange", look); };
  }, [callId, key, on]);
  return state?.callId === callId ? state : null;
}

const Problem = ({ text }: { text: string | null }) => text && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />{text}</p>;

/** In the blue head: publish, or what is published. */
export function CallBar({ chosen, mine, add, forget }: { chosen: { title: string; buyer: string; body: object }; mine: MyCall | undefined; add: (call: MyCall) => void; forget: (callId: string) => void }) {
  const [open, setOpen] = useState<"publish" | "remove" | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const official = "tenderId" in chosen.body;
  const close = () => { setOpen(null); setError(null); };

  async function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true); setError(null);
    try {
      const facts = official ? chosen.body : { ...chosen.body, title: form.title, office: form.office, stage: form.stage as CallStage, deadline: form.deadline || null, noticeUrl: form.noticeUrl || null };
      const { call, key } = await load<{ call: Call; key: string }>("/api/calls", { body: { ...facts, mayPublish: true } });
      add({ callId: call.id, key, tenderId: call.tenderId, title: call.title, office: call.office, body: chosen.body });
      close();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true); setError(null);
    try {
      // "We could not find this call": it is already gone, so forget it here too.
      await load("/api/calls", { method: "DELETE", body: { id: mine!.callId, key: mine!.key } }).catch((e: Error) => { if (!/could not find this call/.test(e.message)) throw e; });
      close(); forget(mine!.callId);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const copy = () => navigator.clipboard.writeText(mine!.key).then(() => setCopied(mine!.key), () => setCopied(null));

  return (
    <>
      {mine ? (
        <div className={css.call}>
          <b role="status"><Icon of={CircleCheck} />On the platform</b>
          <button type="button" onClick={copy}><Icon of={copied === mine.key ? CircleCheck : Copy} />{copied === mine.key ? "Copied" : "Copy code"}</button>
          <button type="button" onClick={() => setOpen("remove")}><Icon of={Trash2} />Remove</button>
        </div>
      ) : <div className={css.call}><button type="button" className={css.publish} onClick={() => setOpen("publish")}><Icon of={Megaphone} />Publish on the platform</button></div>}

      {open === "publish" && (
        <Dialog title="Publish on the platform" icon={Megaphone} onClose={close}>
          <form className={css.draft} onSubmit={publish}>
            {official ? <section><b lang="de">{chosen.title}</b><p className={ui.note}>{chosen.buyer}</p></section> : (
              <>
                <label className={ui.field}><span>Your office</span><input name="office" required minLength={2} maxLength={120} placeholder="Stadt Beispiel" /></label>
                <label className={ui.field}><span>Title</span><input name="title" required minLength={3} maxLength={300} defaultValue={chosen.title} /></label>
                <label className={ui.field}><span>Stage</span><select name="stage"><option value="market consultation">Market consultation</option><option value="published tender">Published tender</option></select></label>
                <label className={ui.field}><span>Deadline<small>Optional</small></span><input name="deadline" type="date" min={today()} /></label>
                <label className={ui.field}><span>Link to official notice<small>Optional</small></span><input name="noticeUrl" type="url" pattern="https://.*" title="It must start with https://" maxLength={300} placeholder="https://" /></label>
              </>
            )}
            <label className={css.check}><input type="checkbox" required />We may publish this</label>
            <p className={ui.note}>Everyone sees: &ldquo;Publisher not checked&rdquo;.</p>
            <Problem text={error} />
            <button className={ui.button} disabled={busy}><Icon of={Megaphone} />{busy ? "Publishing…" : "Publish"}</button>
          </form>
        </Dialog>
      )}
      {open === "remove" && mine && (
        <Dialog title="Remove from the platform?" icon={Trash2} onClose={close}>
          <div className={css.draft}>
            <p>The list of companies and your answers will be deleted too.</p>
            <Problem text={error} />
            <button type="button" className={ui.button} disabled={busy} onClick={remove}><Icon of={Trash2} />Remove</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

/** At the top of "Best fits": who is interested, from A to Z, and one answer for everyone. */
export function Interested({ mine, companies, error }: { mine: MyCall; companies: InterestedCompany[] | null; error: string | null }) {
  const [shown, setShown] = useState<InterestedCompany | null>(null);
  const [answering, setAnswering] = useState(false);
  const [messages, setMessages] = useState<CallMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    load<{ calls: Call[] }>("/api/calls", { signal: stop.signal }).then(({ calls }) => { if (!stop.signal.aborted) setMessages(calls.find((c) => c.id === mine.callId)?.messages ?? []); }, () => { /* the answers also come back with the next one */ });
    return () => stop.abort();
  }, [mine.callId]);

  async function answer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true); setFailed(null);
    try {
      setMessages((await load<{ messages: CallMessage[] }>("/api/calls/message", { body: { id: mine.callId, key: mine.key, text: new FormData(form).get("text") } })).messages);
      form.reset();
    } catch (e) { setFailed((e as Error).message); } finally { setBusy(false); }
  }
  const count = companies?.length ?? 0;

  return (
    <section className={css.interested}>
      <h3 className={css.icons}><Icon of={Handshake} />Interested companies</h3>
      <Problem text={error} />
      {companies && <h2 className={css.big} role="status">{count ? `${count} interested` : "Nobody yet."}</h2>}
      {count > 0 && (
        <ul className={css.rows}>
          {companies!.map((c) => {
            const fresh = Date.now() - Date.parse(c.at) < JUST_NOW_MS;
            return (
              <li key={c.id}>
                <button type="button" data-fresh={fresh} onClick={() => setShown(c)}>
                  <span className={css.text}>
                    <b className={css.name}>{c.name}</b>
                    {fresh && <strong><Icon of={UserPlus} />New</strong>}
                    {c.question && <q>{c.question}</q>}
                    <span>Not checked by us</span>
                  </span>
                  <Icon of={ChevronRight} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" className={`${count ? ui.button : ui.second} ${css.icons}`} onClick={() => setAnswering(true)}><Icon of={MessageSquare} />Answer everyone{messages.length > 0 && ` (${messages.length})`}</button>

      {answering && (
        <Dialog title="Answer everyone" icon={MessageSquare} onClose={() => { setAnswering(false); setFailed(null); }}>
          <form className={css.draft} onSubmit={answer}>
            <label className={ui.field}><span>Answer for everyone</span><textarea name="text" required minLength={10} maxLength={600} rows={4} /></label>
            <p className={ui.note}>Everyone can read it. It stays.</p>
            <Problem text={failed} />
            <button className={ui.button} disabled={busy}><Icon of={MessageSquare} />{busy ? "Sending…" : "Answer all companies"}</button>
            {messages.length > 0 && <section><h3>Your answers</h3><ul className={css.points}>{[...messages].reverse().map((m) => <li key={m.at}><small>{when(m.at)}</small><p>{m.text}</p></li>)}</ul></section>}
          </form>
        </Dialog>
      )}
      {shown && (
        <Dialog title={shown.name} icon={Building2} onClose={() => setShown(null)}>
          <div className={css.groups}>
            {shown.question && <section><h3>Question to you</h3><q>{shown.question}</q></section>}
            <p className={ui.line}><span><Icon of={Info} />Not checked by us</span>{shown.city && <span><Icon of={MapPin} />{shown.city}</span>}<span><Icon of={Users} />{SIZE[shown.size]}</span>{shown.openToPartners && <span><Icon of={Handshake} />Open to partners</span>}{shown.website && <a href={shown.website} target="_blank" rel="noreferrer nofollow"><Icon of={Globe} />Website</a>}</p>
            {shown.services.length > 0 && <section><h3>Services</h3><ul className={css.notes}>{shown.services.map((s) => <li key={s}>{s}</li>)}</ul></section>}
          </div>
        </Dialog>
      )}
    </section>
  );
}
