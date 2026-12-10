// The "Report" tab, and the paper version that only the printer sees.
import { FileDown, Printer } from "lucide-react";
import type { BuyerCheck, Hurdle } from "@/lib/buyer";
import type { BestFits } from "@/lib/buyer-fits";
import { buyerReport, counts, EFFECT, EQUAL_NOTE, LIST_NOTES, SIZE } from "@/lib/buyer-report";
import { Icon } from "../ui/Icon";
import ui from "../ui/theme.module.css";
import css from "./buyer.module.css";
import { percent } from "./Rules";

export function Report({ check, chosen, fits, waiting, onToggle }: { check: BuyerCheck; chosen: Hurdle[]; fits: BestFits | null; waiting: boolean; onToggle: (quote: string) => void }) {
  function download() {
    const { filename, markdown } = buyerReport(check, chosen, fits, new Date().toLocaleDateString("en-GB", { dateStyle: "long" }));
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    Object.assign(document.createElement("a"), { href: url, download: filename }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className={css.groups}>
      <section>
        <h2 className={css.big}>{chosen.length} {chosen.length === 1 ? "rule" : "rules"} included</h2>
        <div className={css.actions}>
          <button type="button" className={ui.button} disabled={waiting} onClick={download}><Icon of={FileDown} />Download report</button>
          <button type="button" className={ui.second} disabled={waiting} onClick={() => window.print()}><Icon of={Printer} />Print</button>
        </div>
        {waiting && <p className={ui.note}>The best fits are still loading.</p>}
      </section>
      <ul className={css.rows}>
        {check.hurdles.map((h) => <li key={h.quote}><label className={css.check}><input type="checkbox" checked={chosen.includes(h)} onChange={() => onToggle(h.quote)} /><b>{h.requirement}</b></label></li>)}
      </ul>
      <p className={ui.note}>Not legal advice. You decide.</p>
    </div>
  );
}

export function Paper({ check, chosen, fits }: { check: BuyerCheck; chosen: Hurdle[]; fits: BestFits | null }) {
  const { ownHistory, singleBidShare, typicalBids } = check.market;
  return (
    <article className={css.paper}>
      <h1>{check.tender.title}</h1>
      <p>{[check.tender.buyer, check.tender.url].filter(Boolean).join(" · ")}</p>
      <p><b>{check.headline}.</b> {check.summary}</p>
      {typicalBids !== null && (
        <section>
          <h2>Past contracts in this field</h2>
          <ul>
            {ownHistory && <li>{percent(ownHistory.singleBidShare)} of this office&rsquo;s {ownHistory.lots} past contract lots in this field got only one bid.</li>}
            {singleBidShare !== null && <li>{percent(singleBidShare)} of the lots in similar contracts got only one bid.</li>}
            <li>{typicalBids} bids is typical for similar contracts.</li>
          </ul>
        </section>
      )}
      <h2>Rules to check</h2>
      {chosen.map((h) => (
        <section key={h.quote}>
          <h3>{h.requirement} ({EFFECT[h.effect].toLowerCase()})</h3>
          <p>{h.why}{h.turnoverTimesValue !== null && ` ${h.turnoverTimesValue} times the contract value.`}</p>
          <p><q lang="de">{h.quote}</q></p>
          <p><b>Suggested change:</b> {h.suggestion}</p>
          <blockquote lang="de">{h.wordingDe}</blockquote>
          {h.law && <p>{h.law.name}: {h.law.says}</p>}
        </section>
      ))}
      {chosen.length < check.hurdles.length && <p>The office left {check.hurdles.length - chosen.length} of {check.hurdles.length} points out.</p>}
      {fits && <>
        <h2>Companies that may fit</h2>
        <p>{EQUAL_NOTE}</p>
        {fits.joined.map((c) => (
          <section key={c.id}>
            <h3>{c.name} ({c.example ? "invented example" : "not checked by us"})</h3>
            <p>{[counts(c), SIZE[c.size], c.city].filter(Boolean).join(" · ")}. {c.why}</p>
            <ul>{c.fits.map((p) => <li key={p.quote + p.wrote}>Fits: {p.requirement}. <q>{p.wrote}</q></li>)}{c.open.map((p) => <li key={p.quote + p.requirement}>Please ask: {p.requirement}</li>)}</ul>
          </section>
        ))}
        {fits.notAsked.length > 0 && <section><h3>Public record, not asked yet</h3><ul>{fits.notAsked.map((c) => <li key={c.name}><b>{c.name}</b> ({[SIZE[c.size], c.city].filter(Boolean).join(", ")}): <span lang="de">{c.contract.title}</span>, {c.contract.url}</li>)}</ul></section>}
        <p>{LIST_NOTES.join(" ")}</p>
      </>}
      <p>{check.note}</p>
    </article>
  );
}
