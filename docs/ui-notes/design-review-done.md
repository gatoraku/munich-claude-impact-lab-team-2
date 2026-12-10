# Design review checklist (issues 71, 72, 73)

Branch `build/design-review`. Checked in a real browser (Chrome headless, CDP) on
port 3219 with `env -u ANTHROPIC_API_KEY -u OPENROUTER_API_KEY -u JINA_API_KEY`
and `?demo=1`. Screenshots: `design-review-*.png` in this folder (1440 and 390).
Typecheck passes. `bun test --timeout 120000`: 511 pass, 0 fail.

## Issue 71

- [x] done — Phone "Checking grants and tenders" wider than screen: `flex-wrap: wrap` on `.flow-path`, `min-width: 0` on its children. At 390 the page measures 390 px wide (was 478). The same `.flow-path` is used in both loading stages; stage A was measured live, stage B shares the element.
- [x] done — Map count: "452 tenders on this map" (map snapshot has 452 tenders; the start page total is 1,786).
- [x] done — Map internal words removed: both places now read "Snapshot of 10 Dec 2026". No team member name, no branch name.
- [x] done — Map example buttons: real `btn btn-quiet` style (44 px), no grey browser style.
- [x] done — "6 rows to confirm" (counts rows with a point to confirm, not points).
- [x] done — Saved result, then "Edit the profile": purpose maps "Research and development" to "Research & development" (and "Investment or equipment" to "Investment/equipment"), and the saved answers are restored. Browser check: purpose shows "Research & development", "4 of 4 answered".
- [ ] not verified — Failed copy shows a ✓: fixed in code (a blocked copy now shows ✕, success keeps ✓). The blocked-clipboard path was not simulated in the browser.
- [x] done — German fixture title changed to "Consulting grant for SMEs".
- [ ] skipped — Table cut off at 1920, row order, new `StandardStrip.tsx`: left as instructed (Vahid's own / held items). Not touched.

## Issue 72

Most important first:

- [x] done — "Matrix" step renamed to "Results".
- [x] done — "Saved result" is now a real button, "See result" (with Eye icon).
- [x] done — "Optional details" closed at the start (it already started closed; verified shut in the start screenshots).

Other items:

- [x] done — Empty grey score bar and "No score yet" hidden when there is no score.
- [x] done — One legend line above the table: Met, To confirm, Not checked, Keyword hit only, with the shown count on the same line.
- [x] done — Loading: time and Cancel shown only once (in the progress bar). The loading screen now says "Usually about 15 seconds" and shows no second clock or Cancel.
- [x] done — Phone cards show the deadline.
- [x] done — Less empty space between the title and the number boxes (`matrix-head` margin halved).
- [x] done — Header: same `SiteHead` links on every page; underline only on the current page (checked on start and map at 1440 and 390).
- [x] done — "Expert check" to "Checked by AI", "Keywords only" to "Keyword search".
- [x] done — "Approve and match" to "Find fits".
- [x] done — "Still open" to "Good to know before applying".
- [x] done — Above the table: "Best N from 3,317 grants and tenders" (N is the row count, so the saved kiutra result reads "Best 5 from 3,317 grants and tenders"; the demo fixture reads Best 6).

## Issue 73

Icons are all `lucide-react` through `app/ui/Icon.tsx`, always next to a word, `aria-hidden`.

- [x] done — Start: Website address `Globe`, Read the website `ScanText`, See result `Eye`, Paste a description `FileText`, Optional details `ChevronRight`, What leaves this page `Lock`, Clear data `Trash2`.
- [ ] skipped — Three steps Read / Check / See (`Globe` / `ListChecks` / `Target`): that strip lives in `Landing.tsx`, which another builder owns and the brief forbids editing.
- [x] done — Loading: Cancel `X`, time `Clock`.
- [x] done — Profile: Company `Building2`, What it does `ListChecks`, Where `MapPin`, Certifications `ShieldCheck`, Back `ArrowLeft`, Find fits `ArrowRight`.
- [x] done — Table: Copy `Copy`, Download `Download`, Edit the profile `Pencil`, the two views `SearchCheck` / `TextSearch`, Filters `SlidersHorizontal`, Met / To confirm / Not checked `CircleCheck` / `CircleHelp` / `CircleMinus`, Deadline `CalendarClock`, Prepare now `Hourglass`.
- [x] done — Opened result: German original `Languages`, source `ExternalLink`.
- [x] done — Map: Theme `Tag`, Kind `Landmark`, Search `Search`.

Rules kept: no new dependency, plain text, no EU emblem or closed ring of stars,
the independence line stays, 44 px targets and reduced-motion handling untouched.
Not touched: `lib/`, `data/`, `app/api`, `package.json`, `bun.lock`, `Landing.tsx`, `Intro.tsx`.
