/** One five-point star path centred at (cx, cy) with outer radius r. Our own shape, drawn as inline SVG. */
export function starPoints(cx: number, cy: number, r: number): string {
  const inner = r * 0.42;
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}

/** Open arc positions: seven stars on about a 170-degree rising arc, never a closed ring. */
export function arcPositions(width = 220, height = 90) {
  const cx = width / 2, cy = height - 14, radius = width * 0.42;
  const sizes = [10, 14, 18, 22, 18, 14, 10];
  return sizes.map((size, i) => {
    const a = Math.PI + (i / (sizes.length - 1)) * Math.PI * 0.94; // 180deg down to ~11deg: open at both ends
    return { x: cx + radius * Math.cos(a), y: cy + (height * 0.58) * Math.sin(a), size };
  });
}
