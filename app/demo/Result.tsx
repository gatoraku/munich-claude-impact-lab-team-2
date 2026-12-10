"use client";
// One tender or grant: the fit bar is the one big thing, then tabs. Longer texts open in a window.
import { CalendarClock, CalendarPlus, Check, CircleHelp, Euro, ExternalLink, FileDown, FileText, Handshake, Info, ListChecks, LoaderCircle, Mail, Megaphone, Quote, Send, Trophy, TriangleAlert, Users, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { Improvement } from "@/lib/coach";
import { partnerMessage } from "@/lib/outreach";
import type { Partner } from "@/lib/partners";
import type { GrantMatch, MarkStatus, Profile, RequirementMark, TenderMatch } from "@/lib/types";
import { Dialog } from "../ui/Dialog";
import { FitBar } from "../ui/FitBar";
import { Icon } from "../ui/Icon";
import { Tabs, type Tab } from "../ui/Tabs";
import ui from "../ui/theme.module.css";
import css from "./find.module.css";
import { Message, PartnerWindow } from "./PartnerWindow";
import { count, day, deadlineOf, fromOf, isTender, kindOf, langOf, LEVEL, MARK, pointsOf, reminderFor, saveFile, shortName, titleOf, urlOf, valueOf, type Extra, type Match } from "./shared";

interface Props {
  tab: string; setTab: (tab: string) => void;
  callId?: string; // the office's call for this tender on our platform
  match: Match; profile: Profile | null; extra: Extra; mine: Record<string, MarkStatus>;
  working: (what: string) => boolean;
  find: (what: "history" | "partners" | "coach" | "pack") => void;
  answer: (requirement: string, status: MarkStatus) => void;
}

export function Result({ tab, setTab, callId, match, profile, extra, mine, working, find, answer }: Props) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [quote, setQuote] = useState<string | null>(null); // the requirement whose window is open

  // Only for what is really missing: an open question is no reason to look for a partner yet.
  const missing = new Set(match.marks.filter((m) => m.status === "missing").map((m) => m.requirement));
  const possible = (extra.partners?.partners ?? []).map((p) => ({ ...p, mayHelpWith: p.mayHelpWith.filter((h) => missing.has(h.requirement)) })).filter((p) => p.mayHelpWith.length);
  const partner = possible.find((p) => p.name === chosen) ?? null;
  const shown = match.marks.find((m) => m.requirement === quote);
  const deadline = deadlineOf(match);

  const tabs: Tab[] = [{ id: "fit", word: "Fit", icon: ListChecks, panel: <Fit match={match} mine={mine} answer={answer} open={setQuote} /> }];
  if (isTender(match)) {
    tabs.push({ id: "past", word: "Who won", icon: Trophy, panel: <Past match={match} extra={extra} busy={working("history")} find={() => find("history")} /> });
    tabs.push({
      id: "partners", word: "Partners", icon: Handshake, count: extra.partners && missing.size ? possible.length : undefined,
      panel: <Partners match={match} profile={profile} extra={extra} missing={missing} possible={possible} chosen={chosen} choose={setChosen} busy={working("partners")} find={() => find("partners")} mine={mine} answer={answer} see={setQuote} />,
    });
  } else tabs.push({ id: "money", word: "Money", icon: Euro, panel: <Money match={match} /> });
  tabs.push({ id: "apply", word: "Apply", icon: Send, panel: <Apply match={match} extra={extra} working={working} find={find} /> });

  return (
    <>
      <header className={css.head}>
        <h2 title={titleOf(match)}>{titleOf(match)}</h2>
        <p>
          {kindOf(match) && <b>{kindOf(match)}</b>}
          <span title={fromOf(match)}>{fromOf(match)}</span>
          {deadline && <b><Icon of={CalendarClock} size={16} />{day(deadline)}</b>}
          <a href={urlOf(match)} target="_blank" rel="noreferrer"><Icon of={ExternalLink} size={16} />Notice</a>
        </p>
        {callId && <Link href={`/calls#${callId}`} className={`${ui.second} ${css.callLink}`}><Icon of={Megaphone} />I am interested</Link>}
      </header>
      <Cover marks={match.marks} time={[isTender(match) && match.timeLeft?.note, valueOf(match)].filter(Boolean).join(" · ")} partner={partner} open={setQuote} action={isTender(match) && missing.size > 0 && !partner && tab !== "partners" && (
        <button type="button" className={ui.button} disabled={working("partners")} onClick={() => { setTab("partners"); if (!extra.partners) find("partners"); }}>
          <Icon of={Handshake} />{extra.partners ? count(possible.length, "possible partner") : "Find partners"}
        </button>
      )} />
      <Tabs label="About this result" tabs={tabs} value={tab} onChange={setTab} />
      {shown && (
        <Dialog title="Official text" icon={Quote} onClose={() => setQuote(null)}>
          <div className={css.stack}>
            <p><b>{shown.requirement}</b></p>
            <blockquote lang={langOf(match)} className={css.quote}>{shown.quote}</blockquote>
            <a href={urlOf(match)} target="_blank" rel="noreferrer" className={css.link}><Icon of={ExternalLink} />Official page</a>
            <h3><Icon of={MARK[shown.status].icon} />{MARK[shown.status].word}</h3>
            <p>{shown.evidence}</p>
          </div>
        </Dialog>
      )}
    </>
  );
}

const WORDS = { missing: "missing", partner: "for a partner", met: "shown", ask: "open" } as const;

/** One field per required point, and the count. A chosen partner fills the missing ones it has a public record of. */
function Cover({ marks, time, partner, open, action }: { marks: RequirementMark[]; time: string; partner: Partner | null; open: (requirement: string) => void; action: React.ReactNode }) {
  const points = pointsOf(marks).map((m) => ({ ...m, status: m.status === "missing" && partner?.mayHelpWith.some((h) => h.requirement === m.requirement) ? "partner" as const : m.status }));
  const counts = (["missing", "partner", "met", "ask"] as const).map((status) => ({ status, n: points.filter((m) => m.status === status).length })).filter((c) => c.n);
  if (!points.length) return <p className={`${css.cover} ${ui.note}`}>{time || "No points to check in the notice."}</p>;
  return (
    <section className={css.cover} aria-label="Required points">
      <FitBar plain points={points.map((m) => ({ status: m.status, label: `${m.requirement}. ${m.status === "partner" ? `Ask ${partner!.name}` : MARK[m.status].word}` }))} onPick={(i) => open(points[i]!.requirement)} />
      <div>
        <p className={css.count}>{counts.map((c) => <span key={c.status} data-status={c.status}>{c.n} {WORDS[c.status]}</span>)}</p>
        {action}
      </div>
      <p aria-live="polite">{partner && <><b>{shortName(partner.name)}</b> has a public record. Ask first.</>}</p>
      {time && !partner && <p className={css.quiet}>{time}</p>}
    </section>
  );
}

interface Answering { mine: Record<string, MarkStatus>; answer: Props["answer"]; open: (requirement: string) => void }

function Points({ marks, mine, answer, open }: Answering & { marks: RequirementMark[] }) {
  return (
    <ul className={`${ui.boxes} ${css.grid}`}>
      {marks.map((m) => (
        <li key={m.requirement} className={ui.box}>
          <b className={css.name}>{m.requirement}</b>
          <div className={css.answer}>
            {m.status === "ask" || mine[m.requirement] ? (
              <div role="group" aria-label={`Do you have this? ${m.requirement}`}>
                <button type="button" aria-pressed={mine[m.requirement] === "met"} onClick={() => answer(m.requirement, "met")}><Icon of={Check} />Yes</button>
                <button type="button" aria-pressed={mine[m.requirement] === "missing"} onClick={() => answer(m.requirement, "missing")}><Icon of={X} />No</button>
              </div>
            ) : <span className={css.state} data-status={m.status}><Icon of={MARK[m.status].icon} />{MARK[m.status].word}</span>}
            <button type="button" className={css.inline} onClick={() => open(m.requirement)}><Icon of={Quote} size={16} />Official text</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Fit({ match, ...rest }: Answering & { match: Match }) {
  const [open, setOpen] = useState(false);
  const level = LEVEL[match.eligibility.level];
  const { warning } = match;
  return (
    <>
      {warning && isTender(match) && <p className={ui.error} style={{ position: "static" }}><Icon of={TriangleAlert} />{warning}</p>}
      <p className={css.lead}><span className={css.state} data-status={warning ? "ask" : level.status}>{warning && <Icon of={TriangleAlert} />}{level.word}</span><button type="button" className={css.inline} onClick={() => setOpen(true)}><Icon of={Info} size={16} />More</button></p>
      <Points marks={match.marks} {...rest} />
      {open && <Dialog title={level.word} icon={Info} onClose={() => setOpen(false)}><div className={css.stack}>{warning && <p className={css.state} data-status="ask"><Icon of={TriangleAlert} />{warning}</p>}<p>{match.summary}</p></div></Dialog>}
    </>
  );
}

function Busy({ words }: { words: string }) {
  return <p role="status" className={ui.busy}><Icon of={LoaderCircle} />{words}</p>;
}

const bids = (n: number) => (Number.isInteger(n) ? count(n, "bid") : `${Math.floor(n)} to ${Math.ceil(n)} bids`);

function Past({ match, extra, busy, find }: { match: TenderMatch; extra: Extra; busy: boolean; find: () => void }) {
  const { competitors, typicalBids } = match.competition;
  const { history } = extra;
  const german = langOf(match) === "de"; // we only have earlier rounds for Germany
  return (
    <>
      {german && <h3 className={css.first}>This buyer before</h3>}
      {busy && <Busy words="Searching past contracts…" />}
      {german && !history && !busy && <button type="button" className={ui.second} onClick={find}><Icon of={Trophy} />Find past winners</button>}
      {german && history && (history.rounds.length ? (
        <ul className={`${ui.boxes} ${css.grid}`}>
          {history.rounds.map((r) => (
            <li key={r.id} className={ui.box}>
              <b className={css.name}>{r.winners.join(", ") || "Name not published"}</b>
              <p className={css.quiet}>{[r.confidence === "same service" ? "Same service" : "Similar service", r.publishedAt.slice(0, 4), ...r.bids.slice(0, 1).map(bids)].join(" · ")}</p>
              <a href={r.url} target="_blank" rel="noreferrer" title={r.title} className={css.link}><Icon of={ExternalLink} size={16} />Official notice</a>
            </li>
          ))}
        </ul>
      ) : <p className={ui.note}>No earlier contract found.</p>)}
      {competitors.length > 0 && (
        <>
          <h3 className={german ? undefined : css.first}>Others in this field</h3>
          <ul className={`${ui.boxes} ${css.grid}`}>
            {competitors.slice(0, 4).map((c) => (
              <li key={c.name} className={ui.box}>
                <b className={css.name}>{c.name}</b>
                <p className={css.quiet}>{count(c.wins, "similar contract")} won</p>
                {c.examples[0] && <a href={c.examples[0].url} target="_blank" rel="noreferrer" title={c.examples[0].title} className={css.link}><Icon of={ExternalLink} size={16} />Official notice</a>}
              </li>
            ))}
          </ul>
        </>
      )}
      {typicalBids !== null && <p className={css.after}>{bids(typicalBids)} {typicalBids === 1 ? "is" : "are"} typical.</p>}
      {german || competitors.length > 0 ? <p className={`${ui.note} ${css.after}`}>Public notices name winners only.</p> : <p className={ui.note}>No past winners in our data yet.</p>}
    </>
  );
}

const SHORT = 4;

function Partners({ match, profile, extra, missing, possible, chosen, choose, busy, find, mine, answer, see }: {
  match: TenderMatch; profile: Profile | null; extra: Extra; missing: Set<string>; possible: Partner[]; chosen: string | null; choose: (name: string | null) => void; busy: boolean; find: () => void; mine: Answering["mine"]; answer: Answering["answer"]; see: Answering["open"];
}) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<{ name: string; start: "message" | "why" } | null>(null);
  if (busy) return <Busy words="Reading past contracts…" />;
  // Nothing is missing yet, so ask here: one "No" shows the companies that could help.
  const asked = match.marks.filter((m) => m.status === "ask");
  if (!missing.size) return asked.length ? <><p className={css.lead}><b>Do you have this?</b></p><Points marks={asked} mine={mine} answer={answer} open={see} /></> : <p>{match.marks.length ? "No partner needed." : "No points to check in the notice."}</p>;
  if (!extra.partners) return <button type="button" className={ui.button} onClick={find}><Icon of={Handshake} />Find partners</button>;
  const others = extra.partners.gaps.filter((g) => missing.has(g.requirement) && !(g.partnerCanHelp && g.kind === "references"));
  const current = possible.find((p) => p.name === open?.name);
  return (
    <>
      <p className={css.lead}><b>{possible.length ? "They won similar contracts" : "No matching public record"}</b>{possible.length > 0 && <span className={css.quiet}>Not asked yet</span>}</p>
      <ul className={`${ui.boxes} ${css.grid}`}>
        {possible.slice(0, all ? undefined : SHORT).map((p) => (
          <li key={p.name} className={ui.box} data-chosen={p.name === chosen}>
            <b className={css.name}>{p.name}</b>
            <p className={css.quiet}>{[p.city, count(p.proof.length, "public contract")].filter(Boolean).join(" · ")}</p>
            <div className={css.row}>
              {p.name === chosen
                ? <button type="button" className={ui.button} onClick={() => setOpen({ name: p.name, start: "message" })}><Icon of={Mail} />Write a message</button>
                : <button type="button" className={ui.second} onClick={() => choose(p.name)}><Icon of={Handshake} />Choose</button>}
              <button type="button" className={css.inline} onClick={() => setOpen({ name: p.name, start: "why" })}><Icon of={CircleHelp} size={16} />Why</button>
            </div>
          </li>
        ))}
      </ul>
      {!all && possible.length > SHORT && <button type="button" className={`${ui.second} ${css.after}`} onClick={() => setAll(true)}><Icon of={Users} />Show {possible.length - SHORT} more</button>}
      {others.map((g) => <details key={g.requirement} className={`${ui.box} ${css.more} ${css.after}`}><summary><Icon of={g.partnerCanHelp ? Handshake : FileText} /><span className={css.oneLine}>{g.requirement}</span></summary><p>{g.how}</p></details>)}
      {open && current && <PartnerWindow partner={current} note={extra.partners.note} start={open.start} draft={profile && partnerMessage({ profile, match, partner: current })} onClose={() => setOpen(null)} />}
    </>
  );
}

function Money({ match: { grant, money } }: { match: GrantMatch }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {money ? (
        <>
          <button type="button" className={`${ui.box} ${ui.pick} ${css.money}`} onClick={() => setOpen(true)}>
            {money.rate && <span><b>Pays</b><span className={css.two}>{money.rate}</span></span>}
            {money.max && <span><b>Amount</b><span className={css.two}>{money.max}</span></span>}
          </button>
          <p className={css.lead}>
            <a href={money.sourceUrl} target="_blank" rel="noreferrer" className={css.link}><Icon of={ExternalLink} size={16} />Source, {day(money.checkedOn)}</a>
            {!money.confirmed && <span className={css.state} data-status="ask"><Icon of={TriangleAlert} />Please confirm</span>}
          </p>
        </>
      ) : <p>No amount in our data.</p>}
      <p className={ui.note}>Text: {grant.source}</p>
      {open && money && <Dialog title="Money" icon={Euro} onClose={() => setOpen(false)}><div className={css.stack}>{money.rate && <><h3>Pays</h3><p>{money.rate}</p></>}{money.max && <><h3>Amount</h3><p>{money.max}</p></>}</div></Dialog>}
    </>
  );
}

const EFFORT = { today: "Today", "this week": "This week", longer: "Takes longer" } as const;

function Apply({ match, extra, working, find }: { match: Match; extra: Extra; working: Props["working"]; find: Props["find"] }) {
  const [open, setOpen] = useState<Improvement | "draft" | "past" | null>(null);
  const reminder = reminderFor(match);
  const { coach } = extra;
  return (
    <>
      <div className={css.row}>
        {reminder && <button type="button" className={ui.second} onClick={() => saveFile(reminder.filename, reminder.text, "text/calendar")}><Icon of={CalendarPlus} />Add to calendar</button>}
        <button type="button" className={ui.second} disabled={working("pack")} aria-label="Download pack" onClick={() => find("pack")}><Icon of={working("pack") ? LoaderCircle : FileDown} />Download</button>
      </div>
      <h3>Next steps</h3>
      {working("coach") && <Busy words="Writing, about 10 seconds…" />}
      {!coach && !working("coach") && <button type="button" className={ui.button} onClick={() => find("coach")}><Icon of={ListChecks} />Get next steps</button>}
      {coach && (
        <>
          <ol className={css.steps}>
            {coach.improvements.map((i, n) => <li key={i.action}><button type="button" onClick={() => setOpen(i)}><b>{n + 1}</b><span className={css.oneLine}>{i.action}</span><span className={css.quiet}>{EFFORT[i.effort]}</span></button></li>)}
          </ol>
          <div className={`${css.row} ${css.after}`}>
            {coach.draft && <button type="button" className={ui.second} onClick={() => setOpen("draft")}><Icon of={FileText} />{coach.draft.language === "en" ? "Draft" : "German draft"}</button>}
            {coach.comparison.summary && <button type="button" className={ui.second} onClick={() => setOpen("past")}><Icon of={Trophy} />Past winners</button>}
          </div>
          <p className={`${ui.note} ${css.after}`}>Written with AI. Please check.</p>
        </>
      )}
      {open === "draft" && coach?.draft && <Dialog title={coach.draft.language === "en" ? "Draft" : "German draft"} icon={FileText} onClose={() => setOpen(null)}><Message draft={coach.draft} /></Dialog>}
      {open === "past" && coach && <Dialog title="Past winners and you" icon={Trophy} onClose={() => setOpen(null)}><div className={css.stack}><p>{coach.comparison.summary}</p><ul className={css.plain}>{coach.comparison.winners.map((w) => <li key={w.name}><b>{w.name}</b><p>{w.comparison}</p></li>)}</ul></div></Dialog>}
      {open && typeof open === "object" && (
        <Dialog title="Next step" icon={ListChecks} onClose={() => setOpen(null)}>
          <div className={css.stack}><p><b>{open.action}</b></p><p>{open.why}</p>{open.quote ? <blockquote lang={langOf(match)} className={css.quote}>{open.quote}</blockquote> : <p className={ui.note}>Not stated in the notice.</p>}</div>
        </Dialog>
      )}
    </>
  );
}
