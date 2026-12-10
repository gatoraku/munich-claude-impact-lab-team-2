# Design references 2: {Tech: Europe} and etn.

Read on 10 Dec 2026 by opening both sites in Chrome (read only, nothing submitted, no cookie banner appeared). These are our notes, not copies. Earlier notes: docs/design-references.md on branch research/design-refs. Rules: docs/design-rules.md.

## Read this first: the two sites are not "official"

The owner asked for an institutional European look. **Neither site is institutional.** Both are dark, tech-startup sites that say "Europe" in words. That is a useful negative result: they show how to hint at Europe without the EU flag, and what *not* to take (the techy look). The "official" feeling has to come from our own paper, serif, and sober layout (the Axiom direction), plus the few European signals below.

| Site | What it is | Look |
|---|---|---|
| techeurope.io ({Tech: Europe}) | A community, hackathon and events network. Redirects to `/?after-date=2026-12-09`, which is the same page. | Black page, ASCII art, monospace, dashed boxes |
| etnshow.co (European Technology Network, "etn.") | A daily live tech show, hosts in London. Founded Oct 2025. | Black page, huge white grotesque headline, photo, one red word |

## A. How each says "European"

| Site | Where | What |
|---|---|---|
| etn. | Hero, left, above the headline: the logo "etn" in a rounded heavy lowercase, inside a loose ring of white five-point stars (about 10 small to medium stars, the last one a big star replacing the dot after "n"). About 80px wide. | Own abstract motif. It *echoes* the EU ring of stars but is not the emblem: no blue, no gold, not twelve, uneven star sizes, broken ring. The logo is an SVG (`aria-label="ETN logo"`). |
| etn. | Page name and text "European Technology Network", "Europe's daily live technology show" | Europe is said in words, not drawn. |
| {Tech: Europe} | Name, and the line "a community that spans 38 countries" | Words only. The picture background is ASCII-art city skylines and clouds, which is not a map or flag. |
| Both | No EU flag, no EU emblem, no blue and yellow pair, no map found | Nothing drawn from official EU material that I could see. |

I saw no flags and no map on either page. etn. is the only one with stars.

## B. Colour

Computed values on etn. (read from the page). {Tech: Europe} values are estimated from screenshots only (script access was blocked on that URL).

| | etn. | {Tech: Europe} (estimated) |
|---|---|---|
| Background | `#000000` | near black, about `#08080a` |
| Text | `#ffffff`; secondary grey `#9a9a9a` and `#8a8a8a` | light grey, about `#e8e8e8` |
| Accent | red `#f04e4d` on the word "LIVE". I also saw it blue (about `#3b78e7`, from a screenshot) on a later load, so the accent changes. | none; white only |
| Count | black, white, grey, one accent: 4 | black and white only: 2 |
| Contrast | white on black 21:1; grey `#9a9a9a` on black about 8:1 | high |

Takeaway: both are monochrome with one accent at most. Not a European palette. Dark mode is the opposite of what we want.

## C. Type

| | etn. | {Tech: Europe} |
|---|---|---|
| Headline | A paid wide grotesque "abcSchengen" (name noted; a family named after the Schengen area), weight 700, uppercase, very large (cap height about 100px at 1470px width, so roughly 130px type), tight leading, two lines | ASCII-art logotype, not text |
| Body | same family, 16px, weight 500 | monospace, about 14px |
| Small labels | JetBrains Mono 11 to 12px, weight 500 or 700, **uppercase, 2px letter spacing** (nav "MANIFESTO GUESTS CONTACT US NEWSLETTER", the "OFF AIR 11:43 AM" clock) | none |
| Line length | the copy is hidden text for search; the visible page has almost no paragraphs | about 60 characters, one centred column about 680px wide |
| Numbers | a live clock with the show hours "MON-FRI 12:00-15:00 UK" | "38 countries" in a sentence |

## D. Layout

- **etn.:** one full-screen hero, no scrolling (page height equals the window, 733px). A thin top bar with four uppercase mono links. A bottom bar with the clock on the left and six icon cells divided by hairlines on the right. A right strip scrolls partner logos (Airwallex, Chargebee, Framer, ElevenLabs and others) in grey. The photo is black and white with scan lines.
- **{Tech: Europe}:** one narrow centred column, 680px, framed in a dashed line. Order: five links, logotype, two sentences, a newsletter box, a "Trusted by" logo row, "Upcoming events" (empty: "No upcoming Events"), footer with Imprint, Terms & Conditions, Work at. Very sparse.
- **What carries "official" here:** a partner logo row on both ("Trusted by", the scroll strip), times and dates, an Imprint link (legally required in Germany), terms. Not seals, not long footers. Both are short.

## E. Components we could reuse

| Component | Built how | Reuse? |
|---|---|---|
| Section title in the border: `---- Trusted by ------` | A label sitting on a dashed line, mono | Idea only: a title set into a rule. Use a solid 1px line in our colour, not dashes. |
| Logo or partner row | Equal-height grey logos, separated by a thin bar `\|` | Yes, for a "Sources" row (TED, EU funding portals, ministries), as plain text names unless we have rights to the logos. |
| Hairline-divided cell bar (etn. bottom) | Cells with 1px dividers, no fill, no radius, no shadow | Yes for a filter or summary bar. Border only. |
| Status line "OFF AIR, time, hours" | Small mono, grey dot, uppercase | Idea: a quiet status line, for example "Data as of 10 Dec 2026, 14 programmes". Use sentence case, not uppercase. |
| Cards, tags, tables, badges | **None on either site** | Nothing to take. |

## F. Trust and legal

I only saw what is on the two home pages. Facts:

- Neither page has a disclaimer about the EU. Neither says "not affiliated with the EU".
- Neither uses the EU emblem or flag.
- They avoid a government look by being dark, loud and commercial, with a seed-round story (etn.: a $1.6 million round, July 2026, in the hidden text) and a logo strip of companies.
- Only {Tech: Europe} has Imprint, Terms & Conditions.

**Legal point.** My understanding, not checked against the official text on this run: the EU flag, the ring of twelve gold stars on blue, and the EU emblem are protected, and third parties must not use them in a way that suggests EU endorsement or that they are an EU body. I did not open the EU's own rules page, so please have the owner session or a lawyer confirm before launch.

What to do:
1. Do not draw twelve stars in a ring, and do not combine blue with gold stars. etn.'s ring of white stars on black is the near edge of what is fine; we should stay clearly further away than they do.
2. Use an own motif (section H): a single star or a row of three, not a ring.
3. Show one visible line on every screen, in the footer at least: "Independent service. Not affiliated with the European Union or any funding body. Results are a first reading, not advice."
4. Say "EU programmes" only as text, as a topic, never in a logo. Name funders in plain text.
5. Add an Imprint link, as {Tech: Europe} does. Needed for a German-run site anyway.

## G. Patterns to copy (4) and what not to copy

| # | Pattern | Seen | Maps to | Plain CSS |
|---|---|---|---|---|
| 1 | Title set into a rule line | {Tech: Europe}, "Trusted by" and "Upcoming events" | Section titles on profile review and matrix ("Your profile", "Possible fits") | `h2{display:flex;gap:12px;align-items:center}` and `h2::after{content:"";flex:1;border-top:1px solid var(--rule)}` |
| 2 | Hairline-divided bar, no fill | etn., bottom bar | Filter bar above the matrix and the summary line ("14 programmes, 5 possible fits") | `display:flex` and `border-top:1px solid var(--rule)`; each child `border-left:1px solid var(--rule)`; no radius, no shadow |
| 3 | Logo or name strip | both | Start screen, "Sources we read": names of portals, small, grey. Gives the official feeling without a seal. | `display:flex;flex-wrap:wrap;gap:8px 24px;color:var(--muted)` |
| 4 | Single own star mark next to the name | etn., logo | Header on all three screens, and as a small bullet for "possible fit" rows | Inline SVG, section H |

**Do not copy:**

| Thing | Why not |
|---|---|
| Black background, scan lines, ASCII art, dashed frames | Techy, the opposite of official. Dashed lines read as a terminal. |
| Huge uppercase headline | On our AI-tells list (oversized hero, crushed spacing), and it shouts. |
| Uppercase mono labels with wide spacing everywhere | Fine for one clock, too techy as a system. Use at most for tiny table column heads. |
| A ring of stars | Too close to the EU emblem (section F). |
| Red or blue accent that changes | Our rule is one accent. |
| Partner logos we do not have rights to | Looks like endorsement. Names as text only. |
| Paid typeface | Not allowed: system fonts only. |

## H. Starter palette, type stack and star

Estimated contrast values, to check with a tool before launch.

```css
:root {
  --paper:  #faf8f3;   /* page, warm off-white */
  --panel:  #ffffff;   /* table and cards */
  --ink:    #14213d;   /* text, deep navy; about 15:1 on paper */
  --muted:  #5b6475;   /* secondary text; about 5.5:1 */
  --rule:   #d9d5c9;   /* hairlines */
  --accent: #1f3f8f;   /* one accent: links, focus, star; about 9:1 */
  --star:   #b58a1b;   /* only for the star mark; antique gold, not EU yellow #ffcc00 */
  --ok: #1f6f43; --warn: #8a5a00; --no: #9b2c2c;  /* status text, always with a symbol and word */

  --serif: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
  --sans:  system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --mono:  ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  --radius-s: 2px; --radius-m: 4px; --radius-l: 8px;
}
```

Use: serif for headings and quoted programme text, sans for table and controls, mono only for codes and small facts. Body 16px, line length 60 to 70 characters, headings 28, 22, 18px.

The navy accent is the "European" note; paper and serif give the official feel; the gold only appears in the star, small.

**Star motif.** One five-point star in a row of three with a rule line, or alone before the product name. Not a ring.

Inline SVG (viewBox `-10 -10 20 20`):

```html
<svg viewBox="-10 -10 20 20" width="14" height="14" aria-hidden="true">
  <path fill="currentColor" d="M0 -10L2.25 -3.09L9.51 -3.09L3.63 1.18L5.88 8.09L0 3.82L-5.88 8.09L-3.63 1.18L-9.51 -3.09L-2.25 -3.09Z"/>
</svg>
```

CSS only:

```css
.star{width:14px;height:14px;background:var(--star);
  clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)}
```

Divider with three stars: three `.star` in a flex row with `::before` and `::after` rule lines on each side.

## Not covered

- {Tech: Europe}: the sub pages (Hackathons, The Sandbox, Opportunities, Conference, Partnerships, Imprint, Terms) were not opened; script access was blocked on the `?after-date` URL, so its colours and sizes are estimates from screenshots. The page with the date query showed the same content as the plain URL as far as I could tell, with an empty events list.
- etn.: Manifesto, Guests, Contact, Newsletter not opened (forms). The FAQ text is in the page but hidden from view. I saw the accent as red and, once, blue; I did not work out the rule behind it.
- The EU's own rules on emblem use were not read.
