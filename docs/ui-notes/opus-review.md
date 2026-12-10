# Opus review of the Muse screens (passes 1 to 3)

Reviewer: an Opus Claude session that did not build the screens. Branch build/matrix-ui-opus, cut from build/matrix-ui-muse at 1be020b. Looked at on a local dev server (port 3600, no keys) at 1440 and 390 px, with ?demo=1 and the saved examples, plus one real error state without a key.

Screenshots: `opus-before-*.png` (before), `opus-after-*.png` (after), `opus-export-*.png` (the export added in the same round). The Chrome extension was not connected, so pictures come from a CDP browser; full-page captures were unreliable when scrolled, so long screens were taken in a tall viewport and cropped.

## Five-second test (start screen)

Cold look at `opus-before-start-1440.png`: "It finds grants and tenders that could fit my company. I type my website address and press Read the website." **Pass.** The heading, the field label and the button carry it. What slowed the eye: the button sat lower than the field, three loose "Show the saved result" links competing with the chips, and two cut-off star specks under the arc. After the fixes the answer comes faster, and the right side now shows what you get (a table with status marks), not a plain list.

## Findings

| # | Sev | Where | Finding | Status |
|---|---|---|---|---|
| 1 | P1 | Stars.tsx, every arc | The two end stars sit outside the 120×120 viewBox, so every arc (header, showpiece, loader) shows five stars plus two clipped specks, with an empty band under it. This is the "cropped at 90px" the builder saw, and the "arc cropped" on the start screen. | Fixed: tight viewBox computed from the star points; height follows the arc. |
| 2 | P1 | Start, hero field | The button was 44px against a 56px field and 16px lower (`.btn` min-height and `.field` margin win over `.hero-*` by source order). Not "attached". | Fixed: higher-specificity rules; field and button now share top and bottom. |
| 3 | P1 | Start, error | With no server key, /api/profile answers 422 ("The Claude API key is not set up on this server yet."), and the UI switched to the paste-a-description form. Functional fix 4 says server problems keep the address form. | Fixed in the UI by matching that wording (a `ponytail:` comment names the ceiling). The real fix is outside this lane: lib/http.ts gives every UserError 422, including configuration errors. Owner of lib/. |
| 4 | P2 | Start, examples | Chips and three identical "Show the saved result" links wrapped unevenly into a ragged block. | Fixed: one "Or try an example" row of small cards (name, then "Saved result"), stacked rows at 390px. |
| 5 | P2 | Start, links | "No public website? Paste a description instead" and "Optional details" ran together on one line. | Fixed: each on its own line. |
| 6 | P2 | Start, showpiece | The preview was a small text list beside a large empty right column; it did not show the real table design the spec asks for. | Fixed: three rows with fit, score and four real status marks (Who, Purpose, Size, Region) with accessible names; the column is sticky so it does not leave a hole while the form is scrolled. |
| 7 | P2 | Start, 390px | The spec puts the arc (160px) above the form; it was under the form. | Fixed: small arc above the title on mobile, showpiece arc hidden there; preview marks move under the title so they no longer collide with text. |
| 8 | P2 | Matrix, summary bar | Four cells left an empty bordered strip at 1440 and an orphan sliver at 390. | Fixed: hairline grid, four across and two by two on mobile. |
| 9 | P2 | Matrix, table | Status columns had uneven widths, so "Not checked yet" broke into one, two or three lines from row to row. | Fixed: one shared column width and balanced wrapping; every cell word now fits on one line at 1440. |
| 10 | P2 | Matrix, 390px card | An open card showed the six marks twice (card marks, then the check strip). | Fixed: card marks hide while the card is open. |
| 11 | P2 | Start, a11y | Three buttons named "Saved result" (and before, "Show the saved result") could not be told apart by a screen reader. | Fixed: "Saved result for kiutra.com" etc. as the accessible name. |
| 12 | P3 | Matrix | Unscored rows read "Score – / 100". | Fixed: "No score yet". |
| 13 | P3 | Errors | Red on pink with no symbol (spec: never colour alone); the Retry link added extra bottom padding. | Fixed: "✕" before the message, link margins reset. |
| 14 | P3 | Start | "What leaves this page" sat in a paper-on-paper box that read as a random indent. | Fixed: a hairline above it instead. |
| 15 | P3 | Expanded row | The verdict floated right on a second line of the check strip. | Fixed: own line under a hairline. |
| 16 | P2 | Matrix | The sticky filter bar is about 100px tall and covers the top of an expanded row when you scroll; the table header is not sticky. | Partly: scroll-margin on the detail. Not changed: making the bar compact or the header sticky needs a layout decision (see below). |
| 17 | P3 | Header, 390px | Brand, three links, the "Database map" note, the steps and the date take about 200px before the title. | Not changed. |
| 18 | P3 | Matrix | "possible fits" in the summary counts likely plus possible, while the Fit filter "Good possible fit" means likely only, so "8 possible fits" can sit next to "0 of 10 shown". | Not changed: wording choice for the owner. |

## What I did not change and why

- Design tokens, fonts, colours and radii: unchanged; all fixes use existing tokens.
- lib/, app/api/, data/, package.json, bun.lock, .env: untouched, except lib/export.ts and lib/export.test.ts, checked out unchanged from origin/build/matrix-flow at the owner's request.
- Finding 16: a compact sticky bar (one line, filters behind a button) is a layout change to the main screen; it needs the owner's call before the demo.
- Finding 17: the header links come from Vahid's rules; trimming them is not mine to decide.
- The loader screens: only the arc changed (finding 1), which fixes their cropped stars. Not re-shot after.

## Export (extra task from the owner)

Copy as Markdown and Download .md sit next to Edit the profile, with inline SVG icons and words, 44px high. Copy uses `navigator.clipboard.writeText`, falls back to a hidden selected textarea and `execCommand("copy")`, and says "Copied as Markdown. All N rows, not only the filtered ones." in a polite status region. Download uses a Blob link named by `exportFileName`. The input is the full row list (filters ignored), notes, company, purpose, today's local date and three profile lines (city and country, size, up to eight services). Checked on the AWARE7 saved example: 10 table rows in the Markdown while the filter showed 0 of 10; the fallback path ran with the clipboard removed; the download name was `funding-fits-aware7-gmbh-2026-12-10.md`. Screenshots `opus-export-1440.png`, `opus-export-390.png`.

## Checks

`bun run typecheck` clean, `bun test` 198 pass 0 fail, `bun run build` passes.

Keyboard (start screen, by DOM order of visible focusable elements): heading takes focus on load, then brand, Demo, For public offices, Phone view, website field, Read the website, each example and its saved result, paste-a-description, Optional details, the optional fields, Imprint, Privacy note. The focus ring rule (2px accent, 2px offset) is unchanged. Matrix: Copy, Download and Edit the profile come before the filters.

Not checked in this round: reduced motion in the browser (no CSS motion was added or changed), 200 percent zoom, and a real screen reader.
