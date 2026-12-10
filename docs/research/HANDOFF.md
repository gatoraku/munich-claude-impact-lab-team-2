# Research handoff (2026-12-10, pre-kickoff)

Owner session: Claude Code (Hugo). Researchers: Grok, Kiro, OpenCode, Command Code. Each one writes ONE file in `docs/research/` in its own worktree. No product code today in this phase.

## Where we are
Team 2, Claude Impact Lab Munich. Build 09:30-17:00, repo link due 16:45, 2-minute live demo, no slides. About 6 build hours. Everything in the repo must be written today and be MIT. See `CLAUDE.md`, `docs/ideation.md`, `docs/research-prompts.md`.

## Working direction (to be confirmed by the team, do not treat as final)
A real website where a user pastes an SME or startup URL. We scrape it and output **functions and analysis** about the company. The first idea was a grant matcher ("grant CV"). The new question is broader: what do we extract from a company site, how do we group it into useful analysis lenses (funding is one lens), and how does a business reach and use it, including what it can embed on its own site.

The team is still defining what to search for and how to group it. Your research feeds that decision. Give options with evidence, not one pre-decided answer.

## Focus groups
| Agent | Focus | Output file |
|---|---|---|
| Grok | Market and go-to-market: who builds this already, how they offer and reach customers, pricing, what customers install or embed. Use live web and X/Reddit/HN. | `docs/research/grok-market.md` |
| Kiro | The data: what to extract from a company website, how to group it into analysis lenses and a JSON profile schema with evidence and confidence, plus scraping and legal guardrails (GDPR, robots, ToS, AI Act). | `docs/research/kiro-profile-taxonomy.md` |
| OpenCode | Feasibility: how to scrape and analyse in under 2 hours of build (fetch/reader APIs, JS-heavy sites, Claude structured output, hosting), which free data sources and APIs really work. Test them live, report status codes. | `docs/research/opencode-feasibility.md` |
| Command Code | Product surface: what the output screens and functions are, the 2-minute demo flow, the embeddable surface (script-tag widget, iframe, badge, API, shareable report, Claude skill) and how to build the thinnest version of each. | `docs/research/cmdcode-product-surface.md` |

## Rules (all agents)
1. Fetch origin. Work only in your own worktree and write only your own output file. Do not edit CLAUDE.md, README.md or other agents' files. Do not push, do not merge.
2. No product code. Research notes only. Small throwaway scripts that test an API are fine, keep them under `docs/research/scratch/<your-name>/`.
3. Never read or print keys. Never put secrets in files.
4. Every factual claim gets a source URL and the date you checked it. Vendor claims are marked "vendor claim". Prices and numbers: say where from.
5. Time-box: 25 minutes. Write the file early, then improve it.
6. End your file with: **Recommendation for the 6-hour build** (max 5 bullets, ordered), then three headings: **Ran and saw / Inferred / Not verified**.
7. Max 400 lines. Tables over prose. If a question cannot be answered, say so.
8. When done, run in your pane: print the last line `DONE: <your file path>, <git head sha>`. DONE is a claim until the owner checks the commit.

## Owner will do next
Compare the four reports, drop contradictions, write one synthesis for the team (what to scrape, the groups, the stack, the demo), and ask the team to choose.
