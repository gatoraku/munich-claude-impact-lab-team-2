# Landing story proposal: the 7-act scroll for GrantMax

Written proposal only. No code was changed. Author: storytelling + UX research pass, 10 Dec 2026.
Source of truth read first: `README.md`, `CLAUDE.md`, `app/components/App.tsx`,
`app/components/Landing.tsx`, `app/components/Intro.tsx`, `app/components/ClaudeHandoff.tsx`,
`app/components/motion/ClusterGraph.tsx`, `docs/ui-notes/motion-research.md`,
`docs/ui-notes/max-design.md`, `app/globals.css`, `app/components/max/brand.ts`.

External UI libraries were viewed as untrusted reference for patterns only. Nothing is proposed as a
new dependency. This is consistent with `CLAUDE.md` ("build fresh", "simplest thing that demos live")
and `docs/ui-notes/motion-research.md`, which already decided to skip all of these libraries as
dependencies and borrow ideas only, rebuilt in plain CSS + SVG.

---

## 0. What already exists (so we extend, not rebuild)

The 7-act story is mostly already built as separate pieces; today's landing just doesn't string them
into one scroll. Key fact for the plan: **most acts are existing components**.

| Act in the brief | Already in the repo | Where |
|---|---|---|
| 1. Stack of papers that pulls apart | `Intro` — 19 CSS "papers" fill the screen, slide off left/right | `app/components/Intro.tsx`, `.gi*` in `globals.css` |
| 2. Max flies the database (Obsidian graph) | `ClusterGraph` with `mode="searching"` — Max runs hub to hub over SVG nodes+edges | `app/components/motion/ClusterGraph.tsx`, `DatabaseMap.tsx` |
| 3. "Give us your website" field | `LandingHero` + the address form | `Landing.tsx`, `App.tsx` (`.hero-field`) |
| 4. The read (scanner) | `Scanner` + `ReaderSweep`, lamp sweep over the real screenshot/text | `app/components/motion/Scanner.tsx`, `ReaderSweep.tsx`, `PreviewSample` |
| 5. Questions + recommendations | review step (four questions) + `Matrix` | `App.tsx` review screen, `Matrix.tsx` |
| 6. Max pre-filters, lighting the few that matter | `ClusterGraph` `mode="result"` — `grow` edges to matched nodes, `litId`, dim the rest | `ClusterGraph.tsx` (`styles.grow`, `styles.dim`, `styles.matched`) |
| 7. Top bar "take Max to Claude" | `ClaudeHandoff` (section, not pinned) | `app/components/ClaudeHandoff.tsx` |

So the real work is **sequencing + copy + a scroll driver**, not inventing animations. The honesty
rules, the reduced-motion handling and Max's EU-safe colour rules are already enforced in those files
and must carry over unchanged.

One current-state caveat: today's `LandingHero` headline is "Find your website. Find the best grants."
and the subhead leads with grant search. The brief asks to lead with the differentiated promise
(partners you can bid with, two-sided). That is the main copy change below.

---

## A. The narrative

### The single belief a first-time visitor must leave with

> **"There are public contracts and grants I could win — and if one requirement is missing, this
> shows me a company I could bid with to win it anyway."**

Not "a search engine for grants". The thing no incumbent finder does is name the **partner** that
closes your gap, and serve **both sides** (companies and public offices). That is the promise the
hero must make in the first screen.

### Hero headline + subhead — 3 options

**Option 1 (recommended) — lead with the partner promise:**
- Headline: **Win public contracts you can't win alone.**
- Subhead: *Enter your website. We find the tenders and grants that fit, show the one requirement
  you're missing, and name a company you could bid with to close it.*

Why recommended: it is the brief's own line, it states the differentiator in six words, and "can't
win alone" sets up the two-sided marketplace and the partner reveal that no competitor has. The
subhead carries the full loop (read → fit → missing requirement → partner) in one sentence and keeps
the address field as the obvious next move.

**Option 2 — lead with the "one missing reference" pain (from the README):**
- Headline: **One missing reference shouldn't cost you the contract.**
- Subhead: *Give us your website. We check 1,531 grants and 1,786 tenders against your profile, show
  exactly what's missing, and find the company that fills the gap.*

Why it's strong: it dramatises the real problem the README leads with ("one missing reference is
enough to drop out, and nobody tells you who could fill the gap"). Risk: it opens on a negative and
buries the two-sided idea.

**Option 3 — lead with the two-sided marketplace directly:**
- Headline: **The place companies and public offices actually meet.**
- Subhead: *Companies see which public tenders and grants fit, and who they could bid with. Public
  offices see which companies fit before they publish.*

Why it's strong: it is closest to the README's own one-line pitch and the `TAGLINE` constant
("Where companies and public offices meet."). Risk: it's abstract for a first-time company visitor
who wants to know "what's in it for me, now" — weaker call to the address field.

Keep whichever is chosen to one `<h1>` on the page (the repo already enforces a single h1; see
`landing-notes.md` "One h1 on the page").

### Section-by-section copy beats for the 7-act scroll

Each act gets: a small caps label (matches the flocta-study pattern already in `landing-story.md`),
one short heading, one or two sentences, and the existing visual. Copy is tight; the address field
stays the primary action and is repeated at act 3 and in the pinned top bar.

**Act 1 — The pile (existing `Intro`)**
- No heading needed; it is motion, not copy. Optional one-line caption fading in as it clears:
  *"Laws, funding programmes, tender PDFs, bank exports. Thousands of them. Nobody reads them all."*
- Belief seeded: the problem is real and large. (Papers carry placeholder titles only, no logos —
  already true in `Intro.tsx`.)

**Act 2 — Max knows the database (existing `ClusterGraph mode="searching"`)**
- Label: HOW IT WORKS · Heading: **Meet Max. He already read them.**
- Body: *Every programme and tender, mapped by theme and place. Max moves through it so you don't
  have to.*
- Honesty note required under the graph (it already exists as a caption): dots are a **sample**
  grouped by theme, **not a live or current programme count** (wording already in
  `motion-research.md` / `DatabaseMap` caption). Keep it.

**Act 3 — Your turn (existing hero field)**
- Label: TRY IT · Heading: **Give us your website. Try it yourself.**
- Body: *We read your public pages as plain text. Public websites only — no login, no confidential
  details.*
- The address field + "Read the website" button live here. The saved-example chips and the
  "Saved result" links stay (they are the keyless demo path).

**Act 4 — The read (existing `Scanner` / `ReaderSweep`)**
- Label: STEP 1 · Heading: **We read it, out loud.**
- Body: *The lamp shows where we read. Marked phrases only look like facts — the profile is filled
  by the model after reading, and you correct it next.*
- This caption already exists in `preview-notes.md`; keep it verbatim. It is the honesty anchor of
  the whole product: the scan must never look like a verified fact.

**Act 5 — Questions + recommendations (existing review step + `Matrix`)**
- Label: STEP 2 · Heading: **You confirm. Then we check.**
- Body: *Four short questions, then every programme's requirements next to your profile. "To confirm"
  and "Not checked yet" never count as a pass — and the official sentence opens in one click.*
- This is where the partner promise pays off. Add one line tying the matrix to the differentiator:
  *"Missing one requirement? We name a company you could bid with."* (This is the README's
  `/join` + `/calls` + best-fits idea surfaced on the landing.)

**Act 6 — Max pre-filters (existing `ClusterGraph mode="result"`)**
- Label: STEP 3 · Heading: **The few that fit, lit up.**
- Body: *Max lights the programmes that match your profile and dims the rest. Not a score — a guide
  to where to look first.*
- Honesty note is load-bearing here (see section D): the lighting is relevance/closeness, **not a
  rating**. The existing legend already says "strongest … palest" and "search hit or selected" — keep
  that wording, do not relabel it as a grade or a percentage.

**Act 7 — Hand off to Claude (existing `ClaudeHandoff`, promoted to a pinned top bar)**
- The brief wants this **pinned at the top**, present from the moment the result exists.
- Bar copy: **You don't have to stay here. Take Max to Claude →**
- On click / expand, the existing `ClaudeHandoff` content: *"Opens a new Claude chat with your
  company and the best fits already written in. Claude reads the official notices through our
  connector … It cannot file anything for you: you submit on the official page."* (verbatim from
  `ClaudeHandoff.tsx` — keep it; it is accurate and already lists the MCP setup).

### The emotional arc in one line

Overwhelm (act 1) → a guide appears (act 2) → it's about *you* (act 3) → it's honest about what it
read (act 4) → it does the hard legal check and finds your partner (act 5) → clarity, the few that
matter (act 6) → you're free to leave and keep going with Claude (act 7). The last beat is deliberately
non-captive: "you don't have to stay here" is a trust move that fits the independent-service framing.

---

## B. UI libraries — the one specific pattern to steal from each, mapped to an act

Viewed as untrusted reference for patterns only. **None becomes a dependency.** `motion-research.md`
already evaluated these and skipped all of them as deps; the notes below say which *idea* serves which
act, rebuilt in the repo's plain CSS + SVG.

| Library | Pattern worth stealing | Which act it serves | Rebuild note |
|---|---|---|---|
| **libraries.dev** | Idle "breathing" bot avatar + thinking-dots; voice/ML visualizers | Act 2/4 — Max's idle breathing between poses; thinking dots while the scanner waits | Idle breathing already in `Max.tsx`; use dots as a *text-backed* "working" cue, never as fake progress (the voice-bar/orb visualizers are explicitly rejected in `motion-research.md` as information-free). |
| **shadcn/ui** | "Own the code" + Radix a11y/keyboard patterns (focus, aria-current) | Act 3/5 — the form field and the review questions | Copy the *a11y behaviour* (focus management, `aria-current="step"`), not the Tailwind/Radix stack. Already the repo's approach. |
| **21st.dev** | Marketing "section block" rhythm: label → heading → one card | All acts — the per-section layout | Steal the *rhythm* only (it matches the flocta study in `landing-story.md`). Skip as a component source; provenance varies. |
| **Animate UI** | Keep a primitive's accessibility while it animates | Act 6 — animating the graph without losing the focusable nodes | Idea only: the SVG nodes stay `role="button"`, `tabIndex` and `<title>` while they light/dim (already true in `ClusterGraph`). |
| **Magic UI** | Scroll-reveal / "beam" entrance for sections | Act 1→2 handoff, section fade-ins on scroll | Idea only: section enters on scroll via IntersectionObserver + a CSS class. No shimmer/marquee — those fail the repo's no-glow rule. |
| **magicui.design** | "Animated list" that reveals items one by one | Act 5 — matrix rows / recommendations entering in sequence | Idea only: stagger with CSS `--i` delays (the `Intro` already uses this exact `--i` technique). |
| **Aceternity UI** | Hero scroll-reveal (content transforms as you scroll into it) | Act 1 — the paper pile "pulls apart / fans away" as you scroll | Steal the *concept* of tying reveal to scroll position; implement as a scroll-progress class, not Aceternity's Motion/shader stack (rejected for dark/glass look). |
| **React Bits** (reactbits.dev) | Animated SVG/particle backgrounds | Act 1/2 — the paper-pile and the drifting graph backdrop | Idea only: the repo already draws papers (`Intro`) and nodes (`ClusterGraph`) in plain SVG/CSS. Skip text-scramble/particle packs — "explain nothing" per the notes. |
| **Motion Primitives** | Morph-on-expand (height+opacity) and "animate presence" on mount/unmount | Act 7 — the pinned bar expanding into the full handoff panel | Idea only: a plain CSS height+opacity transition under ~220ms (exactly what `motion-research.md` prescribes). No Motion package. |
| **Cult UI** | Playful, characterful micro-interactions | Act 2/6 — Max's wave/hop personality beats | Idea only, dialled *down*: the funding-service register is calm. Max already has idle/run/read/happy poses. |
| **affectUI** (affectui.com) | Agent "activity log / thinking state / tool-call" screens, delivered as one `.tsx` with **no Tailwind, no animation lib** | Act 4/5 — the scanner's "what we read" and the handoff's "Claude reads the notices" framing | Closest match to our problem and our delivery model. Steal the *activity-log-as-named-steps* idea (already the `WorkingStatus` component). No code copied. |

Concrete "steal list" by act, one line each:
- **Act 1 (pile):** Aceternity scroll-reveal concept + React Bits CSS-background idea → extend the
  existing `Intro` so the pile *pulls apart on scroll* instead of auto-playing once.
- **Act 2 (graph fly):** libraries.dev idle-breathing avatar + Cult UI characterful motion → Max's
  run/idle over the existing `ClusterGraph`.
- **Act 3 (field):** shadcn a11y patterns → the hero form (already in place).
- **Act 4 (scan):** affectUI activity-log + libraries.dev thinking-dots (text-backed) → the existing
  `Scanner`/`ReaderSweep`/`WorkingStatus`.
- **Act 5 (questions + recs):** magicui animated-list stagger → matrix rows entering in sequence.
- **Act 6 (pre-filter):** Animate UI "keep a11y while animating" → the `ClusterGraph` result mode.
- **Act 7 (handoff bar):** Motion Primitives morph-on-expand → the pinned bar → full `ClaudeHandoff`.

---

## C. How to build it in the current stack (and what to avoid)

### The stack reality (verified in the repo)
- Hand-rolled CSS + inline SVG. **No Tailwind, no component library, no Motion/Framer.**
- All motion today is **time-driven**: CSS `@keyframes` (12 in `globals.css`) + JS `setInterval`
  (e.g. the graph tour `step` in `ClusterGraph.tsx`). **There is no scroll-driven animation anywhere**
  (grep for `IntersectionObserver` / `animation-timeline` / scroll listeners returns nothing).
- `prefers-reduced-motion: reduce` is already honoured in five places in `globals.css` and in every
  motion component; the Max rig holds a still pose under reduced motion.

So the only genuinely new primitive the 7-act scroll needs is a **scroll driver**. Recommended, in
order of preference:

1. **IntersectionObserver per act (primary, do this).** Each act is a `<section>`; when it enters the
   viewport, add an `in-view` class that triggers the existing CSS transition (fade/translate/stagger
   via `--i`). This is a ~30-line hook, zero dependency, degrades cleanly, and matches how `Intro`
   already uses CSS `--i` delays. It gives a reliable "reveal as you scroll" for all seven acts.

2. **CSS scroll-driven animations (`animation-timeline: view()`) as a progressive enhancement** for
   the act-1 "papers fan apart as you scroll" effect, where you want the motion *tied to scroll
   position* rather than just triggered once. Wrap it in `@supports (animation-timeline: view())` so
   browsers without it fall back to the IntersectionObserver reveal. Do **not** rely on it alone:
   Safari support is partial, and the demo laptop/browser is unknown on hackathon day.

3. **A single `scroll` listener with `requestAnimationFrame` throttling** only if a continuous
   scroll-progress value is needed (e.g. scrubbing Max along the graph by scroll position). Keep it
   behind the same reduced-motion guard. This is the "scroll-listener fallback" the brief names; treat
   it as the fallback, not the default, because it's the most code and the easiest to make janky.

For every act, keep the repo rule: **transform + opacity only**, one-shots under ~900ms, loops
allowed for ambient motion, and a still end-state under `prefers-reduced-motion`
(`motion-and-craft.md` rules, already applied).

### Why NOT to add Tailwind / shadcn mid-hackathon (flag this explicitly)

Adding Tailwind or shadcn now is **high-risk and against the rules**, for concrete reasons:
- **`CLAUDE.md` forbids it in spirit:** "prefer the simplest thing that demos live; no
  over-engineering" and "build fresh; do not copy in code from other repos." shadcn is copy-in code;
  Tailwind is a new build dependency and a new styling paradigm.
- **Cost vs. clock:** the deliverable is due 16:45 with a 2-minute live demo. Introducing Tailwind
  means a PostCSS/config step, a restyle of every existing hand-rolled component (`globals.css` is
  ~665+ lines of bespoke CSS with design tokens `--bg/--ink/--accent/...`), and a real chance of a
  broken build at the worst time. shadcn additionally pulls Radix.
- **It buys nothing the story needs.** The 7-act scroll needs a scroll driver and sequencing, not a
  component kit. All seven visuals already exist in plain CSS/SVG.

**What to do instead:** build the ~30-line `useInView` IntersectionObserver hook, add `in-view`
transition classes to the existing section CSS, promote `ClaudeHandoff` into a pinned top bar with a
CSS height+opacity morph, and re-sequence the existing components into one scrolling page. That is the
whole build.

### Is any one small dependency justified? (argue it in 2 lines)

**No.** A motion library (Motion/Framer) would make the morphs and scroll-scrub slightly nicer, but
it's a new runtime dep against the "fresh/simple/demos-live" rule, and `motion-research.md` already
rejected it; every effect here is reachable with CSS transitions + IntersectionObserver, so the
risk/reward is clearly negative with a 16:45 deadline.

---

## D. Honesty constraints (must hold in every act)

These are not optional polish; they are the product's credibility and are already enforced in the
code the acts reuse. The scroll must not weaken them.

1. **Colour / relevance is never a rating.** The graph lighting in acts 2 and 6 shows keyword
   closeness and "in your result" — a *guide to where to look first*, not a grade or a percentage.
   Keep the existing legend wording ("strongest … palest", "search hit or selected") and never add a
   score, a percent, or a 1–5 star-style read. Max must never be shaped or placed like a rating star
   (explicit rule in `max-design.md`).

2. **Max is a guide, not a score.** He is decoration: `aria-hidden`, never the only signal — text
   always says what is happening (the `WorkingStatus` step list is the real signal). Colour rules from
   `max-design.md` carry over: blue body, yellow only on cheeks/lantern/beam, never the EU ring or
   twelve stars, never on a blue field, never next to "European Union" as a logo.

3. **Saved demo vs. live must stay distinguishable — at all times.** The landing's looping scanner
   sample is already labelled *"Example: how a site is read (saved example, 10 Dec 2026 — not live)"*,
   and the `LandingStory` visuals carry *"Examples from a saved run, 10 Dec 2026."* Keep a visible
   "saved / not live" label on every act that shows pre-canned data (acts 1, 2, 4, 5, 6 on the landing
   all use saved kiutra data). When the user runs their own site, the live scanner shows the real
   screenshot; the saved sample must not be mistakable for that.

4. **The scan is not a fact.** Act 4's caption stays verbatim: marked phrases *only look like facts*;
   the profile is filled by the model after reading, and the user corrects it. "To confirm" and
   "Not checked yet" never count as a pass (act 5). This is the single most important honesty line in
   the product.

5. **Counts are dated, not live.** Any programme/tender counts shown in copy ("1,531 grants",
   "1,786 tenders") must keep the "Data as of 10 Dec 2026" qualifier already in the sources block and
   the graph caption. The graph's dot count is a *sample*, not a live total.

---

## Summary recommendation

- Ship the recommended hero: **"Win public contracts you can't win alone."** + the partner-promise
  subhead. Lead with the differentiator, not grant search.
- Treat the 7 acts as **re-sequencing existing components** (`Intro`, `ClusterGraph`, hero form,
  `Scanner`, review+`Matrix`, `ClusterGraph` result mode, `ClaudeHandoff` as a pinned bar), not new
  builds.
- Add one new primitive: a **~30-line IntersectionObserver `useInView` hook** driving CSS
  `in-view` transitions; optionally enhance act 1 with `@supports (animation-timeline: view())`;
  keep a throttled scroll listener only as the fallback.
- **Do not add Tailwind, shadcn, or a motion library.** It's against `CLAUDE.md`, risks the build
  before a 16:45 deadline, and buys nothing the story needs.
- Hold all five honesty constraints; they already live in the components and must not regress.

---

Ran and saw: `README.md`, `CLAUDE.md`, `app/components/App.tsx`, `app/components/Landing.tsx`,
`app/components/Intro.tsx`, `app/components/ClaudeHandoff.tsx`,
`app/components/motion/ClusterGraph.tsx`, `app/components/max/brand.ts`,
`docs/ui-notes/motion-research.md`, `docs/ui-notes/max-design.md`, `docs/ui-notes/landing-story.md`,
`docs/ui-notes/landing-notes.md`, `docs/ui-notes/preview-notes.md`; grep confirming no existing
scroll-driven animation / IntersectionObserver and 12 `@keyframes` + 5 `prefers-reduced-motion`
blocks in `app/globals.css`.

Inferred: the mapping of each brief act to an existing component; that the only genuinely new build is
a scroll driver + re-sequencing; the per-library "steal this pattern" calls (extrapolated from the
repo's own prior evaluation in `motion-research.md`, not from re-fetching each library this session);
the browser/laptop used on demo day is unknown, which is why scroll-driven CSS is proposed only as a
`@supports`-gated enhancement.

Not verified: the live rendered landing in a browser (no dev server run; proposal is written, no code
changed); exact current `globals.css` class names for every act's transition hooks (I read the file's
structure and motion rules, not every selector); the external library sites were not re-fetched this
session — the pattern notes rely on the repo's existing `motion-research.md` evaluation, which should
be treated as the dated source.
