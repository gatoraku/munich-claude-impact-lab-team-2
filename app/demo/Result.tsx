"use client";
// One tender or grant: the cover bar at the top, then tabs. Details open in a window.
import { BadgeCheck, Building2, CalendarClock, CalendarPlus, Check, CircleHelp, CircleX, Euro, ExternalLink, FileDown, FileText, Handshake, ListChecks, LoaderCircle, Mail, MapPin, Quote, Scale, Send, Trophy, TriangleAlert, Users } from "lucide-react";
import { useState } from "react";
import type { Improvement } from "@/lib/coach";
import { partnerMessage } from "@/lib/outreach";
import type { Partner } from "@/lib/partners";
import type { GrantMatch, MarkStatus, Profile, RequirementMark, TenderMatch } from "@/lib/types";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import { Tabs, type Tab } from "../ui/Tabs";
import ui from "../ui/theme.module.css";
import css from "./find.module.css";
import { Message, PartnerWindow } from "./PartnerWindow";
import { count, day, deadlineOf, fromOf, isTender, LEVEL, MARK, reminderFor, saveFile, shortName, titleOf, urlOf, type Extra, type Match } from "./shared";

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
  const level = LEVEL[match.eligibility.level];

  const tabs: Tab[] = [{ id: "fit", word: "Fit", icon: ListChecks, panel: <Fit match={match} mine={mine} answer={answer} open={setQuote} /> }];
  if (isTender(match)) {
    tabs.push({ id: "past", word: "Who won", icon: Trophy, panel: <Past match={match} extra={extra} busy={working("history")} find={() => find("history")} /> });
    tabs.push({
      id: "partners", word: "Partners", icon: Handshake, count: extra.partners && missing.size ? possible.length : undefined,
      panel: <Partners match={match} profile={profile} extra={extra} missing={missing} possible={possible} chosen={chosen} choose={setChosen} busy={working("partners")} find={() => find("partners")} toFit={() => setTab("fit")} />,
    });
  } else tabs.push({ id: "money", word: "Money", icon: Euro, panel: <Money match={match} /> });
  tabs.push({ id: "apply", word: "Apply", icon: Send, panel: <Apply match={match} extra={extra} working={working} find={find} /> });

  return (
    <>
      <header className={css.head}>
        <h2 title={titleOf(match)}>{titleOf(match)}</h2>
        <p className={ui.line}>
          <span className={ui.status} data-status={level.status}>{level.word}</span>
          <span className={css.from}><Icon of={Building2} />{fromOf(match)}</span>
          {deadline && <span><Icon of={CalendarClock} />{day(deadline)}</span>}
          <a href={urlOf(match)} target="_blank" rel="noreferrer"><Icon of={ExternalLink} />Official page</a>
        </p>
        {!isTender(match) && match.warning && <p className={css.warning}><Icon of={TriangleAlert} />{match.warning}</p>}
      </header>
      <Cover marks={match.marks} partner={partner} open={setQuote} action={isTender(match) && missing.size > 0 && tab !== "partners" && (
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
  const must = marks.filter((m) => m.mandatory);
  const points = must.length ? must : marks;
  if (!points.length) return <p className={`${css.cover} ${ui.note}`}>The notice lists no points to check.</p>;
  const number = (status: MarkStatus) => points.filter((m) => m.status === status).length;
  const gone = number("missing");
  const helps = partner?.mayHelpWith.length ?? 0;
  return (
    <section className={css.cover} aria-label="Required points">
      <ol>
        {points.map((m) => {
          const by = m.status === "missing" && partner?.mayHelpWith.some((h) => h.requirement === m.requirement);
          return (
            <li key={m.requirement}>
              <button type="button" data-status={by ? "partner" : m.status} title={m.requirement} aria-label={`${m.requirement}. ${by ? `Ask ${partner!.name}` : MARK[m.status].word}`} onClick={() => open(m.requirement)}>
                <Icon of={by ? Handshake : MARK[m.status].icon} /><span>{by ? shortName(partner!.name) : m.requirement}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className={css.sum}>
        <p aria-live="polite">
          <b>{number("met")} shown · {number("ask")} open · {gone} missing</b>
          {partner ? <span>{shortName(partner.name)} has a public record of {count(helps, "missing point")}. Ask first.</span>
            : gone > 0 && <span>{must.length ? `${count(gone, "required point is", "required points are")} missing.` : `${count(gone, "point is", "points are")} missing.`}</span>}
        </p>
        {action}
      </div>
    </section>
  );
}

function Fit({ match, mine, answer, open }: { match: Match; mine: Record<string, MarkStatus>; answer: Props["answer"]; open: (requirement: string) => void }) {
  return (
    <>
      <details className={css.summary}><summary><span>{match.summary}</span></summary></details>
      {match.marks.length > 0 && <h3>What they ask</h3>}
      <ul className={css.points}>
        {match.marks.map((m) => (
          <li key={m.requirement}>
            <span className={ui.status} data-status={m.status}><Icon of={MARK[m.status].icon} />{MARK[m.status].word}</span>
            <div>
              <b>{m.requirement}</b>
              <p className={ui.line}>{m.mandatory && <span>Required</span>}<button type="button" className={css.inline} onClick={() => open(m.requirement)}><Icon of={Quote} size={16} />Official text</button></p>
            </div>
            {(m.status === "ask" || mine[m.requirement]) && (
              <div className={css.answer} role="group" aria-label={`Do you have this? ${m.requirement}`}>
                <button type="button" aria-pressed={mine[m.requirement] === "met"} onClick={() => answer(m.requirement, "met")}><Icon of={Check} />Yes</button>
                <button type="button" aria-pressed={mine[m.requirement] === "missing"} onClick={() => answer(m.requirement, "missing")}><Icon of={CircleX} />No</button>
              </div>
            )}
          </li>
        ))}
      </ul>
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
      {(typicalBids !== null || !!singleBidShare) && (
        <div className={css.numbers}>
          {typicalBids !== null && <p><b>{bids(typicalBids).replace(/ bids?$/, "")}</b>{typicalBids === 1 ? "bid is typical" : "bids are typical"}</p>}
          {!!singleBidShare && <p><b>{Math.round(singleBidShare * 100)}%</b>got only one bid</p>}
        </div>
      )}
      <h3>Past winners</h3>
      {busy && <Busy words="Searching past contracts…" />}
      {!history && !busy && <button type="button" className={ui.second} onClick={find}><Icon of={Trophy} />Find past winners</button>}
      {history && (history.rounds.length ? (
        <>
          <ul className={css.rows}>
            {history.rounds.map((r) => (
              <li key={r.id}>
                <div><b>{r.winners.join(", ") || "Name not published"}</b><a href={r.url} target="_blank" rel="noreferrer" lang="de">{r.title}</a></div>
                <p className={ui.line}><span className={ui.tag}>{r.confidence === "same service" ? "Same service" : "Similar service"}</span>{r.bids.length > 0 && <span><Icon of={Users} size={16} />{r.bids.map(bids).join(", ")}</span>}<span><CalendarClock size={16} strokeWidth={1.75} aria-hidden />{day(r.publishedAt)}</span></p>
              </li>
            ))}
          </ul>
          <p className={ui.note}>Same buyer. Notices name winners only.</p>
        </>
      ) : <p className={ui.note}>No earlier contract found.</p>)}
      {competitors.length > 0 && (
        <>
          <h3>Similar contracts</h3>
          <ul className={css.rows}>
            {competitors.map((c) => (
              <li key={c.name}>
                <div><b>{c.name}</b>{c.examples[0] && <a href={c.examples[0].url} target="_blank" rel="noreferrer" lang="de">{c.examples[0].title}</a>}</div>
                <p className={ui.line}><span><Icon of={BadgeCheck} size={16} />{count(c.wins, "contract")}</span></p>
              </li>
            ))}
          </ul>
          <p className={ui.note}>From public data. We don&rsquo;t know who will bid.</p>
        </>
      )}
    </>
  );
}

const SHORT = 3;

function Partners({ match, profile, extra, missing, possible, chosen, choose, busy, find, toFit }: {
  match: TenderMatch; profile: Profile | null; extra: Extra; missing: Set<string>; possible: Partner[]; chosen: string | null; choose: (name: string | null) => void; busy: boolean; find: () => void; toFit: () => void;
}) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<{ name: string; start: "message" | "why" } | null>(null);
  if (busy) return <Busy words="Reading past contracts…" />;
  if (!missing.size) return <div className={css.stack}><p>Answer &ldquo;No&rdquo; to a point you miss.</p><button type="button" className={ui.second} onClick={toFit}><Icon of={ListChecks} />See the points</button></div>;
  if (!extra.partners) return <button type="button" className={ui.button} onClick={find}><Icon of={Handshake} />Find partners</button>;
  const others = extra.partners.gaps.filter((g) => missing.has(g.requirement) && !(g.partnerCanHelp && g.kind === "references"));
  const current = possible.find((p) => p.name === open?.name);
  return (
    <>
      <p className={ui.note}>{possible.length ? "These companies have similar public contracts. Not asked yet." : "No company with a matching public record."}</p>
      <ul className={css.rows}>
        {possible.slice(0, all ? undefined : SHORT).map((p) => (
          <li key={p.name} data-chosen={p.name === chosen}>
            <div>
              <b>{p.name}</b>
              <p className={ui.line}>
                {p.size !== "unknown" && <span><Icon of={Users} size={16} />{p.size}</span>}{p.city && <span><Icon of={MapPin} size={16} />{p.city}</span>}
                <span><Icon of={BadgeCheck} size={16} />{count(p.proof.length, "public contract")}</span>
                {p.mayCompete && <span><Icon of={TriangleAlert} size={16} />May bid itself</span>}
              </p>
            </div>
            <div className={css.row}>
              <button type="button" className={ui.second} aria-pressed={p.name === chosen} onClick={() => choose(p.name === chosen ? null : p.name)}><Icon of={p.name === chosen ? Check : Handshake} />{p.name === chosen ? "Chosen" : "Choose"}</button>
              <button type="button" className={css.inline} onClick={() => setOpen({ name: p.name, start: "why" })}><Icon of={CircleHelp} />Why</button>
              <button type="button" className={css.inline} onClick={() => { choose(p.name); setOpen({ name: p.name, start: "message" }); }}><Icon of={Mail} />Write a message</button>
            </div>
          </li>
        ))}
      </ul>
      {!all && possible.length > SHORT && <button type="button" className={ui.second} onClick={() => setAll(true)}><Icon of={Users} />Show {possible.length - SHORT} more</button>}
      {others.length > 0 && <ul className={css.rows}>{others.map((g) => <li key={g.requirement}><div><b>{g.requirement}</b><p className={css.two}>{g.how}</p></div><span className={ui.tag}>{g.partnerCanHelp ? "Ask a partner" : "Bring this yourself"}</span></li>)}</ul>}
      <p className={ui.note}>{extra.partners.note}</p>
      {open && current && <PartnerWindow partner={current} start={open.start} draft={profile && partnerMessage({ profile, match, partner: current })} onClose={() => setOpen(null)} />}
    </>
  );
}

function Money({ match: { grant, money } }: { match: GrantMatch }) {
  return (
    <div className={css.stack}>
      {money ? (
        <>
          <dl className={css.money}>
            {money.rate && <div><dt><Icon of={Scale} />Pays</dt><dd>{money.rate}</dd></div>}
            {money.max && <div><dt><Icon of={Euro} />Amount</dt><dd>{money.max}</dd></div>}
          </dl>
          <p className={ui.line}><a href={money.sourceUrl} target="_blank" rel="noreferrer"><Icon of={ExternalLink} />Source</a><span>Checked {day(money.checkedOn)}</span></p>
          {!money.confirmed && <p className={ui.status} data-status="ask"><Icon of={TriangleAlert} />Please confirm</p>}
        </>
      ) : <p>No amount in our data. See the official page.</p>}
      {grant.fundingTypes.length > 0 && <div className={ui.tags}>{grant.fundingTypes.map((t) => <span key={t} className={ui.tag}>{t}</span>)}</div>}
      <p className={ui.note}>Text: {grant.source}</p>
    </div>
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
      <div className={css.actions}>
        {deadline ? <p><Icon of={CalendarClock} size={22} /><b>Apply by {day(deadline)}</b></p> : <p><Icon of={CalendarClock} size={22} /><b>Deadline: see programme</b></p>}
        {reminder && <button type="button" className={ui.second} onClick={() => saveFile(reminder.filename, reminder.text, "text/calendar")}><Icon of={CalendarPlus} />Add to calendar</button>}
        <button type="button" className={ui.second} disabled={working("pack")} onClick={() => find("pack")}><Icon of={working("pack") ? LoaderCircle : FileDown} />Download pack</button>
      </div>
      <h3>Next steps</h3>
      {working("coach") && <Busy words="Writing, about 10 seconds…" />}
      {!coach && !working("coach") && <button type="button" className={ui.button} onClick={() => find("coach")}><Icon of={ListChecks} />Get next steps</button>}
      {coach && (
        <>
          <ul className={css.rows}>
            {coach.improvements.map((i) => (
              <li key={i.action}><div><p className={css.two}>{i.action}</p></div><div className={css.row}><span className={ui.tag}>{EFFORT[i.effort]}</span><button type="button" className={css.inline} onClick={() => setOpen(i)}><Icon of={CircleHelp} />Why</button></div></li>
            ))}
          </ul>
          <div className={css.row}>
            {coach.draft && <button type="button" className={ui.second} onClick={() => setOpen("draft")}><Icon of={FileText} />Draft in German</button>}
            {coach.comparison.summary && <button type="button" className={ui.second} onClick={() => setOpen("past")}><Icon of={Trophy} />Past winners and you</button>}
          </div>
        </>
      )}
      <p className={ui.note}>Written with AI. Check the official documents.</p>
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
