# Database map notes

## What was built

- `public/data/graph.json` is Karolina's file copied unchanged from branch `data-graph`, file `docs/graph/graph.json` (snapshot built 2026-12-10: 1,531 grants, 60 cascade calls, 452 tenders, 2,043 items, 28 hubs). `public/data/graph-credit.txt` carries her credit and the counts-differ note.
- `/map` loads that file on the client, filters by theme hub and by kind (grant, tender, EU cascade call), searches by title, and draws the sample with `DatabaseMap` from the motion kit. No D3, no CDN, no web fonts, no new dependency.
- Sampling works on actual hub memberships: one dot stands for one programme at one hub it is linked to, so a programme linked to a theme and a place appears at both. Matched company memberships go first, then round-robin per hub, soonest deadline first inside each hub, up to 600 rendered dots. The caption defines its counts: rendered dots, unique programmes behind them, total programme-to-hub links, and unique programmes matching the filters, all in the 10 Dec 2026 snapshot, not a live count.
- Click, Enter or Space on a dot opens a side panel with title, funder, kind, deadline and hub; the link is rendered only for http or https addresses. Hover or focus shows title, hub, funder and deadline in the status line under the map.
- Company marker: `app/components/motion/companyMarker.ts` reads `?company=<name>&matches=<id,id,...>` first, then sessionStorage key `matrix-company`. With nothing set, Karolina's three demo companies (AWARE7 GmbH, Hallo Welt! GmbH, DataKustik GmbH) are selectable and labelled as demo companies. The marker is the same navy star as the kit, sits in the clear band above its hub label, and just appears (no movement, so reduced motion needs no special case).
- The one line the matrix screen must call after a match run: `setMatrixCompany({ name: profile.companyName, ids: rows.slice(0, 5).map((r) => r.id) })`. That wiring sits in `app/components/Matrix.tsx`, which is outside this lane, so it is left to the owner session.
- Text equivalent: "Next deadlines in this selection" lists the ten soonest-deadline programmes of the current filter with funder and deadline, as plain links.

## Performance check (headless Chrome, production build, this machine)

| Check | 1440px | 390px |
|---|---|---|
| Dots rendered | 600 | 600 |
| Two-animation-frame time | 15ms | 21ms |
| Page horizontal overflow | none (scrollWidth = innerWidth) | none (scrollWidth = innerWidth) |

## Critique

- At 390px the map reflows to two columns in a 400-unit viewBox, so theme names render near full size and stay linked to their hub; the map gets long instead of unreadable. At 1440px it caps at five columns so long hub labels never collide.
- Keyboard: the map is one Tab stop with roving focus. Arrow keys move dot to dot in hub order, Shift plus an arrow key jumps to the next or previous hub, Home and End go to the ends, and Enter or Space opens a dot. The ten-item text list below remains as the alternative route.
- Weak points: arrow-key travel through 600 dots is still long even with hub jumps. Hub labels are small text inside SVG, so zoom scales them with the map rather than with the page. Place hubs with a single sampled programme (Bremen) look like a hub dot with no programme, which is honest but easy to misread.
- The snapshot is dated and says so in three places (intro, counts line, caption). Counts come from the file's own counts field, not from counting dots.
