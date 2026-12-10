# Scanner and landing: critique after looking (10 Dec 2026)

Screenshots: `scanner-{landing,skeleton,midscan,filled,reduced}-{1440,390}.png`. They were taken headless with `/?demo=1&slow=1&stay=1` on wilhelm-bauschlosserei.de. The pages shown are the real reader output for that site, saved on 10 Dec 2026 in `app/components/saved/previews.json`. The profile is the saved real profile for the same site. `stay=1` works only in demo mode: it keeps the filled scanner on screen for screenshots.

## What it does
- The preview call (`/api/preview`) and the profile call are sent together. Until pages arrive, the frame shows a hatched skeleton with "Fetching the page". When the pages arrive, their text is typeset per page and labelled with the page address.
- The lamp (the open star arc and a soft navy band) passes over the real text one chunk (about one line) every 400 ms. Lines it has passed keep a faint tint. Phrases that look like facts are underlined as the lamp passes: legal form, postcode with city, "seit 1946", "80 Jahren", ISO, EN 1090, BSI. The caption says plainly that the lamp shows where we read and that the model fills the fields.
- When the profile arrives, the slots fill 60 ms apart. If a value appears word for word in the text (ignoring case and whitespace), the value and the phrase get the same number badge. A short line joins the slot to the page edge, level with the phrase. A value that is not found gets no badge and no line.
- If the preview fails, returns nothing, or has not arrived after 15 s, the old step list is shown, with no error. If the profile arrives first, the 650 ms hand-off is unchanged.
- Reduced motion: no lamp, all text tinted, slots fade in by opacity, lines are drawn static. There is one polite status region with one sentence per stage. The running clock is now outside the live region.

## Critique and what changed after looking
1. The lamp finished one page in about 2.5 s and then sat idle → slowed it to 400 ms per chunk. The caption now adds "it is still working" once the lamp is done.
2. "RAG-Systeme" was marked as a legal form (AG), and "27001 Managementsystem" was marked as a postcode → added a word boundary, and certificates are now matched first.
3. Several pages repeat the site menu, and some pages were complete copies → the shared menu words are cut from later pages, and pages with nothing new are dropped.
4. The reader's fallback title repeated the first line of the text → that title is hidden.
5. Leftovers such as `![logo](`, "Final URL:" and a lone "http" → tidied for display only.
6. The page area grew to 1,100 px → capped at 34rem (26rem on phones). It scrolls inside the frame and follows the lamp.
7. The first wire ran across the text and over the "Services" label → wires now run only in the gap between the frame and the profile card. On phones there are no wires; the number badges carry the link.
8. The skeleton label's backdrop was hidden behind the panel → fixed.
9. Landing: the lede is now one sentence. The three-step strip has a line per step and sits above the sources. The heading no longer shows a focus ring after programmatic focus.

## Still open
- `lib/preview.ts` (not mine to edit): `clean()` misses `![x](` when the image URL is cut off, misses the "Final URL:" header, and misses in-page repeated menus. Excerpts are the first 700 characters, which are mostly menu, so imprint facts rarely reach the screen. Suggestion: drop menu lines (link-only lines) before slicing.
- App's top progress bar (not in scope) also puts its seconds inside `aria-live`, so a screen reader hears a tick every second. Move `{seconds} s` out of the live region.
- Stage B (database check) has the honest wording below but not the scanner look.

## Codex finding 6 (P1): timed steps claimed work was done
- `Loading.tsx` no longer has a step timer. The fallback list (stage A) and the database list (stage B) are headed "What we usually do". Each item is a present-tense "We …" line with no read, done, now or waiting word. The star arc is static and is not used as progress.
- Only two real events change what the screen says: the preview arriving ("Read N pages of the website") and the profile arriving ("The profile has arrived").
- The polite live region holds only the stage sentence. The elapsed clock and the line "Cancel stops waiting; the check may still finish on the server." are plain text outside it.
- Screenshots: `scanner-fallback-1440.png` (no preview available), `scanner-stage-b-1440.png`.
- The scanner's lamp tint is still paced by a timer. It is decoration: it uses no state words, it is aria-hidden, and its caption says the lamp shows where we read.
