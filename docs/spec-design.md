# Spec: the look and the interface fixes

Status: draft for the plan gate (Codex reviews, then Muse builds). Owner: Hugo. Builder: Muse (model muse-wonder-1.0). Reviewer: Codex. Branch for the build: build/matrix-ui-muse, cut from build/matrix-ui at 13125ab. This spec adds to docs/spec-matrix-website.md and docs/design-rules.md and does not replace them.

## Problem

The first screens work but look unfinished. In docs/ui-notes/1-start.png, 2-review.png and 3-matrix.png the content sits in a narrow column on the left of a wide screen, body text is 11 to 13px, all three screens look alike, there is no visual identity, and the expanded row does not show the link between a quoted phrase in the programme text and the requirement mark that quotes it. The owner wants a site that looks nice and official, with a European feel (stars), not techy.

## What the four reference sites teach us

| Source | What we take | What we leave |
|---|---|---|
| Axiom (axiom.org) | Warm paper, serif for statute text, one accent, source text beside the machine reading with a visible link, honest status words ("not connected yet") | Scroll story, curved connector lines, graph explorer, ticker |
| Flocta (flocta.com) | A figure next to its reason, "(example)" labels on demo data, calm motion that carries meaning | Video tour, huge hero type, corner brackets, dark theme |
| {Tech: Europe} (techeurope.io) | A section title set into a rule line, a "Sources" name strip, an Imprint link | ASCII art, dashed frames, dark theme |
| etn. (etnshow.co) | One own abstract star mark by the name, hairline-divided bars with no fill and no shadow | The ring of stars, huge uppercase headline, uppercase mono labels as a system, paid font |

Finding from the research (docs/design-references-2.md on branch research/design-refs-2): neither {Tech: Europe} nor etn. is institutional. Both are dark startup sites that say Europe in words. The official feeling therefore comes from our own paper, serif and sober layout, plus a few European signals.

## Visual language (tokens)

Plain CSS variables at the top of app/globals.css. System fonts only, no dependency.

- Colours: paper #FAF8F3 (page), panel #FFFFFF (table, cards), ink #14213D (text, deep navy, about 15:1 on paper), muted #5B6475 (about 5.5:1), rule #D9D5C9 (hairlines), accent #1F3F8F (links, focus ring, main button, the star), status text green #1F6F43, amber #8A5A00, red #9B2C2C (always with a symbol and a word). Check every text and background pair for 4.5:1 with a tool and write the results into docs/ui-notes/contrast.md.
- Fonts: serif stack ("Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif) for headings and for quoted programme text; system sans for the interface and tables; system monospace only for scores, dates and codes. Body 16px, table 14px, meta 13px, nothing below 13px. Headings 28, 22 and 18px, the page title up to 36px. Line length 60 to 70 characters for reading text.
- Radii 2, 4 and 8px, nested boxes concentric. Shadows: none, except a 1px rule. Surfaces are grouped by a paper tint and hairlines, not by boxes.
- The stars (a real part of the design, the European signal): our own open arc of seven five-point stars in the accent navy on paper, in uneven sizes (about 10, 14, 18, 22, 18, 14 and 10px as a base, scaled by context), set on an arc of about 240 degrees with a visible gap, like a rising crescent. It is drawn by us as inline SVG in app/components/Stars.tsx with a size prop and an optional lit-count prop, using currentColor. Rules that keep it ours: never a closed circle, never twelve stars, never gold or yellow, never on a blue field, never next to a flag or the words "European Union" as a logo. A single star of the same shape is the small form for bullets.

## Trust and legal rules for the look

- No EU emblem, no EU flag, no closed ring of stars, no twelve stars, no gold stars on blue. Our arc is open, has seven uneven stars and is navy on paper, so neither the shape nor the colour pair of the EU emblem is reproduced. It is closer to the EU emblem than a single star would be (etn. does something similar), so it stays an owner decision with a legal read before any public host.
- Every screen shows in the footer, in plain readable size: "Independent service. Not affiliated with the European Union or any funding body. Results are a first reading, not advice." The footer also has an Imprint link (a page with placeholder text for the team's legal details, to be filled by the owner) and a link to the privacy note.
- "EU" appears only as text, as a topic or a level, never in a logo. Names of funders appear as plain text. No partner logos.
- The "Sources we read" strip on the start screen lists names as plain text (TED, the Foerderdatenbank of the federal government, EU funding and tenders portal, state development banks) and says when the data was last updated.
- Owner decision, before any public launch: a legal read of the star motif and the footer line by Kiro or the team's lawyer. Until then the demo runs from a laptop.

## Layout

Page container at most 1320px wide and centred, 32 to 48px side padding on desktop and 16px on mobile. At 1440px wide, no screen leaves more than a quarter of the width empty. Section titles are set into a rule line (the {Tech: Europe} pattern). Summary and filter bars are hairline-divided cells with no fill (the etn. pattern).

Header on every screen: the small star arc (about 28px wide), product name, the three-step indicator, and a quiet status line ("Data as of 10 Dec 2026"). Footer on every screen as above.

Screen 1, start: two columns. Left: one plain sentence saying what the service does, the website field as the hero (56px tall, large text) with the main button attached, example chips that fill the field (kiutra.com, wilhelm-bauschlosserei.de, and the AWARE7 saved example from the demo fixture), the privacy note at reading size, the optional fields under a disclosure that is open by default. Right: the large star arc (about 360px wide, outlined and light, in the accent colour at low opacity) as the showpiece, with a static preview of the result with three rows of the real table design, labelled "(example)", resting inside the arc so the stars frame the product. Under both: the Sources strip and a three-step strip (Read the site, Check the profile, See the matrix).

Screen 2, review: left two thirds hold the profile fields in sections (Company, What it does, Where, Certifications). The right third, sticky, holds the four questions as a stepper with a count ("2 of 4 answered") and the questions the website left open. A sticky bottom bar holds Back and "Approve and match". A line under the title says how many fields were read and how many are empty.

Screen 3, matrix: a summary bar with large plain numbers (possible fits, points to confirm, paused to prepare for, rows not checked), the company name and purpose, then the notes banner if there are notes. A sticky filter bar with five real dropdowns (view, type, level, fit, funding type) with visible labels, a Reset button and the count. A full-width table with a sticky header, rows at least 52px high, a score with a small bar, 28px marks (check, question mark, cross, dash, info value) each with symbol plus accessible name, the status column as a word, a Prepare now tag on paused programmes. The expanded row is the heart of the product: a check strip of the six expert criteria with symbol plus word and one verdict; a two column grid with the original programme or notice text on the left (serif, verbatim, source link and credit line) and the requirement marks on the right as a numbered list with status, word and quote; each quote is found in the text by indexOf and the phrase is tinted and carries the same number badge (split the string in React, never inject HTML); choosing a mark with a click, Enter or focus sets the active mark and scrolls to its phrase; if the quote is not in the text the mark says "quote not found in text"; below, our own summary under its own heading marked as written by the model; a status list (status, deadline, level, funding type, source). Under the table: the watch list and the Forschungszulage card side by side, then the recommendations block.

Star meaning: the arc is a brand mark and a progress signal only. Lit stars mean steps done or work happening, never quality. Every use has a text label beside it and aria-hidden on the SVG. With prefers-reduced-motion all stars are lit and still; check this by setting the media query in devtools and say so in the critique.

Where the stars appear (all of them carry meaning, none is wallpaper):
1. Header mark on every screen, and the favicon (app/icon.svg, the arc in navy).
2. Start screen showpiece, as above, and in the footer a row of seven small stars as a divider.
3. The step indicator: three stars (Website, Profile, Matrix) that fill in the accent colour as the user moves forward, with the step name as text beside each (never stars alone).
4. The waiting state while the site is read or the matrix is built: the seven stars of the arc light up one by one, about 600ms apart, looping, with the words of what is happening ("Reading the website", "Checking grants"). Under prefers-reduced-motion all seven are lit and still.
5. Section dividers: a short row of three small stars in the rule line between the big sections of the matrix screen.
6. (Removed after the Codex review: no star in the Fit column, so a star can never read as a rating.)

Motion: screens fade and rise 8px in 160ms with ease-out, matrix rows stagger by 30ms the first time only, expanding is under 160ms, nothing else moves, all of it off under prefers-reduced-motion.

## Functional fixes that must go in (from Codex round 2 on the first screens)

Each of these is a finding from the round 2 review of build/matrix-ui at 13125ab. They are part of this build, not a separate task.

1. Provider disclosure: say which model provider is configured. The text must be true for both Anthropic's Claude and OpenRouter (and its model provider), for example "an AI model provider (Anthropic Claude, or OpenRouter and the model provider behind it when that is configured)".
2. Input limits: purpose at most 500 characters, every profile string at most 2,000, every list at most 60 entries, total below 60,000 characters, enforced in the form with a visible counter, so the API never answers 422 for length.
3. Empty marks: wording is "No requirements verified" with the note that the model returned none, never "no requirements".
4. A failed profile call switches to the pasted-description mode only for reader errors and too-little-text errors. For 429 and server errors keep the address form and show the message with a retry.
5. Slow requests: a visible timeout at 90 seconds with Cancel and Retry, form state kept (AbortController).
6. An empty rows array says "No results were returned for this profile", different from "No rows match these filters". The level filter says it applies to grants, and tenders stay visible when the level is All and are hidden with a note when a specific level is chosen.
7. Targets: every button and the row toggle at least 44px high on touch and 24px on desktop with generous padding; on moving to a new screen, focus goes to its heading; the element named by aria-controls stays mounted while collapsed (hidden).
8. Validate the shape of the API response before storing it (the rows array, each row's kind, title, cells), and show "The answer looked wrong, please try again" when it fails.

Other round 2 findings are outside this lane and stay open with their owners: partial model failures dropping rows without a note and the shared rate limit (Vahid), the redirect risk inside Jina (accepted, see docs/spec-matrix-website.md).

## Data the page needs that does not exist yet

The saved examples in data/examples.json have no saved profile (the no-key QA run showed profile is null). The AWARE7 example chip therefore uses a fixture profile held in app/components/fixture.ts, built by the owner session from a real run, and the chip says "(saved example)".

## Out of scope

No new routes beyond an Imprint page, no dark mode, no sorting by column, no saved reports, no accounts, no icon package, no UI library, no web fonts, no changes to lib/, app/api/ or data/.

## Acceptance (the builder runs these and pastes the output)

1. bun run typecheck, bun test (all existing tests pass) and bun run build pass.
2. Screenshots of all three screens and of one expanded row at 1440px and 390px wide, from ?demo=1, saved to docs/ui-notes/muse-<screen>-<width>.png, with the builder's written critique of each against the problem list at the top and the AI tells list in docs/design-rules.md, and what it changed after looking.
3. A keyboard-only pass through all three screens, said in words: tab order, focus ring, expanding a row, choosing a mark, the filters, Back and Approve.
4. docs/ui-notes/contrast.md with the checked colour pairs.
5. Each of the eight functional fixes shown working, one line each, with how it was triggered.

## Failure that would kill this plan

If a person who has not seen the product cannot say, within five seconds of looking at screen 1, what it does and what to type, the start screen has failed. If the expanded row does not let a reader see which sentence of the programme text a requirement mark is about, the main idea has failed.

## Lanes and report format

Muse (wonder) builds in its own worktree and may touch app/page.tsx, app/layout.tsx, app/globals.css, app/components/* and app/imprint/*. It may not touch lib/, app/api/, data/, package.json or bun.lock. Codex reviews the spec first and the diff after, and returns findings with a Path to GO to the owner session. Only the owner session merges. Report format for every agent: Ran and saw / Inferred / Not verified. A DONE counts only when git ls-remote shows the commit.

## Accepted risks and deferred follow-ups

- Colour contrast values are estimates until the builder's check. Owner: Muse.
- The star arc, its use in the favicon and loading state, and the footer line are not legally reviewed. Owner: Hugo, with Kiro or a lawyer, before any public host. If the verdict is no, the fallback is the single star and the three-star divider, a change in one component (app/components/Stars.tsx).
- The Imprint page holds placeholder text. Owner: Hugo.
- The research note on the EU emblem rules is from memory and was not checked against the official text. Owner: Hugo.

## Round 1 Codex review (NO-GO on the first draft) and resolutions

Codex judged the arc clear enough of the EU emblem only with the mitigations already in this spec, and required legal clearance before public hosting (kept, owner: Hugo). Its other points are folded in here:

1. Build in passes, not one go. Pass 1: tokens, Stars, header and footer, start screen, saved examples. Pass 2: profile review and matrix with the expanded row and the eight functional fixes. Pass 3: loading visualisation. Push after each pass. Anything not finished at pass 3 is listed as open instead of rushed.
2. Quote to phrase link: match after normalising whitespace and case and Unicode form. If the whole quote is missing, try its first 40 characters. If still missing, show "quote not found in text" and no tint. Quotes may be German, translated or partial, so never claim a match that was not found, and never inject HTML.
3. No star in the Fit column (done above).
4. Data freshness: show "Data as of <date>" only from a date the data actually carries; the saved examples carry 10 Dec 2026. No invented date.
5. Response validation: reject a matrix answer whose rows, kinds, titles or cells are missing, with the retry message.
6. Fonts: system stacks only, with Georgia as the safe serif; do not depend on Iowan being installed.
7. Mobile: under 720px the table becomes stacked cards (one per programme, marks as a row of symbols with words); filters collapse behind one button; targets 44px.

## Rules from Vahid (issue 35) that apply to our screens

Many icons, always next to a word (inline SVG, no package). Real tabs for the views (expert and keyword view as a tablist with keyboard arrows). Very short texts, no paragraphs on the start and review screens. Neutral words: we are a public platform, so no winning slogans; the tagline is "Where companies and public offices meet." Link to /demo, /buyer and /phone from the header as plain links.

## Round 1 Codex review, remaining resolutions (second pass)

- Quote link (finding 2): the API already replaces each returned quote with the exact substring of the source text and drops marks it cannot verify. So the UI highlights the verified quote and never shows "quote not found"; drop that wording. A requirement with no returned mark is shown as "not verified" (the no-marks wording already in the fixes). Repeated phrases: highlight the first occurrence and test one repeated phrase.
- Arc (finding 4): make the arc shallower (about 160 to 180 degrees, a rising curve, not near a ring). Do not frame the result table with it: on the start screen the arc sits above the preview, never around it. Next to the Sources strip add: "Independent service. Sources are not partners or endorsers." Legal clearance before any public host stays an owner task.
- Accessibility (finding 5): decorative stars aria-hidden. Steps use aria-current="step" plus visible text such as "Step 2 of 3, Profile". The loader has one polite status region with a short sentence that changes per stage, not per star. Add to the critique: reduced motion checked, and a screen reader order check described in words.
- Data date (finding 6): the page shows "Data as of" only if the app has a real timestamp; the saved examples carry 10 Dec 2026. Otherwise omit the date.
- Validation (finding 7): validate every field the UI reads, in both profile and matrix answers, and show the retry message on failure.
- Fonts (finding 8): two families: serif for headings and quoted programme text, system sans for everything else, with the system monospace allowed only for numbers inside tables as a tabular-number setting. This is a stated exception to docs/design-rules.md. Mobile at 390px: the start screen is one column (form first, then preview, arc 160px above the form), the review screen puts the four questions above the fields, and the table becomes cards.
- Independent review (finding 9): after Muse, an Opus Claude session (not the builder) reviews screenshots at both widths, runs the five-second test, and checks the loading state and one error state. Then Codex red-teams the diff.
