// What the machine is made of. Paint: what a face is, how fast or which, and
// where on it, two numbers. What turns and beats is only drawn.

import { Shape, circle } from './tools.js';
import { GROOVE, plunge } from './pulse-rides.js';

const TAU = 2 * Math.PI, { sin, cos } = Math;
export const SHAFT = 0, RECORD = 1, PILLAR = 3, GIMBAL = 4, RING = 5, CARD = 6;

/** A disc about the upright axis, `drop` lower at its rim: seen from both sides, with an edge. */
export function disc(R, hole, drop, thick, which, n = 96) {
  const s = new Shape(), at = (r, a, y) => [cos(a) * r, y - drop * (r - hole) / (R - hole), sin(a) * r];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, p = (r, q, e = 0) => [RECORD, which, cos(q) * r / R, sin(q) * r / R + e];
    for (const [y, up] of [[0, true], [-thick, false]]) { const q = [at(hole, a, y), at(hole, b, y), at(R, b, y), at(R, a, y)], t = [p(hole, a), p(hole, b), p(R, b), p(R, a)]; if (up) s.quad(...q, t); else s.quad(...q.reverse(), t.reverse()); }
    s.quad(at(R, a, -thick), at(R, a, 0), at(R, b, 0), at(R, b, -thick), [RECORD, which, 2, 0]);
  }
  return s;
}
/** A flat ring in the plane across z, its section a slab. */
export function hoop(R, wide, thick, kind, which, n = 72) {
  const s = new Shape(), at = (a, r, z) => [cos(a) * r, sin(a) * r, z], h = thick / 2, r = R - wide;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, u = i / n, v = (i + 1) / n, side = (p, q, x, y, e, f) => s.quad(p(a), p(b), q(b), q(a), [[kind, which, u, x], [kind, which, v, x], [kind, which, v, y], [kind, which, u, y]]);
    side((c) => at(c, R, h), (c) => at(c, r, h), 0, 1); side((c) => at(c, r, -h), (c) => at(c, R, -h), 1, 0); side((c) => at(c, r, h), (c) => at(c, r, -h), 2, 2); side((c) => at(c, R, -h), (c) => at(c, R, h), 2, 2); }
  return s;
}
/** The shaft all turns on: this alone is met. */
export function shaft() {
  const rings = [[-20, 26], [14, 22], [26, 10], [226, 10], [240, 19], [250, 19], [256, 7], [368, 5], [384, 0.1]];
  return new Shape().loft(rings.map(([y, r]) => circle(0, y, 0, r, 12)), (i, k) => [SHAFT, 0, rings[i][0], k / 12]);
}
/** Where the rings of the plunge stand: about it, across its line. */
export function gates(tracks) {
  const { rings } = tracks[1], out = [];
  for (let s = 74; s < 470; s += 44) { const r = rings.find((q) => q.s >= s), on = r.on; out.push({ mesh: 'ring', x: r.at[0], y: r.at[1] + 13, z: r.at[2], yaw: Math.atan2(on[0], -on[2]), scale: 1, seed: Math.asin(on[1]) }); }
  return out;
}
/** Pillars round the foot that go up and down like the bars of a meter. */
export const meter = (tracks) => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU; return { mesh: 'pillar', x: cos(a) * 116, y: -12, z: sin(a) * 116, yaw: a, scale: 1, seed: ((i * 0.618) % 1) }; }).filter((q) => !tracks.some((t) => t.rings.some(({ at, w }) => at[1] < 130 && Math.hypot(at[0] - q.x, at[2] - q.z) < w + 9)));
export const pillar = () => new Shape().box([0, 0.5, 0], [6, 1, 9], [PILLAR, 0, 0, 0]);
/** The record lies this far under its groove. */
export const record = () => ({ mesh: 'record', x: 0, z: 0, y: GROOVE.high + (GROOVE.high - GROOVE.low) * (GROOVE.from - 30) / (GROOVE.to - GROOVE.from) - 9 });
export const FALL = (GROOVE.high - GROOVE.low) * (190 - 30) / (GROOVE.to - GROOVE.from);

// Cut shapes made of themselves, that stand about: a sheet of each, and its shadow.
const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
const CUTS = {
  sierpinski() { const out = [], go = (a, b, c, d) => { if (!d) { out.push([a, b, c]); return; } const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); go(a, ab, ca, d - 1); go(ab, b, bc, d - 1); go(ca, bc, c, d - 1); }; go([-0.6, 0], [0.6, 0], [0, 1.04], 3); return out; },
  carpet() { const out = [], go = (x, y, s, d) => { if (!d) { const h = s / 2; out.push([[x - h, y - h], [x + h, y - h], [x + h, y + h]], [[x - h, y - h], [x + h, y + h], [x - h, y + h]]); return; } for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j) go(x + i * s / 3, y + j * s / 3, s / 3, d - 1); }; go(0, 0.5, 0.96, 2); return out; },
  flake() { let e = [0, 1, 2].map((i) => [sin(i / 3 * TAU) * 0.52, 0.52 + cos(i / 3 * TAU) * 0.52]); for (let d = 0; d < 3; d++) e = e.flatMap((p, i) => { const q = e[(i + 1) % e.length], x = (q[0] - p[0]) / 3, y = (q[1] - p[1]) / 3, a = [p[0] + x, p[1] + y]; return [p, a, [a[0] + x / 2 - y * 0.866, a[1] + y / 2 + x * 0.866], [p[0] + 2 * x, p[1] + 2 * y]]; }); const inn = (p) => [p[0] * 0.55, 0.52 + (p[1] - 0.52) * 0.55]; return e.flatMap((p, i) => { const q = e[(i + 1) % e.length]; return [[p, q, inn(q)], [p, inn(q), inn(p)]]; }); },
};
/** Each by its name, one metre high, standing on y 0. */
export const cuts = Object.fromEntries(Object.entries(CUTS).map(([k, f], n) => [k, () => { const s = new Shape(); for (const [z, shade] of [[-0.09, 1], [0, 0]]) for (const t of f()) { const p = t.map(([x, y]) => [x, y, z]); s.tri(...p, [CARD, n, shade, 0]); } return s; }]));
