# Ideation – Kick-off Brainstorm (10 Dec 2026)

Cleaned-up notes from the team's opening discussion. Raw transcript summarised; side chatter left out.

## The idea in one line

**Grant navigator for startups and SMEs:** paste a company website, get a "grant CV" of the company, and see which public funding programmes (grants, tenders, R&D tax credits) fit – plus what to do next to apply.

## Why this problem

- There are tens of thousands of funding programmes (EU, federal, state). Nobody has an overview, least of all busy founders and SMEs.
- Existing finders (e.g. *Förderfinder*) only work if you already know exactly what you are looking for. Most people don't.
- Applying is bureaucracy nobody wants to do: documents, follow-up questions, hard deadlines. Miss a deadline and you are out.
- Many companies don't know that **R&D tax credits** exist (in Germany: *Forschungszulage* – a share of eligible personnel and external R&D costs is refunded). That is effectively a grant too.
- Framing: *digital secretary for a specialised field* / *bureaucracy as a service* / enablement for those who would otherwise be left behind.

## Domain expertise in the team

- Funding (*Fördermittel*) consulting since 2009.
- Legal background: law in general, plus AI Act and GDPR/DSGVO.
- A policy-engine background: modelling law/eligibility rules in a structured, relational way.

## Product concept

1. **Input:** a website URL (company, startup or personal domain). For the demo: take a live example from the audience.
2. **Understand the business:** Claude reads the site and builds a company profile ("grant CV").
3. **Confirm or correct:** "Did we understand your business right?" – user clicks *yes* or edits the profile.
4. **Match:** query a structured grants database (relational: programmes, eligibility criteria, sectors, funding rates, deadlines) and score fit.
5. **Output:** top matches grouped into a few niches/rounds, each with
   - why it fits (eligibility reasoning),
   - what is missing / what measures would make the company eligible,
   - the deadline and the link where to apply.
6. **Hand-off:** export the profile + chosen programme as a Markdown file the user can give to Claude (computer/browser use) to fill in the actual application.

## Ideas discussed for later (not today)

- **Application dashboard:** deadlines, open questions from the funding body, required documents, communication log.
- **Agent that files the application** via computer/browser use.
- **Downloadable Claude skill / plugin** (find → apply) as an alternative to the website.
- **Competitive scoring:** like CV scoring against a job ad – show the likely competing applicants for a tender and give hints to strengthen the application.

## Scope decisions

- Narrow enough to finish in ~6 hours of build time; one clear goal the team can align on.
- **Must have for the demo:** URL → profile → confirm/correct → matched grants with reasoning and deadlines.
- Nice to have: R&D tax-credit check, Markdown export for the application hand-off.
- Out of scope today: automated filing, dashboard, competitor analysis.
- Demo is 2 minutes live, no slides – it needs to look good visually and work on a link the audience shouts out.

## Open questions

- Which grants go into the database for the demo (EU, federal, Bavarian; which sectors)?
- How do we seed the database fast enough – curated list vs. scraped sources?
- Stack (see `CLAUDE.md`, to be decided).
