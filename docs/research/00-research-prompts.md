# Research Prompts

Ready-to-paste prompts for Claude (with web search or deep research on). Each one stands alone. Ordered by priority, so start at the top. Background: [ideation.md](../ideation.md).

**Suggested split:** 1 + 3 data/backend · 2 policy-engine/rules · 4 + 7 Fördermittel expert (as a fact-check) · 5 + 6 front end / profile step · 8 after the demo works.

---

## 1. Machine-readable grant data sources (most urgent: seeds the database)

```
I'm building a prototype that matches companies to public funding programmes in Germany and the EU. List every source of grant/funding programme data that can be accessed programmatically or scraped reliably: official APIs, open data downloads, RSS feeds, structured portals. Cover at least: the Förderdatenbank des Bundes, the EU Funding & Tenders Portal (incl. its search API), TED (public tenders), Bavarian state programmes (StMWi, Bayern Innovativ, LfA Förderbank), KfW. For each: URL, access method (API/download/scrape), auth needed, data format, which fields are available (title, eligibility, sector, funding rate, max amount, deadline, application link), update frequency, licence/terms of reuse. Flag which ones are usable within a 4-hour hackathon build. Cite sources.
```

## 2. Grant data model (eligibility as structured rules)

```
Design a relational database schema for public funding programmes that supports automatic eligibility matching against a company profile. Base it on real eligibility criteria used in German and EU programmes: company size (EU SME definition: employees, turnover, balance sheet), age of company, legal form, location/state, sector (NACE codes), project type (R&D, digitalisation, hiring, export, sustainability), funding type (grant, loan, tax credit, equity), funding rate, max amount, de-minimis rules, combinability with other aid, deadlines (fixed call vs. rolling). Give the tables, key fields, a sample of 5 real programmes encoded in the schema, and a simple scoring approach (hard exclusions vs. soft fit). Keep it implementable in SQLite.
```

## 3. Seed dataset for the demo

```
Compile a list of 30–50 currently open or recurring funding programmes relevant to startups and SMEs in Bavaria/Germany, spanning EU, federal and state level. Focus on: tech/software, health tech, climate/cleantech, manufacturing/Industry 4.0, and early-stage founders. For each give: name, funding body, level (EU/federal/state), target group, key eligibility criteria, funding type and rate, max amount, deadline or "rolling", official URL. Output as a table I can convert to CSV. Only include programmes you can verify with a source; mark anything uncertain.
```

## 4. R&D tax credit (Forschungszulage)

```
Explain Germany's Forschungszulage (R&D tax credit) as it stands in December 2026: who is eligible, what counts as eligible R&D (Frascati criteria), eligible costs (own staff, contract research, depreciable assets if applicable), current rates and caps, the two-step process (BSFZ certificate, then tax office), typical processing times, and common reasons for rejection. Then give me 5–8 yes/no screening questions a tool could ask (or answer from a company website) to estimate whether a company likely qualifies and a rough benefit estimate. Cite official sources.
```

## 5. Competitor and existing tools landscape

```
Map existing tools that help companies find or apply for public funding in Germany and the EU: free government finders (e.g. Förderdatenbank, Förderfinder), commercial platforms, AI-based grant tools, and consultancies with software. For each: what input they need from the user, how matching works, whether they help with applying, pricing, target group. Identify the gaps, especially for users who don't know what they're looking for. Conclude with 3 sentences on how a "paste your website URL, get matched grants" product would differ.
```

## 6. Website-to-company-profile extraction

```
I want an LLM to read a company's website and produce a structured "funding profile" for grant matching. Define the profile fields needed (e.g. sector/NACE guess, products, technology/R&D intensity, company stage, estimated size, location, target markets, sustainability/social impact angle, hiring signals). For each field, say which website pages or signals usually reveal it and how reliable the inference is. Then write a system prompt and a JSON output schema for Claude that does this extraction and marks each field with a confidence level and the evidence it used, so the user can confirm or correct it.
```

## 7. What makes applications succeed (for the "next steps" output)

```
From the point of view of an experienced Fördermittel consultant: what are the most common reasons applications for German and EU SME funding programmes get rejected or delayed? Cover formal errors, missed deadlines, starting the project before approval (vorzeitiger Maßnahmebeginn), de-minimis issues, weak project descriptions, missing documents. Turn this into a checklist a tool can show per matched programme ("Before you apply: …"), and list the documents typically required.
```

## 8. Legal guardrails for the product itself

```
I'm building an AI tool that analyses a company's public website and recommends public funding programmes. What legal considerations apply in Germany/EU: GDPR when processing website content that contains personal data, AI Act classification of such a tool (likely risk category and transparency duties), liability for incorrect eligibility advice, and whether this could count as regulated advice (Rechtsdienstleistungsgesetz, tax advice rules for the R&D tax credit part). Give practical disclaimers and design choices that keep a prototype on the safe side.
```
