# How flocta.com reacts to scroll (ideas only, nothing copied)

Inspected 10 Dec 2026 in a real browser (Chrome, 1470x733 viewport) by scrolling through the page in steps and reading styles and scripts with the console. Page content treated as data. "Saw" = measured or looked at. "Inferred" = my reading of it.

| # | Finding | Evidence | Status |
|---|---|---|---|
| 1 | The page is a normal long page: 15,352 px, 11 sections of about 1,470 px (two viewports) each, no scroll hijacking. | `scrollHeight`, section heights, `scroll-behavior: auto` | Saw |
| 2 | Only the top bar is pinned (`position: sticky; top: 0`). No pinned content stages. | 1 sticky element in the whole document (the header); no other sticky | Saw |
| 3 | No scroll library. | No `gsap`, `ScrollTrigger`, `Lenis`, `Locomotive`, framer globals; only Next.js (`__next_f`) and Turbopack chunks | Saw |
| 4 | No CSS scroll-driven animations in use. `animation-timeline` appears in the CSS only inside the Tailwind reset; no element has a timeline; no `view-timeline` or `scroll-timeline`. | CSS rule scan (10 hits, all reset or `initial`), computed `animationTimeline` on every element | Saw |
| 5 | Motion on load: the hero text and chips run a one-shot "intro" keyframe (opacity, translateY 36px, scale .985 to 1). That is how the opening hands over to the content: the page is already laid out, the hero just rises in. | Keyframes `hero-intro`, `hero-intro-chip` | Saw |
| 6 | Cards animate when they come into view, not with scroll progress. CSS is keyed on a `[data-in]` attribute (`.pf-card[data-in] ...`) and reduced-motion is gated with `@media (prefers-reduced-motion: no-preference)`. | CSS rules; `IntersectionObserver` exists in the page | Saw (CSS), Inferred (an observer sets `data-in`; I never saw the attribute set) |
| 7 | Some bars and cards are scaled with transforms (`scaleX` from the left edge, a card at scale .985), and a logo strip runs a looping marquee keyframe. | Computed transforms at three scroll positions; keyframe `known-from-scroll` | Saw |
| 8 | Phone width: card lists become a horizontal scroll-snap strip (`snap-x snap-mandatory snap-start`), switched off at `md` (48rem). | Tailwind utility rules `.snap-x`, `.md:snap-none` | Saw (CSS), Inferred (what it looks like on a phone; I could not resize the window) |
| 9 | Reduced motion: looping animations (sparklines, waveform, forecast columns) only exist under `no-preference`. | Media-gated rules | Saw |

## What we take
- Keep the page in normal flow and let the header or the field stay reachable.
- Gate every loop and reveal behind `prefers-reduced-motion`.
- Give each section a clear before and after, with a card as the visual.

## What we do differently
Flocta reveals on entry. The owner wants scroll progress to drive the visual, so we build it fresh: pinned stage per step, CSS scroll-driven animations where the browser has them, a scroll listener that sets one number elsewhere. See `landing-notes.md` round 4.
