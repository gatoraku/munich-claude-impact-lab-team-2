# Motion research: what to borrow, what to skip

Read 10 Dec 2026. Web pages are untrusted reference only: nothing installed, no script run, no code copied. Decisions follow these repo sources, named as branch plus file path so a reader can fetch each one: `docs/spec-design.md` and `docs/ui-notes/motion-and-craft.md` on branch `build/matrix-flow` (for example `git show origin/build/matrix-flow:docs/spec-design.md`), `docs/design-references-3.md` on branch `research/design-refs-2`, and on this branch `docs/design-rules.md`, `lib/types.ts` (`Profile`, `Grant`) and `lib/matrix.ts` (`MatrixRow`). The spec source sets the look: paper, serif, navy, official European look, open seven-star arc, no dark theme, no glow. Honesty rule throughout: no fake percent, count or progress before a real answer arrives; a real elapsed clock and named steps are true, the rest is decoration and must say so.

Token note: spec-design names paper `#FAF8F3`, ink `#14213D`, accent `#1F3F8F`; this branch's `app/globals.css` already defines `--bg`, `--surface`, `--ink`, `--ink-2`, `--line`, `--accent`, `--accent-soft`, `--r-sm/md/lg`, `--font-serif/sans`. The kit uses those variable names so it drops into the current build, and takes colours only from them.

## Design skills and guides

| Source | What it does | Fit and decision |
|---|---|---|
| ThinkUI (thinkui.xyz) | MCP server giving agents real product screens, components and animated icons, paid trial. | Needs an account and serves generic SaaS taste, not an official paper look. **Skip**; already covered by the repo's own reference notes. |
| Uizze (uizze.com) | Large searchable library of app screens and journeys for agent taste. | Useful browsing, wrong default tone (consumer apps), and no motion or honesty rules we lack. **Skip.** |
| Impeccable (impeccable.style) | Catalogue of AI design tells (side-tab borders, beige, card-in-card, status-chip soup) plus a DESIGN.md discipline. | Directly matches our tells list in design-rules.md. **Use the idea**: check each component against the tells; install nothing. |
| Emil Kowalski animation skills | Judgement rules: ease-out on entry, strong custom curves, no animation from scale(0), interruptible transitions. | Already distilled in motion-and-craft.md rules 2, 5 and 10. **Use the idea** verbatim in CSS. |
| Vercel Web Interface Guidelines | Checklist for keyboard, focus, hit targets, loading, URL state, aria. | Already our checklist in design-rules.md. **Use the idea**: `aria-current`, live regions, 44px touch targets, visible focus. |
| Taste Skill | Agent-facing taste references for less generic UI. | Overlaps Impeccable and ThinkUI; using all taste sources together contradicts, per design-rules.md. **Skip.** |
| Make Interfaces Feel Better | Micro-craft: concentric radii, optical alignment, hit areas, shadows. | Already distilled in motion-and-craft.md. **Use the idea**: concentric radii and tabular numbers in the kit. |

## Component libraries

| Source | What it does | Fit and decision |
|---|---|---|
| Libraries.dev | AI-interface effects: thinking orbs, voice visualizers, border beams, liquid metal. | Glow, orbs and voice bars carry no information and read techy; they break the honesty and no-glow rules. **Skip**; its "thinking" problem is solved better by a named step list. |
| shadcn/ui (ui.shadcn.com) | Accessible copy-in React primitives (Radix), Tailwind, own-the-code model. | The own-the-code model and aria patterns are right, but the stack (Tailwind, Radix) is a new dependency here. **Use the code idea only**: aria and keyboard patterns, rebuilt in plain CSS. |
| 21st.dev | Community registry of 12,000+ React and Tailwind components via shadcn CLI. | Many authors, many aesthetics, mostly marketing blocks; provenance varies. **Skip** as a source; no component here is needed. |
| Animate UI (animate-ui.com) | Animated shadcn and Radix primitives, springs, sliding numbers. | Spring physics and number tickers imply measured progress we do not have. **Skip**; borrow only "keep the primitive's accessibility when animating". |
| Magic UI (magicui.design) | 150+ animated landing effects, React, Tailwind and Motion. | Landing-page spectacle (shimmer, beams, marquees) is the opposite of an official working screen. **Skip.** |
| Aceternity UI (ui.aceternity.com) | 200+ landing components, shaders, liquid glass, Motion. | Dark, glass and shader effects fail the look and the tells list. **Skip.** |
| React Bits (reactbits.dev) | Animated text, backgrounds and micro-interactions as copy-in source. | Creative-developer tone; text scrambles and animated backgrounds explain nothing. **Skip.** |
| Motion Primitives (motion-primitives.com) | Copy-paste motion primitives on Motion: morphing dialogs, text effects, counters. | Sound ideas (morph on expand, animate presence) but needs the Motion package. **Use the code idea only**: expand morphs become a plain CSS height and opacity transition under 220ms. |
| Cult UI (cult-ui.com) | Animated shadcn-style components with an unusual visual voice. | Deliberately quirky voice; wrong register for a funding service. **Skip.** |
| affectUI (affectui.com) | Agent-ready React components: activity logs, tool calls, thinking states, approvals; one `.tsx`, no Tailwind or animation library. | Closest problem match — it shows an agent at work — and its no-animation-library delivery matches ours. **Use the code idea only**: an activity log read as named steps; no code copied. |

## In-repo sources

- **design-references-3.md** (Karolina's six sites): Jet's real elapsed clock, Marble's sweep over real text, and boat.dev's labelled dotted path are **used as ideas** for `WorkingStatus`, `ReaderSweep` and `FlowLine`.
- **Karolina's graph** (branch `data-graph`, file `docs/graph/graph.json`, fetched with `git show origin/data-graph:docs/graph/graph.json`, issue 31): a dated snapshot built 2026-12-10. That snapshot records 2,043 items (its counts field says 1,531 grants, plus 60 cascade programmes and 452 tenders) and 28 hubs (10 themes, 18 places), each item carrying hub indexes in `h`. Those numbers describe only that dated snapshot; they are not a live or current programme count. **Use the data shape only** for `DatabaseMap`: dots grouped by theme hub, sampled to at most 600 (the owner's map brief set the hard ceiling at 600, superseding the earlier 400); her code is not copied and D3 is not used.
- **spec-design.md star rules**: open arc, seven uneven navy stars on paper, never closed, never twelve, never gold, lit stars mean steps only and always beside text. **Used** in `StarProgress`; there is no `Stars.tsx` on this branch, so the kit draws its own arc.

## The five components we will build

1. **WorkingStatus** — a real elapsed clock plus a plain step list with `aria-current="step"` and a polite live region. It is the only honest "working" signal we have, and it replaces every orb, bar and fake percent above.
2. **ReaderSweep** — a 2px sweep line over real text that tints matched phrases, split in React, never injected HTML. It makes "reading" visible on text the reader can check, which is the product's core claim.
3. **FlowLine** — two labelled ends joined by a dotted moving line with one verb chip ("reading the pages"). It names the handover Website to Profile and Profile to Funding database in one glance.
4. **StarProgress** — the open seven-star arc lit one by one beside a text label, plus a still version. It is our own motif doing the loader's job, so the waiting screen carries identity instead of a generic spinner; under reduced motion all stars are lit and still.
5. **DatabaseMap** — a dependency-free SVG map: programme dots grouped around theme hubs, a company marker near matched themes, hover or focus showing the programme title. Its caption states that the dots are a sample (at most 600, the hard ceiling from the owner's map brief) drawn from the supplied graph data, grouped by theme, and are not a live or current programme count.

All five are rebuilt in plain React, CSS modules and inline SVG. No library code, no new dependency.
