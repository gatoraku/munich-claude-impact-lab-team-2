// The "Rules" tab: the short answer with one segment per rule, then one box per rule. Everything else is in a window.
import { ChevronRight, CircleCheck, Copy, ExternalLink, Gauge, Info, Scale, TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { BuyerCheck, Hurdle } from "@/lib/buyer";
import { EFFECT } from "@/lib/buyer-report";
import { Dialog } from "../ui/Dialog";
import { FitBar, type Legend } from "../ui/FitBar";
import { Icon } from "../ui/Icon";
import ui from "../ui/theme.module.css";
import css from "./buyer.module.css";

const COLOUR = { high: "missing", medium: "ask", low: "none" } as const;
export const SIGN = { high: TriangleAlert, medium: Gauge, low: Info } as const;
const LEGEND: Legend[] = [{ status: "missing", icon: SIGN.high, word: "strong" }, { status: "ask", icon: SIGN.medium, word: "medium" }, { status: "none", icon: SIGN.low, word: "small" }];

const Effect = ({ of: h }: { of: Hurdle }) => <span className={`${ui.status} ${css.effect}`} data-status={COLOUR[h.effect]}>{EFFECT[h.effect]}</span>;

export function Rules({ check, leftOut, onToggle }: { check: BuyerCheck; leftOut: string[]; onToggle: (quote: string) => void }) {
  const [shown, setShown] = useState<Hurdle | "open" | "about" | null>(null);
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  const close = () => { setShown(null); setCopied(null); };
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => setCopied("done"), () => setCopied("failed"));

  return (
    <div className={css.groups}>
      <section className={`${ui.box} ${css.answer}`}>
        <h3>{check.headline}</h3>
        <p>{check.summary}</p>
        {check.hurdles.length > 0 && <FitBar legend={LEGEND} points={check.hurdles.map((h) => ({ status: COLOUR[h.effect], label: h.requirement }))} onPick={(i) => setShown(check.hurdles[i]!)} />}
      </section>

      {check.hurdles.length === 0 && <p className={ui.done}><Icon of={CircleCheck} />No limiting rule found.</p>}
      <ul className={ui.boxes}>
        {check.hurdles.map((h) => (
          <li key={h.quote}>
            <button type="button" className={`${ui.box} ${ui.pick}`} onClick={() => setShown(h)}>
              <span className={`${ui.square} ${css.sign}`} data-status={COLOUR[h.effect]}><Icon of={SIGN[h.effect]} /></span>
              <span className={css.text}><b>{h.requirement}</b><span>{h.why}</span></span>
              <Effect of={h} /><Icon of={ChevronRight} />
            </button>
          </li>
        ))}
      </ul>
      <div className={css.links}>
        {check.alreadyGood.length > 0 && <button type="button" className={ui.close} onClick={() => setShown("open")}><Icon of={CircleCheck} />What is already open</button>}
        <button type="button" className={ui.close} onClick={() => setShown("about")}><Icon of={Info} />About this check</button>
      </div>

      {shown === "open" && (
        <Dialog title="What is already open" icon={CircleCheck} onClose={close}>
          <ul className={css.points}>{check.alreadyGood.map((g) => <li key={g.quote}><b data-status="met"><Icon of={CircleCheck} />{g.point}</b><q lang="de">{g.quote}</q></li>)}</ul>
        </Dialog>
      )}
      {shown === "about" && (
        <Dialog title="About this check" icon={Info} onClose={close}>
          <ul className={css.notes}>{check.note.split(/(?<=\.)\s+/).map((s) => <li key={s}>{s}</li>)}</ul>
        </Dialog>
      )}
      {shown && typeof shown === "object" && (
        <Dialog title={shown.requirement} icon={Scale} onClose={close}>
          <div className={css.groups}>
            <section><Effect of={shown} /><p>{shown.why}</p>{shown.turnoverTimesValue !== null && <p>The turnover is <b>{shown.turnoverTimesValue} times</b> the contract value.</p>}</section>
            <section><h3>Your text now</h3><q lang="de">{shown.quote}</q></section>
            <section><h3>Our suggestion</h3><p>{shown.suggestion}</p><blockquote lang="de">{shown.wordingDe}</blockquote></section>
            {shown.law && <section><h3>What the law says</h3><p>{shown.law.says}</p><a className={css.icons} href={shown.law.url} target="_blank" rel="noreferrer"><Icon of={ExternalLink} />{shown.law.name}</a></section>}
            <div className={css.actions}>
              <button type="button" className={ui.button} onClick={() => copy(shown.wordingDe)}><Icon of={copied === "done" ? CircleCheck : Copy} />{copied === "done" ? "Copied" : "Copy German text"}</button>
              <label className={css.check}><input type="checkbox" checked={!leftOut.includes(shown.quote)} onChange={() => onToggle(shown.quote)} />Put it in the report</label>
            </div>
            {copied === "failed" && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />We could not copy it. Please select the text.</p>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
