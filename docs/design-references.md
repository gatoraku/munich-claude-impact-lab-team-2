# Design references: Flocta and Axiom

Read on 10 Dec 2026 by opening both sites in Chrome (read only, no sign-up, nothing submitted). These are our notes, not copies. Each pattern says where it was seen. Rules we must respect are in docs/design-rules.md; the screens are in docs/spec-matrix-website.md.

## What each site is (so we do not over-read it)

- **Flocta** (flocta.com) sells an API cost gateway. It does not show documents at all. Its "messy to ordered" idea is about cost, not paperwork. What carries over is how the 70 second tour moves, and how its dashboards show a number next to its reason.
- **Axiom** (axiom.org) encodes law as rules with citations. It is the real match for our expanded row: source text on one side, machine reading on the other, with lines between them.

## A. Source documents next to the machine analysis

| Site | Page and element | What it does |
|---|---|---|
| Axiom | axiom.org home, scroll story step "Every part of a rule can be traced back to its primary source" | Two cards side by side. Left: the statute text. Right: the rule file with line numbers. Phrases in the text are tinted, and a thin curved line joins each phrase to the exact rule line it produced. A caption under the card says what the link means, for example that "households" is who the rule is about. A row of dots under the text steps through the links one by one. |
| Axiom | same story, step "Automated encoding, deterministic checks, transparent validation" | The same text card, and the phrase being worked on is underlined, then tinted red when a check fails. |
| Axiom | app, Read tab (`/app?compose=us:statutes/26/32`, view=read) | The plain statute text under the rule title, with an "Official source" link top right. |
| Axiom | app, Relationships tab | A card for the selected rule with "If / Then return / Otherwise return", "Built from" on the left and "Used by" on the right. |
| Flocta | home, "Track in your terminal UI" and "A router you can trust" cards | A figure next to its reason: "33% saved, 166 EUR paid, 248 EUR at list price", then a bar per model with its share. Labelled "(example)" where the number is not real. |

## B. Versions and change over time

| Site | Page and element | What it does |
|---|---|---|
| Axiom | app, rule detail panel (EITC) | Rows "Verification status: encoded" and "Encoded effective dates: 2026-01-01, no end specified". One line, no timeline. |
| Axiom | home, rule file excerpt | Each rule has a `versions:` list and every version starts with `effective_from` (the one shown starts in 2008). This is the "time-aware" claim, visible as data. |
| Axiom | home, ticker strip under the hero | Not versions, but a single moving line of citations. Decoration, see F. |
| Flocta | home "How much did we save", a four-week bar chart W1 to W4 | Change over time as four labelled bars with a percent against the earlier week. Simple and readable. |

I did not find a diff view or a history timeline on either site in the pages I opened. Axiom shows effective dates only as a field.

## C. Discussion, review, confidence

| Site | Page and element | What it does |
|---|---|---|
| Axiom | home, step 4 | A four-box strip: Encode, Checks, Compare, AI review. Each box gets a tick as it passes. A failed check shows a small red panel with "The test expects 115.95, this draft gives 11,595.00". Then draft 2 passes. This is a review state shown as a sequence. |
| Axiom | app, banner above the graph | "Run unavailable." followed by the plain reason the rule cannot run. No hiding of the failure. |
| Axiom | /validation | Prose on how work is checked, a list of outside calculators it is compared against, and two honest lines: "Two more are not connected yet", and that some mismatches are "not yet explained". Buttons "Contribute an oracle" and "Report a discrepancy". |
| Axiom | /docs | Labels such as "IMPLEMENTED" and "Assurance: unvalidated_candidate / development_unsigned" on each stage. |
| Flocta | none found | No review or discussion area on the pages I opened. |

I found no comment thread or discussion area on Axiom's home, app, validation, docs or blog pages. The nearest things are the "Report a discrepancy" button (not clicked) and the status labels.

## D. How the messy to ordered story is told

**Flocta tour (opened from the "Watch product tour, 70 seconds" button, I watched about 40 seconds):**
1. Scattered single letters in white boxes drift and snap into a headline on a dark green field.
2. A cloud of dots with a counter (a euro amount) and a list of five cost causes (Models, Context, Tool Calls, Retries, Infrastructure) where the current one is bold and the others fade.
3. The product screen on a pale landscape.
4. A fan of white papers.
Typography is one heavy grotesque for headlines and a monospace for small facts. Colour is green and white with one pale accent. Corner brackets frame key elements. Motion is the message: disorder is shown, then it is resolved, one thing at a time. The tour is a video, so none of it is cheap to copy as is.

**Axiom home scroll story (8 dots at the bottom left, I saw steps 1 to 7):**
1. A library aisle picture; one red book comes forward.
2. The statute page with a thin red line scanning down the text.
3. A grid of small boxes, each a provision with its address (`us / statute / 7 / 2017 / a`), one lit.
4. Text plus the Encode, Checks, Compare, AI review strip.
5. Text with tinted phrases joined to rule lines.
6. A graph of rule boxes where numbers fill in and the result ($182) appears last.
7. Grey dot clusters for other laws, one lit.
Typography pairs a serif for statute text and headings with a monospace for small labels and a sans for body. Colour is warm paper, one rust accent, near black. The left column holds one sentence and one link; the right column holds one picture. Everything moving carries meaning: the red line is "reading", the tint is "this phrase became this line", the numbers filling in is "computing". Not decorative: the tint, the link line, the caption, the tick strip and the test panel. Decorative: the dotted background tree and the ticker.

## E. Patterns to copy (5)

### 1. Phrase to mark link inside the expanded row
- **What:** original grant text on the left, our requirement marks on the right. A phrase in the text is tinted when a mark quotes it, and clicking or focusing the mark scrolls to and tints that phrase. A caption says what the mark means.
- **Seen:** Axiom home, step "Every part of a rule can be traced back to its primary source".
- **Maps to:** the expanded row in the matrix: original programme text verbatim, then requirement marks with their quotes (spec, Screen 3). The quote on each mark is the thing to find in the text.
- **Simplest build:** two columns in CSS grid. Render the text as a string; for each mark with a quote, find the quote with `indexOf` and wrap it in a `<mark>` (split the string into parts in React, never inject HTML, which the spec forbids). Selecting a mark sets one state value `activeMark`; the matching `<mark>` gets a class. Skip the curved line; a tint plus a numbered badge on both sides does the job and works with a keyboard. If a quote is not found, say "quote not found in text" on the mark instead of faking a link.

### 2. Check strip as the review state
- **What:** a row of small boxes, each with a tick, a cross or a dash, ending in one verdict.
- **Seen:** Axiom home step 4 (Encode, Checks, Compare, AI review); the failed test panel there.
- **Maps to:** the requirement cells already in the matrix (check, question mark, cross, info). In the expanded row, repeat them as a strip for the chosen programme: Applicant, Region, Size, Timing, Costs, with one "possible fit" verdict at the end.
- **Simplest build:** a flex row of `<li>` items with a text label and a symbol (symbol plus word, never colour alone, as design-rules.md requires). No animation needed; it exists already in our cells.

### 3. Say what could not be done, in the table's own voice
- **What:** a plain banner or line stating what failed and why, and honest status words ("encoded", "not connected yet", "unvalidated").
- **Seen:** Axiom app "Run unavailable." banner; /validation "not connected yet" and "not yet explained"; /docs "Assurance" labels.
- **Maps to:** the spec's failure modes and `notes` array from /api/matrix: "Not checked yet", keyword fallback, tender check failed, "some checks may be missing". Also the expert view label "grouped automatically".
- **Simplest build:** a `notes` list above the table in a plain bordered box with `role="status"`, and a small status word per row. This is already in the spec; Axiom confirms it is credible to a sceptical reader.

### 4. Status field with dates for a programme
- **What:** one labelled row "Status" and "Effective from, no end specified", in a small details list next to the item.
- **Seen:** Axiom app, detail panel (Verification status, Encoded effective dates); the `effective_from` list in the rule file on the home page.
- **Maps to:** programme status over time, for example ZIM paused. Show "Status: paused (since DATE)" with the source link, and on the watch list "prepare now".
- **Simplest build:** a `<dl>` in the expanded row, using dates from the data. No timeline widget. If we only know the current status, show only that. Do not invent history we do not have.

### 5. Number next to its reason (optional, small)
- **What:** a figure with its basis on the same line, example data labelled "(example)".
- **Seen:** Flocta, "Saved" card with euros paid against list price, and the "(example)" tags.
- **Maps to:** the score column: show the score with one short reason on hover, as the spec says, and label any demo data as demo.
- **Simplest build:** a `title` plus visible text for the reason; a `(demo)` suffix wherever data is a sample.

## F. What not to copy

| Thing | Where | Why not |
|---|---|---|
| Scroll-driven story with pinned scenes | Axiom home | Needs scroll handling code and is hard to make keyboard and reduced motion safe. Our flow is three screens, not a story. |
| Curved connector lines drawn over cards | Axiom home | Needs measuring element positions; breaks on resize. A tint plus a badge gives the same link. |
| The 70 second video, scattered letters, dot clouds | Flocta tour | Video production or canvas animation. It does not explain a table. |
| Corner bracket frames on every element, grid paper background | Flocta | Decoration on every block; against our rule on borders and soft effects. |
| Ticker strip of citations, faint dotted tree behind the hero | Axiom | Decoration only. |
| Large heading text, tight letter spacing | Flocta hero and sections | Oversized hero headline and crushed spacing are on our AI tells list. |
| Map and graph explorer, zoom and minimap | Axiom app | Needs a graph library and fits a rule network, not a ranked table. |
| Count-up odometer numbers | Axiom /coverage | Animation for its own sake, and numbers must stay readable (tabular, static). |
| Dark section on a light page | Axiom home | Fine for them; adds a second palette to maintain, and we allow one accent. |

## What this means for the page, in one paragraph

Copy the idea, not the show: the expanded row is where Axiom's best idea lives, a source text and a machine reading side by side with a visible link between a phrase and a mark. Everything else we need is already in the spec (status words, fallbacks). Keep plain CSS, one accent colour, a serif or plain body for the original text so it reads as quoted material, and a monospace only for small labels and codes.

## Not covered

Flocta: the last 30 seconds of the tour, the "More usage" tab, Use cases, FAQ and /waitlist (a sign-up form, deliberately not opened). Axiom: step 8 of the home story, the demo apps themselves (not opened), the blog posts, /team, /overview, GitHub. No comment or discussion feature was seen on either site, so we have no reference for that part of our expert view; it needs our own design.
