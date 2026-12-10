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

## Problem

Small and mid-sized companies miss public tenders and grants they could win, because finding and checking them takes too long.

## What we built

**One company profile, matched against public tenders and grants in Germany and the EU.** The backend runs. The screens are in progress.

1. **Tell us about you:** company name, what you are looking for, website, city, and for how long.
2. **First look, in seconds:** public facts about the company, open tenders and grants that may fit, and who won similar contracts before. It uses public data only.
3. **A few questions** the website can't answer, such as what the money should pay for and whether the project has started.
4. **How well do you fit?** Claude compares each requirement with your profile and quotes the official text. Code checks that every quote is real, then works out the score and one answer: good possible fit, some points open, probably not yet, or we can't tell.
5. **Who won last time?** For tenders bought before, see the earlier winner and how many bids there were.
6. **Who could you win it with?** For each requirement you can't show alone, see companies that won similar public contracts, with links to the official notices.
7. **Application coach:** Claude suggests what to put first, what to improve and how you compare with past winners, and drafts the opening paragraph in German and English.
8. **Application pack:** export the requirements, a to-do list and open questions as a Markdown file.

| Data | Amount | Source |
|---|---|---|
| Grants | 1,309 German programmes and 222 open EU calls | Förderdatenbank, EU Funding & Tenders Portal |
| Open tenders | 351 saved, plus live search | TED, oeffentlichevergabe.de |
| More EU funding and tenders | 54 open calls run by EU-funded projects (cascade funding); 101 open tenders of EU institutions | EU Funding & Tenders Portal |
| Past winners | 5,000 award notices | TED |
| Curated grant facts | Status, funding rate, maximum amount and next deadline for 38 key programmes | Team research, [`data/README.md`](data/README.md) |

Numbers are from 10 December 2026. Sources and terms are in [`data/README.md`](data/README.md).

**What it can't do:** it gives an estimate, not a legal decision. Only the buyer or funding body decides, and some requirements are only in the tender documents.

**For public offices:** the same engine works from the other side. At `/buyer`, an office checks a tender before publishing it: which rules may keep small companies away, a fairer version in German, and the law behind it. In our sample of German IT contracts, 35% of lots with a known number of bids got only one.

## Demo

No slides, everything live. Run `bun install` and `bun --bun next dev`, then open <http://localhost:3000/demo>:

1. Enter **AWARE7 GmbH**, a security company with "penetration testing" as its goal.
2. See the Bundesbank's penetration-testing contract at the top, with each requirement and the official sentence behind it.
3. See who won it last time. Answer "No" to the English-language reference, and companies with a public record of similar work appear.

4. Switch to **For public offices** and open the same Bundesbank tender from the buyer's side.

The results of three companies and two tenders are saved in `data/`, so the demo also works without wifi.

## How we built it with Claude

- **Claude Code** wrote the backend, with several agents building separate parts at the same time.
- **Claude Opus 5.5**, through the Claude API, reads the company website, picks fitting tenders and grants, and checks their requirements.
- **Plain code** does everything that must be exact: checking quotes, scores, eligibility and past winners.

## What's next

From a search tool to a platform where small companies win public contracts **together**:

1. **Companies join,** so others can find them as partners. Today we only show public records and ask nobody.
2. **Teams report whether they won and why.** Public data shows winners, but not why others lost.
3. **Public offices learn from results.** The check for buyers exists; next, offices see whether fairer rules really bring more bids.

## Run it locally

You need [Bun](https://bun.sh). There is no database to set up, because the data is in `data/`.

```bash
git clone https://github.com/gatoraku/munich-claude-impact-lab-team-2.git
cd munich-claude-impact-lab-team-2
cp .env.example .env   # add your Claude API key, never commit it
bun install
bun run dev
```

Try the first look in a second terminal. It needs no API key:

```bash
curl -X POST localhost:3000/api/first-look -H 'content-type: application/json' \
  -d '{"companyName":"AWARE7 GmbH","website":"aware7.com","purpose":"penetration testing","durationMonths":24}'
```

| Command | What it does |
|---|---|
| `bun test` | Runs the tests |
| `bun run data` | Refreshes tenders and past winners |
| `bun run data:grants` | Refreshes the grants, plus the EU cascade calls and EU-institution tenders |
| `bun run data:examples` | Saves the example companies for the demo |

The API is described in [`docs/api.md`](docs/api.md).

## License

[MIT](LICENSE). All code in this repository was written on the day of the event by Team 2. The licence covers our code, not the data.
