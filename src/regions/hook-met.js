// What can be bumped into, for many triangles: filed by boxes, a few at a time.

import { METRE } from '../body.js';
import { triangle } from '../solid.js';

const { min, max, floor } = Math;

/** What can be met: each triangle made ready when something first comes near it. */
export async function met(list, rest, box = 16) {
  const cells = new Map(), held = [], bounds = [], f = (v) => floor(v / box);
  for (const [i, [p, q, r]] of list.entries()) {
    if (i % 128 === 0) await rest();
    const b = (bounds[i] = [0, 1, 2].map((k) => [min(p[k], q[k], r[k]), max(p[k], q[k], r[k])]));
     for (let x = f(b[0][0]); x <= f(b[0][1]); x++) for (let y = f(b[1][0]); y <= f(b[1][1]); y++) for (let z = f(b[2][0]); z <= f(b[2][1]); z++) { const key = (x * 512 + y) * 512 + z; const c = cells.get(key); if (c) c.push(i); else cells.set(key, [i]); }
  }
  return (lo, hi, out) => {
    const seen = new Set();
    for (let x = f(lo[0]); x <= f(hi[0]); x++) for (let y = f(lo[1]); y <= f(hi[1]); y++) for (let z = f(lo[2]); z <= f(hi[2]); z++) for (const i of cells.get((x * 512 + y) * 512 + z) ?? []) {
      if (seen.has(i)) continue; seen.add(i);
      if ([0, 1, 2].some((k) => bounds[i][k][0] > hi[k] || bounds[i][k][1] < lo[k])) continue;
      const t = held[i] ??= triangle(...list[i].map((p) => p.map((v) => v * METRE)), true); if (t) out.push(t);
    }
  };
}
