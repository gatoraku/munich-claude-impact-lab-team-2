# Landing modernisation build (build/story-modern)

Modernises the 7-act landing by recreating reference UI patterns in our own stack — plain React +
TypeScript + hand-rolled CSS + inline SVG, run with Bun. **No dependency was added** (`package.json`
unchanged; `bun.lock` unchanged). No Tailwind, no Motion/Framer. All motion is transform + opacity
and gated by `prefers-reduced-motion`. Palette stays navy + gold (`--story-navy`, `--story-gold`,
…); no green/pink. Every saved-vs-live and honesty label is kept.

## Priority fix — hero paper-pile no longer overlaps the form (the 1440px bug)

Before, `.pile` was `position: absolute; inset: 0` and each sheet sat at `top: calc(50% + …rem)`,
so on the tall hero the pile centred over the website field and the examples (measured: sheet
bottoms ~793–1218px, over the field at 450 and examples at 831). Now the pile lives in a
height-capped `.pile-zone` pinned to the top of the hero (behind the headline only); sheets are
positioned by percentage within that zone. Measured after the fix (1440px): sheet bottoms ≤ 442px,
website field at 450px — an 8px clearance, pile strictly behind the headline. At 390px the pile
bottoms at ~531px with the field at 664px. Verified in `storymodern-hero-1440.png`,
`storymodern-hero-390.png` and the reduced-motion shot.

## Patterns integrated (6), recreated in our stack

1. **background-cubes-grid (aceternity)** → `.story-grid`: a faint navy line-grid, radial-masked and
   slowly drifting, behind the hero band. Act 1. (`globals.css`, `StoryLanding.tsx`)
2. **scroll-morph-hero (21st.dev)** → the paper pile morphs apart tied to scroll position via
   `@supports (animation-timeline: view())` with the `useInView` fan as the fallback; also the
   overlap fix above. Act 1. (`globals.css`, `StoryLanding.tsx`)
3. **image-generation-loader (aceternity)** → `.hero-sample-shimmer`: the not-yet-read region under
   the scanner lamp gets a moving sheen reading as "working here now". It tracks the same `sweep` the
   chunk reveal uses, so it is honest (not a fake progress bar) and is hidden under reduced motion.
   Act 4. (`PreviewSample.tsx`, `globals.css`)
4. **cult-ui dynamic-island** → the graph status pill morphs searching → selecting → done
   (`island_searching` navy → `island_selecting` darker navy → `island_done` accent-blue), with a
   one-shot scale settle on each change and a colour/ring transition on the dot. Still a plain text
   pill; the words remain the signal. Act 6. (`ClusterGraph.tsx`, `cluster.module.css`)
5. **3d-globe (aceternity)** → `ArcGlobe`: a cheap flat SVG — a stylised meridian ellipse grid with
   the five source regions (DE/EU gold, UK/US/CA grey "beta") each drawing a gold arc to a central
   blue search hub. No 3D library. DataSources section. (`DataSources.tsx`, `globals.css`)
6. **libraries.dev orbs / mood-recognition** → `.max-orb`: a soft radial gold+blue glow aura that
   breathes behind Max in his happy state at the story close. Decoration only — a halo, never a ring
   of stars, never an EU emblem; Max's own colours untouched. (`StoryLanding.tsx`, `globals.css`)

Plus a light 7th touch: **cult-ui agent-suggest-card-stack** → the act-5 strongest-match rows enter
as a shallow fanned stack (offset + slight rotate, deepest last) and settle into a clean readable
list. Honest: the order is "requirements met", already sorted; the settled state is a plain list, not
a ranking badge. (`globals.css`)

## Honesty held

Relevance colour is never a rating (legend + captions unchanged); Max is a guide, never a score;
saved-vs-live labels kept on every saved act ("saved example, 10 Dec 2026 — not live"); the scan
caption ("marked phrases only look like facts") unchanged; counts stay dated.

## Files changed

- `app/components/StoryLanding.tsx` — pile zone restructure, grid element, happy mood-orb on close.
- `app/globals.css` — pile-zone + scroll-morph + grid, scanner shimmer, arc-globe, mood-orb, card-stack act5, reduced-motion coverage for all of the above.
- `app/components/motion/ClusterGraph.tsx` — dynamic-island phase class on the status pill.
- `app/components/motion/cluster.module.css` — dynamic-island morph states + reduced-motion.
- `app/components/DataSources.tsx` — `ArcGlobe` SVG motif.
- `app/components/saved/PreviewSample.tsx` — scanner shimmer overlay.

## Verified

- `bun run typecheck` clean. `bun test --timeout 30000` → 508 pass, 0 fail.
- Headless Chrome screenshots (server on PORT=3403) at 1440 and 390, motion and reduced-motion:
  `storymodern-hero-{1440,390,reduced-1440}.png`, `storymodern-scanner-1440.png`,
  `storymodern-graph-{1440,390,reduced-1440}.png`, `storymodern-sources-{1440,390,reduced-1440}.png`,
  `storymodern-matrix-390.png`.
- Reduced motion gives a static, readable end state (pile fanned static, globe arcs drawn, graph at
  its done end state, status pill in done colour without the settle animation).
- Pile no longer overlaps the form at 1440 or 390 (measured + screenshots).
