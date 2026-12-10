# Landing critique (build/landing, 10 Dec 2026)

Seen in a real browser: 1440 px (page 2,099 px tall at a 733 px viewport, about 2.9 screens) and 390 px (iframe, 388 px wide). Shots: landing-1440-top/story.jpg, landing-390-top/story.jpg.

Works
- GrantMax name and one sentence come first; Max waves beside them (decoration, aria-hidden, never gold). The address field and button stay the main action, directly under the hero.
- Read / Check / Match each show a real piece of a saved run (kiutra.com): extracted services, profile slots with one "To confirm", three programme rows with the real status marks.
- Header says GrantMax plus tagline; Database map is a live link to /map.
- Independence line, footer and sources block are untouched. No EU emblem, closed ring, twelve stars or gold on blue (the seven-star arc is the existing own mark).

Weak
- Match row marks are mostly "?" (a real kiutra run has few confirmed marks). Honest, but not a wow. The example on the right ("Result preview") still shows green ticks, so two matrix previews sit on one page.
- Two stars arcs at 390 px (existing mobile arc, plus Max): crowded top.
- Hero is calm, not "impressive": no motion beyond Max's own idle wave. A RunAcross run was tried and dropped: at the start it showed Max clipped at the left edge.
- Check and Match cards are not interactive; they look editable but are not.
- The sticky result preview was made static (it slid over the story).

Not done
- Kiro's scanner sample under the address field is not on this branch, so no overlap checked.
- Header links raised to 44 px height; other small targets in the form (existing) not audited.

## Round 2: opening intro and one hero (10 Dec 2026)

Seen in a real browser. Frames (animation frozen at 0.1 s, 1.0 s, 1.7 s): intro-1440-1/2/3.jpg, intro-390-1/2/3.jpg.

Built
- `app/components/Intro.tsx`: 19 plain CSS "papers" (call, PDF, news clipping, form; placeholder titles only, no logos) fill the screen, then slide off left and right in a stagger while the paper background fades and the landing shows. Transform and opacity only, 2.2 s, `aria-hidden`, `pointer-events: none`.
- Skip: visible "Skip intro" button, or any click or key press (so Tab or typing into the field also ends it). 3 s safety timeout.
- Once per tab (`sessionStorage`), none on `?demo=1` unless `?intro=1`, none under reduced motion (final state at once). Checked in the browser: first load plays, second load in the same tab does not, `?demo=1` does not, `?demo=1&intro=1` does. The address field is the element under the pointer during the intro.
- One hero: Max (Pip) beside one h1 "Find your website. Find the best grants." plus one line. The old h1, the GrantMax wordmark block, the fixture result preview and the stars arc are gone. One h1 on the page. The only matrix preview is the Match card from the saved real run.

Weak
- Max is not "in the cleared middle": he stays in the hero at top left, next to the headline and field; the pile hides him, then reveals him. A centred Max would need a different hero layout.
- The Skip button sits over the "Matrix" step tab for 2 s.
- Reduced motion checked only by reading the code path, not with the OS setting on.
- Dev overlay showed a hydration warning from a browser extension adding attributes to `<body>` in `layout.tsx`; not from this change.
- The Match card is still mostly "?" marks (real data).

## Round 3: blue Max (10 Dec 2026)

Shots: max-blue-looks-1440/390.jpg, max-blue-beam-1440.jpg, max-blue-landing-1440/390.jpg. Numbers in max-design.md.

- Pip is the production look; the lab still lists Tip and Puff for comparison, with the same colours.
- Lantern is gone at 32 px (seen in the lab); beam shows in the read pose.
- The independence line sits under the hero text, beside Max, at 13 px muted ink.
- Weak: the beam is a flat yellow triangle (1.5:1 on paper, outline carries it). Navy eyes on blue are 3.05:1, fine for decoration only. Max sits two inches under the header's seven-star arc; the rule only names the footer one. The lab's "Three looks" row puts three Maxes side by side, which is a lab view, not a page group.
- Not checked: reduced motion with the OS setting, a real 390 px device, the beam sweep in motion.
