# Database view proposal — the cluster as the real 2,043-node database

A design definition for rebuilding `app/components/motion/ClusterGraph.tsx` so the analysis
stage reads as the whole funding database (like Graphify-Labs/graphify, but automatic and
narrated), with Max flying through to apply a visible pre-filter. **This is a spec, not code.**

Source of truth read first: `ClusterGraph.tsx`, `analysisData.ts`, `Analysis.tsx`,
`Matrix.tsx` (filter definitions), `public/data/graph.json`, `cluster.module.css`,
`app/globals.css` (tokens), `docs/ui-notes/analysis-notes.md`. The doc named in the brief,
`docs/ui-notes/analysis-design-kiro.md`, does **not** exist in this tree; the honesty rules
below are reconstructed from `analysis-notes.md` and the live captions in `Analysis.tsx`.

---

## 0. Data facts this design is built on (measured, not eyeballed)

Measured with Python over `public/data/graph.json` on branch `release/everything`:

| Fact | Value |
|---|---|
| Items (programme nodes) | **2,043** (2,041 distinct ids) |
| By type `k` | 1,531 grants `g`, 452 tenders `t`, 60 cascade calls `c` |
| Hubs | 28 total: **10 theme**, 18 place |
| Companies | 3 (`AWARE7 GmbH`, `Hallo Welt! GmbH`, `DataKustik GmbH`) |
| Items with **2+ hubs of any kind** | **1,776** |
| Items with **2+ THEME hubs** | **657** |
| Theme-degree distribution | 0→274, 1→1,112, 2→529, 3→103, 4→18, 5→4, 7→3 |
| Distinct theme↔theme pair edges | **35** |

**Important correction to the brief.** The brief says "1,776 items link to 2+ themes (real
cross-theme connections)." That is not what the data says. 1,776 items link to 2+ *hubs of any
kind*, but most of that count is theme→place links (a programme in one theme, offered in one
place). This graph **excludes place hubs** (`themeHubsOf` filters to `kind === "theme"`). The
real cross-*theme* population is **657 items**, and they collapse to **35 distinct theme-pair
edges**. The edge plan below is sized to 657/35, not 1,776. Drawing 1,776 theme-to-theme edges
would be drawing links that do not exist.

Top theme pairs (edge weight = items shared), the backbone of the sub-web:

1. Founding ↔ Investment & equipment — 167
2. Energy & environment ↔ Investment & equipment — 138
3. Digital & IT ↔ Investment & equipment — 85
4. Research & innovation ↔ Investment & equipment — 74
5. Digital & IT ↔ Research & innovation — 68
6. Research & innovation ↔ Founding — 55
7. Digital & IT ↔ Consulting & services — 47
8. Research & innovation ↔ Energy & environment — 46
9. Digital & IT ↔ Energy & environment — 34
10. Consulting & services ↔ Investment & equipment — 34

---

## 1. Density plan — make 2,043 legible without drawing a hairball

### The problem with the current build
`buildNodes` in `Analysis.tsx` caps at `NODE_CAP = 850`, and `sampleMemberships` in
`analysisData.ts` caps at 600. Either way ~600–850 of 2,043 draw and the rest **vanish**. There
is nothing on screen that says "there are 1,200 more." The viewer has no sense of scale, which
is the opposite of "reads as the real database."

### Two draw layers: a crisp near-field + a faint far-field
Draw **every** item, but in two tiers so the near-field stays readable and the far-field
communicates "much more" as texture rather than as individual clickable dots.

- **Near-field (interactive):** the sampled, differentiated, clickable nodes. Shape + color
  encoded (§3), labelled/selectable, part of the Max tour.
- **Far-field (ghost):** every remaining item drawn as a 1 px, very low-opacity dot at its
  layout position, `pointer-events: none`, `aria-hidden`. This is the "ghost of the full
  database" the brief asks for. It is never sampled away, so the stage always shows 2,043 marks;
  the caption can say "all 2,043, 900 of them in focus" truthfully.

A 1 px dot at opacity ~0.10 on `--panel` white costs almost nothing to paint (SVG `<circle>` or,
for the bold option, a single pre-rendered `<canvas>` layer behind the SVG) and gives the
unmistakable "there is a lot more here" read.

### The two options

| | **MODERATE (recommended for the live demo)** | **BOLD** |
|---|---|---|
| Near-field interactive dots | **~900** | **~1,500** |
| Far-field ghost dots | remaining ~1,143 | remaining ~543 |
| Total marks on stage | 2,043 | 2,043 |
| Edges drawn (§2) | 35 backbone + ~120 tour/matched | same |
| Demo-safe on any laptop | yes | yes if far-field is one canvas layer; risky as 1,500 SVG nodes + edges on an old integrated GPU |

**Recommendation: MODERATE (~900 near-field, rest as far-field) for the 2-min live demo.** It
keeps the SVG node count close to today's 850 (a known-good number per `analysis-notes.md`), adds
only ~35 backbone edges, and still shows all 2,043 via the ghost layer. The BOLD 1,500 option is
the right default once the far-field is a canvas layer and the fade/tour has been profiled; do
not debut it live without a frame-rate check on the demo machine.

### Sampling rule for the near-field (keep, with one fix)
Keep the existing round-robin-per-hub sampler so no theme is silently emptied, and keep matched
ids forced in first. **Fix:** also force in every item that carries one of the 35 backbone
theme-pairs, so the cross-theme edges always have both endpoints present. Without this a backbone
edge can point at a hub centroid whose member dot was sampled away.

---

## 2. Edge plan — draw the real cross-theme links, readably

Three edge classes, drawn back-to-front so the signal sits on top of the structure:

1. **Backbone (cross-theme), the new signal.** Draw **one aggregated edge per theme-pair**,
   hub-centroid to hub-centroid, for the **35 distinct pairs** — not one line per shared item.
   35 curved edges is legible; 657 item-level lines is a hairball. Stroke width maps to pair
   weight (167 at top → ~2.4 px; 1 → ~0.4 px) on a sqrt scale so the heavy pairs read without the
   light ones disappearing. Color `--accent` (#1F3F8F) at opacity 0.14 at rest. Use a gentle
   quadratic curve (control point pulled toward graph center) so parallel pairs separate instead
   of overlapping. **Honesty:** an aggregated edge means "N programmes sit in both themes," which
   is exactly true; its tooltip/`<title>` states the count and names the two themes.
2. **Hub spokes (structure).** The existing dot→own-hub lines. Keep, but drop them to opacity
   ~0.05 (today 0.07) so the backbone reads above them. These are layout scaffolding, not data
   claims; they stay `aria-hidden`.
3. **Tour / matched edges (narration).** The company-node→matched-programme lines that grow as
   Max flies (§4). `--accent`, grow animation, ≤ ~120 of them (one per matched row, typically
   6–10 in a real result). These are the only animated edges.

**Readability guards:** never draw item-level cross-theme lines; cap total *drawn* edges at
backbone(35) + spokes(near-field count) + tour(matched). Spokes are the only edge type scaling
with node count, and at 0.05 opacity they are a wash, not clutter. At 390 px, drop backbone edges
below weight 20 (keeps ~10 heaviest pairs) so the small canvas does not fill with hairlines.

---

## 3. Encoding — shape = type, color = theme-at-rest → blue-heat-when-selected

### Shape per type (from the `k` field — new; today all dots are circles)

| Type (`k`) | Count | Shape | Rationale |
|---|---|---|---|
| Grant `g` | 1,531 | **circle** (r 3.4 rest) | the default, most common |
| Tender `t` | 452 | **square / rounded square** (side ~5.5) | hard edges read as a procurement/contract |
| Cascade call `c` | 60 | **triangle** (upward, ~6 across) | rarest, most distinct silhouette |

Shapes must stay distinguishable at r≈3.4 and at 390 px: use solid fills, minimum ~5 px bounding
box, and keep triangles upward (not rotated) so they are not mistaken for squares. Shape is in
the legend with the word, and is also carried in each node's `aria-label` (e.g. "Tender: …") so
it is not color/shape-only information.

### Color — two honest axes, graded by state

Color encodes **two things at once**, and the legend must state **both**:

- **At rest (not in the result):** hue = **theme family** (which theme hub the node sits at).
  This is what makes the cluster read as a structured database, not a blue blob.
- **When in the result / selected:** the node is **re-graded to the blue relevance heat**
  (keyword-closeness-plus-in-result), overriding the theme hue. This is the "bright connected
  sub-web inside the ghost" end state.

**Theme hues (rest state).** Ten themes, chosen for hue separation at low saturation so they read
as a muted family on `--paper`/`--panel`, never as a rating. All are fill colors for small dots;
no text sits on them, so the 4.5:1 text rule does not bind the dots themselves — it binds the
legend swatch labels, which are `--ink` text on `--panel` (see contrast table).

| Theme hub | Hex | Note |
|---|---|---|
| Digital & IT | `#2E6F9E` steel blue | kept cool, but distinct from the accent heat blue |
| Research & innovation | `#5B4B9E` indigo | |
| Energy & environment | `#2F7D57` green | |
| Consulting & services | `#9E6B2F` ochre | |
| Training & education | `#8A4F7D` plum | |
| Founding | `#B05545` terracotta | |
| Investment & equipment | `#4A7A2E` olive | |
| Hiring & staff | `#2F7E86` teal | |
| Export & markets | `#9E8A2E` mustard | |
| Other supplies & services | `#6B7280` neutral grey | the catch-all reads as neutral |

All theme dots at rest render at ~0.55 fill opacity so the far-field ghost and the bright
selected set both stand apart from them.

**Blue relevance heat (selected / in-result state).** Reuse the existing honest 4-step heat, but
as an explicit blue ramp (today it is one accent color at 4 opacities, which is fine; giving it
hex values makes the legend honest and consistent):

| Tier | Meaning (unchanged from `relevanceTier`) | Hex | On-dot opacity |
|---|---|---|---|
| heat3 | in the result rows | `#14213D` deep → filled `#1F3F8F` | 1.0 |
| heat2 | a service word matches the title | `#1F3F8F` | 0.85 |
| heat1 | a service word matches a hub word, or shares a hub with a match | `#5B78B8` | 0.65 |
| heat0 | no keyword closeness (palest) | `#9FB0D8` | 0.45 |

**The highlight yellow stays exactly as today:** `#FFD23F` fill with a `--ink` (#14213D) navy
outline, for search hits / selected / table-lit only. It is a highlight, never a heat tier, never
a theme — this is already correct in `cluster.module.css` and must not be repurposed.

### The honest legend (states BOTH axes)
Today's legend (`cluster.module.css` `.legend`) explains only the heat. It must grow to two
labelled groups and a one-line honesty note:

> **Shape = type:** ● grant · ■ tender · ▲ cascade call
> **Color at rest = theme family** (Digital, Research, Energy, …) — grouping, not a ranking.
> **Color when in your result = closeness to your services** (deep = in the result → pale = no
> keyword closeness). Color is keyword closeness plus in-your-result. **It is never the checked
> fit in the table, and pale dots were still searched.** ★ yellow = search hit or selected.

### Contrast check (text that sits on color), target 4.5:1

Only **legend/label text** sits on color; dot fills carry no text. Checked against `--panel`
white `#FFFFFF` and `--paper` `#FAF8F3`:

| Text | Background | Ratio | Pass 4.5:1 |
|---|---|---|---|
| `--ink` #14213D legend label | `--panel` #FFFFFF | ~14.9:1 | ✅ |
| `--ink` #14213D legend label | `--paper` #FAF8F3 | ~14.0:1 | ✅ |
| `--muted` #5B6475 legend meta | `--panel` #FFFFFF | ~5.9:1 | ✅ |
| node label `--ink` on `--panel` stroke halo (existing `.nodeLabel`) | #FFFFFF | ~14.9:1 | ✅ |
| `#FFD23F` highlight dot | `--ink` #14213D outline | — (dot, not text) | n/a — outline is for shape legibility, carries no text |

The theme hues are **fills under no text**, so they do not need to clear 4.5:1 against the paper.
What they must clear is *perceptual separation from each other and from the heat blues*; the ten
above were picked at distinct hues (blue/indigo/green/ochre/plum/terracotta/olive/teal/mustard/grey).
Builder must spot-check they are distinguishable for the common deuteranopia case — the shape
channel (§3) is the fallback, which is why type is encoded by shape and not by color.

---

## 4. The Max-driven selection + fade — entry, order, timing, chip sync

### Entry triggers tied to **real** app events (not a fixed timer)
Today Max flies on a `setInterval` unrelated to any filter (`ClusterGraph.tsx`, the `useEffect`
with `1150ms`/`1900ms`). Replace the trigger with the real stage the component is already given:

- **`mode="searching"` (Loading stage B, `LookingMap`):** app is *running* the check. Max drifts
  between hubs, **nothing is selected, nothing fades** — the caption already says "this is where
  we look, not progress." Keep as is; it is honest. (The brief's idle/running/done map to:
  idle = before Analysis mounts, running = this stage, done = `mode="result"`.)
- **`mode="result"` (Analysis, data loaded):** app is *done*. **This** is where the
  select-and-fade sequence runs, exactly once, because the result now exists. It is triggered by
  the result being present (`data && view` truthy, matched rows known), not by a clock.

### The growth → select → fade order (staged, not instant)
On entering `mode="result"` with reduced motion off, run one sequence (total ≈ 2.4 s so it fits a
2-min demo with room to talk):

1. **t=0 Full database visible.** All near-field dots at their rest **theme hues**, far-field
   ghost behind, backbone edges at rest opacity. Max enters at the company node (center).
2. **t=0.2–1.4 s Progressive select.** Max flies company-node → each of the matched programmes in
   `tourIds` order (strongest first). As he reaches each: that node re-grades from its theme hue
   to its blue heat tier, its tour edge **grows** (existing `.grow` keyframe, 160 ms stagger —
   keep), and it pops to the matched radius. One node every ~160–200 ms.
3. **t=0.8–2.0 s Fade the unselected (overlaps the tail of the select).** Every near-field node
   **not** in the result transitions from theme-hue 0.55 opacity down to ~0.12 over ~500 ms,
   staggered outward from center so it reads as a wave receding, not a switch flipping. The
   far-field ghost is already faint and does not change. **Honesty:** the faded dots keep their
   shape and a faint theme hue — they read as "not in your result / not checked," never as a red
   or struck-through "rejected." Backbone edges touching only faded nodes fade with them; backbone
   edges between two in-result themes stay lit.
4. **t≈2.0–2.4 s Land + read.** Max lands on the strongest match and switches to the `read` pose
   (existing behavior). End state: a **bright blue connected sub-web** (heat dots + their grown
   edges + any lit backbone) sitting inside the **ghost of the full database**. Exactly the brief's
   end state.

Max is never drawn inside a ring of stars, never carries a number, never sits on an EU emblem.
He is a guide sprite only (existing `Max` component, colors untouched).

### Filter-chip sync (the visible pre-filter)
The result the sub-web shows is the same population the matrix's **Type / Level / Fit** chips
describe (`Matrix.tsx` `FILTERS`: `type` grant/tender, `level` eu/federal/state, `fit`
likely/possible/…). To make the viewer see a pre-filter being applied, drive the chips **in sync
with the fade** so the chip state and the lit sub-web always agree:

- As step 3 fades everything that is not in the result, the **Fit** chip animates to
  `fits` ("Likely or possible fit") — the lit set is exactly the likely+possible rows — and the
  **Type** chip reflects whatever the result contains (stays `all` if both grants and tenders are
  present). The chip toggle is driven by writing the same URL query params the matrix already
  reads (`setQuery` in `Matrix.tsx`), so the graph and the table are one source of truth, not two
  animations that can drift.
- The chips must **finish toggling as the fade finishes** (co-timed, ~2.0 s), so the user reads
  "the graph dimmed → the chips moved → the table below is now pre-filtered to the bright set" as
  one causal story.
- **Honesty guard:** the chip must only ever move to a state the result actually satisfies. Never
  animate a chip to `likely` if the result is `possible`. If the result spans multiple fits, the
  Fit chip goes to `fits`, not to a single value it would misrepresent.

### Reduced-motion variant (static final state, no flight)
When `prefers-reduced-motion: reduce` (the component already reads `useStill`):

- **No flight, no fade wave, no chip animation.** Render the **end state directly**: in-result
  nodes at their blue heat, all tour edges fully drawn (today `.grow` already resolves to
  `stroke-dashoffset: 0` under the media query — keep), unselected nodes already at their faded
  ~0.12 theme hue, far-field ghost present, Max at the final landing in the `read` pose.
- Chips are set to their final synced state immediately (one `setQuery`, no transition).
- The caption and the text list under the stage carry the same information (already true in
  `Analysis.tsx`). Nothing time-based is required to understand the picture.

---

## 5. Label-placement rule that cannot collide at 1440 or 390 px

Constraints: only the **3 strongest matches** get node labels (keep `labelled = tourIds.slice(0,3)`
and `topLabels(...,3)`); **hub labels must never collide/clip** at 1440 or 390 px. Today hub
labels sit at a fixed `y - 24` above each hub and `analysis-notes.md` admits they still collide at
the top where clusters overlap. Replace the fixed offset with a deterministic anti-collision rule:

**Hub labels (28 placements, but only the ~10 theme hubs are drawn here):**
- Place each hub label **radially outward** from graph center, not always above: a hub in the top
  half gets its label above, bottom half below, left side left-anchored, right side right-anchored
  (`text-anchor` chosen by the hub's angle, like the existing node-label side flip). This pushes
  labels away from the dense center and off each other.
- Keep the existing `paint-order: stroke` halo (`.hubLabel`, 4 px `--panel` stroke) so any residual
  overlap still renders readably.
- **Collision pass (deterministic, runs once at layout):** after radial placement, sort hub labels
  by y; if two labels' bounding boxes overlap, nudge the lower one down by the overlap + 2 px.
  This is an O(n) sweep on 10 labels, cheap and stable (no simulation).
- **390 px rule:** below a stage width threshold (~560 px, already the `stageW < 560` breakpoint in
  the component), **shorten** hub labels to a known-short form or drop to the first word + count,
  and guarantee no label extends past the SVG viewBox by clamping x into `[labelHalfWidth,
  W - labelHalfWidth]`. If two theme hubs still overlap after the sweep at 390 px, hide the lower
  label and rely on tap/focus to reveal it (the dot stays; only its text yields). Labels never clip
  the stage edge because x is clamped to the viewBox.

**Node labels (max 3):** keep the existing side-flip (`p.x > W/2 ? end : start`) and the 13 px
vertical stagger, but add the same bounding-box sweep among just those ≤3 labels plus a check
against the 3 hub labels nearest them; nudge the node label, never the hub label (hubs are the
stable anchors). With only 3 node labels + ≤10 hub labels the total sweep is ≤13 boxes — trivial.

This rule is deterministic (no physics), so screenshots are reproducible for the acceptance pass.

---

## 6. Acceptance checklist (screenshot against this at 1440 and 390 px)

Builder captures at **1440 px** and **390 px**, result mode and reduced-motion, searching mode:

- [ ] **All 2,043 accounted for:** near-field (~900 moderate / ~1,500 bold) crisp dots + far-field
      ghost dots; caption states "N of 2,043 in focus," total marks on stage = 2,043.
- [ ] **Shapes read:** grants are circles, tenders squares, cascade calls triangles —
      distinguishable at rest radius and at 390 px; each shape in the legend with its word.
- [ ] **Two color axes visible:** at rest the cluster shows ≥6 distinct theme hues (not a blue
      blob); in-result nodes are blue heat; yellow only on hits/selected.
- [ ] **Legend states BOTH axes** (shape=type, color=theme-at-rest→closeness-when-selected) **and**
      the honesty line "never the checked fit; pale dots were still searched."
- [ ] **Backbone edges:** ≤35 aggregated theme-pair curves at 1440 (≤~10 at 390), hub-centroid to
      hub-centroid, weight-scaled; **zero** item-level cross-theme lines; no hairball.
- [ ] **Max sequence (motion on):** full database → progressive select strongest-first → unselected
      fade as an outward wave to faint theme hue (not red, not struck) → bright connected sub-web
      inside the ghost; Max lands + reads; total ≈2.4 s; no ring of stars, no number on Max.
- [ ] **Chip sync:** Type/Level/Fit chips finish toggling as the fade finishes; chip state matches
      the lit set (Fit→`fits` when lit = likely+possible); table below is pre-filtered to the bright
      set; chip never shows a state the result does not satisfy.
- [ ] **Reduced motion:** static end state, no flight, no fade wave, no chip animation, Max in
      `read` pose at the landing; caption + text list carry the same facts.
- [ ] **Labels:** exactly ≤3 node labels; **no hub label collides or clips** the stage edge at 1440
      **or** 390; halo present; 390 falls back to short labels / reveal-on-focus, never clipped.
- [ ] **Contrast:** legend/label text ≥4.5:1 on panel and paper (see §3 table).
- [ ] **Honesty holds:** faded = "not in result / not checked," color ≠ rating ≠ checked fit, Max =
      guide only; captions unchanged in meaning from `Analysis.tsx`.
- [ ] **Searching mode unchanged:** Max drifts, nothing selected, nothing faded, "where we look,
      not progress" caption intact.
- [ ] **Keyboard/a11y:** one roving tab stop on the stage, arrows pan, shapes named in
      `aria-label`, far-field is `aria-hidden`, backbone edges `aria-hidden` with `<title>` counts.

---

## 7. What in the CURRENT ClusterGraph contradicts this and must change

Referenced to `app/components/motion/ClusterGraph.tsx`, `analysisData.ts`, `Analysis.tsx`,
`cluster.module.css`:

1. **Hard cap drops ~1,200 nodes with no trace.** `Analysis.tsx` `NODE_CAP = 850`;
   `analysisData.ts` `sampleMemberships(..., cap = 600)`. Nothing shows the rest exist. → Add the
   far-field ghost layer; keep a near-field sample but draw all 2,043 as marks. (§1)
2. **Every edge is dot→own-hub only; no cross-theme edges.** `ClusterGraph.tsx` draws
   `<line>` from each node to its hub centroid and nothing else. The 35 real theme-pair links are
   never drawn. → Add the aggregated backbone edges. (§2)
3. **All nodes are the same circle.** `ClusterGraph.tsx` renders every node as `<circle>`; the `k`
   field (grant/tender/cascade) is not read by the graph at all. → Shape per type. (§3)
4. **Color is a single 4-step blue heat only; theme is not a color axis.** `cluster.module.css`
   `.heat0–3` are one accent at four opacities; there is no rest-state theme hue. → Add the
   theme-hue rest palette; keep the blue heat as the selected/in-result override. (§3)
5. **Max flies on a fixed timer unrelated to any filter.** `ClusterGraph.tsx` `setInterval` at
   1150/1900 ms drives `step`. → Trigger the select/fade sequence off the real result-present event,
   co-timed with the chip sync. (§4)
6. **No progressive fade of the unselected.** The current build dims only on *search* (`.dim`,
   opacity 0.08) — there is no narrated select-then-fade when the result loads. → Add the staged
   outward fade of non-result nodes to faint theme hue. (§4)
7. **No chip sync.** The graph and `Matrix.tsx` filters are independent; the viewer never sees a
   pre-filter applied. → Drive Type/Level/Fit via the same URL query params `Matrix.tsx` reads,
   co-timed with the fade. (§4)
8. **Hub labels collide at the top (self-reported) and use a fixed `y - 24` offset.**
   `ClusterGraph.tsx` + `analysis-notes.md` "hub labels still collide slightly." → Radial placement
   + deterministic collision sweep + viewBox clamp + 390 fallback. (§5)
9. **Legend states only one axis.** `cluster.module.css` `.legend` + the `<ul>` in
   `ClusterGraph.tsx` describe heat only. → Two-axis legend with the honesty line. (§3)
10. **Brief vs data mismatch to honor:** do not implement "1,776 cross-theme edges." The real
    cross-*theme* population is 657 items / 35 pair-edges; places are excluded from this graph.
    Building to 1,776 would draw non-existent theme links. (§0, §2)

Not changed (already honest, keep): yellow `#FFD23F`+navy-outline highlight semantics; the
`relevanceTier` heat definition; the searching-mode "where we look, not progress" behavior; the
3-label cap; the deterministic golden-angle layout (no simulation); captions' meaning.

---

Ran and saw: `public/data/graph.json` structure and all counts via Python (2,043 items; 1,531 g /
452 t / 60 c; 28 hubs = 10 theme + 18 place; 3 companies; 1,776 items with 2+ hubs of any kind but
only 657 with 2+ theme hubs; 35 distinct theme-pair edges and their weights); full source of
`ClusterGraph.tsx`, `analysisData.ts`, `Analysis.tsx`, `cluster.module.css`; the `FILTERS`
definition (type/level/fit) in `Matrix.tsx`; the design tokens in `app/globals.css` (`--ink`
#14213D, `--accent` #1F3F8F, `--panel` #FFFFFF, `--paper` #FAF8F3, `--muted` #5B6475, highlight
#FFD23F); `docs/ui-notes/analysis-notes.md` including the owner-redesign round-2 section and the
self-reported label-collision weak point.

Inferred: the ten theme-hue hex values (chosen for perceptual separation, not read from any token
file — builder must spot-check them for color-blind separation; shape is the fallback channel);
contrast ratios for the legend text (computed from the token hexes, standard WCAG formula, not
measured in a browser); the ~2.4 s sequence timings and the ~560 px breakpoint reuse (extrapolated
from the existing `stageW < 560` logic and the demo timebox); that idle/running/done map to
pre-mount / `mode="searching"` / `mode="result"`.

Not verified: no code was run, built, or screenshotted (doc-only task); the far-field ghost layer's
live frame rate at 900 vs 1,500 nodes is not profiled (hence MODERATE is the demo recommendation);
`docs/ui-notes/analysis-design-kiro.md` does not exist in this tree, so the honesty rules are taken
from `analysis-notes.md` and the live captions rather than that named doc; the exact chip-animation
mechanism assumes `Matrix.tsx`'s `setQuery` is reachable from the graph's render tree, which the
builder must confirm.
