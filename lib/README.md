# How the code is organised

Each file does one job. Most have a test next to them, called `name.test.ts`. Pages are in `app/`, and each API route in `app/api/` only checks the input and calls one of these files.

| Step | Files |
|---|---|
| **Read the company** | `website.ts` reads the site, `profile.ts` turns it into a profile, `credibility.ts` collects public facts, `places.ts` finds the German state |
| **Find tenders and grants** | `ted.ts` searches tenders, `grants.ts` searches grants, `first-look.ts` does both without Claude |
| **Check the fit** | `match.ts` compares requirements and proves every quote, `score.ts` and `eligibility.ts` turn that into one answer, `pipeline.ts` runs the whole check |
| **Funding knowledge** | `funding.ts` holds the expert's rules, `facts.ts` the researched amounts |
| **Past contracts** | `fields.ts` tells which field a contract is in, so that cleaning is compared with cleaning and IT with IT. `competition.ts` finds similar contracts and winners, `history.ts` earlier rounds of the same tender |
| **Countries** | `countries.ts` is the table of countries with their files, currency and credit line. `search-en.ts` (tenders), `awards-en.ts` (past winners) and `grants-abroad.ts` do the search outside Germany, `access.ts` reads who may bid at all, `uk.ts` and `north-america.ts` read the notices |
| **Help to win** | `partners.ts` finds companies to bid with, `outreach.ts` drafts a message to them, `calendar.ts` saves the deadline, `coach.ts` suggests improvements, `pack.ts` writes the export |
| **Join the platform** | `registry.ts` keeps the profiles that companies publish |
| **Where both sides meet** | `calls.ts` keeps the calls that offices publish, who is interested, and the answers for everyone |
| **For public offices** | `buyer.ts` checks a tender before it is published, `buyer-fits.ts` finds companies that may fit, `buyer-report.ts` writes the report, `buyer-value.ts` reads typed euro amounts |
| **Shared** | `types.ts` is the data format shared by backend and screens, `claude.ts` makes every Claude call, `http.ts` handles limits and errors, `requests.ts` checks input, `wording.ts` keeps our wording careful, `examples.ts` describes the saved results |

**Two rules**
1. Claude reads and writes text. Code checks quotes, counts, calculates and decides.
2. Partner and winner names, their links and all market numbers come from official notices, never from Claude.
