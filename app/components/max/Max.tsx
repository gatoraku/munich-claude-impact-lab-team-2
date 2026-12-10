"use client";

import { createContext, useContext, useId, useSyncExternalStore, type CSSProperties } from "react";
import s from "./Max.module.css";
import { INK, MAX_BLUE, MAX_YELLOW } from "./brand";

// Max, the GrantMax mascot. Decorative only: always aria-hidden, never the only signal of anything.
// Design note: docs/ui-notes/max-codex.md. Three looks share one rig so the owner can pick.

export type Pose = "idle" | "run" | "read" | "think" | "happy" | "oops" | "wave";
export type Look = "pip" | "tip" | "puff";
export const POSES: Pose[] = ["idle", "run", "read", "think", "happy", "oops", "wave"];
export const LOOKS: Look[] = ["pip", "tip", "puff"];

// Forces the still version (the lab's "Force reduced motion" switch). The media query does the same on its own.
export const MaxStill = createContext(false);

const query = "(prefers-reduced-motion: reduce)";
export function useStill() {
  const forced = useContext(MaxStill);
  const media = useSyncExternalStore(
    (cb) => { const m = matchMedia(query); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => matchMedia(query).matches,
    () => false,
  );
  return forced || media;
}

// ---- geometry (viewBox 0 0 200 220, star centre CX,CY) ----
type P = [number, number];
const CX = 100, CY = 112;
const f = (p: P) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
const toward = (c: P, p: P, k: number): P => {
  const dx = p[0] - c[0], dy = p[1] - c[1], l = Math.hypot(dx, dy);
  return [c[0] + (dx / l) * k, c[1] + (dy / l) * k];
};
// Polygon with every corner rounded by a quadratic curve that starts k units before the corner.
function roundPoly(pts: P[], k: (i: number) => number) {
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const c = pts[i];
    d += `${i ? "L" : "M"}${f(toward(c, pts[(i + n - 1) % n], k(i)))}Q${f(c)} ${f(toward(c, pts[(i + 1) % n], k(i)))}`;
  }
  return d + "Z";
}
const polar = (deg: number, r: number): P => [CX + r * Math.sin((deg * Math.PI) / 180), CY - r * Math.cos((deg * Math.PI) / 180)];
const star = (R: number, r: number) => Array.from({ length: 10 }, (_, i) => polar(i * 36, i % 2 ? r : R));

const PIP = roundPoly(star(88, 50), (i) => (i % 2 ? 12 : 24));
const PUFF = roundPoly(star(86, 61), (i) => (i % 2 ? 18 : 28));
// A petal for the Tip look, pointing at `deg`. Points are rotated here, not by a transform, so every petal shares one gradient field.
const PETALS = Object.fromEntries([0, 72, 144, 216, 288].map((deg) => {
  const rot = ([x, y]: P): P => polar(deg + (Math.atan2(x - CX, CY - y) * 180) / Math.PI, Math.hypot(x - CX, y - CY));
  return [deg, roundPoly([[CX - 28, CY - 38], [CX, CY - 92], [CX + 28, CY - 38]].map((p) => rot(p as P)), (i) => (i === 1 ? 16 : 6))];
}));

type Rig = {
  body: string | null; // null = core circle plus petals
  armL: P; armR: P; handL: P; handR: P; // shoulder and hand
  legs: [P, P] | null; // hips, for drawn legs
  shadowY: number; face: number;
  vars: Record<string, string>; // per-look pose angles used by the CSS
};
const RIGS: Record<Look, Rig> = {
  pip: { body: PIP, armL: [24, 94], armR: [176, 94], handL: [14, 120], handR: [186, 120], legs: [[86, 160], [114, 160]], shadowY: 209, face: 1, vars: { "--read": "-110deg", "--wave": "130deg" } },
  tip: { body: null, armL: polar(288, 42), armR: polar(72, 42), handL: polar(288, 90), handR: polar(72, 92), legs: null, shadowY: 195, face: 1, vars: { "--read": "-38deg", "--wave": "34deg" } },
  puff: { body: PUFF, armL: [28, 98], armR: [172, 98], handL: [18, 122], handR: [182, 122], legs: null, shadowY: 206, face: 1.16, vars: { "--read": "-110deg", "--wave": "130deg" } },
};

const CREAM = "#FFFDF8";
const origin = (p: P): CSSProperties => ({ transformOrigin: `${p[0]}px ${p[1]}px` });

type Props = { pose?: Pose; look?: Look; size?: number | string; className?: string };

export default function Max({ pose = "idle", look = "pip", size = 96, className }: Props) {
  const still = useStill();
  const compact = typeof size === "number" && size <= 48;
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rig = RIGS[look];
  const fill = `url(#${id}b)`;
  const w = typeof size === "number" ? `${size}px` : size;
  const cls = [s.max, s[pose], s[look], compact && s.compact, still && s.still, className].filter(Boolean).join(" ");
  const box = "0 0 200 220";

  const bodyShape = (extra?: { fill: string; stroke?: string }) =>
    rig.body ? (
      <path d={rig.body} fill={extra?.fill ?? fill} stroke={extra?.stroke ?? INK} strokeWidth={extra?.stroke === "none" ? 0 : 5} strokeLinejoin="round" />
    ) : (
      <circle cx={CX} cy={CY} r={50} fill={extra?.fill ?? fill} stroke={extra?.stroke ?? INK} strokeWidth={extra?.stroke === "none" ? 0 : 5} />
    );
  const petal = (deg: number) => <path d={PETALS[deg]} fill={fill} stroke={INK} strokeWidth={5} strokeLinejoin="round" />;
  const stub = (a: P, h: P) => (
    <>
      <path d={`M${f(a)}L${f(h)}`} stroke={INK} strokeWidth={7} strokeLinecap="round" />
      <circle cx={h[0]} cy={h[1]} r={5.5} fill={CREAM} stroke={INK} strokeWidth={3} />
    </>
  );
  const [hx, hy] = rig.handR;

  return (
    <span aria-hidden="true" className={cls} style={{ width: w, fontSize: `calc(${w} / 10)`, ...rig.vars } as CSSProperties}>
      <svg viewBox={box} className={s.ground}>
        <defs>
          <radialGradient id={`${id}s`}>
            <stop offset="0" stopColor={INK} stopOpacity="0.22" />
            <stop offset="1" stopColor={INK} stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse className={s.shadow} cx={CX} cy={rig.shadowY} rx={52} ry={8} fill={`url(#${id}s)`} />
      </svg>
      <span className={s.float}>
        <span className={s.rig}>
          {/* back layer: legs and arms (one SVG holds the shared gradients) */}
          <svg viewBox={box} className={s.back}>
            <defs>
              <radialGradient id={`${id}b`} gradientUnits="userSpaceOnUse" cx="80" cy="72" r="140">
                <stop offset="0" stopColor="#BDE7FF" />
                <stop offset="0.58" stopColor={MAX_BLUE} />
                <stop offset="1" stopColor="#3E8FC2" />
              </radialGradient>
              <linearGradient id={`${id}d`} gradientUnits="userSpaceOnUse" x1="50" y1="40" x2="160" y2="200">
                <stop offset="0.45" stopColor={INK} stopOpacity="0" />
                <stop offset="1" stopColor={INK} stopOpacity="0.14" />
              </linearGradient>
              <radialGradient id={`${id}h`}>
                <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor={MAX_YELLOW} stopOpacity="0.72" />
                <stop offset="1" stopColor={MAX_YELLOW} stopOpacity="0.12" />
              </linearGradient>
            </defs>
            {look === "tip" && <circle cx={CX} cy={CY} r={50} fill={fill} stroke={INK} strokeWidth={5} />}
            {rig.legs?.map((h, i) => (
              <g key={i} className={`${s.limb} ${i ? s.legR : s.legL}`} style={origin(h)}>
                <path d={`M${f(h)}L${h[0] + (i ? 2 : -2)} 199`} stroke={INK} strokeWidth={8} strokeLinecap="round" />
                <ellipse cx={h[0] + (i ? 5 : -5)} cy={202} rx={10} ry={5.5} fill={INK} />
              </g>
            ))}
            {look === "tip" && (
              <>
                <g className={`${s.limb} ${s.legL}`} style={origin(polar(216, 42))}>{petal(216)}</g>
                <g className={`${s.limb} ${s.legR}`} style={origin(polar(144, 42))}>{petal(144)}</g>
              </>
            )}
            <g className={`${s.limb} ${s.armL}`} style={origin(rig.armL)}>
              {look === "tip" ? petal(288) : stub(rig.armL, rig.handL)}
            </g>
            <g className={`${s.limb} ${s.armR}`} style={origin(rig.armR)}>
              {look === "tip" ? petal(72) : stub(rig.armR, rig.handR)}
              {/* the search lamp, hanging from the right hand */}
              {!compact && <g className={s.lantern} style={origin(rig.handR)}>
                {pose === "read" && <path className={s.cone} d={`M${hx + 6} ${hy + 19}L${hx + 120} ${hy - 22}L${hx + 120} ${hy + 64}Z`} fill={`url(#${id}c)`} stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />}
                <path d={`M${hx - 6} ${hy + 7}Q${hx} ${hy - 5} ${hx + 6} ${hy + 7}`} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
                <rect x={hx - 9} y={hy + 6} width={18} height={5} rx={2} fill={INK} />
                <rect x={hx - 8} y={hy + 10} width={16} height={18} rx={4} fill={MAX_YELLOW} stroke={INK} strokeWidth={3} />
                <ellipse cx={hx} cy={hy + 20} rx={3} ry={5} fill={INK} />
                <rect x={hx - 9} y={hy + 27} width={18} height={4} rx={2} fill={INK} />
              </g>}
            </g>
          </svg>

          {/* body layer */}
          <svg viewBox={box}>
            {look === "tip" && petal(0)}
            {rig.body ? bodyShape() : <circle cx={CX} cy={CY} r={47.5} fill={fill} />}
            {rig.body && bodyShape({ fill: `url(#${id}d)`, stroke: "none" })}
            {!compact && <ellipse cx={74} cy={74} rx={16} ry={9} transform="rotate(-32 74 74)" fill={`url(#${id}h)`} />}
          </svg>

          {/* face layer: sits forward for parallax, hidden from behind */}
          <svg viewBox={box} className={s.face}>
            <g transform={`translate(${CX} 110) scale(${rig.face}) translate(${-CX} -110)`}>
              <Face pose={pose} compact={compact} />
            </g>
            {pose === "think" && !compact &&
              [[146, 42, 4], [160, 28, 5.5], [177, 14, 7]].map(([x, y, r], i) => (
                <circle key={i} className={s.dot} style={{ animationDelay: `${i * 0.2}s` }} cx={x} cy={y} r={r} fill={CREAM} stroke={INK} strokeWidth={2.5} />
              ))}
            {pose === "oops" && !compact && (
              <path className={s.mark} d="M150 34q0-12 12-12t12 11q0 7-8 10-4 2-4 7M162 62v.5" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
            )}
          </svg>
        </span>
      </span>
    </span>
  );
}

function Face({ pose, compact }: { pose: Pose; compact: boolean }) {
  const eyes: P[] = [[82, 104], [118, 104]];
  return (
    <>
      {!compact && [70, 130].map((x) => <ellipse key={x} cx={x} cy={123} rx={8} ry={4.5} fill={MAX_YELLOW} stroke={INK} strokeWidth={1.5} />)}
      {pose === "happy" ? (
        eyes.map(([x, y]) => <path key={x} d={`M${x - 8} ${y + 3}Q${x} ${y - 9} ${x + 8} ${y + 3}`} fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />)
      ) : (
        <g className={s.pupils}>
          {eyes.map(([x, y]) => (
            <g key={x} className={s.eye}>
              <ellipse cx={x} cy={y} rx={pose === "oops" ? 6.5 : 8} ry={pose === "oops" ? 7.5 : 11} fill={INK} />
              {!compact && <circle cx={x - 2.5} cy={y - 4} r={3} fill="#fff" />}
              {!compact && <circle cx={x + 3} cy={y + 4} r={1.4} fill="#fff" />}
            </g>
          ))}
        </g>
      )}
      {pose === "oops" && <path d="M73 88l14 3M127 88l-14 3" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />}
      {pose === "happy" ? (
        <path d="M90 120Q100 122 110 120Q108 133 100 133Q92 133 90 120Z" fill={INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      ) : pose === "oops" ? (
        <path d="M91 127q3-4 6 0t6 0t6 0" fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />
      ) : pose === "think" ? (
        <path d="M95 126h10" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
      ) : (
        <path d="M92 123Q100 130 108 123" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
      )}
    </>
  );
}
