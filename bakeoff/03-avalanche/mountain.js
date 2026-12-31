// The mountain under the ramps: one height for every place, and what stands on it.

import { FORK, middle } from './course.js';
import { hash, noise, ridges, smooth } from './noise.js';

/** How far below the way its valley lies. */
const DEEP = 46;
/** The hard snow of the last `height`, 0 to 1. */
export let ice = 0;
let course = null;
export const follow = (c) => { course = c; };

export function height(x, z) {
  const s = -z, u = x - middle(s), a = Math.abs(u), wide = 26 + 22 * noise(s / 210, 3, 5);
  let y = course.high(s) - DEEP + (noise(x / 52, s / 44, 3) - 0.5) * 9 + (noise(x / 17, s / 13, 4) - 0.5) * 1.2;
  ice = smooth(0.62, 0.8, noise(x / 30, s / 70, 9)) * (1 - smooth(20, 40, a));
  const q = Math.max(0, a - wide);
  // Beyond the valley the slopes rise and break into crests on crests.
  if (q > 0) { const r = 190 * (1 - Math.exp(-q * q / (q + 46) / 170)); y += r * (0.30 + 1.35 * ridges(x / 210, s / 210, 6)) - 0.35 * Math.max(0, q - 330); }
  if (s < 30) y -= 26 * smooth(30, 0, s) * smooth(30, 8, a);
  return y;
}

export const BLOCK = 72, PINE = 0, ELDER = 1, SERAC = 2, ARCH = 3;
const CELL = 9, blocks = new Map();

/** All that stands in a block: { kind, x, y, z, size, turn }. */
export function standing(bx, bz) {
  const key = `${bx},${bz}`;
  let all = blocks.get(key);
  if (all) return all;
  all = [];
  const n = BLOCK / CELL;
  for (let i = bx * n; i < (bx + 1) * n; i++) for (let j = bz * n; j < (bz + 1) * n; j++) {
    const x = (i + 0.15 + 0.7 * hash(i, j + 77)) * CELL, z = (j + 0.15 + 0.7 * hash(i + 91, j)) * CELL, s = -z, a = Math.abs(x - middle(s)), late = smooth(1200, 6000, s), glade = noise(x / 60, s / 80, 8);
    if (hash(i + 13, j + 5) > (a < 34 ? 0.10 : 0.16 + 0.55 * smooth(0.35, 0.62, glade))) continue;
    const big = hash(i, j), kind = a < 60 && noise(x / 90, s / 160, 12) > 0.58 ? SERAC : hash(i + 3, j) < late * 0.5 - 0.02 ? ELDER : PINE;
    all.push({ kind, x, y: height(x, z) - 0.3, z, size: kind === SERAC ? 7 + 18 * big * big : kind === ELDER ? 18 + 13 * big : 8 + 10 * big * big, turn: hash(j, i) * 6.28 });
  }
  // Arches of ice stand over the way: before every fork, and wherever the ice felt like it.
  const from = -(bz + 1) * BLOCK, r0 = course.row(Math.max(0, from));
  for (let k = r0.k; k <= r0.k + 2; k++) {
    const r = course.rows[k]; if (!r || k === 0) continue;
    for (const [m, q] of r.ramps.entries()) for (const t of q.fast ? [0.36, 0.5, 0.64] : q.kind === FORK ? [] : hash(k, 41) < 0.4 ? [0.35, 0.7] : []) {
      const p = q.line(q.long * t), b = q.line(q.long * t + 2);
      if (Math.floor(p[0] / BLOCK) !== bx || Math.floor(p[2] / BLOCK) !== bz) continue;
      all.push({ kind: ARCH, x: p[0], y: p[1] - 13, z: p[2], size: q.fast ? 17 : 25, turn: -Math.atan2(b[0] - p[0], p[2] - b[2]), m });
    }
  }
  blocks.set(key, all);
  if (blocks.size > 900) for (const k of blocks.keys()) { blocks.delete(k); if (blocks.size < 700) break; }
  return all;
}
