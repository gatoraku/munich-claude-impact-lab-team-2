# Muse critique — passes 1 to 3

Screenshots: muse-start-1440/390, muse-review-1440/390, muse-matrix-1440/390, muse-expanded-1440/390,
muse-stars-standalone, muse-loading-a-start/mid/filled-1440, muse-loading-a-start-390,
muse-loading-b-start/filtering/landed-1440. All from ?demo=1 (saved examples for real rows).

## What was wrong and what I changed

- Start, first look: hero button floated beside the field and mobile overflowed (500px minimum window had hidden the true 390 layout).
  Changed: button attached with joined radii, true 390px device emulation for every mobile shot, one column with the form first.
- Start, still weak: the example chips wrap unevenly, and the showpiece preview is plain. The arc is now shallower (about 170 degrees)
  and sits above the preview, never framing it, per the remaining resolutions.
- Review: questions now sit in a sticky right column with "n of 4 answered" (above the fields at 390px), fields are grouped
  (Company, What it does, Where, Certifications), and Back / Approve and match live in a sticky bottom bar. Still weak: the page is long.
- Matrix: a duplicate Status column was removed. Expert "still open" cells carry a dotted "keyword match" hint from the keyword
  view, quieter than a tick; verified cells are unchanged. Rows are at least 52px, the score has a bar, and the table becomes cards under 820px.
- Expanded row: the quote and evidence first floated beside the mark button. Changed to a stacked numbered list. Verified quotes are
  tinted with the same number badge; a quote that is not found gets no tint and no claim (no "quote not found" wording).
- Loading: the first star row in the panels looks small and cropped at 90px. Still weak; the arc reads better at header and showpiece sizes.

## Motion and craft rules I used (docs/ui-notes/motion-and-craft.md)

Ease-out cubic-bezier(0.23, 1, 0.32, 1), screen change 240ms, expand and row fade under 200ms, only transform and opacity animate,
rows stagger 30ms the first time only, press state scale(0.97), hover styles under @media (hover: hover), 2px accent focus ring with offset,
tabular numbers in tables, concentric radii from the 2/4/8 token set, sticky bars on solid paper with a hairline, hatched slots reserve
the final height so nothing shifts. No component library, no new dependency: plain CSS and inline SVG only.

## The eight functional fixes, one line each

1. Provider text names Anthropic Claude or OpenRouter and its model provider, on start, review and imprint. Shown on the start screen.
2. Purpose capped at 500 with a counter, profile strings at 2,000, lists at 60, total under 60,000 checked before sending. Triggered by typing in the fields.
3. Empty marks read "No requirements verified. The model returned none." Seen on the EIC row logic and in the expanded empty state wording.
4. Only reader and too-little-text failures switch to the pasted description; 429 and server errors keep the address form. Code path in readSite, status carried on the error.
5. Requests abort at 90 seconds; Cancel and Retry buttons keep the form values. Cancel seen in both loading screenshots.
6. Empty results say "No results were returned for this profile", filters say "No rows match these filters", and the level note says tenders hide under a level.
7. Buttons and row toggles are at least 44px, the screen heading takes focus on each screen, and collapsed detail stays mounted with hidden.
8. Profile and matrix answers are validated field by field; a bad shape shows "The answer looked wrong, please try again".

## Keyboard-only pass (words)

Focus starts on the screen heading. Tab order on the matrix: Edit the profile, the Expert and Keywords tabs, the four filter
selects, Reset, then each row toggle in order, then links below. The view tabs form a tablist and the arrow keys move between them.
Enter on a row toggle expands it (aria-expanded becomes true), Tab reaches each numbered mark button, and focusing mark 3 highlights
its phrase in the text. Back and Approve and match are normal buttons in tab order on the review screen.

## Reduced motion and screen reader order

With prefers-reduced-motion emulated in Chrome, matchMedia reported reduce=true: the flow line and sweep stop, all seven stars
are lit and still, and the steps remain as a static list with the words done, now and waiting. Decorative stars are aria-hidden.
Screen reader order: header (brand, links, Step n of 3 with visible names), the one polite status region of the loader
("What happens now" plus a short sentence per stage, not per star), then the steps, then the content. Steps use aria-current="step".

## Still weak or open

- The 28px header arc reads as dots, not stars.
- The chips wrap unevenly on the start screen.
- A real slow live run (with a key, owner session) and the 200 percent zoom check were not done here.
- The independent Opus screenshot review and the legal read of the star arc are owner tasks, not done by the builder.
