// The "Rules" tab: one row per rule, and everything else about it in a window.
import { ChevronRight, CircleCheck, Copy, ExternalLink, Gauge, Info, Scale, TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { BuyerCheck, Hurdle } from "@/lib/buyer";
import { EFFECT } from "@/lib/buyer-report";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import ui from "../ui/theme.module.css";
import css from "./buyer.module.css";

const COLOUR = { high: "missing", medium: "ask", low: "low" } as const;
const SIGN = { high: TriangleAlert, medium: Gauge, low: Info } as const;

const Effect = ({ of: h }: { of: Hurdle }) => <span className={`${ui.status} ${css.status}`} data-status={COLOUR[h.effect]}><Icon of={SIGN[h.effect]} />{EFFECT[h.effect]}</span>;

export function Rules({ check, leftOut, onToggle }: { check: BuyerCheck; leftOut: string[]; onToggle: (quote: string) => void }) {
  const [shown, setShown] = useState<Hurdle | "open" | "about" | null>(null);
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  const close = () => { setShown(null); setCopied(null); };
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => setCopied("done"), () => setCopied("failed"));

  return (
    <>
      {check.hurdles.length === 0 && <p className={ui.done}><Icon of={CircleCheck} />No limiting rule found.</p>}
      <ul className={css.rows}>
        {check.hurdles.map((h) => (
          <li key={h.quote}>
            <button type="button" onClick={() => setShown(h)}>
              <span className={css.text}><b>{h.requirement}</b><span>{h.suggestion}</span></span>
              <Effect of={h} /><Icon of={ChevronRight} />
            </button>
          </li>
        ))}
      </ul>
      <div className={css.links}>
        {check.alreadyGood.length > 0 && <button type="button" className={ui.close} onClick={() => setShown("open")}><Icon of={CircleCheck} />Already open: {check.alreadyGood.length}</button>}
        <button type="button" className={ui.close} onClick={() => setShown("about")}><Icon of={Info} />About this check</button>
      </div>

      {shown === "open" && (
        <Dialog title="Already open" icon={CircleCheck} onClose={close}>
          <ul className={css.points}>{check.alreadyGood.map((g) => <li key={g.quote}><b><Icon of={CircleCheck} />{g.point}</b><q lang="de">{g.quote}</q></li>)}</ul>
        </Dialog>
      )}
      {shown === "about" && (
        <Dialog title="About this check" icon={Info} onClose={close}>
          <ul className={css.notes}>{check.note.split(/(?<=\.)\s+/).map((s) => <li key={s}>{s}</li>)}</ul>
        </Dialog>
      )}
      {shown && typeof shown === "object" && (
        <Dialog title={shown.requirement} icon={Scale} onClose={close}>
          <div className={css.details}>
            <p className={ui.line}><Effect of={shown} /><span>{shown.why}</span></p>
            <section><h3>In the tender</h3><q lang="de">{shown.quote}</q></section>
            {shown.turnoverTimesValue !== null && <p><b>{shown.turnoverTimesValue} times</b> the contract value.</p>}
            <section><h3>Suggested change</h3><p>{shown.suggestion}</p><blockquote lang="de">{shown.wordingDe}</blockquote></section>
            {shown.law && <section><h3>Law</h3><p><a href={shown.law.url} target="_blank" rel="noreferrer">{shown.law.name} <Icon of={ExternalLink} size={14} /></a></p><p className={ui.note}>{shown.law.says}</p></section>}
            <div className={css.actions}>
              <button type="button" className={ui.button} onClick={() => copy(shown.wordingDe)}><Icon of={copied === "done" ? CircleCheck : Copy} />{copied === "done" ? "Copied" : "Copy German text"}</button>
              <label className={css.check}><input type="checkbox" checked={!leftOut.includes(shown.quote)} onChange={() => onToggle(shown.quote)} />Put this in the report</label>
            </div>
            {copied === "failed" && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />Copying did not work. Please select the text.</p>}
          </div>
        </Dialog>
      )}
    </>
  );
}
