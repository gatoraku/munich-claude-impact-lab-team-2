# Max, the GrantMax mascot: design note

Max is a small, original star character. He nods to Europe through one friendly five-point star shape, not through the flag. Everything is drawn in code (inline SVG and a CSS module). No library, no font, no image file.

## Three silhouettes (all three are built, see /max-lab)

The owner asked to see the best three, so each idea is a `look` prop on the same rig, with the same poses and the same motion.

1. **Pip** (`look="pip"`, the default): a chubby rounded star (inner radius 57 percent of the outer) as the body, with separate tiny legs under the two lower points and small arms under the side points. Reads as "a star who walks". Most legible at 32px because the star outline stays whole.
2. **Tip** (`look="tip"`): a round core with five soft petals. The lower two petals are the legs, the side petals are the arms, so the star itself moves when he runs or waves. Most "character" per pixel; the visible joints make him look like a little wooden puppet.
3. **Puff** (`look="puff"`): a very soft, pillow-like star (inner radius 71 percent, large corner rounding) with a bigger face, tiny arm nubs and no legs. He hops instead of running. Closest to the animated bot avatars on libraries.dev; calmest of the three.

## Which one and why

Recommended: **Pip**. The star silhouette is never broken by a pose, so he stays recognisable at 32px in a header, and the separate legs make the run cycle read clearly. Tip is the most fun but its jointed petals look busy below 64px. Puff is the most calm but reads as a blob, not a star, at small sizes. The owner picks; switching is one prop.

## Shared parts

- Body: cream to soft white radial gradient (#FFFDF8 to #EBDDC8), navy outline (#14213D, the ink token), an inner shade overlay, a soft highlight top left, a ground shadow. Coral cheeks (#F08A7A).
- Face: two big eyes with highlights, a small smile, a blink every 4.2s.
- Accessory: a small lantern, "the search lamp". In the read pose he lifts it and sweeps a soft cone of light.
- 3D feel: the rig is stacked SVG layers (back limbs, body, face, front) inside a CSS perspective box. Each layer sits at its own translateZ, and the rig sways a few degrees in Y, so the face moves more than the body (parallax). The happy jump spins him once in Y; the face layer has backface-visibility hidden, so the back of the star is blank, like a real object.
- Poses: idle, run, read, think, happy, oops, wave.

## Staying clear of the EU flag and emblem

- One star, never twelve, never a ring or an arc of stars around him.
- Cream and navy, never yellow or gold; never on a blue field.
- He has a face, limbs and a lantern: a character, not a symbol.
- Never next to the words "European Union" as a logo.
- Never shaped or placed like a rating star; never the only progress signal (text always says what is happening); always aria-hidden.

## Motion rules

Transform and opacity only. Loops are the mascot's equivalent of the loader (motion-and-craft rule 3 allows the loader to run longer); one-shots (happy jump, oops shake) are under 900ms and use cubic-bezier(0.23, 1, 0.32, 1) for the rise. Under prefers-reduced-motion, or with the lab's "Force reduced motion" switch, every animation is off and Max holds a still version of the pose; RunAcross shows him standing at the end of the line instead of running.

## Libraries the owner listed

shadcn/ui, 21st.dev, Magic UI, Aceternity, React Bits, Motion Primitives, Animate UI, Cult UI, affectUI and libraries.dev were used as reference for patterns only (idle breathing and thinking dots from bot avatars, layered parallax, spring-like rise). None is installed: the brief and the hackathon rules forbid new dependencies and copied code, and most of them need Tailwind and Motion, which this repo does not use.
