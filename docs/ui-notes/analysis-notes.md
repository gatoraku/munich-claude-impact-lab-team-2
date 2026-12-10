# Analysis graph: builder critique

Built on build/analysis (from acf69d1). Screenshots are from my own server on port 3217 (`PORT=3217 bun run dev`), driven in headless Chrome through the real flow: start screen, "Saved result" for kiutra.com, and for stage B the full demo path (example chip, Read the website, answer the four questions, Approve and match, `?demo=1&slow=1`).

## What is where
- `app/components/Analysis.tsx` (new): "How we analysed it" above the matrix table. Left: company name, city, size and top three services from the approved profile lines. Centre: `DatabaseMap` fed from `public/data/graph.json`, at most 600 dots, matched rows forced into the sample so their line is never sampled away. Right: every matched row as a text list with its fit word and whether it is in the snapshot.
- Lines: `DatabaseMap` gained an optional `highlights` prop. One static line per matched programme from the company star to its first drawn dot; likely 2.5px at 0.9 opacity, possible 1.75px at 0.65, unlikely dashed 1.25px at 0.4, unknown dotted 1px at 0.35. Ringed dot (r 6, ink stroke) plus a short title label. No animation, so reduced motion changes nothing; the lines are `aria-hidden` decoration and the text list beside the map is the equivalent.
- Pipeline strip: Profile approved (company and services), Database searched (counts from graph.json: 1,531 grants, 60 cascade calls, 452 tenders), Shortlist read (row count), Requirements checked (marks summed from the rows: verified met, still to confirm ask, not met missing). No invented numbers.
- Loading stage B (`LookingMap` in Analysis.tsx, mounted from Loading.tsx stage B only): the same dot field labelled "Where we are looking". The company marker lands only when a service word matches a theme-hub word (keyword match, prefix-aware, words of 4+ letters; unit-tested). It reads the approved profile from this tab's session storage, which the app writes in the real flow.

## Id check (measured, python over the JSON files, not eyeballed)
- graph.json: 2,043 items, 2,041 distinct ids; counts 1,531 grants, 60 cascade, 452 tenders.
- Saved examples: kiutra 10 of 10 row ids in the snapshot, AWARE7 10 of 10, Wilhelm Bauschlosserei 6 of 8 (the two `oev-*` tender ids are absent). The caption says exactly that ("n of N matched programmes are in the map snapshot") and the missing ones stay in the list beside the map with "not in the map snapshot, no line".

## Looking at the screenshots
- analysis-matrix-1440.png: graph, company panel and matched list read at a glance; lines fan from the kiutra star to the Digital and Research hubs. Label overlap is the weak point: several matched dots sit in one hub, so staggered labels still crowd. I staggered them by 12px steps; they stay readable but dense. Better would be label collision placement, which I did not build.
- analysis-matrix-390.png: panels stack, the map reflows to two hub columns, lines still visible. Labels crowd more; the text list below carries the same information.
- analysis-loading-b-1440.png: the dot field sits inside the real stage B panel under the honest step list. In demo mode no marker is placed: demo mode never writes session storage, so the panel says the service words are not on this screen instead of inventing a landing spot. In the real flow the approved profile is in session storage and the marker lands on keyword-matched themes. This is the one place demo and real flow differ, and the caption says so on screen.
- Reduced motion: nothing in the new code animates (no keyframes, lines static), checked by reading the CSS; I did not re-shoot with the media query forced.
- Keyboard: the map keeps its roving tabindex (one Tab stop, arrows, Shift+arrows, Home and End); the new section adds no controls, so tab order is unchanged. A screen-reader order check was done by reading the DOM order (company, map with status line, matched list, steps), not with a real screen reader.

## Honest limits
- Third-party programme titles render as React text only; nothing is injected as HTML.
- The snapshot is Karolina's 10 Dec 2026 file; the app search data has 351 open tenders against the snapshot's 452 tender rows. The caption names the snapshot as a snapshot, never a live count.
- Stage B keyword match is deliberately dumb: "quantum technologies" matches no hub word, so such a company gets no marker there, while its matrix graph still lands via the matched programmes themselves.
