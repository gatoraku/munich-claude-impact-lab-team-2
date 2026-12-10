/**
 * Our own star arc: seven uneven five-point stars on a shallow open arc (about 160 degrees),
 * a rising curve with the whole lower side open. Navy on paper via currentColor. Never a closed
 * circle, never twelve stars, never gold, never on a blue field (docs/spec-design.md).
 * Decorative only: always aria-hidden, meaning is carried by the text beside it.
 */

const BASE_SIZES = [10, 14, 18, 22, 18, 14, 10];
const ANGLES = [170, 143, 117, 90, 63, 37, 10];
const CX = 60;
const CY = 108;
const RX = 68;
const RY = 62;

function starPoints(cx: number, cy: number, outer: number): string {
  const inner = outer * 0.382;
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push((cx + r * Math.cos(a)).toFixed(2) + "," + (cy + r * Math.sin(a)).toFixed(2));
  }
  return pts.join(" ");
}

const STARS = ANGLES.map((deg, i) => {
  const a = (deg * Math.PI) / 180;
  const cx = CX + RX * Math.cos(a);
  const cy = CY - RY * Math.sin(a);
  return { points: starPoints(cx, cy, BASE_SIZES[i] * 0.8), key: deg };
});

// Tight box around all seven stars (plus stroke), so the end stars are never clipped and no empty band sits under the arc.
const XY = STARS.flatMap((s) => s.points.split(" ").map((p) => p.split(",").map(Number)));
const PAD = 1.5;
const MIN_X = Math.min(...XY.map((p) => p[0])) - PAD;
const MIN_Y = Math.min(...XY.map((p) => p[1])) - PAD;
const VB_W = Math.max(...XY.map((p) => p[0])) + PAD - MIN_X;
const VB_H = Math.max(...XY.map((p) => p[1])) + PAD - MIN_Y;
const VIEWBOX = [MIN_X, MIN_Y, VB_W, VB_H].map((n) => n.toFixed(2)).join(" ");

/** `size` is the width; the height follows the arc's own proportions. */
export function Stars({ size = 120, lit = 7, className }: { size?: number; lit?: number; className?: string }) {
  const litCount = Math.max(0, Math.min(7, Math.round(lit)));
  return (
    <svg width={size} height={Math.round((size * VB_H) / VB_W)} viewBox={VIEWBOX} className={className} aria-hidden="true" focusable="false" style={{ color: "inherit", display: "block" }}>
      {STARS.map((s, i) =>
        i < litCount ? (
          <polygon key={s.key} points={s.points} fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
        ) : (
          <polygon key={s.key} points={s.points} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        ),
      )}
    </svg>
  );
}

/** The single-star small form, for bullets. Same shape as the stars in the arc. */
export function Star({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false" style={{ color: "inherit", display: "inline-block", verticalAlign: "-0.12em" }}>
      <polygon points={starPoints(12, 12, 10)} fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}
