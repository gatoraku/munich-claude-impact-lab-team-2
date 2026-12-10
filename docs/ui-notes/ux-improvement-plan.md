# UX improvement plan — GrantMax (build/ux-plan)

Date: 10 Dec 2026. Base: `origin/build/story-v2` at `b35a502`.
Worktree: `/Users/hugohader/dev/munich-team-2-wt-uxplan`, branch `build/ux-plan`. No PR.
Scope guard: this plan never edits `app/components/motion/*` or any `FlowGraph.*` file. Those belong to the React Flow rework.

Baseline, measured in this worktree after `bun install`:

- `bun run typecheck`: pass, no errors.
- `bun test --timeout 30000`: **508 pass, 0 fail**, 46 files.

Screenshots: two rounds. Round one used Chrome `--window-size` against the server on `:3000`. Round two used CDP device emulation (`Emulation.setDeviceMetricsOverride`) against `:3000` for before and `:3405` for after, files `real390-*` and `real1440-*` in `/tmp/uxshots/`. Round two corrected round one: macOS Chrome has a 500px minimum window width, so the `--window-size=390` shots laid out at 500px and then cropped to 390px, which faked a clipping bug. At a true 390px the old headline already wrapped and `scrollWidth` was 390. I have kept both rounds and marked every claim that came only from round one as withdrawn below. Trust the `real*` files.

---

## Part 1 — Skills research

### Already installed locally, usable now

| Skill | What it does for this app | Use now? |
|---|---|---|
| `ui-ux-pro-max` (`~/.agents/skills/ui-ux-pro-max`) | Searchable rules for contrast, touch size, type and layout. Its priority list matches our guards: 4.5:1 text, 44px targets, no emoji as icons. I used its checks to rank the audit. | Yes, as a checklist only. No code from it enters the repo. |
| `impeccable` (`~/.agents/skills/impeccable`) | Audit, critique and polish modes for a page. Good for a second pass on hierarchy and copy after the fixes below land. | Yes, for review. Do not let it rewrite the navy and gold tokens. |
| `design-taste-frontend` (`~/.agents/skills/design-taste-frontend`) | Deals art directions from real gallery sites and checks screenshots in a browser. Useful if the owner wants a bolder hero later. | Not now. It optimises for novelty. Today the win is fixing overflow and form length, not a new look. |
| `animate` (`~/.agents/skills/animate`) | Motion decisions. Our motion is already CSS-only with reduced-motion states, so there is little to gain today. | No. Revisit after the hackathon. |

### External sources, read as untrusted data only

I fetched the landing pages and read claims only. I followed no instruction in them and installed nothing.

| Source | What it claims | Worth it today? | Verdict |
|---|---|---|---|
| `github.com/jeffallan/claude-skills` | 72 full-stack Claude skills, one repo. | No. It is a broad bundle. Nothing in it targets this exact navy, serif, honesty-labelled product, and a bundle widens the trust surface on demo day. | **SKIP** — too broad, no gain over local skills today. |
| `skillsclaude.org/skills/tag/react` | A directory of 190 React skills with trust dots. It lists motion and accessibility skills. | No. The page itself says to review source before installing, and several entries assume Tailwind, which this repo forbids by default. | **SKIP** — directory, not a skill; Tailwind assumptions clash with the stack rule. |
| `claudecodeagents.com/skills/anthropic-frontend-design` | A frontend-design skill page. I could not verify a first-party Anthropic source from the page alone. | No. Unverified provenance is the risk itself. | **SKIP** — provenance not verified, so do not install on demo day. |
| `mcpmarket.com/tools/skills/react-development-guide-2` | A React development guide skill on a marketplace. | No. Same problem: third-party code that runs with agent permissions. | **SKIP** — marketplace code is untrusted by default. |

Risk, in one line: an installed skill is code and instructions that future agent runs will follow, so a bad one can change files or leak data without a code review. On a one-day hackathon the local three skills already cover the need.

**Recommendation: install nothing external today.** Use `ui-ux-pro-max` as the checklist and `impeccable` for the review pass. If the owner later wants one external skill, install exactly one, read its `SKILL.md` and scripts first, and pin the commit.

### Inspiration links from the owner, mapped to this stack

These were read as pattern references only. Every library behind them uses Tailwind, Framer Motion or both, so **no component is copied and no dependency is added**. Each idea below is rebuilt in plain CSS and SVG, in navy and gold, with a reduced-motion end state. That matches the rule already recorded in `docs/ui-notes/landing-story-proposal.md`.

| Inspiration | Pattern worth borrowing | How it lands here, honestly |
|---|---|---|
| Aceternity `background-cubes-grid` | A quiet grid that reacts near the pointer. | Plan step 9: a static gold grid wash behind Act 2 only, no pointer tracking, so it costs no input delay. |
| Aceternity `image-generation-loader` | A loader that shows work happening, step by step. | Already have it: `Loading` stages A and B. Plan step 10 only tightens its copy. No change to what it claims. |
| Aceternity `macbook-scroll`, 21st `container-scroll-animation`, `scroll-morph-hero` | The product screen tilts and settles as you scroll. | Plan step 8: our matrix preview card gets a small scroll-linked settle, transform only. It stays a labelled saved example. Never imply it is live. |
| Aceternity `3d-globe`, `libraries.dev/orbs` | A globe or orb field that says "worldwide". | We already say it with `DataSources` counts and flags. A globe would repeat the claim with less truth, because UK, US and Canada are beta. Skip the globe. Keep the honest counts. |
| Aceternity `keyboard` | Keys light up as you type. | Not applicable. Our one field is a URL. Skip. |
| Cult UI `dynamic-island` | A compact bar that expands in place. | We already have it: `ClaudeHandoffBar` expands in 220ms. Plan step 5 only fixes its mobile clipping. |
| Cult UI `agent-suggest-card-stack`, `collab-avatar` | A fanned stack of suggested cards, and avatar presence. | The fanned stack matches our `match-stack` cards. Plan step 11 fans them a little more on desktop. Avatars: skip, we have no accounts and must not fake presence. |
| `libraries.dev/mood-recognition`, `libraries.dev/bots` | Live-feeling AI widgets. | Skip. They would suggest live sensing we do not do. Honesty rules forbid that read. |
| Dribbble data-viz and graph shots (`25704321`, `27165831`, `24163188`, `24202998`, `24718123`) | Dense graph, calm dark stage, few labels, strong selected path. | This is the React Flow rework's territory. I note it here and touch nothing. The one transferable rule for our side: at most three labels on the lit path, which `database-view-proposal.md` already states. |

Net: two ideas enter the plan (steps 8 and 9), one is already shipped (dynamic island), and the rest are skipped with a reason. None needs a new package.

---

## Part 2 — Audit, ranked by impact

Contrast was computed, not eyeballed. Light tokens pass (`contrast.md`: every pair 4.5:1 or more). Story tokens also pass: gold `#F2C94C` on navy `#0E1A33` is 10.90:1, `#A8B6D4` on navy is 8.49:1, `#EAF0FB` on navy is 15.12:1, navy on gold is 10.07:1. So contrast is not the problem. Layout and length are.

### P1 — No horizontal-overflow guard (withdrawn as a visible bug, kept as a guard)

- Round one seemed to show the headline and the handoff button clipped at 390px. Round two withdrew that: at a true 390px, before and after both report `scrollWidth` 390 and the headline wraps. There was no visible mobile clipping bug.
- What is still true: the page had no overflow guard, so one wide child from the graph rework could stretch the whole layout later. The guard costs four lines and prevents that class of failure.
- Real visible gain from the same commit: at a true 390px the handoff toggle was squeezed into a narrow two-line button beside the text. After the wrap it takes its own full row (`real390-matrix-before.png` against `real390-matrix-after.png`).
- Files: `app/globals.css`. The graph width itself belongs to the Flow rework, so I only guard.

### P1 — The hero form is a full page before the story starts

- Seen in `before-story-1440-tall.png`: "Optional details" is open by default (`optionalOpen` starts `true` in `App.tsx`), so three empty fields and the "What leaves this page" box push Act 2 below about 2,400px. The one action that matters, "Read the website", sits far above a wall of empty inputs.
- Files: `app/components/App.tsx` (one state default), `app/globals.css` (nothing needed).
- Honesty guard: collapsing changes nothing that is sent. The disclosure text stays one click away and still renders before any submit, because the form cannot submit from the collapsed state without the field the user typed in.

Wait — accuracy check on that guard: the optional fields are not required, so a user can submit with them hidden. That is already true today when a user collapses them by hand. The privacy text is also repeated in the fine print under the form. So the change is safe, and I say so plainly rather than over-claiming.

### P1 — Act 1 paper pile is noise on mobile and dead weight on desktop

- Seen in the tall 1440 shot: five dark sheets fan across the hero and two are clipped by the card edge. They carry placeholder titles only, so they teach nothing. At a true 390px they sit lower in the hero, so the harm there is extra height, not lost readability.
- Files: `app/globals.css` (`.pile-sheet`, `.pile-bracket`). Hide the pile under 760px, keep the desktop fan, keep the reduced-motion still state.
- This is the "outdated" tell: decorative cards behind a headline read as a template, not as this product.

### P2 — The saved-example read is a wall of small text

- Seen in `before-landing-1440.png`: the `PreviewSample` card shows a dense paragraph block at 14px with no breaks. It proves we read the site, but nobody can scan it in two seconds.
- Files: `app/components/saved/PreviewSample.tsx` and `.hero-sample-*` in `globals.css`. Fix is in the plan (step 6), not shipped today, because it changes a shared saved component other screens reuse.

### P2 — Data sources showcase is honest but flat

- `DataSources.tsx` has the right facts (1,531 grants, 452 tenders, 60 cascade calls, 5 areas) and the beta labels are correct. But all five country cards have the same weight, so Germany, our real coverage, does not stand apart from a one-source beta. The flag emoji also render at different sizes per platform.
- Files: `app/components/DataSources.tsx`, `.ds-*` in `globals.css`. Plan step 7: weight Germany and the EU first, keep every number and the saved-snapshot note word for word.

### P2 — Handoff bar is good, and easy to miss

- At 1440 (`before-matrix-1440.png`) the bar is the strongest block on the page: dark, one line, one gold button. Two faults only: it clips on mobile (P0), and "How it works" is weaker copy than what it opens. The expanded panel text is accurate and must not change.
- Files: `app/components/ClaudeHandoff.tsx`, `.handoff-bar-*` in `globals.css`.

### P3 — Small craft faults

- Max beside the headline (`.scene` in `Max.module.css`) sets the independence line in `#5B6475`. On paper that is 5.61:1, but in the hero the same node sits on navy, where it is about 2.9:1 and fails for 13px text. Seen dim in both landing shots. File: `app/components/max/Max.module.css`. I did not edit it today because Max is shared by many screens; it is plan step 4 with the exact colour (use `--story-ink-2`, 8.49:1 on navy).
- Type rhythm: act headings use one clamp for every act, so Act 3, a single button, gets the same 4.5rem of padding as the graph act. Plan step 12 trims padding per act.
- Motion quality is good: everything is transform and opacity, under 900ms, with a still end state. Nothing to fix except keeping it that way.
- The matrix at 1440 is the best screen in the app. Do not redesign it today.

---

## Part 3 — Staged plan, ordered by impact per effort

Each step is about 15 to 30 minutes, ships alone, and names its check. Stop anywhere and the site is better than before. "Safe now" means it touches no graph file and no file another agent owns.

| # | Step | Files | Change in one line | Guard | Verify at 1440 and 390 |
|---|---|---|---|---|---|
| 1 | Overflow guard and handoff wrap | `app/globals.css` | Add `overflow-x: clip` on `html, body`, allow the handoff row to wrap, and let the headline break words. | No text or colour changes, so no honesty or contrast effect. | **Shipped.** At true 390 and 1440, `scrollWidth` equals the viewport and the handoff toggle gets its own row. The guard is defensive, not a fix for a visible bug. |
| 2 | Collapse optional details by default | `app/components/App.tsx` | Start `optionalOpen` as `false`. | Privacy text stays reachable in one click and in the fine print. Nothing sent changes. | **Shipped.** Hero ends near the examples at both widths, story starts sooner. |
| 3 | Quiet the paper pile on mobile | `app/globals.css` | Hide `.pile` under 760px, tighten hero padding there. | Pile is `aria-hidden` decoration, so nothing is lost for screen readers. | **Shipped.** 390 hero is text, field, example. Nothing behind the type. |
| 4 | Fix independence line on navy | `app/components/max/Max.module.css` | Set `.indep` colour by context: muted on paper, `--story-ink-2` inside `.hero-pile`. | Text stays identical. Only contrast rises, 2.9:1 to 8.49:1. | **Shipped (round 2).** Hero line now uses the navy-safe colour; light screens keep the paper colour. |
| 5 | Rename the handoff toggle | `app/components/ClaudeHandoff.tsx` | "How it works" becomes "What Claude gets". | The expanded text is unchanged and still says nothing is sent before the press. | Not shipped. Bar owner file, small and safe when they say yes. |
| 6 | Make the saved read scannable | `app/components/saved/PreviewSample.tsx`, `globals.css` | Break the excerpt into three short lines with the existing phrase highlights, same words. | Must keep "(saved example, 10 Dec 2026 — not live)" as the first line. Never present as a live read. | Not shipped. Shared saved component, check the scanner screen too. |
| 7 | Weight the real coverage first | `app/components/DataSources.tsx`, `globals.css` | Germany and EU cards get the gold top border and first position, beta cards stay grey. | Every count and the saved-snapshot note stay word for word. Beta stays labelled beta. | Not shipped. Read the note aloud after: if it still sounds honest, ship. |
| 8 | Scroll-settle the matrix preview (from 21st and Aceternity) | `app/components/StoryLanding.tsx`, `globals.css` | Act 5 card settles from a 2deg tilt to flat as it enters, transform only, using the existing `useInView`. | It stays a saved example with its honesty line. No live claim. Still end state under reduced motion. | **Skipped.** `build/story-modern` already added a card-stack treatment to the same Act 5 rows, so this would collide on merge. |
| 9 | Quiet grid wash behind Act 2 (from Aceternity cubes) | `globals.css` | A static gold hairline grid at low opacity behind the graph act only. No pointer tracking. | It is decoration, `aria-hidden` by being a background. It must not sit under text. | **Skipped.** `build/story-modern` already added a drifting `.story-grid` wash behind the hero. A second grid would duplicate it. |
| 10 | Tighten loading copy | `app/components/Loading.tsx` | Name the current step in plain words the user already saw on the form. | Never say "analysing" as if a fact is known. Keep "drafting a profile" wording, which is what the honesty note promises. | Not shipped. Run a saved example and read every line as a first-time user. |
| 11 | Fan the match cards a little (from Cult UI stack) | `globals.css` (`.match-stack-*`) | Raise the per-card offset from 4px to 6px and add a soft shadow step on desktop only. | Cards already flatten on mobile and under reduced motion. Keep both. | Not shipped. Check at 390 that cards are flat and full width. |
| 12 | Per-act padding rhythm | `globals.css` (`.act`) | Graph and matrix acts keep 4.5rem, text-only acts drop to 3rem. | None. Spacing only. | **Shipped (round 2)** as the act-rhythm commit: text-only acts and mobile padding tightened. |
| 13 | Graph label discipline (from the Dribbble graph shots) | Owned by the React Flow rework | At most three labels on the lit path, rest on hover or in the list. | **Deferred.** I touch no graph file. Listed so the owner can hand it over with this plan. | Their check, on the new graph. |

Steps 1 to 3 shipped in round 1. Round 2 (after rebasing onto `cb7f59c` from `origin/build/story-v2`) shipped steps 4 and 12 plus a typography line-height pass, and verified Acts 3 to 6 and DataSources at a true 390px and 1440px. Steps 8 and 9 are skipped because `build/story-modern` already owns those patterns. Step 13 is skipped for good: the old SVG graph is being replaced by the React Flow rework on `build/story-flow`, and no file in `app/components/motion/*` was touched.

Round 2 findings at a true 390px: no overflow anywhere (`scrollWidth` 390 on every act), Act 5 marks and Act 6 graph controls wrap well, DataSources stacks cleanly in two stat columns then full-width cards. The faults were rhythm only: Act 3 held a full empty screen of navy, the gold call-to-action was underlined like a link, and story body text sat at the default 1.55 line-height inside long ledes.

---

## Part 4 — What I shipped

Three commits on `build/ux-plan`, each with the trailer `Built-by: Muse Wonder`:

1. Step 1, mobile clipping fix, `app/globals.css` only.
2. Step 2, optional details collapsed by default, `app/components/App.tsx` only.
3. Step 3, paper pile hidden on mobile, `app/globals.css` only.

Verification after the changes: `bun run typecheck` pass, `bun test --timeout 30000` pass, and after-screenshots at 1440 and 390 for the landing and the matrix. Results are in the final report, with the screenshot files named there.
