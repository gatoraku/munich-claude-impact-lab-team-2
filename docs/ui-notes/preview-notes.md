# Preview + reading animation in the real flow

Branch `build/preview`. Built-by: Kiro. What changed, why, and what I saw with my own eyes.

## What the owner was missing
A user pressing the button saw a plain loading list and then a text-only scanner. There was no
picture of the website being read, so "we read your site" did not look like it. This adds a real
screenshot of the page inside the browser frame, with the star lamp sweeping over the real picture,
the real text excerpts beside it under "What we read (plain text)", and a looping sample on the landing.

## The picture: `/api/preview/screenshot`
- New route `app/api/preview/screenshot/route.ts` → `fetchScreenshot()` in `lib/reader.ts`.
- Same third party as the text read (Jina Reader), so no new privacy category and no new service.
  The address goes to `r.jina.ai` with header `x-respond-with: screenshot` (plus
  `x-respond-timing: media-idle`), which I confirmed by direct curl returns a 302 to a short-lived
  Google-Storage image URL (expires in ~4h). Verified header behaviour against the Jina docs and a
  live probe; the docs were read as untrusted data, not followed as instructions.
- Same safety as `lib/reader.ts`: `normalizeUrl` + `assertPublic` (public hosts only, no IP literals,
  nothing resolving to a private/reserved address), one shared total deadline, a per-request timeout.
- We fetch the image **server-side**, so the browser only ever talks to our own server (not Google
  Storage). We accept only `image/*`, cap the body at ~1.5 MB (refused above that), read the PNG/JPEG
  dimensions from the header, and return a self-contained `{ image: dataURL, width, height }`.
- Cached in memory for 5 minutes per address, the same idea as the text cache, so the picture and the
  profile call read the site once.

## The scanner (`app/components/motion/Scanner.tsx` + `app/globals.css`)
- When a screenshot arrives, the browser-window frame shows the **real picture** of the page. A lamp
  band (the 2px accent line + the star arc) sweeps top-to-bottom over the picture, paced by the same
  text clock that drives the reading animation.
- The real excerpts move to a labelled block, **"What we read (plain text)"**, below/beside the
  picture; the per-line text lamp and the slot→phrase wires still work there once the profile fills.
- If no screenshot arrives (fails or slow), nothing changes from today: the original text-only
  `.scan-doc` renders, with no error noise. `shot` defaulting to null drives that path.
- Honest caption kept: "The lamp shows where we read … the picture is the real page; marked phrases
  only look like facts. The profile fields are filled by the model after reading." Elapsed clock and
  Cancel are untouched (they live in `App.tsx`/`Loading.tsx`).
- Reduced motion: no lamp band, the picture and full text show statically. Verified live (below).

## Landing hero sample (`app/components/saved/PreviewSample.tsx`)
- Under the address field, a looping, labelled sample: **"Example: how a site is read (saved example,
  10 Dec 2026 — not live)"**. Saved screenshot of kiutra.com + saved excerpts, lamp looping down the
  picture while the text types in. Never claimed as live. Static under reduced motion.

## What differed between demo mode and the real flow (fixed)
Checked against the live backend on `localhost:3200` with curl, and in a real browser on my own
server (`localhost:3210`).

1. **`Final URL:` header leaked into titles and excerpts.** Live `aware7.de` and
   `wilhelm-bauschlosserei.de` come back from the reader with a leading `Final URL: …`, so the scanner
   title showed "Final URL: Zum Inhalt springen…". Demo did not show this because the saved previews
   pre-dated it. Fix: `lib/preview.ts` `clean()` now strips the inline `Final URL:` label (keeping the
   text). Saved previews regenerated from the fixed route so demo matches. Test added.
2. **The wilhelm-bauschlosserei.de Impressum comes back scrambled — it is the site, not our reader.**
   The extracted text reads "Seitenbetreiber .R lmWhlie oeicauhBsserls rssteRfneifieaßa 6 22568
   encrklFhdei…". Decoding by eye: lmWhlie→Wilhelm, oeicauhBsserls→Bauschlosserei,
   rssteRfneifieaßa→Reiffensteinstraße, encrklFhdei→Feldkirchen. The letters within each word are
   shuffled in the HTML and re-ordered with CSS (a cheap anti-scraper trick), so a sighted visitor
   reads it fine but the plain text is nonsense. Per the brief, the scanner now **skips** such pages
   rather than showing gibberish: `looksScrambled()` in `scan.ts` flags a page whose unique words are
   ≥40% mid-word-capital tokens (0% on normal German/English), and `planScan` drops it. Verified in a
   browser: the wilhelm "What we read" shows only `/` and `/leistungen`, impressum dropped, no
   scrambled tokens present.
3. **Minor, not a bug:** for kiutra the caption can say "1 page" even though four were read — the extra
   pages dedup down to the shared menu and are correctly dropped as "nothing new to show".

## Proof (real browser, my own server on :3210; model parts via ?demo=1 + saved examples)
- `preview-landing-1440.png`, `preview-landing-390.png` — landing with the looping hero sample.
- `preview-scanner-1440.png`, `preview-scanner-390.png` — scanner with the **real kiutra screenshot**
  in the frame, lamp sweeping, "What we read" text below.
- `preview-scanner-real-1440.png` — non-demo run on my keyless server: the real screenshot API is
  called live; the keyless `/api/profile` then errors with a clear message (expected on my box).
- `preview-scanner-filled-1440.png` — profile filled, slot→phrase wires drawn to the found words.
- `preview-scanner-reduced-1440.png` — prefers-reduced-motion: reduce; no lamp band (verified
  `.shot-lamp` absent), picture + full text static.
- `preview-scanner-wilhelm-1440.png` — scrambled Impressum skipped; clean text only.

## Not verified
- The **real** picture-in-scanner on the live backend (:3200): that server runs the integration branch,
  which does not have this screenshot route, and my own server has no model key. I proved the live
  screenshot API end to end by curl (1280×1280 PNG) and in a non-demo browser run, and the full
  demo-mode scanner with the real saved picture; I did not see the picture and a real model-filled
  profile together in one process.
- The text-only **fallback view** is the pre-existing `.scan-doc` branch, unchanged by this work and
  reached when `shot` is null; verified by code, not re-screenshotted here.
