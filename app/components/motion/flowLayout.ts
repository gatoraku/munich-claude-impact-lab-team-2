import type { Programme } from "./analysisData";

export interface Point { x: number; y: number }

export function flowLayout(programmes: Programme[], hubs: string[], width: number, height: number) {
  const centre = { x: width / 2, y: height / 2 };
  const small = width < 600;
  const ring = (a: number, x: number, y: number) => ({
    x: centre.x + Math.cos(a) * x, y: centre.y + Math.sin(a) * y,
  });
  const centres = new Map(hubs.map((h, i) => [h, ring((i + 0.5) * Math.PI / 5 - Math.PI / 2,
    width * (small ? 0.34 : 0.365), height * 0.375)]));
  const counts = new Map<string, number>();
  const resultRows = programmes.filter(p => p.rowId);
  for (const p of programmes) counts.set(p.hub, (counts.get(p.hub) ?? 0) + 1);
  // Sample independently of the golden angle. A regular stride here selects a narrow arc.
  const groups = new Map<string, { id: string; order: number }[]>();
  const near = new Set(resultRows.map(p => p.id));
  for (const [i, p] of programmes.entries()) {
    if (p.rowId) continue;
    const group = groups.get(p.hub) ?? [];
    const order = Math.imul(i ^ (i >>> 4), 0x9e3779b1) >>> 0;
    group.push({ id: p.id, order });
    groups.set(p.hub, group);
  }
  for (const group of groups.values()) group.sort((a,b) => a.order - b.order);
  const target = Math.min(780, programmes.length);
  for (let i = 0; near.size < target; i++) {
    for (const group of groups.values()) {
      if (group[i] && near.size < target) near.add(group[i].id);
    }
  }
  const counters = new Map<string, number>();
  const points = programmes.map(p => {
    const index = counters.get(p.hub) ?? 0;
    counters.set(p.hub, index + 1);
    const count = counts.get(p.hub)!;
    const a = index * 2.39996323;
    const c = centres.get(p.hub);
    const radial = Math.sqrt((index + 0.5) / count);
    // Vary the envelope by population. Unassigned records sit in the outer field.
    const size = Math.min(1, 0.42 + Math.sqrt(count) / 34);
    const r = (0.18 + 0.82 * radial) * size * (1 + 0.09 * Math.sin(3 * a + count));
    let pos = c ? { x: c.x + Math.cos(a) * r * width * 0.105, y: c.y + Math.sin(a) * r * height * 0.135 }
      : ring(a, width * (0.42 + 0.065 * radial), height * (0.43 + 0.055 * radial));
    if (p.rowId) {
      const i = resultRows.indexOf(p);
      const angle = -Math.PI / 2 + i * 2 * Math.PI / resultRows.length;
      pos = ring(angle, width * (small ? 0.17 : 0.215), height * 0.20);
    }
    return { p, pos, near: near.has(p.id) };
  });
  return { centre, centres, points };
}

// Reserve the hub and company labels first. Only the three result labels may move.
export function matchLabelOffsets(layout: ReturnType<typeof flowLayout>, tour: string[], small: boolean) {
  const box = (x: number, y: number, width: number, height: number) => ({
    left: x - width / 2, right: x + width / 2, top: y, bottom: y + height,
  });
  const occupied = [...layout.centres].map(([hub, p]) => {
    const name = small ? hub.split(" ")[0] : hub;
    return box(p.x, p.y + 9, name.length * (small ? 6.4 : 7.6) + 12, 21);
  });
  occupied.push(box(layout.centre.x, layout.centre.y - 17, small ? 140 : 235, 63));
  const offsets = new Map<string, number>();
  for (const id of tour) {
    const item = layout.points.find(({p}) => p.rowId === id);
    if (!item) continue;
    const {p, pos} = item;
    for (const dy of [0, 17, -33, 34, -50, 51, -67, 68]) {
      const area = box(pos.x, pos.y + 10 + dy, small ? 102 : 184, small ? 22 : 25);
      if (occupied.some(b => b.left < area.right && b.right > area.left && b.top < area.bottom && b.bottom > area.top)) continue;
      offsets.set(p.id, dy);
      occupied.push(area);
      break;
    }
  }
  return offsets;
}
