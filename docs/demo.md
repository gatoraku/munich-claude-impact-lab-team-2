# Demo script: one story in two minutes

_Draft for issue #17, 10 Dec 2026, updated after Vahid's review in #27. Every number below comes from the saved AWARE7 results in `data/examples.json` on `main` (saved 10 Dec, 11:23). If the live run shows different numbers, say the live ones._

**The story:** a small IT security company from Gelsenkirchen. In under a minute it sees which public contracts it could win and who won them before. Then it answers one honest "No", and sees which companies have a public record of similar work.

**Running time:** about 1:50 spoken, which leaves 10 seconds of buffer. About 270 words.

---

## Before you go on stage

- [ ] `/demo` open on the start screen, on the public link **and** on localhost as a fallback
- [ ] Second tab with the saved AWARE7 example loaded in `/demo` (it also holds the saved past winners and companies, so the "No" beat works offline)
- [ ] Backup screen recording on the laptop's desktop (record it before 15:00)
- [ ] Form pre-filled except the company name, so typing takes 2 seconds
- [ ] Zoom the browser to 125 % so the back row can read it
- [ ] Laptop on power, notifications off, wifi checked

---

## The script

| Time | On screen | Say |
|---|---|---|
| **0:00–0:12** | Start screen | "Small companies miss public money because finding it takes too long. Thousands of tenders, over a thousand funding programmes. So we built one check for both." |
| **0:12–0:20** | Type **AWARE7 GmbH**, "penetration testing and IT security", 24 months. Click **Check**. | "AWARE7 is a small IT security company in Gelsenkirchen. Name, what they do, how long. That's it." |
| **0:20–0:35** | **First look:** the company facts. A few seconds later the grants appear below; point at them. | "In seconds, from public data only: their register number from the Impressum, and that a company with this name has won 3 public IT security contracts. A few seconds later, the grants: from the German research tax credit to EU cybersecurity calls." |
| **0:35–0:55** | Open the **Sächsische Staatskanzlei** tender: the requirement list | "Claude reads every requirement and checks it against the company. ISO 27001 certificate required: met, and this is the exact sentence from the notice. Our code checks that every quote is really there. Turnover is still open, so we say so." |
| **0:55–1:10** | Open the **Deutsche Bundesbank** tender: framework contract for penetration tests, deadline 29 December | "The best match: a Bundesbank framework for penetration tests, closing on the 29th. Last time the Bundesbank bought this, usd AG won, out of 24 bids. Real winners, from the EU's official tender data." |
| **1:10–1:35** | On the first requirement, the reference in English, click **No**. The six companies appear. Point at one proof link. | "Now the honest part. Do they have a pen-test reference in English for a public client? Say no. Here are six companies that won places in a penetration-test contract for another public bank, with links to the official notice. These companies have a public record of similar work. We haven't asked them. We still have to ask about English." |
| **1:35–1:50** | Back to the start screen | "Built today with Claude Code, on more than 1,500 funding programmes and calls and 5,000 past awards, all public data. Free, open source, and an estimate, not a verdict. Thank you." |

**What changed after review (#27):** Vahid's beat with the six companies is now the high point near the end. The "met" beat stays, because ISO 27001 is marked met on the Sächsische Staatskanzlei tender (on the Bundesbank tender every point is still open). The 31-December grant warning was cut, because it no longer appears in the saved results; grants are now one line, shown a few seconds after the first look.

---

## Lines to keep exact

- Say **"we found no other"**, never "there is no other" (see #21). Other products also cover tenders and grants.
- Say **"estimate"**, never "you are eligible". Only the buyer or the funding body decides.
- Say "a company with this name has won", not "AWARE7 won", unless we have confirmed it is the same company.
- For the six companies, say exactly: **"These companies have a public record of similar work. We haven't asked them."** Never call them partners, or say they are available or willing to work with you. They may also bid themselves.

## If something breaks

| Problem | Do this, and keep talking |
|---|---|
| The live call takes more than 5 seconds | Switch to the saved-example tab: "Here's the result we ran this morning." |
| The page doesn't load at all | Play the backup recording and talk over it. |
| A judge shouts out their own company | "Let's try it." Run the first look, which needs no key and takes 2–3 seconds. Go back to AWARE7 for the requirement check. |

## Likely judge questions

| Question | Answer |
|---|---|
| "Other tools already cover tenders and grants. Why you?" | "We start with Germany: 1,309 federal and state programmes, checked against a funding expert's rules, and free. We found no other tool that does that from one company profile." |
| "How do you know Claude isn't making things up?" | "Claude has to quote the notice for every requirement, and our code checks that each quote is really there. The score is calculated in code, not by Claude." |
| "Is this legal advice?" | "No. It's an estimate with sources. Only the buyer or funding body decides." |
| "What's next?" | _Fill in from the README "What's next" section once the team agrees._ |

## Still to decide (team)

- [ ] **Who presents?** One speaker; a second person drives the laptop.
- [ ] **AWARE7:** ask them for an OK, or say on stage that it is "an example from public data".
- [ ] **Team name** (due today).
- [ ] Rehearse once on `/demo`: check that "No" on the Bundesbank tender still shows the six companies, and that the Staatskanzlei tender still shows ISO 27001 as met.
