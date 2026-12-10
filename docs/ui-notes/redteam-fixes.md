# Red-team fixes (Codex NO-GO on 49aa672)

Branch `build/redteam-fixes`, cut from `build/matrix-ui-opus` at 49aa672. Checks run for every item: `bun run typecheck`, `bun test` (203 pass), `bun run build`.
Screenshots (headless Chrome, demo data, 1440 px): `redteam-keyword-1440.png`, `redteam-expert-1440.png`, `redteam-start-1440.png`.

| # | Finding | Status | What changed | How checked |
|---|---|---|---|---|
| 1 | Keyword hits look verified | Fixed | In Keywords only, a met keyword cell is a dotted circle with "≈", named "Keyword match, not checked" (table, cards, detail strip). The warning line shows in both views. The expert-view hint now reads "keyword match, not checked". | Screenshots keyword and expert. |
| 2 | Export | Skipped | Owner session (lib/export.ts). | — |
| 3 | Header links / demo session | Fixed | Links come from `links.ts` (plain same-tab anchors to /demo, /buyer, /phone, pages arrive with main); `validate.test.ts` pins the three paths. With `demo=1` the app never reads or writes sessionStorage, so the fixtures always load. | Test; start and matrix screenshots with `?demo=1` in a fresh profile. |
| 4 | Licence attribution | Fixed | Credit line per record: source name linked to the record URL, host beside it, then "Licence: CC BY-ND 3.0 DE" only for Förderdatenbank records, else "See the source page for the terms." Original text gets `lang="de"` only for Förderdatenbank records; otherwise no `lang`. Fixture credit no longer embeds the licence. | Unit tests for `licenceOf`, `langOf`. Detail panel not screenshotted (needs a click; headless run cannot). |
| 5 | Matrix validation | Fixed | `validate.ts` checks every consumed field: kind, id, title, org, level, fundingTypes, deadline, url, source, original, score (0 to 100 or null), fit, headline, summary, warning, each mark, all six expert and five keyword cells. Any failure throws the retry message. | `validate.test.ts`: 19 malformed answers (row without fundingTypes, null cell, bad mark, ...) each end in `WRONG`, never a TypeError; fixture and saved examples pass. |
| 6 | Loading | Skipped | Scanner Opus (Loading.tsx). | — |
| 7 | Profile limits / fallback | Fixed | Company name 200, address 500, description 20,000 (min 30), matching app/api/profile; description counter added. Paste mode opens only for the reader failure (422 "could not read that website") and the client's too-little-text check; network, 400, 429, 5xx and other 422 keep the address form. | Typecheck; code read. Not run against the live API. |
| 8 | Provider name | Fixed | `NEXT_PUBLIC_LLM_PROVIDER_LABEL` (empty in `.env.example`) names the provider in both disclosures; empty says "an AI model provider". | Start screenshot shows the fallback. |
| 9 | Cancel / timeout copy | Fixed | Note beside Cancel: "Cancel stops waiting; the check may still finish on the server." Abort message says the same. Matrix wait copy now "up to 90 seconds", matching the 90 s abort. | Code read. |
| 10 | Summary vs fit filter | Fixed | Summary: "likely or possible fits". New fit filter option "Likely or possible fit" lists both. | `?fit=fits` shows 4 of 6, same as the summary (4). |
| 11 | Export | Skipped | Owner session. | — |
| 12 | SafeLink host | Fixed | Every external link shows its host in brackets; `http:` adds ", not encrypted". The BSFZ link now uses SafeLink too. | Expert screenshot (watch list, BSFZ). |
| 13 | Contrast, targets, motion, language | Fixed, one part handed over | Inactive steps `#5B6475` (5.61:1, in contrast.md). Mode switch, Retry and Cancel 44 px. Phrase scroll uses `auto` under reduced motion. `lang` per record (see 4). **Elapsed timer inside the live region is in Loading.tsx/App progress line: for the owner/scanner Opus.** | Screenshot; CSS read. |
| 14 | Saved session | Fixed | Saved state is versioned (`v: 1`) and checked with the same validators on load; anything else is removed. The note says what the tab keeps; "Clear data in this tab" empties it and returns to the start. | `validate.test.ts` (old unversioned, bad row, bad answer, bad JSON all dropped). |
| 15 | Favicon clipping | Fixed | `app/icon.svg` viewBox `-16.08 -10.02 152.15 152.15`: the Stars component's tight box (-16.08 26.90 152.15 78.31), squared. | Computed from Stars.tsx geometry; all polygon points fall inside. |
| 16 | Legal | Skipped | Owner decision. | — |

## For the owner session (lib, not edited here)
- `lib/matrix.ts` tenderRow hard-codes `source: "TED, Tenders Electronic Daily"`, also for national notices from oeffentlichevergabe.de (`data/tenders-national.json`). Set the source per record. The host beside the link already shows the real site.
- No record carries a language or licence field. Adding `language` (and optionally `licence`) to grants and tenders in lib/types and lib/matrix would replace the source-name guess in `app/components/validate.ts` (`licenceOf`, `langOf`).
- Licence wording differs: the brief and the fixture say CC BY-ND **3.0 DE** for the Förderdatenbank; `data/README.md` says CC BY-ND **4.0** (via CorrelAid). The UI follows the brief. Please settle one.
- `lib/http.ts` answers 422 for every user error; the paste-mode switch matches the reader message wording. A distinct status for "could not read the website" would be sturdier.
- Finding 13: the elapsed seconds counter sits inside `aria-live` (App progress line and Loading.tsx), so screen readers hear every tick. Move it out when Loading.tsx lands.
