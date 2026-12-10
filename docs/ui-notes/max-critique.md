# Max: screenshot critique

Screenshots taken from /max-lab with headless Chrome (system Chrome driven by playwright-core from a scratch folder, nothing added to the repo). Animations were paused at a fixed time so the frames repeat.

- max-looks.png: the three looks side by side, waving (Pip, Tip, Puff).
- max-lab-1440.png, max-lab-390.png: the whole lab, every pose at 32, 96 and 240px, Pip selected.
- max-lab-1440-reduced.png: the same with prefers-reduced-motion: reduce. Every pose is still; RunAcross shows Max standing at the end of the line.
- max-run-1.png to max-run-6.png: the run cycle at 0, 73, 146, 220, 293 and 366ms (one 440ms stride).
- max-read-pip.png, max-read-tip.png, max-read-puff.png: the read pose with the lamp and the light cone.

## What looked cheap, and what changed after looking

1. Raised arms vanished. The waving hand and the lifted lamp sat behind the star's own points because the arms started under the points and were only 27 units long. Moved the shoulders to the ends of the side points, so a raised arm clears the body; read now lifts the lamp above the shoulder (-110deg) instead of out to the side.
2. Tip looked like a lollipop on a star. The core circle's outline crossed every petal. Now the outlined ring sits behind the petals and the body layer is a fill-only cover, so the joints disappear.
3. Tip still showed a pale disc. Each rotated petal had its own gradient (the SVG transform rotated the gradient too). All body pieces now share one gradient in user space, and the petals are rotated in code, not by a transform. The shade overlay is off for Tip.
4. The lab's checkbox picked up the global input style (a 30px box). Reset in the lab's own CSS.
5. At 390px the 96px column overlapped the 240px one. The mobile grid now uses fractions and the cells shrink Max to fit.
6. The light cone ran under the "Reading the website" caption. More gap in the lab.

## Still weak (not fixed)

- At 32px the lantern and cheeks turn into noise. A "small" mode that drops the lamp below 48px would help; not built.
- The 3D is a gentle sway with parallax layers; the happy spin shows the blank back of the star for a moment. It reads as a flat cut-out turning, which is the intent, but it is not real volume.
- The light cone is very faint on paper. Kept faint on purpose (no glow), but it may disappear on a projector.
- The Next dev badge ("N") shows in the screenshots; it is the dev server, not the page.
