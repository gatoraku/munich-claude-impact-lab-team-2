"use client";
// One tender or grant: the fit bar at the top, then tabs with boxes. Details open in a window.
import { BadgeCheck, Building2, CalendarClock, CalendarPlus, Check, CircleHelp, CircleX, Euro, ExternalLink, FileDown, FileText, Handshake, ListChecks, LoaderCircle, Mail, MapPin, Quote, Scale, Send, Trophy, TriangleAlert, Users, type LucideIcon } from "lucide-react";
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
import { count, day, deadlineOf, fromOf, isTender, LEVEL, MARK, pointsOf, reminderFor, saveFile, shortName, titleOf, urlOf, type Extra, type Match } from "./shared";

interface Props {
  tab: string; setTab: (tab: string) => void;
  match: Match; profile: Profile | null; extra: Extra; mine: Record<string, MarkStatus>;
  working: (what: string) => boolean;
  find: (what: "history" | "partners" | "coach" | "pack") => void;
  answer: (requirement: string, status: MarkStatus) => void;
}

export function Result({ tab, setTab, match, profile, extra, mine, working, find, answer }: Props) {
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
        <p className={ui.line}>
          <span className={css.from}><Icon of={Building2} /><em>{fromOf(match)}</em></span>
          {deadline && <span><Icon of={CalendarClock} />{day(deadline)}</span>}
          <a href={urlOf(match)} target="_blank" rel="noreferrer"><Icon of={ExternalLink} />Official page</a>
        </p>
        {!isTender(match) && match.warning && <p className={css.warning}><Icon of={TriangleAlert} />{match.warning}</p>}
      </header>
      <Cover marks={match.marks} partner={partner} open={setQuote} action={isTender(match) && missing.size > 0 && !partner && tab !== "partners" && (
        <button type="button" className={ui.button} disabled={working("partners")} onClick={() => { setTab("partners"); if (!extra.partners) find("partners"); }}>
          <Icon of={Handshake} />{extra.partners ? count(possible.length, "possible partner") : "Find partners"}
        </button>
      )} />
      <Tabs label="About this result" tabs={tabs} value={tab} onChange={setTab} />
      {shown && (
        <Dialog title="Official text" icon={Quote} onClose={() => setQuote(null)}>
          <div className={css.stack}>
            <p><b>{shown.requirement}</b></p>
            <blockquote lang="de" className={css.quote}>{shown.quote}</blockquote>
            <a href={urlOf(match)} target="_blank" rel="noreferrer" className={css.link}><Icon of={ExternalLink} />Official page</a>
            <h3><Icon of={MARK[shown.status].icon} />{MARK[shown.status].word}</h3>
            <p>{shown.evidence}</p>
          </div>
        </Dialog>
      )}
    </>
  );
}

/** One field per required point. A chosen partner fills the missing ones it has a public record of. */
function Cover({ marks, partner, open, action }: { marks: RequirementMark[]; partner: Partner | null; open: (requirement: string) => void; action: React.ReactNode }) {
  const points = pointsOf(marks);
  const byPartner = (m: RequirementMark) => m.status === "missing" && !!partner?.mayHelpWith.some((h) => h.requirement === m.requirement);
  return (
    <section className={css.cover} aria-label="Required points">
      <div>
        {points.length
          ? <FitBar points={points.map((m) => ({ status: byPartner(m) ? "partner" : m.status, label: `${m.requirement}. ${byPartner(m) ? `Ask ${partner!.name}` : MARK[m.status].word}` }))} onPick={(i) => open(points[i]!.requirement)} />
          : <p className={ui.note}>No points to check in the notice.</p>}
        <p aria-live="polite" className={css.helps}>{partner && <><b>{shortName(partner.name)}</b> has a public record of {count(partner.mayHelpWith.length, "missing point")}. Ask first.</>}</p>
      </div>
      {action}
    </section>
  );
}

/** The head of a box: an icon, a title and one short line. */
function Head({ icon, title, children }: { icon: LucideIcon; title: string; children?: React.ReactNode }) {
  return <div className={css.boxHead}><span className={ui.square}><Icon of={icon} /></span><div><b>{title}</b>{children}</div></div>;
}

interface Answering { mine: Record<string, MarkStatus>; answer: Props["answer"]; open: (requirement: string) => void }

function Points({ marks, mine, answer, open }: Answering & { marks: RequirementMark[] }) {
  return (
    <ul className={`${ui.boxes} ${css.grid}`}>
      {marks.map((m) => (
        <li key={m.requirement} className={`${ui.box} ${css.point}`}>
          <p><span className={ui.status} data-status={m.status}><Icon of={MARK[m.status].icon} />{MARK[m.status].word}</span><button type="button" className={css.inline} onClick={() => open(m.requirement)}><Icon of={Quote} size={16} />Official text</button></p>
          <b>{m.requirement}</b>
          {(m.status === "ask" || mine[m.requirement]) && (
            <div className={css.answer} role="group" aria-label={`Do you have this? ${m.requirement}`}>
              <button type="button" aria-pressed={mine[m.requirement] === "met"} onClick={() => answer(m.requirement, "met")}><Icon of={Check} />Yes</button>
              <button type="button" aria-pressed={mine[m.requirement] === "missing"} onClick={() => answer(m.requirement, "missing")}><Icon of={CircleX} />No</button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Fit({ match, ...rest }: Answering & { match: Match }) {
  const level = LEVEL[match.eligibility.level];
  return (
    <>
      <p className={css.level}><span className={ui.status} data-status={level.status}>{level.word}</span></p>
      <details className={css.summary}><summary><span>{match.summary}</span></summary></details>
      {match.marks.length > 0 && <h3>Do you have this?</h3>}
      <Points marks={match.marks} {...rest} />
    </>
  );
}

function Busy({ words }: { words: string }) {
  return <p role="status" className={ui.busy}><Icon of={LoaderCircle} />{words}</p>;
}

const bids = (n: number) => (Number.isInteger(n) ? count(n, "bid") : `${Math.floor(n)} to ${Math.ceil(n)} bids`);

function Past({ match, extra, busy, find }: { match: TenderMatch; extra: Extra; busy: boolean; find: () => void }) {
  const { competitors, typicalBids, singleBidShare } = match.competition;
  const { history } = extra;
  return (
    <>
      <h3 className={css.first}>Past winners here</h3>
      {busy && <Busy words="Searching past contracts…" />}
      {!history && !busy && <button type="button" className={ui.second} onClick={find}><Icon of={Trophy} />Find past winners</button>}
      {history && (history.rounds.length ? (
        <>
          <ul className={`${ui.boxes} ${css.grid}`}>
            {history.rounds.map((r) => (
              <li key={r.id} className={ui.box}>
                <Head icon={Trophy} title={r.winners.join(", ") || "Name not published"}><a href={r.url} target="_blank" rel="noreferrer" lang="de" title={r.title}>{r.title}</a></Head>
                <p className={ui.tags}><span className={ui.tag}>{r.confidence === "same service" ? "Same service" : "Similar service"}</span><span className={ui.tag}>{day(r.publishedAt)}</span>{r.bids.length > 0 && <span className={ui.tag}>{r.bids.map(bids).join(", ")}</span>}</p>
              </li>
            ))}
          </ul>
          <p className={`${ui.note} ${css.after}`}>Same buyer. Notices name winners only.</p>
        </>
      ) : <p className={ui.note}>No earlier contract found.</p>)}
      {(competitors.length > 0 || typicalBids !== null) && <h3>Similar contracts elsewhere</h3>}
      {(typicalBids !== null || !!singleBidShare) && (
        <div className={css.numbers}>
          {typicalBids !== null && <p><b>{bids(typicalBids).replace(/ bids?$/, "")}</b>{typicalBids === 1 ? "bid is typical" : "bids are typical"}</p>}
          {!!singleBidShare && <p><b>{Math.round(singleBidShare * 100)}%</b>got only one bid</p>}
        </div>
      )}
      {competitors.length > 0 && (
        <>
          <ul className={`${ui.boxes} ${css.grid}`}>
            {competitors.map((c) => (
              <li key={c.name} className={ui.box}>
                <Head icon={Building2} title={c.name}>{c.examples[0] && <a href={c.examples[0].url} target="_blank" rel="noreferrer" lang="de" title={c.examples[0].title}>{c.examples[0].title}</a>}</Head>
                <p className={ui.tags}><span className={ui.tag}>{count(c.wins, "contract")} won</span></p>
              </li>
            ))}
          </ul>
          <p className={`${ui.note} ${css.after}`}>From public data. We don&rsquo;t know who will bid.</p>
        </>
      )}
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
  if (!missing.size) return asked.length ? <><p className={css.lead}>Do you have this? Say &ldquo;No&rdquo; and see who could help.</p><Points marks={asked} mine={mine} answer={answer} open={see} /></> : <p>You have every point. No partner needed.</p>;
  if (!extra.partners) return <button type="button" className={ui.button} onClick={find}><Icon of={Handshake} />Find partners</button>;
  const others = extra.partners.gaps.filter((g) => missing.has(g.requirement) && !(g.partnerCanHelp && g.kind === "references"));
  const current = possible.find((p) => p.name === open?.name);
  return (
    <>
      <p className={css.lead}>{possible.length ? "They have similar public contracts. Not asked yet." : "No company with a matching public record."}</p>
      <ul className={`${ui.boxes} ${css.grid}`}>
        {possible.slice(0, all ? undefined : SHORT).map((p) => (
          <li key={p.name} className={`${ui.box} ${css.partner}`} data-chosen={p.name === chosen}>
            <Head icon={Building2} title={p.name}><p className={ui.line}>{p.city && <span><Icon of={MapPin} size={16} />{p.city}</span>}{p.size !== "unknown" && <span><Icon of={Users} size={16} />{p.size[0]!.toUpperCase() + p.size.slice(1)}</span>}</p></Head>
            <p className={ui.tags}><span className={ui.tag}><Icon of={BadgeCheck} size={16} />{count(p.proof.length, "public contract")}</span>{p.mayCompete && <span className={ui.tag}>May bid itself</span>}</p>
            <div className={css.row}>
              {p.name === chosen
                ? <button type="button" className={ui.button} onClick={() => setOpen({ name: p.name, start: "message" })}><Icon of={Mail} />Write a message</button>
                : <button type="button" className={ui.second} onClick={() => choose(p.name)}><Icon of={Handshake} />Choose</button>}
              <button type="button" className={css.inline} onClick={() => setOpen({ name: p.name, start: "why" })}><Icon of={CircleHelp} />Why</button>
            </div>
          </li>
        ))}
      </ul>
      {!all && possible.length > SHORT && <button type="button" className={`${ui.second} ${css.moreButton}`} onClick={() => setAll(true)}><Icon of={Users} />Show {possible.length - SHORT} more</button>}
      {others.length > 0 && <ul className={`${ui.boxes} ${css.others}`}>{others.map((g) => <li key={g.requirement} className={ui.box}><Head icon={g.partnerCanHelp ? Handshake : FileText} title={g.requirement}><p className={css.two}>{g.how}</p></Head></li>)}</ul>}
      <p className={`${ui.note} ${css.after}`}>{extra.partners.note}</p>
      {open && current && <PartnerWindow partner={current} start={open.start} draft={profile && partnerMessage({ profile, match, partner: current })} onClose={() => setOpen(null)} />}
    </>
  );
}

function Money({ match: { grant, money } }: { match: GrantMatch }) {
  return (
    <>
      {money ? (
        <>
          <ul className={`${ui.boxes} ${css.grid}`}>
            {money.rate && <li className={ui.box}><Head icon={Scale} title="Pays"><p>{money.rate}</p></Head></li>}
            {money.max && <li className={ui.box}><Head icon={Euro} title="Amount"><p>{money.max}</p></Head></li>}
          </ul>
          <p className={`${ui.line} ${css.after}`}>
            {!money.confirmed && <span className={ui.status} data-status="ask"><Icon of={TriangleAlert} />Please confirm</span>}
            <a href={money.sourceUrl} target="_blank" rel="noreferrer"><Icon of={ExternalLink} />Source</a><span>Checked {day(money.checkedOn)}</span>
          </p>
        </>
      ) : <p>No amount in our data. See the official page.</p>}
      <p className={`${ui.note} ${css.after}`}>Text: {grant.source}</p>
    </>
  );
}

const EFFORT = { today: "Today", "this week": "This week", longer: "Takes longer" } as const;

function Apply({ match, extra, working, find }: { match: Match; extra: Extra; working: Props["working"]; find: Props["find"] }) {
  const [open, setOpen] = useState<Improvement | "draft" | "past" | null>(null);
  const deadline = deadlineOf(match);
  const reminder = reminderFor(match);
  const { coach } = extra;
  return (
    <>
      <div className={`${ui.box} ${css.actions}`}>
        <Head icon={CalendarClock} title={deadline ? day(deadline) : "See programme"}><p className={ui.note}>Deadline</p></Head>
        <div className={css.row}>
          {reminder && <button type="button" className={ui.second} onClick={() => saveFile(reminder.filename, reminder.text, "text/calendar")}><Icon of={CalendarPlus} />Add to calendar</button>}
          <button type="button" className={ui.second} disabled={working("pack")} onClick={() => find("pack")}><Icon of={working("pack") ? LoaderCircle : FileDown} />Download pack</button>
        </div>
      </div>
      <h3>Your next steps</h3>
      {working("coach") && <Busy words="Writing, about 10 seconds…" />}
      {!coach && !working("coach") && <button type="button" className={ui.button} onClick={() => find("coach")}><Icon of={ListChecks} />Get next steps</button>}
      {coach && (
        <>
          <ul className={`${ui.boxes} ${css.grid}`}>
            {coach.improvements.map((i, n) => (
              <li key={i.action}><button type="button" className={`${ui.box} ${ui.pick}`} onClick={() => setOpen(i)}><span className={ui.square}><b>{n + 1}</b></span><span className={css.step}><span className={css.three}>{i.action}</span><span className={ui.tag}>{EFFORT[i.effort]}</span></span></button></li>
            ))}
          </ul>
          <div className={`${css.row} ${css.after}`}>
            {coach.draft && <button type="button" className={ui.second} onClick={() => setOpen("draft")}><Icon of={FileText} />Draft in German</button>}
            {coach.comparison.summary && <button type="button" className={ui.second} onClick={() => setOpen("past")}><Icon of={Trophy} />Past winners and you</button>}
          </div>
          <p className={`${ui.note} ${css.after}`}>Written with AI. Check the official documents.</p>
        </>
      )}
      {open === "draft" && coach?.draft && <Dialog title="Draft in German" icon={FileText} onClose={() => setOpen(null)}><Message draft={coach.draft} /></Dialog>}
      {open === "past" && coach && <Dialog title="Past winners and you" icon={Trophy} onClose={() => setOpen(null)}><div className={css.stack}><p>{coach.comparison.summary}</p><ul className={css.plain}>{coach.comparison.winners.map((w) => <li key={w.name}><b>{w.name}</b><p>{w.comparison}</p></li>)}</ul></div></Dialog>}
      {open && typeof open === "object" && (
        <Dialog title="Next step" icon={ListChecks} onClose={() => setOpen(null)}>
          <div className={css.stack}><p>{open.action}</p><h3><Icon of={CircleHelp} />Why</h3><p>{open.why}</p>{open.quote ? <blockquote lang="de" className={css.quote}>{open.quote}</blockquote> : <p className={ui.note}>Not stated in the notice.</p>}</div>
        </Dialog>
      )}
    </>
  );
}
