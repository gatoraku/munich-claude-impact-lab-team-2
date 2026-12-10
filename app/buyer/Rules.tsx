// The "Rules" tab: one big bar with a segment per rule, then the rules as a quiet list. Every sentence is in a window.
import { ChevronRight, CircleCheck, Copy, ExternalLink, Gauge, Gavel, Info, Scale, TriangleAlert } from "lucide-react";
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
export const percent = (share: number) => `${Math.round(share * 100)}%`;

export function Rules({ check, leftOut, onToggle }: { check: BuyerCheck; leftOut: string[]; onToggle: (quote: string) => void }) {
  const [shown, setShown] = useState<Hurdle | "numbers" | "open" | "about" | null>(null);
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  const close = () => { setShown(null); setCopied(null); };
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => setCopied("done"), () => setCopied("failed"));
  const { ownHistory, singleBidShare, typicalBids } = check.market;

  return (
    <div className={css.groups}>
      <section className={css.bar}>
        <h2 className={css.big}>{check.headline}</h2>
        {check.hurdles.length > 0
          ? <FitBar legend={LEGEND} points={check.hurdles.map((h) => ({ status: COLOUR[h.effect], label: h.requirement }))} onPick={(i) => setShown(check.hurdles[i]!)} />
          : <p>No limiting rule found.</p>}
      </section>

      {check.hurdles.length > 0 && (
        <ul className={css.rows}>
          {check.hurdles.map((h) => (
            <li key={h.quote}>
              <button type="button" onClick={() => setShown(h)}>
                <b>{h.requirement}</b><span className={css.effect} data-status={COLOUR[h.effect]}>{EFFECT[h.effect].split(" ")[0]}</span><Icon of={ChevronRight} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={css.links}>
        {typicalBids !== null && <button type="button" className={ui.close} onClick={() => setShown("numbers")}><Icon of={Gavel} />{typicalBids} bids are typical</button>}
        {check.alreadyGood.length > 0 && <button type="button" className={ui.close} onClick={() => setShown("open")}><Icon of={CircleCheck} />Already open</button>}
        <button type="button" className={ui.close} onClick={() => setShown("about")}><Icon of={Info} />About this check</button>
      </div>

      {shown === "numbers" && (
        <Dialog title="Past contracts in this field" icon={Gavel} onClose={close}>
          <dl className={css.numbers}>
            {ownHistory && <div><dt>{percent(ownHistory.singleBidShare)}</dt><dd>of this office&rsquo;s {ownHistory.lots} lots got only one bid</dd></div>}
            {singleBidShare !== null && <div><dt>{percent(singleBidShare)}</dt><dd>of similar lots got only one bid</dd></div>}
            <div><dt>{typicalBids}</dt><dd>bids are typical for similar contracts</dd></div>
          </dl>
          <p className={ui.note}>We count the contracts in our sample only.</p>
        </Dialog>
      )}
      {shown === "open" && (
        <Dialog title="Already open" icon={CircleCheck} onClose={close}>
          <ul className={css.points}>{check.alreadyGood.map((g) => <li key={g.quote}><b data-status="met"><Icon of={CircleCheck} />{g.point}</b><q lang="de">{g.quote}</q></li>)}</ul>
        </Dialog>
      )}
      {shown === "about" && (
        <Dialog title="About this check" icon={Info} onClose={close}>
          <ul className={css.notes}><li>{check.summary}</li>{check.note.split(/(?<=\.)\s+/).map((s) => <li key={s}>{s}</li>)}</ul>
        </Dialog>
      )}
      {shown && typeof shown === "object" && (
        <Dialog title={shown.requirement} icon={Scale} onClose={close}>
          <div className={css.groups}>
            <section><p className={css.effect} data-status={COLOUR[shown.effect]}>{EFFECT[shown.effect]}</p><p>{shown.why}</p>{shown.turnoverTimesValue !== null && <p>The turnover is <b>{shown.turnoverTimesValue} times</b> the contract value.</p>}</section>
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
