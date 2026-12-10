// The "Best fits" tab: companies that joined, then past winners that nobody asked yet.
import { BadgeCheck, Building2, ChevronRight, CircleCheck, CircleHelp, ExternalLink, Globe, Handshake, Info, MapPin, Search, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import type { BestFits, JoinedFit } from "@/lib/buyer-fits";
import { EQUAL_NOTE, LEVEL, LIST_NOTES, SIZE } from "@/lib/buyer-report";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import ui from "../ui/theme.module.css";
import css from "./buyer.module.css";

/** Anyone can publish a profile, so this stands beside the name every time. */
const Checked = ({ of: c }: { of: JoinedFit }) => <span className={ui.status} data-status="ask"><Icon of={Info} />{c.example ? "Invented example" : "Not checked by us"}</span>;

function Facts({ of: c }: { of: JoinedFit }) {
  return <>{c.city && <span><Icon of={MapPin} />{c.city}</span>}<span><Icon of={Users} />{SIZE[c.size]}</span>{c.openToPartners && <span><Icon of={Handshake} />Open to partners</span>}</>;
}

/** `fresh` are the ids of companies that joined in the last few minutes. */
export function Fits({ fits, fresh }: { fits: BestFits; fresh: Set<string> }) {
  const [shown, setShown] = useState<JoinedFit | "about" | null>(null);
  return (
    <>
      <div className={css.lead}>
        <p className={ui.note}>{EQUAL_NOTE}</p>
        <button type="button" className={ui.close} onClick={() => setShown("about")}><Icon of={Info} />About this list</button>
      </div>

      <h3 className={css.group}><Icon of={UserPlus} />Joined and interested</h3>
      {!fits.problem && fits.joined.length === 0 && <p className={ui.note}>No joined company fits yet.</p>}
      <ul className={css.rows}>
        {fits.joined.map((c) => (
          <li key={c.id} data-fresh={fresh.has(c.id)}>
            <button type="button" onClick={() => setShown(c)}>
              <span className={css.text}>
                <b>{c.name}</b>
                <span className={css.badges}>
                  {fresh.has(c.id) && <span className={ui.status} data-status="met"><Icon of={UserPlus} />Joined just now</span>}
                  <Checked of={c} />
                </span>
                <span>{c.why}</span>
                <span className={ui.line}><Facts of={c} /></span>
              </span>
              <span className={css.level}>{LEVEL[c.level]}<small>Shows {c.fits.length} of {c.fits.length + c.open.length}</small></span><Icon of={ChevronRight} />
            </button>
          </li>
        ))}
      </ul>

      <h3 className={css.group}><Icon of={BadgeCheck} />Public record, not asked yet</h3>
      {fits.notAsked.length === 0 && <p className={ui.note}>No similar past contract found.</p>}
      <ul className={css.rows}>
        {fits.notAsked.map((c) => (
          <li key={c.name}>
            <a href={c.contract.url} target="_blank" rel="noreferrer">
              <span className={css.text}>
                <b>{c.name}</b>
                <span lang="de">{c.contract.title}</span>
                <span className={ui.line}>{c.city && <span><Icon of={MapPin} />{c.city}</span>}<span><Icon of={Users} />{SIZE[c.size]}</span><span><Icon of={Building2} />{c.contract.buyer}, {c.contract.publishedAt.slice(0, 4)}</span></span>
              </span>
              <span className={css.notice}>Award notice</span><Icon of={ExternalLink} />
            </a>
          </li>
        ))}
      </ul>

      {shown === "about" && <Dialog title="About this list" icon={Info} onClose={() => setShown(null)}><ul className={css.notes}>{LIST_NOTES.map((n) => <li key={n}>{n}</li>)}</ul></Dialog>}
      {shown && typeof shown === "object" && (
        <Dialog title={shown.name} icon={Building2} onClose={() => setShown(null)}>
          <div className={css.details}>
            <p className={ui.line}><Checked of={shown} /><Facts of={shown} />{shown.website && <a href={shown.website} target="_blank" rel="noreferrer nofollow"><Icon of={Globe} />Website</a>}</p>
            <p className={ui.line}><span><Icon of={Search} />Interested in</span><q>{shown.interest}</q></p>
            <ul className={css.points}>
              {shown.fits.map((p) => <li key={p.quote + p.wrote}><b data-status="met"><Icon of={CircleCheck} />{p.requirement}</b><small>Tender</small><q lang="de">{p.quote}</q><small>Company</small><q>{p.wrote}</q></li>)}
              {shown.open.map((p) => <li key={p.quote + p.requirement}><b data-status="ask"><Icon of={CircleHelp} />Please ask: {p.requirement}</b><small>Tender</small><q lang="de">{p.quote}</q></li>)}
            </ul>
          </div>
        </Dialog>
      )}
    </>
  );
}
