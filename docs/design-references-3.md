# Design references 3: how six sites show software at work

Read on 10 Dec 2026 by opening each home page in Chrome (read only: no login, no forms, nothing typed or submitted, no downloads, no video played). Colours and fonts are computed values read from the page; where I only judged from a screenshot, it says so. These are our notes, not copies. Earlier notes: docs/design-references.md and docs/design-references-2.md. Our need is in docs/spec-design.md (branch origin/build/matrix-flow) and the loading addendum: stage A (reading the site, about 10 s) and stage B (database check, about 15 s), honest, calm, official, plain CSS or SVG.

## What the honesty rule means for what we can take

The API does not stream, so we know no real progress. We may show: the steps the pipeline always takes, a real elapsed clock, and real data once it arrives. We may not show counts, percentages or "found N" before the answer. Every site below was sorted into **real**, **example** (labelled sample data) and **decoration** against that rule.

## 1. boat.dev

- **Product:** cloud virtual machines ("sandboxes") for AI agents.
- **How it shows work:** pixel-art canvas scenes (58 canvas elements). One scene, captioned "your laptop → my-app", shows a small terminal box "> fix the tests", a dotted line of 14 dots running to a pixel boat, and a caption chip "reading the tests". Under it a real command `$ boat prompt my-app`. Another block shows a terminal with "Step 1 of 3" and a typed `$ boat new` with a blinking cursor.
- **Real or decoration:** the commands and "Step 1 of 3" are real product usage. The boat, waves and dotted line are decoration. The chip "reading the tests" is a scripted caption in the scene, not live output.
- **Look:** cobalt blue (about `#263fa9`) on near-white and black, Funnel Display headings (56px, weight 500), Inter body 16px, mono for commands. Two columns: picture left, short text right.
- **Most useful pattern:** a **labelled path with a dotted line between two named ends** and one short caption chip saying the current verb ("reading the tests"). For us: "Website → Profile", then "Profile → Funding database".

## 2. elbic.com (elbic by KugelAudio, German)

- **Product:** European voice AI: speech to text, text to speech, a voice agent.
- **How it shows work:** hero video with two chat bubbles, one typing live ("Loud room?" with a caret) and small waveform pills. Later a "Transcript" card for a speech-to-text demo: the reference text, a play bar "0:00 / 0:07", and a source line "Excerpt cropped and encoded as MP3 from AppTek Call-Center Dialogues, CC BY-SA 4.0". A sample call player "Sample call, recording in English".
- **Real or decoration:** the transcript is a **labelled example**: the card says "Role-played support call" and "Dataset reference transcript" and credits the dataset. Headline numbers ("93.4% of words right on support calls", "#1 on English support calls") are claims with a "Comparison and method" link. The video and waveforms are decoration.
- **Look:** black and white with a pale blue accent (about `#7cc3ea`, `#e4f4fc`), Clash Grotesk headings (about 50px), photo hero with autoplay and a "Sound on" button, a "Backed by Y Combinator, Deutsche Telekom, sipgate, smao" logo row. 105 SVGs. Dark, cinematic, techy.
- **Most useful pattern:** **an honest label on every sample**: what kind of data it is, where it comes from, what licence, and a link to the method next to every number. For us: "(example)" plus a source line under the sample in stage B's check rows, and a "How we check" link.

## 3. pumpgtm.com (PumpGTM)

- **Product:** finds sales buyers from an email or company name and automates outreach.
- **How it shows work:** a tilted calendar mock in the hero (week "Dec 7-11", events "Discovery call", "Product demo"). A chat example "Choose the next deal" with a heading "Example". A sticky bar with an email field and "Find Buyers" that follows the scroll. A big wall of customer logos with "$35M raised" lines.
- **Real or decoration:** the calendar and chat are mock data; the chat block is labelled "Example", the calendar is not. Funding amounts are claims. Glows and tilt are decoration.
- **Look:** dark navy near black, white text, blue gradient button, one lavender highlight word in the headline, Hanken Grotesk (32px h1 set in a small viewport), rounded pill nav, glass-like blur and glow. A cookie bar sits at the bottom (I left it).
- **Most useful pattern:** the **field-plus-button bar that stays visible** (our start screen has the same single job). Everything else is a counter-example: glow, gradients and a logo wall are what we avoid.

## 4. tryjet.ai (Jet)

- **Product:** an AI that operates a Mac by voice, with a speed claim against other agents.
- **How it shows work:** the first screen is one big **running clock**, "0.3 s … Since you got here." (it was at 1.4 s a moment later in the page text), with a bordered list of tasks and the seconds each took: "1.8 Answered a question", "3.0 Replayed a 31-step chore", "18.0 Found the moment in a talk". Later a "Watch. Real runs, not sped up." video block, a three-step "How it works", and a table with "Jet 2.1 s / Standard agent 49.8 s / 23.7×", with a line "Same tasks, same model, tested November 2026".
- **Real or decoration:** the clock is a **real elapsed timer** (it counts the visitor's own time on the page). The task list is benchmark data with a method note. "Real runs, not sped up" is a stated honesty rule. Nothing is faked progress.
- **Look:** white page, black text, one strong blue (`#0440eb`), IBM Plex Sans 22px bold headings and Geist body 20px, numbered section labels "01 · WATCH", hairline bordered boxes with no radius and no shadow, numbers in a mono column. Closest of the six to calm and plain.
- **Most useful pattern:** the **real elapsed clock** with a bordered list of plain steps. For us: "Working for 0:07" counting up from the real request start, which is true, plus the steps list. Also the method line under a figure.

## 5. heyclicky.com (www)

- **Product:** a desktop assistant that points at things on your screen and answers by voice.
- **How it shows work:** a screen recording with a typed prompt in a speech bubble ("heyclicky, help me make music on flstudio") that follows the video, and an idle row of audio bars that grow and shrink. Sticker-like name tags and icons float in the hero.
- **Real or decoration:** the video is a real screen recording; the bars and stickers are decoration. The bar row is the "I am listening" signal, with no data behind it.
- **Look:** pale grey `#f5f5f5`, black text, Inter (56px h1, weight 500), dotted grid paper, lowercase everywhere, playful, a "^ ω ^" face in the text. Friendly and informal.
- **Most useful pattern:** one: a **caption that says in words what the demo is doing**, kept short and typed in. Little else transfers; its tone is the opposite of official.

## 6. marblecognition.com (Marble Cognition)

- **Product:** watches how teams work and finds which work to automate, with personal data removed first.
- **How it shows work:** the best match to our expanded row. A card "On screen" shows an invoice with a customer name, address and account number, and a note. Next to it, "What Marble sees" shows the same screen with the same phrases replaced by labelled hatched blocks ("Name redacted", "Address redacted", "Account no. redacted"). On the page the sensitive phrases are tinted pink and a thin vertical line sweeps across the text, turning each tinted phrase into a grey hatched block with its label. The caption explains: the amount and the work stay readable.
- **Real or decoration:** the invoice is a made-up sample, but it is presented as a demo of the real rule, with before and after side by side and a caption saying what changed. The sweep is a meaning-carrying animation (it is "reading"). The photographs are decoration.
- **Look:** warm light grey and white cards (`#f5f5f7`, `#fafafa`), near black text (`#0b0b0c`), Satoshi 43px weight 400 headings, wide rounded cards (about 16px radius) with generous padding, pill buttons, security badges as dotted circles with a label inside ("SOC 2", "EU", "CLOUD", "TEAM"). Calm, institutional, closest to our paper look.
- **Most useful pattern:** the **scan line over real text that turns tinted phrases into labelled marks**, with a caption. That is Axiom's phrase-to-mark idea again, in motion. Warning: its "EU" badge is a ring of dots around the letters, a closed ring that we must not copy (see "what not to copy").

## Which sites fit our look

| | Fit | Why |
|---|---|---|
| Best | **Marble Cognition** | Light, warm, quiet, rounded panels, privacy and GDPR wording, sample shown beside what the system reads, tint-to-mark motion |
| Best | **Jet** | White page, one blue, hairline boxes, no shadow, plain serious numbers, real clock, a method note under each claim |
| Middle | boat.dev | Light blue, good caption and path idea, but pixel art is playful |
| Middle | elbic | European and honest about samples, but black, cinematic, autoplay video with sound, partner logos |
| Least | **PumpGTM** | Dark glow gradients, YC and customer logo wall, sales tone |
| Least | **heyclicky** | Lowercase, stickers, dotted paper, jokes: the opposite of official |

## Five patterns to copy, ranked

Each is built from what it must tell the truth about. Sketches are plain CSS or inline SVG; no dependency.

### 1. A real elapsed clock plus plain pipeline steps (Jet)
**Use:** both stages. "Working for 0:07" and the steps "usually tried" or "always done", one marked current. The clock is real; nothing else is a number.
```html
<p role="status"><span id="t">0:00</span> since you pressed the button</p>
<ol class="steps"><li aria-current="step">Reading the website</li><li>Checking grants</li></ol>
```
```js
const t0 = Date.now(); const id = setInterval(() => {
  const s = Math.floor((Date.now() - t0) / 1000);
  t.textContent = `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; }, 1000);  // clear on answer
```
```css
.steps{list-style:none;padding:0;border:1px solid var(--rule)} .steps li{padding:10px 14px;border-top:1px solid var(--rule);color:var(--muted)}
.steps li[aria-current]{color:var(--ink);font-weight:600}  /* also a word "now", not colour only */
```
Under reduced motion the clock may still tick; it is text, not motion. If the clock disturbs, update it every 5 s.

### 2. A sweep line over the real text that turns phrases into labelled marks (Marble)
**Use:** stage A **on answer**, and the expanded row. When the profile arrives, run one sweep across the real quoted text from the website: each phrase the model used turns tinted, then the matching profile field slot fills with its number badge. While waiting, only a sweep over a text that is plainly labelled "(example)" is allowed.
```css
.reader{position:relative;overflow:hidden}
.reader::after{content:"";position:absolute;top:0;bottom:0;width:2px;background:var(--accent);left:0;animation:sweep 1.2s ease-out 1 forwards}
@keyframes sweep{to{left:100%}}
mark.src{background:color-mix(in srgb,var(--accent) 14%,transparent);padding:0 2px}
@media (prefers-reduced-motion:reduce){.reader::after{display:none}}
```
Tint each phrase after the sweep passes it with `animation-delay` set per phrase from its character position (compute in React, split the string, never inject HTML).

### 3. Two labelled ends joined by a dotted line, with one verb chip (boat.dev)
**Use:** a header strip in both stages: `Website → Profile` in stage A and `Profile → Funding database` in stage B, and one chip with the verb now ("reading the pages", "comparing requirements"). The dots move only to show "in progress"; they are not a count.
```html
<svg viewBox="0 0 300 20" role="img" aria-label="Working"><line x1="0" y1="10" x2="300" y2="10" stroke="currentColor" stroke-dasharray="2 8" stroke-linecap="round" stroke-width="3" class="flow"/></svg>
```
```css
.flow{animation:flow 1.6s linear infinite} @keyframes flow{to{stroke-dashoffset:-20}}
@media (prefers-reduced-motion:reduce){.flow{animation:none}}
```

### 4. A label on every sample: kind, source, method link (elbic, PumpGTM "Example")
**Use:** stage B's placeholder rows with ticks ("checking"), the dot field caption, and the "Sources we read" strip. Every sample says "(example)" and what it stands for; every real number says where from. The dot field caption stays "Each dot stands for programmes in the database; not the exact set."
```html
<figure><div class="sample">…ten placeholder rows…</div><figcaption>Example rows, not your results. <a href="/method">How we check</a></figcaption></figure>
```
```css
.sample{opacity:.55} figcaption{font-size:13px;color:var(--muted)}
```

### 5. Source beside machine reading, same screen, before and after (Marble "On screen / What Marble sees")
**Use:** stage A as the layout while waiting: the website text slot on the left (greyed "waiting for the pages") and the empty profile slots on the right. When the answer lands, both fill in the same 60 ms stagger already in the addendum. Two columns of equal height, a quiet caption saying what stays readable and what the machine took.
```css
.pair{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.pair>section{background:var(--panel);border:1px solid var(--rule);border-radius:var(--radius-m);padding:16px}
.slot{height:1.4em;background:repeating-linear-gradient(135deg,var(--rule) 0 4px,transparent 4px 8px)} /* hatched empty slot, from Marble's redaction blocks */
.slot.filled{background:none}
```
The hatched empty slot is from Marble's redaction blocks and reads as "not yet", which is true.

## What not to copy

| Thing | Where | Why not |
|---|---|---|
| A closed ring of dots or stars around a label ("EU" badge) | Marble | Closed ring, same rule as the EU emblem in docs/spec-design.md. Use a plain bordered tag instead. |
| Partner and investor logo rows (YC, Deutsche Telekom, customers) | elbic, PumpGTM, boat.dev | Reads as endorsement; spec says no partner logos. |
| Fake counts, "$57M raised" style claims, percentages while working | PumpGTM, elbic | Our rule: no number before the answer. |
| Autoplay video, sound, scroll hijack | elbic, heyclicky | Breaks calm and reduced motion. |
| Dark theme, glow, gradient buttons, blur, tilt | PumpGTM, elbic | Techy, against the AI tells list. |
| Pixel art, stickers, lowercase jokes | boat.dev, heyclicky | Wrong tone for an official look. |
| Equalizer bars as a "thinking" signal | heyclicky, elbic | Looks like progress but carries no information. |
| Speed-up claims with a ratio ("23.7×") | Jet | Fine for them, not our claim to make; only the clock idea carries. |
| Looping animation that never ends | all | Our loader stops on the last step and waits; if the request ends early, skip ahead. |

## Not covered
- I did not click Play on any video, so what the heyclicky tour and elbic's hero demo show beyond the first frames is not known. Jet's Watch, Film and Speed sections I read as text only.
- boat.dev: I saw the hero, the "Run agents inside, from outside" scene and the "Step 1 of 3" block, not the pricing or docs. Its canvas scenes are animated; I saw single frames.
- PumpGTM: I read the hero, the example chat and the customer wall. I did not open case studies or the sign-up. The cookie bar was left as shown.
- Marble: I saw the sweep only mid-way and as end state; its exact timing is unknown. I did not open "How Marble works" or "Governance".
- Hex values for elbic, Pump and Marble are the most common computed colours on the page, not a full token list.
