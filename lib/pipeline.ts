import awardData from "../data/awards.json";
import cascadeData from "../data/grants-cascade.json";
import grantData from "../data/grants.json";
import nationalData from "../data/tenders-national.json";
import euTenderData from "../data/tenders-eu.json";
import tenderData from "../data/tenders.json";
import { UserError, type AskJson } from "./claude";
import { goesLast, restrictionMark, restrictionOf } from "./access";
import { competitionAbroad } from "./awards-en";
import { chanceFor, competitionFor } from "./competition";
import { dataFor, grantNote, NO_GRANTS, infoFor, tenderNote, type Country, type CountryAbroad } from "./countries";
import { inSameFields } from "./fields";
import { eligibilityFor } from "./eligibility";
import { entitlementKind, isProcessStep, moneyFor, statusWarning } from "./facts";
import { recommendations, standardCheck, watchList } from "./funding";
import { accessOf, grantAsTender, grantWarning, homeState, noDirectWay, shortlistGrants } from "./grants";
import { shortlistGrantsAbroad } from "./grants-abroad";
import { CHECK_MS, NO_REQUIREMENTS, SHORTLIST_MS, checkTender, shortlist } from "./match";
import { scoreMatch } from "./score";
import { sameField, searchEnglish } from "./search-en";
import { mergeTenders, oncePerTitle, searchSaved, searchTenders } from "./ted";
import type { Award, Competition, Eligibility, Grant, GrantMatch, GrantsResponse, MatchResponse, Profile, RequirementMark, SearchGoal, Tender, TenderMatch, TimeLeft, TopicFit } from "./types";

const tenders = [...(tenderData as Tender[]), ...(nationalData as Tender[]), ...(euTenderData as Tender[])];
const grants = [...(grantData as Grant[]), ...(cascadeData as Grant[])];
const awards = awardData as Award[];

const MAX_CANDIDATES = 80;

/** Keeps the list Claude reads short: the best hits for each service in turn, then the newest tenders to fill up. */
function candidates(profile: Profile, all: Tender[]): Tender[] {
  const hits = [...profile.services, ...profile.technologies].slice(0, 15).map((s) => searchSaved(s, all, { limit: 20 }).map((h) => h.tender));
  const inTurn = Array.from({ length: 20 }, (_, i) => hits.flatMap((h) => h[i] ?? [])).flat();
  const newest = inSameFields(all, hits.flat()).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return [...new Set([...inTurn, ...newest])].slice(0, MAX_CANDIDATES);
}

const ENOUGH_ABROAD = 15;
/** The same for saved English notices. Other trades never fill the list up: no result is better than a wrong one. */
export function candidatesAbroad(profile: Profile, goal: SearchGoal | undefined, all: Tender[], today: string): Tender[] {
  const purpose = goal?.purpose.trim() ?? "";
  const asked = purpose ? searchEnglish(purpose, all, { limit: 40, today, wide: true }).map((h) => h.tender) : [];
  const hits = profile.services.slice(0, 10).map((s) => searchEnglish(s, all, { limit: 8, today }).map((h) => h.tender));
  const inTurn = Array.from({ length: 8 }, (_, i) => hits.flatMap((h) => h[i] ?? [])).flat();
  // For a company from elsewhere, tenders kept for certain companies come last.
  const closed = (t: Tender) => Number(goesLast(t, profile.country));
  const found = [...new Set([...asked, ...inTurn])].sort((a, b) => closed(a) - closed(b)).slice(0, 50);
  return found.length >= ENOUGH_ABROAD ? found : [...new Set([...found, ...sameField(purpose || profile.services.join(". "), all, today)])].slice(0, MAX_CANDIDATES);
}

const FIT_RANK: Record<TopicFit, number> = { strong: 0, partial: 1, weak: 2 };
/** Nothing checked yet comes after "possible"; a missing required condition comes last. */
const LEVEL_RANK: Record<Eligibility["level"], number> = { likely: 0, possible: 0, unknown: 1, unlikely: 2 };
type Ranked = { fit: TopicFit; eligibility: { level: Eligibility["level"] } };
/**
 * Better topic first, then rows with nothing checked yet, then anything with a missing required condition last. Within that, the order of the
 * shortlist stays (the sort is stable): Claude picked best first, and a score built on open points is too rough to overrule it.
 */
export const bestFirst = (a: Ranked, b: Ranked) =>
  FIT_RANK[a.fit] - FIT_RANK[b.fit] || LEVEL_RANK[a.eligibility.level] - LEVEL_RANK[b.eligibility.level];

/** Stops waiting after `ms`. The work itself has its own limit in lib/claude.ts; this one also holds if that fails. */
const inTime = <T>(work: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([work, new Promise<never>((_, fail) => { timer = setTimeout(() => fail(new Error("took too long")), ms); })]).finally(() => clearTimeout(timer));
};
const SLACK_MS = 500;

const todayInBerlin = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

/** How long is left, and how much is still open. Null without a usable deadline. Only code works this out. */
export function timeLeftFor(deadline: string, marks: RequirementMark[], today = todayInBerlin()): TimeLeft | null {
  const days = Math.round((Date.parse(deadline.slice(0, 10)) - Date.parse(today)) / 86_400_000);
  if (!Number.isFinite(days) || days < 0) return null;
  const open = marks.filter((m) => m.mandatory && m.status !== "met").length;
  const left = `${days} ${days === 1 ? "day" : "days"} left`;
  return { days, note: open ? `${left}, ${open} required ${open === 1 ? "point" : "points"} open` : left };
}

/** Results without a single checked requirement only fill the places that checkable ones leave free. */
export const checkableFirst = <M extends { marks: unknown[] }>(list: M[]): M[] => [...list.filter((m) => m.marks.length), ...list.filter((m) => !m.marks.length)];

/** What tests replace: Claude, the live search and the time limits. */
export interface MatchDeps { ask?: AskJson; live?: (profile: Profile) => Promise<Tender[] | null>; shortlistMs?: number; checkMs?: number; today?: string; country?: Country }

/**
 * The marks that count, shown or not, and what follows from them. For a grant, a score with as many open
 * required points as met ones would look like a fit that nobody has checked, so there is none yet.
 */
export function judge(marks: RequirementMark[], unproven: RequirementMark[], kind: "tender" | "grant" = "tender") {
  const counted = marks.length ? [...marks, ...unproven] : [];
  const must = counted.filter((m) => m.mandatory);
  const points = must.length ? must : counted;
  const mostlyOpen = kind === "grant" && !points.some((m) => m.status === "missing") && points.filter((m) => m.status === "ask").length >= points.filter((m) => m.status === "met").length;
  // With only open questions there is nothing to score yet.
  const score = counted.some((m) => m.status !== "ask") && !mostlyOpen ? scoreMatch(counted) : null;
  return { counted, score, eligibility: eligibilityFor(counted) };
}

/** Watch-list programmes that also sit in the grants database. They must not show up as open. */
const pausedUrls = new Set(watchList().flatMap((w) => w.links.map((l) => l.url)));
const openGrants = grants.filter((g) => !grantWarning(g) && !pausedUrls.has(g.url));

const SPARE = 2; // checked on top, because weak fits are dropped afterwards

/** The first look has just asked TED, so its answer is usually cached. Otherwise our saved tenders are enough. */
const TED_WAIT_MS = 1000;
/** For rare kinds of work we have saved few tenders. Then the live search is the main source, so it gets more time. */
const TED_WAIT_OTHER_MS = 3500;
const ENOUGH_SAVED = 5;
const liveTenders = (profile: Profile) => {
  const enough = searchSaved(profile.services.slice(0, 1).join(" "), tenders, { limit: ENOUGH_SAVED }).length >= ENOUGH_SAVED;
  // Null means the live search failed or was too slow, so the answer can say that it rests on saved tenders only.
  return Promise.race<Tender[] | null>([searchTenders(profile).catch(() => null), new Promise<null>((done) => setTimeout(done, enough ? TED_WAIT_MS : TED_WAIT_OTHER_MS, null))]);
};

/** What the company wants money for. It decides about grants, never about which tenders the company can win. */
const FUNDING_TOPICS = /^(purpose|project start|project already started|earlier public funding|de-minimis aid.*)$/i;
/** The profile for a tender search by what the company sells, without its answers about the project to be funded. */
export const asSeller = (profile: Profile): Profile => ({ ...profile, ...(profile.details && { details: profile.details.filter((d) => !FUNDING_TOPICS.test(d.topic.trim())) }) });

/** Profile in, best open tenders out: search live, shortlist, check in parallel, score, add competition. */
export async function matchProfile(profile: Profile, goal?: SearchGoal, limit = 5, deps: MatchDeps = {}): Promise<MatchResponse> {
  const { country = "DE", live = liveTenders, today = todayInBerlin() } = deps;
  if (country !== "DE") return matchAbroad(country, profile, goal, limit, { ...deps, today });
  // `goal` is the tender the user is looking for. Leave it out to search by what the company sells (see `asSeller`).
  // With a goal, it leads the live search, before the company's general services.
  const wanted = goal?.purpose.trim() ? { ...profile, services: [goal.purpose, ...profile.services] } : profile;
  // Live results first; the saved copy keeps working when TED is slow or down.
  const found = await live(wanted);
  const all = oncePerTitle(mergeTenders(found ?? [], tenders));
  const result = await pickAndCheck(candidates(wanted, all), profile, goal, limit, { ...deps, today }, (tender) => competitionFor(tender, awards, { excludeCompany: profile.companyName }));
  return { ...result, live: !!found?.length };
}

/** Outside Germany: saved notices only, searched with English words. The same limits and status fields apply. */
async function matchAbroad(country: CountryAbroad, profile: Profile, goal: SearchGoal | undefined, limit: number, deps: MatchDeps & { today: string }): Promise<MatchResponse> {
  const info = infoFor(country), data = await dataFor(country);
  const result = await pickAndCheck(candidatesAbroad(profile, goal, data.tenders, deps.today), profile, goal, limit, deps,
    (tender) => competitionAbroad(tender, data.awards, { excludeCompany: profile.companyName }), info.name);
  return { ...result, live: false, country, note: tenderNote(info), credit: info.credit };
}

/** Shortlist, check in parallel, score, add competition. `abroad` is the country's name outside Germany. */
async function pickAndCheck(
  pool: Tender[], profile: Profile, goal: SearchGoal | undefined, limit: number, deps: MatchDeps & { today: string }, compete: (tender: Tender) => Competition, abroad?: string,
): Promise<MatchResponse> {
  const { ask, shortlistMs = SHORTLIST_MS + SLACK_MS, checkMs = CHECK_MS + SLACK_MS, today } = deps;
  // If Claude is too slow to pick, the search order decides: the best hits for the goal and each service come first.
  let pickedByCode = false;
  const inOrder = () => pool.filter((t) => t.deadline > today).slice(0, limit + SPARE);
  let picked = await inTime(shortlist(profile, pool, { limit: limit + SPARE, goal, today, ...(abroad && { abroad }), ...(ask && { ask }) }), shortlistMs).catch((error) => {
    console.error(error);
    pickedByCode = true;
    return inOrder();
  });
  // Abroad Claude may return fewer. It once returned none for a list full of fitting notices, so an empty pick is
  // replaced by the search order as well. Each notice is still checked, and weak fits are dropped.
  if (abroad && !picked.length) picked = inOrder();
  const results = await Promise.allSettled(picked.map((tender) => inTime((async (): Promise<TenderMatch> => {
    const restriction = restrictionOf(tender);
    // Claude checks the rest of the notice. Who may bid at all is read by code and comes first.
    const rest = restriction ? { ...tender, selectionCriteria: tender.selectionCriteria.filter((c) => c.trim() !== restriction.quote) } : tender;
    const checked = await checkTender(profile, rest, { goal, today, ...(ask && { ask }) });
    const { fit, tips, unproven } = checked;
    const marks = restriction
      ? [restrictionMark(restriction, tender.id, profile.country), ...checked.marks.filter((m) => !restriction.quote.includes(m.quote) && !/set[- ]aside|selective tendering/i.test(`${m.requirement} ${m.quote}`))]
      : checked.marks;
    const summary = restriction ? checked.summary.replace(NO_REQUIREMENTS, "Apart from who may bid, we found no requirement we can check, so please read the official documents.") : checked.summary;
    const { counted, score, eligibility } = judge(marks, unproven);
    const competition = compete(tender);
    const timeLeft = timeLeftFor(tender.deadline, counted, today);
    return { tender, fit, eligibility, score, summary, marks, tips, competition, chance: chanceFor(counted, score, competition), ...(timeLeft && { timeLeft }), ...(restriction && { warning: restriction.warning }) };
  })(), checkMs)));
  // One failed check should not cost the user the others.
  const matches = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : (console.error(r.reason), [])));
  if (picked.length && !matches.length) {
    // Keep a message meant for the user, such as a missing API key.
    const reason = results.flatMap((r) => (r.status === "rejected" && r.reason instanceof UserError ? [r.reason] : []))[0];
    throw reason ?? new UserError("We could not check the tenders just now. Please try again.");
  }
  const notChecked = picked.length - matches.length;
  const fitting = matches.filter((m) => m.fit !== "weak");
  const kept = (m: TenderMatch) => Number(goesLast(m.tender, profile.country));
  return {
    // Tenders kept for certain companies stay last, whatever else speaks for them.
    matches: checkableFirst(fitting.sort(bestFirst)).sort((a, b) => kept(a) - kept(b)).slice(0, limit),
    checked: picked.length,
    weak: matches.length - fitting.length,
    notChecked,
    // The server does not keep a partial answer, so asking again really tries again.
    partial: notChecked > 0 || pickedByCode,
  };
}

const ALLOWANCE_ID = "fdb-bund-bmbf-zulage-forschung-entwicklung";
const RESEARCH = /\bR&D\b|\bF&E\b|research|develop|forschung|entwicklung|prototyp/i;

/** Programmes nobody can apply to directly (a frame that needs a call, or partner only) come after all others. */
export const directFirst = <M extends Pick<GrantMatch, "access">>(list: M[]): M[] => {
  const indirect = (m: M) => !!m.access && noDirectWay(m.access);
  return [...list.filter((m) => !indirect(m)), ...list.filter(indirect)];
};

/** Legal entitlements first, the rest in their order. */
export const entitlementFirst = <M extends { kind?: string }>(list: M[]): M[] => [...list.filter((m) => m.kind), ...list.filter((m) => !m.kind)];

/** Profile in, best grants out. A separate call, so the screen can load tenders and grants side by side. */
export async function matchGrants(profile: Profile, goal?: SearchGoal, limit = 5, { checkMs = CHECK_MS + SLACK_MS, country = "DE" }: Pick<MatchDeps, "checkMs" | "country"> = {}): Promise<GrantsResponse> {
  if (country !== "DE" && !(await dataFor(country)).grants.length) {
    const info = infoFor(country);
    return { grants: [], checked: 0, weak: 0, notChecked: 0, partial: false, standard: [], watchList: [], recommendations: [], country, note: NO_GRANTS(info), credit: info.credit };
  }
  // Paused programmes belong on the watch list, not among the things to apply for now.
  const chosen = country === "DE"
    ? await shortlistGrants(profile, openGrants, { limit: limit + SPARE, goal })
    : await shortlistGrantsAbroad(country, infoFor(country).name, profile, (await dataFor(country)).grants, { limit: limit + SPARE, goal });
  // The research allowance is a legal entitlement, so for a research purpose it is always checked.
  const allowance = country === "DE" && RESEARCH.test(goal?.purpose ?? "") && !chosen.some((g) => g.id === ALLOWANCE_ID) ? openGrants.find((g) => g.id === ALLOWANCE_ID) : undefined;
  const picked = allowance ? [allowance, ...chosen.slice(0, limit + SPARE - 1)] : chosen;
  const results = await Promise.allSettled(picked.map((grant) => inTime((async (): Promise<GrantMatch> => {
    const checked = await checkTender(profile, grantAsTender(grant), { goal, kind: "grant" });
    const kind = entitlementKind(grant.id);
    // A legal entitlement has no process steps or profit among its conditions; Claude sometimes reads them as such.
    const marks = kind ? checked.marks.filter((m) => !isProcessStep(m)) : checked.marks;
    const unproven = kind ? checked.unproven.filter((m) => !isProcessStep(m)) : checked.unproven;
    const { fit, summary, tips } = checked;
    const { score, eligibility } = judge(marks, unproven, "grant");
    const access = country === "DE" ? accessOf(grant) : undefined;
    return { grant, fit, eligibility, score: access && noDirectWay(access) ? null : score, summary, marks, tips, warning: grantWarning(grant) ?? statusWarning(grant.id), money: moneyFor(grant.id), ...(kind && { kind }), ...(access && { access }) };
  })(), checkMs)));
  const found = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : (console.error(r.reason), [])));
  if (picked.length && !found.length) throw new UserError("We could not check the grants just now. Please try again.");
  const fitting = found.filter((g) => g.fit !== "weak");
  const result = {
    // A legal entitlement such as the Forschungszulage is the one plannable income, so it comes first (docs/funding-logic.md, standard check).
    grants: directFirst(entitlementFirst(checkableFirst(fitting.sort(bestFirst)))).slice(0, limit),
    checked: picked.length,
    weak: found.length - fitting.length,
    notChecked: picked.length - found.length,
    partial: picked.length > found.length,
  };
  // The standard check, the watch list and the recommendations follow German rules.
  if (country !== "DE") return { ...result, standard: [], watchList: [], recommendations: [], country, note: grantNote(infoFor(country)), credit: infoFor(country).credit };
  const state = homeState(profile);
  return {
    ...result,
    standard: standardCheck(profile, goal),
    watchList: watchList().filter((w) => !w.regions.length || (state !== null && w.regions.includes(state))),
    recommendations: recommendations(profile, goal),
  };
}
