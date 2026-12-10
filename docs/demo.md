# Demo script: one story in two minutes

_Draft for issue #17, 10 Dec 2026. Every number below comes from the saved AWARE7 results in `data/examples.json` (saved 10 Dec, 11:07). If the live run shows different numbers, say the live ones._

**The story:** a small IT security company from Gelsenkirchen. In under a minute it sees which public contracts it could win, who it is up against, and one grant deadline it must not miss.

**Running time:** about 1:50 spoken, which leaves 10 seconds of buffer. About 270 words.

---

## Before you go on stage

- [ ] App open on the start screen, on the public link **and** on localhost as a fallback
- [ ] Second tab open on the saved example (`GET /api/examples`), already scrolled to AWARE7
- [ ] Backup screen recording on the laptop's desktop (record it before 15:00)
- [ ] Form pre-filled except the company name, so typing takes 2 seconds
- [ ] Zoom the browser to 125 % so the back row can read it
- [ ] Laptop on power, notifications off, wifi checked

---

## The script

| Time | On screen | Say |
|---|---|---|
| **0:00–0:15** | Start screen | "Small companies miss public money because finding it takes too long. Germany puts out thousands of tenders and over a thousand funding programmes. Most small firms never look. So we built one check for both." |
| **0:15–0:25** | Type **AWARE7 GmbH**, "penetration testing and IT security", 24 months. Click **Check**. | "AWARE7 is a small IT security company in Gelsenkirchen. Name, what they do, how long. That's it." |
| **0:25–0:45** | **First look:** the company facts | "In two seconds, from public data only: their register number and VAT ID from the Impressum, and that a company with this name has won 3 public IT security contracts, most recently in November. Every fact links to its source." |
| **0:45–1:10** | **Tenders.** Point at the top one: Deutsche Bundesbank, framework contract for penetration tests, deadline 29 December | "The best match is a Bundesbank framework contract for penetration tests, closing on the 29th. And here's who they're up against: the last time the Bundesbank bought this, usd AG won, out of 24 bids. We show the real winners from the EU's official tender data." |
| **1:10–1:30** | Open the **Sächsische Staatskanzlei** tender: the requirement list | "Claude reads every requirement and checks it against the company. Here: ISO 27001 certificate required. Met, and this is the exact sentence from the notice. Our code checks that every quote really is in the notice. The turnover proof is still open, so we say so, and suggest a joint bid with a partner." |
| **1:30–1:45** | **Grants:** the red "urgent" card | "And on the grant side, one warning they'd never have seen: R&D from 2022 can still get the German research tax credit, but only if the claim reaches the tax office by 31 December. That's three weeks away." |
| **1:45–2:00** | Back to the start screen | "Built today with Claude Code, on 1,500 grants and 5,000 past awards, all public data. It's free, it's open source, and it's an estimate, not a verdict. Thank you." |

---

## Lines to keep exact

- Say **"we found no other"**, never "there is no other" (see #21). Scalebiz and Adjudica also cover tenders and grants.
- Say **"estimate"**, never "you are eligible". Only the buyer or the funding body decides.
- Say "a company with this name has won", not "AWARE7 won", unless we have confirmed it is the same company.

## If something breaks

| Problem | Do this, and keep talking |
|---|---|
| The live call takes more than 5 seconds | Switch to the saved-example tab: "Here's the result we ran this morning." |
| The page doesn't load at all | Play the backup recording and talk over it. |
| A judge shouts out their own company | "Let's try it." Run the first look, which needs no key and takes 2–3 seconds. Go back to AWARE7 for the requirement check. |

## Likely judge questions

| Question | Answer |
|---|---|
| "Scalebiz does this for €39 a month. Why you?" | "They cover more countries. We found no German federal or state grants in their sources. That's where we start: 1,309 programmes and a funding expert's checks, free." |
| "How do you know Claude isn't making things up?" | "Claude has to quote the notice for every requirement, and our code checks that each quote is really there. The score is calculated in code, not by Claude." |
| "Is this legal advice?" | "No. It's an estimate with sources. Only the buyer or funding body decides." |
| "What's next?" | _Fill in from the README "What's next" section once the team agrees._ |

## Still to decide (team)

- [ ] **Who presents?** One speaker; a second person drives the laptop.
- [ ] **AWARE7:** ask them for an OK, or say on stage that it is "an example from public data".
- [ ] **Team name** (due today).
- [ ] Do the screens show the Bundesbank past winners and the urgent grant card? If not, cut those beats or show them in the saved-example tab.
