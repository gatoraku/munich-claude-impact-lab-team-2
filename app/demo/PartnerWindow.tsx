"use client";
import { BadgeCheck, CircleHelp, Copy, ExternalLink, Handshake, Languages, Mail, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import type { PartnerMessage } from "@/lib/outreach";
import type { Partner } from "@/lib/partners";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import { Tabs } from "../ui/Tabs";
import ui from "../ui/theme.module.css";
import css from "./find.module.css";
import { day } from "./shared";

/** Everything about one possible partner: the message to copy, and why we name it. */
export function PartnerWindow({ partner, draft, note, start, onClose }: { partner: Partner; note: string; draft: PartnerMessage | null; start: "message" | "why"; onClose: () => void }) {
  const [tab, setTab] = useState<string>(start);
  const why = (
    <div className={css.stack}>
      {partner.mayCompete && <p className={ui.status} data-status="ask"><Icon of={TriangleAlert} />May also bid itself</p>}
      <ul className={css.plain}>{partner.mayHelpWith.map((h) => <li key={h.requirement}><b>{h.requirement}</b><p>{h.why}</p></li>)}</ul>
      <h3><Icon of={BadgeCheck} />Public record</h3>
      <ul className={css.plain}>{partner.proof.map((p) => <li key={p.url}><q lang="de">{p.title}</q><p>{p.buyer}</p><a href={p.url} target="_blank" rel="noreferrer" className={css.link}><Icon of={ExternalLink} size={16} />Official notice, {day(p.publishedAt)}</a></li>)}</ul>
      <p className={ui.note}>{note}</p>
    </div>
  );
  return (
    <Dialog title={partner.name} icon={Handshake} onClose={onClose}>
      <Tabs label={partner.name} value={tab} onChange={setTab} tabs={[...(draft ? [{ id: "message", word: "Message", icon: Mail, panel: <Message draft={draft} toPartner /> }] : []), { id: "why", word: "Why", icon: CircleHelp, panel: why }]} />
    </Dialog>
  );
}

/** A German text with its English version. The user changes, copies and sends it. We never send anything. */
export function Message({ draft, toPartner }: { draft: PartnerMessage; toPartner?: boolean }) {
  const english = draft.german === draft.english; // outside Germany there is only one text
  const [text, setText] = useState(draft.german);
  const [copied, setCopied] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied("Copied"); }
    catch { box.current?.select(); setCopied("Please copy it yourself."); } // without https there is no clipboard
  }
  return (
    <div className={css.stack}>
      <label className={ui.field}><span><Icon of={Mail} />{!toPartner ? "First paragraph" : english ? "Message" : "German message"}</span><textarea ref={box} lang={english ? "en" : "de"} rows={11} value={text} onChange={(e) => { setText(e.target.value); setCopied(null); }} /></label>
      <div className={css.row}><button type="button" className={ui.button} onClick={copy}><Icon of={Copy} />Copy</button><span role="status">{copied}</span></div>
      <p className={ui.note}>Fill in the [ ].{toPartner && " Then send it yourself."}</p>
      {!english && <details className={css.more}><summary><Icon of={Languages} />English version</summary><p>{draft.english}</p></details>}
      {toPartner && <details className={css.more}><summary><Icon of={CircleHelp} />Before you send</summary><p>{english ? "" : "Change English words to German.\n"}{"Check the facts about your company.\nIt says what you are missing.\nFind the contact on their website."}</p></details>}
    </div>
  );
}
