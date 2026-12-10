# Munich | Claude Impact Lab – Team 2

> Working title: **Second Opinion** (not final)

Built on **Thursday, 10 December 2026** at the Claude Impact Lab, KI-Campus Tucherpark, Munich.

## Team

| Name | Role |
|---|---|
| Christoph | Producer / problem framing |
| Vahid | Data / backend |
| Hugo | Generalist / AI transformation |
| Karolina | _tbd_ |
| Paola | _tbd_ |

## Problem

Small and mid-sized companies miss public tenders and grants they could win, because finding and checking them takes too long.

## What we built

One company profile, matched against public tenders and grants. _In progress: the backend runs, the screens are still to come._

1. **First look:** enter a company name and what you are looking for. From public data only, you get company facts, open tenders and grants.
2. **Proper check:** add your website and answer a few questions. Claude checks each requirement and quotes the notice, and code confirms every quote.
3. **Competition:** for tenders, see who won similar contracts and how many bids they usually get.

## Demo

_Link / instructions for the 2-minute live demo._

## How we built it with Claude

- **Claude Code** wrote the backend, with several agents working on separate parts at the same time.
- **Claude Opus 5.5** reads the company website, picks fitting tenders and grants, and checks their requirements.

## What's next

_Next step, owner and date._

## Run it locally

```bash
git clone <repo-url>
cd munich-claude-impact-lab-team-2
cp .env.example .env   # add your own keys locally, never commit them
bun install
bun run dev
```

Data sources and their terms are in [`data/README.md`](data/README.md), and the API is described in [`docs/api.md`](docs/api.md).

## License

[MIT](LICENSE). All code in this repository was written on the day of the event by Team 2.
