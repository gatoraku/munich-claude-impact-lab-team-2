// The "Best fits" tab: companies that joined, then past winners that nobody asked yet. One box each, details in a window.
import { BadgeCheck, Building2, ChevronRight, CircleCheck, CircleHelp, ExternalLink, Globe, Handshake, Info, MapPin, Search, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import type { BestFits, Bidder, JoinedFit } from "@/lib/buyer-fits";
import { EQUAL_NOTE, LEVEL, LIST_NOTES, SIZE } from "@/lib/buyer-report";
import { Dialog } from "../ui/Dialog";
import { FitBar, type FitPoint } from "../ui/FitBar";
import { Icon } from "../ui/Icon";
import ui from "../ui/theme.module.css";
import css from "./buyer.module.css";

/** Anyone can publish a profile, so this stands beside the name every time. */
const Checked = ({ of: c }: { of: JoinedFit }) => <span className={ui.tag}><Icon of={Info} />{c.example ? "Invented example" : "Not checked by us"}</span>;
const points = (c: JoinedFit): FitPoint[] => [...c.fits.map((p) => ({ status: "met" as const, label: p.requirement })), ...c.open.map((p) => ({ status: "ask" as const, label: p.requirement }))];
const Place = ({ city, size }: { city: string | null; size: JoinedFit["size"] }) => <>{city && <span><Icon of={MapPin} />{city}</span>}<span><Icon of={Users} />{SIZE[size]}</span></>;

/** `fresh` are the ids of companies that joined in the last few minutes. */
export function Fits({ fits, fresh }: { fits: BestFits; fresh: Set<string> }) {
  const [joined, setJoined] = useState<JoinedFit | null>(null);
  const [record, setRecord] = useState<Bidder | null>(null);
  const [about, setAbout] = useState(false);
  return (
    <div className={css.groups}>
      <section>
        <h3 className={css.icons}><Icon of={UserPlus} />Joined and interested</h3>
        {!fits.problem && fits.joined.length === 0 && <p className={ui.note}>No joined company fits yet.</p>}
        <ul className={ui.boxes}>
          {fits.joined.map((c) => (
            <li key={c.id}>
              <button type="button" className={`${ui.box} ${ui.pick}`} data-fresh={fresh.has(c.id)} onClick={() => setJoined(c)}>
                <span className={ui.square}><Icon of={Building2} /></span>
                <span className={css.text}>
                  <b className={css.name}>{c.name}</b>
                  <span>{c.why}</span>
                  <span className={ui.tags}>
                    {fresh.has(c.id) && <span className={ui.status} data-status="met"><Icon of={UserPlus} />Joined just now</span>}
                    <Checked of={c} />
                  </span>
                </span>
                <span className={css.level}><span>{LEVEL[c.level]}</span><FitBar size="sm" points={points(c)} /><small>Shows {c.fits.length} of {c.fits.length + c.open.length}</small></span>
                <Icon of={ChevronRight} />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className={css.icons}><Icon of={BadgeCheck} />Not asked yet</h3>
        {fits.notAsked.length === 0 && <p className={ui.note}>We found no similar contract.</p>}
        <ul className={ui.boxes}>
          {fits.notAsked.map((c) => (
            <li key={c.name}>
              <button type="button" className={`${ui.box} ${ui.pick}`} onClick={() => setRecord(c)}>
                <span className={ui.square}><Icon of={BadgeCheck} /></span>
                <span className={css.text}><b className={css.name}>{c.name}</b><span>Similar contract in {c.contract.publishedAt.slice(0, 4)}, {c.contract.buyer}</span></span>
                <Icon of={ChevronRight} />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className={css.links}>
        <p className={ui.note}>{EQUAL_NOTE}</p>
        <button type="button" className={ui.close} onClick={() => setAbout(true)}><Icon of={Info} />About this list</button>
      </div>

      {about && <Dialog title="About this list" icon={Info} onClose={() => setAbout(false)}><ul className={css.notes}>{LIST_NOTES.map((n) => <li key={n}>{n}</li>)}</ul></Dialog>}
      {record && (
        <Dialog title={record.name} icon={BadgeCheck} onClose={() => setRecord(null)}>
          <div className={css.groups}>
            <p className={ui.line}><Place city={record.city} size={record.size} /></p>
            <section><h3>Similar contract</h3><p lang="de">{record.contract.title}</p><p className={ui.note}>{record.contract.buyer}, {record.contract.publishedAt.slice(0, 4)}</p></section>
            <p className={ui.note}>From a public award notice. Nobody asked this company yet.</p>
            <a className={`${ui.second} ${css.start}`} href={record.contract.url} target="_blank" rel="noreferrer"><Icon of={ExternalLink} />See the award notice</a>
          </div>
        </Dialog>
      )}
      {joined && (
        <Dialog title={joined.name} icon={Building2} onClose={() => setJoined(null)}>
          <div className={css.groups}>
            <p className={ui.line}><Checked of={joined} /><Place city={joined.city} size={joined.size} />{joined.openToPartners && <span><Icon of={Handshake} />Open to partners</span>}{joined.website && <a href={joined.website} target="_blank" rel="noreferrer nofollow"><Icon of={Globe} />Website</a>}</p>
            <FitBar points={points(joined)} />
            <ul className={css.points}>
              {joined.fits.map((p) => <li key={p.quote + p.wrote}><b data-status="met"><Icon of={CircleCheck} />{p.requirement}</b><q>{p.wrote}</q><small>Your tender: <q lang="de">{p.quote}</q></small></li>)}
              {joined.open.map((p) => <li key={p.quote + p.requirement}><b data-status="ask"><Icon of={CircleHelp} />Please ask: {p.requirement}</b><small>Your tender: <q lang="de">{p.quote}</q></small></li>)}
            </ul>
            <section><h3 className={css.icons}><Icon of={Search} />Looking for</h3><q>{joined.interest}</q></section>
          </div>
        </Dialog>
      )}
    </div>
  );
}
