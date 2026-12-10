# Muse — Product surface, demo script, build order, visual identity (2026-12-10)

Focus: product screens, demo script, build order, visual identity for a website that analyses a pasted SME or startup URL (grant navigator from `docs/ideation.md`). Checked 2026-12-10 against HANDOFF, CLAUDE.md and ideation. No product code claim in this file.

Agent Reach calls made 2026-12-10: `agent-reach channels`; `agent-reach web search "Förderdatenbank API funding"`; `agent-reach github search "foerderdatenbank grant Germany"`; `agent-reach youtube search "Forschungszulage R&D tax credit Germany"`; `agent-reach web read "https://www.foerderdatenbank.de/FDB/Content/DE/FAQ/05-export-foerderdatenbank.html"`; Reddit search returned UPSTREAM_BROKEN (not used). Cited sources: https://www.foerderdatenbank.de/FDB/Content/DE/FAQ/05-export-foerderdatenbank.html (XML export, CC BY 4.0, checked 2026-12-10) and https://github.com/New-Life-Digital/foerderdatenbank-mcp (about 2,500 programmes via public XML export, checked 2026-12-10).


## 1. Product surface

Flow: Input -> Live progress -> Confirm-or-correct profile -> Analysis results by lens -> Export / share.

### 1.1 User key functions

| Function | What the user does | What happens | Demo use |
|---|---|---|---|
| Paste URL and run | Types or pastes a company URL, presses Run | Starts scrape, profile build, matching | Core demo action |
| Confirm or correct profile | Sees 8-10 profile fields with evidence and confidence | Clicks Yes, or edits one field, presses Confirm | Shows human control and accuracy |
| View results by lens | Switches lens tabs: Funding fit, R&D tax credit, Tenders, Next steps | Same profile, different ranking and reasons | One shell, four views |
| Copy report | Presses Copy | Copies full Markdown report to clipboard | Live hand-off moment |
| Download Markdown | Presses Download | Downloads `.md` file with profile, matches, deadlines | Take-home artifact |
| Share link | Presses Share | Copies a URL with the report id in it | Second-screen sharing |
| Re-run | Presses Re-run with same or new URL | Clears run state and starts again | Recovery from a bad scrape |
| Compare two companies | Adds a second URL, presses Compare | Side-by-side table of both profiles and match scores | Nice-to-have, not in hour-3 demo |

### 1.2 Screen 1: Input

One field, one button. Nothing else.

```
+----------------------------------------------------+
| GRANT NAVIGATOR                     [ Demo URL ]   |
+----------------------------------------------------+
|  Paste your company website                        |
|  +--------------------------------------------+    |
|  | https://your-company.de                  |    |
|  +--------------------------------------------+    |
|  [  Find my funding  ]                            |
|                                                    |
|  Safe for demo: your-company.de | your-startup.com|
|  We only read public pages. No login needed.       |
+----------------------------------------------------+
```

Key functions on this screen: paste URL, pick a safe demo URL, start run, re-run after a typo.

### 1.3 Screen 2: Live progress

Steps that tick off. Each step shows its source count. If a step fails, it shows the fallback.

```
+----------------------------------------------------+
| Analysing example-company.de              [ Cancel ]|
+----------------------------------------------------+
|  [x] Fetching pages        6 pages read            |
|  [x] Building profile      9 fields, 2 uncertain   |
|  [>] Matching programmes   42 programmes checked   |
|  [ ] Scoring fit           hard rules then soft    |
|  [ ] Writing next steps    documents + deadlines   |
|                                                    |
|  Reading: /  /about  /products  /technology        |
+----------------------------------------------------+
```

Key functions: cancel, see page list, see where it is stuck, re-run.

### 1.4 Screen 3: Confirm-or-correct profile

A table. Each row shows the field, the value, the evidence, and the confidence.

```
+----------------------------------------------------+
| Did we understand this company right?              |
+----------------------------------------------------+
| Sector          Software (SaaS)      [high]        |
|  evidence: /products "cloud HR"                    |
| Size            20-50 staff          [medium]      |
|  evidence: /about "our team of 32"                 |
| Location        Munich, Bavaria      [high]        |
|  evidence: /imprint "Munich"                       |
| R&D activity    Yes, own platform    [medium]      |
|  evidence: /technology "we build..."               |
|                                                    |
| [ Yes, looks right ]  [ Correct below ]            |
+----------------------------------------------------+
```

Key functions: yes, edit one field, confirm, go back, re-run with a different URL.

### 1.5 Screen 4: Analysis results by lens

One header, four lens tabs. Each lens shows the same top programmes but ranked and explained for that lens.

```
+----------------------------------------------------+
| example-company.de  | Profile confirmed | [Share]  |
+----------------------------------------------------+
| [Funding fit] [R&D credit] [Tenders] [Next steps]  |
+----------------------------------------------------+
| 1. EXIST / Forschung  [STRONG FIT]                 |
|    Why: Munich + R&D + team under 250               |
|    Deadline: rolling   Amount: up to 1M             |
|    [ Why this fits ] [ Before you apply ]           |
| 2. go-digital / BAFA  [GOOD FIT]                   |
|    Why: software product, digitalisation            |
| 3. Bayern digital     [POSSIBLE FIT]               |
|    Missing: LOB letter before start                 |
+----------------------------------------------------+
```

Key functions: switch lens, open why-it-fits, open before-you-apply checklist, copy report, download Markdown, share link, re-run, compare.

### 1.6 Screen 5: Export

A plain Markdown preview and three buttons.

```
+----------------------------------------------------+
| Export your report                                 |
+----------------------------------------------------+
| # Grant report: example-company.de                   |
| ## Profile (confirmed)                             |
| ## Top matches                                     |
| ## Next steps                                      |
| ## Sources                                         |
| [ Copy report ] [ Download .md ] [ Share link ]    |
+----------------------------------------------------+
```

Key functions: copy, download, share, re-run, compare. Export uses the confirmed profile, so edits on Screen 3 change the file.

## 2. Two-minute demo script

Total: 120 seconds. Presenter stands at a laptop. Projector shows only the product screens. No slides.

| Time | Says (short, spoken) | Clicks / shows | If it breaks |
|---|---|---|---|
| 0-10s | "Paste any company website. We find its funding." | Points at Screen 1, URL field empty | Nothing to break |
| 10-20s | "I will use a normal company site, a Munich software firm that lists its product, team, and imprint." | Types the safe demo URL (see below) | Autocomplete finishes the URL |
| 20-25s | "Press Run." | Presses Find my funding | Can press Re-run |
| 25-50s | "We read the public pages. Then we build a profile with evidence for each field." | Screen 2, steps tick, page list grows | Cached progress runs the same speed |
| 50-75s | "Did we get the company right? Edit anything. That is the whole trick: the user stays in control." | Screen 3, highlights one medium-confidence row, clicks Yes | Edit one field to show control, then Confirm |
| 75-105s | "Now the matches. Strong fit first, each with the reason and the deadline. Four lenses: funding, R&D credit, tenders, next steps." | Screen 4, opens Why this fits, switches one lens tab | Cached results show the same three matches |
| 105-120s | "Copy or download the report. Give it to Claude and it fills the application. Thank you." | Presses Copy, shows clipboard toast, presses Download | Link to the saved cached report |

### 2.1 Safest example URL types

Use a plain, fast, server-rendered company site. Avoid JS-heavy or bot-blocked sites.

| Safe type | Why it is safe | Example shape |
|---|---|---|
| Static company site with /about, /products, /imprint or /kontakt | Has the three signals the profile needs: product, team, location | company.de with clean footer |
| Munich or Bavaria SME with tech wording | Matches Bavarian programmes in the seed data | software, hardware, or engineering SME |
| Site that loads in a normal browser with no login wall | Scraper and human see the same text | No cookie wall that blocks fetch |
| Small site, under 20 pages | Fetch finishes in seconds | No blog with 500 posts |

Avoid for the live run: sites behind Cloudflare bot checks, sites with no imprint, sites with only a landing-page PDF, audience members shouting long URLs. For those, jump to the cached example.

### 2.2 Fallback: cached example

If scraping fails live, do not debug on stage. Use the cached example.

1. Press Re-run with the cached URL.
2. Show the same Screen 2 to Screen 4 flow from cache.
3. Say: "Live scrape is down, so this is the same company cached ten minutes ago. The steps are identical."
4. End with Copy and Download working on the cached report.

Cache rule: the cached result is built the same morning from the same code path. It is not hand-written. If the scrape fails again, show the saved Markdown file directly.

## 3. Six-hour build order

Windows are clock times. Checkpoints are the team decision points.

| Clock | Work | Checkpoint |
|---|---|---|
| 09:30-10:00 | Freeze scope: seed 12-15 Bavarian and federal programmes, fix the 10 profile fields, pick the safe demo URL | Decision: programme list and profile schema locked |
| 10:00-11:00 | Build scrape to profile: fetch pages, call Claude for structured profile with evidence and confidence | Hours 1: profile from a real URL on screen |
| 11:00-12:30 | Build matcher: hard rules, soft score, lens ranking; seed data in one file | Hour 3 checkpoint: working demo at 12:30. URL to profile to three matches with reasons |
| 12:30-13:30 | Build confirm-or-correct screen and the four lens tabs | Checkpoint: edits change the export |
| 13:30-14:30 | Build export: copy report, download Markdown, share link; add re-run | Checkpoint: presenter can finish the demo without scrolling |
| 14:30-15:30 | Rehearse the 2-minute script twice, fix the slowest fetch, set the cached fallback | Checkpoint: two clean runs in a row |
| 15:30-16:45 | Polish text, README, licences, deadline checks; submit link at 16:45 | Checkpoint: link submitted, no code changes after |

### 3.1 Must-have vs nice-to-have

| Must-have by 12:30 (hour 3) | Nice-to-have after 12:30 |
|---|---|
| Paste URL, live progress, confirm-or-correct, three matches with why-it-fits and deadlines | R&D tax-credit estimate with a money range |
| One lens: funding fit | Three more lenses: R&D credit, tenders, next steps |
| Copy report and download Markdown | Share link, re-run, compare two companies |
| Cached example that always works | Live scrape of any audience URL |
| 12-15 curated programmes, Munich and Bavaria focus | 30-50 programmes across EU, federal, and state |

Cut rule: if hour 3 fails, drop the extra lenses and keep funding fit plus export. A working single-lens demo beats four broken tabs.

## 4. Visual identity

A clean, high-contrast, large-type web app on a white or very light grey ground with one strong dark text colour and one accent for actions and fit badges: strong fit is a filled dark badge, good fit is outlined, possible fit is muted. Body text is at least 18px, headings are short, tables have wide row padding, and each screen has one primary button. The look is calm and trustworthy, like a focused banking or public-service form, so it stays readable on a projector from the back of the room. Evidence links are plain underlines, confidence is a small word not a colour alone, and deadlines use bold text. No gradients, no dark mode, no small captions.

## Recommendation for the 6-hour build

- Freeze 12-15 Bavarian and federal programmes and 10 profile fields by 10:00; no new fields after.
- Get URL to profile to three matched programmes working by 12:30 before any extra screen.
- Keep one lens (funding fit) as the hour-3 demo; add R&D credit, tenders, and next steps only after.
- Ship copy report and download Markdown in the first export; share link and compare are later.
- Rehearse the 2-minute script at 14:30 with a cached fallback so a failed scrape never stops the demo.

## Ran and saw

- Read `docs/research/HANDOFF.md`, `CLAUDE.md`, and `docs/ideation.md` in this worktree on 2026-12-10 after `git fetch origin`.
- Saw HANDOFF still lists the old Command Code output file `docs/research/cmdcode-product-surface.md` and four researchers including Command Code. Your task message says Command Code is out and gives this file `docs/research/muse-product-demo.md`; this file follows your task message.
- Saw the current branch is `research/cmd` and the origin is already fetched; no merge or push done here.
- Saw ideation asks for URL to profile to confirm-or-correct to matched grants with reasoning and deadlines, plus Markdown export as nice-to-have.
- Ran Agent Reach calls listed at the top; saw the Förderdatenbank XML export is public and CC BY 4.0 and the data holds about 2,500 programmes. Reddit search failed with UPSTREAM_BROKEN and was not used.

## Inferred

- Inferred product screens from the ideation flow (input, understand, confirm, match, hand-off) and your five named screens; wireframes are a design proposal, not a built UI.
- Inferred safe demo URLs are static, fast, server-rendered company sites with /about, /products, and /imprint; this is a practical scraper judgement, not a tested fetch.
- Inferred hour-3 cut (single lens plus export) is the smallest working demo that still meets the ideation must-have; build order depends on the team keeping the freeze at 10:00.

## Not verified

- Did not test any live scrape, fetch API, or Claude structured output against a real URL; no status codes or run outputs claimed.
- Did not verify that any named programme, funding rate, deadline, or R&D credit rule is current; seed data must be checked with the Fördermittel expert and official sources.
- Did not verify projector readability, screen timings, or demo delivery; the 2-minute script and visual identity are proposals to rehearse, not observed results.
- Did not verify visual style against an existing brand or design system; no frontend code exists yet.
