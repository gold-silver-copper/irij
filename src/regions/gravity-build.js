// What the Moons are made of: the giant with the hole through it, its ring, two
// lesser ones by its side, and the small ones that hang over the ground.

import { cross, dot, unit } from '../vec.js';
import { DOWN, HOLE, MOON, RING, onRing, tracks } from './gravity-lines.js';
import { own } from './gravity-paint.js';
import { Shape, solids } from './tools.js';

const { sin, cos, PI, asin } = Math, TAU = 2 * PI, W = HOLE.way, P = unit(cross([1, 0, 0], W)), Q = cross(W, P), rest = () => new Promise((on) => { setTimeout(on); });
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i)), round = (at, far, r, a) => at.map((v, k) => v + W[k] * far + (P[k] * cos(a) + Q[k] * sin(a)) * r);
/** The light in the middle of the hole, over the gutter where one comes by. */
const HEART = [MOON.at[0], MOON.at[1] - DOWN + 8, MOON.at[2]];
/** The lesser moons of the landmark: where and how large. */
const LESSER = [{ at: [262, 236, 232], r: 38, seed: 0.72 }, { at: [205, 104, -292], r: 25, seed: 0.21 }, { at: [-262, 262, -196], r: 30, seed: 0.55 }];

/** The giant's skin from one mouth of the hole to the other, in `n` steps of `m`. */
const skin = (n, m, r = MOON.r) => { const a0 = asin(HOLE.r / r); return list(n + 1, (i) => { const a = a0 + ((PI - 2 * a0) * i) / n; return list(m, (k) => round(MOON.at, r * cos(a), r * sin(a), (k / m) * TAU)); }); };
const tube = (n, m) => { const h = MOON.r * cos(asin(HOLE.r / MOON.r)); return list(n + 1, (i) => list(m, (k) => round(MOON.at, h * (1 - (2 * i) / n), HOLE.r, (k / m) * TAU))); };
/** The ring's edge round, four corners at each step. */
const annulus = (n) => list(n + 1, (i) => { const deg = (i / n) * 360, up = (r, y) => onRing(r, deg).map((v, k) => v + (k === 1 ? y : 0)); return [up(RING.from, 0.6), up(RING.to, 0.6), up(RING.to, -0.6), up(RING.from, -0.6)]; });
/** A ball one across its radius. */
const ball = (n, m) => list(n + 1, (i) => { const a = 0.001 + ((PI - 0.002) * i) / n; return list(m, (k) => [sin(a) * cos((k / m) * TAU), cos(a), sin(a) * sin((k / m) * TAU)]); });
/** The triangles of rings of points, their fronts away from `from(p)`. */
function facing(rings, from, out = []) {
  const put = (a, b, c) => { const n = cross(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k])), m = a.map((v, k) => (v + b[k] + c[k]) / 3), o = from(m); out.push(dot(n, m.map((v, k) => v - o[k])) > 0 ? [a, b, c] : [a, c, b]); };
  for (let i = 0; i + 1 < rings.length; i++) rings[i].forEach((p, k) => { const m = (k + 1) % rings[i].length; put(p, rings[i][m], rings[i + 1][m]); put(p, rings[i + 1][m], rings[i + 1][k]); });
  return out;
}

export async function build() {
  const way = (p, at = MOON.at) => own(unit(p.map((v, k) => v - at[k])));
  let rings = skin(64, 128);
  const moon = new Shape().loft(rings, (i, k) => [0, ...way(rings[i][k])], true).mesh; await rest();
  rings = tube(24, 40); const hole = new Shape().loft(rings, (i, k) => [2, 0.5 - i / 24, k / 40, 0], true);
  for (const end of [1, -1]) { const far = end * MOON.r * cos(asin(HOLE.r / MOON.r)), hoop = list(49, (i) => list(8, (k) => { const a = (k / 8) * TAU; return round(MOON.at, far + 2.2 * sin(a), HOLE.r + 1.6 + 2.2 * cos(a), (i / 48) * TAU); })); hole.loft(hoop, (i) => [5, i / 48, 0, 0], true); }
  await rest();
  rings = annulus(160); const ring = new Shape().loft(rings, (i, k) => { const q = own(rings[i][k].map((v, n) => v - MOON.at[n])); return [1, k === 1 || k === 2 ? 1 : 0, q[0] / MOON.r, q[2] / MOON.r]; }).mesh; await rest();
  // A small moon, and one with a ring.
  const pebble = ball(14, 28), small = new Shape().loft(pebble, (i, k) => [3, ...own(pebble[i][k])], true), ringed = new Shape().add(small), S = own([1, 0, 0]), B = own([0, 0, 1]), A = own([0, 1, 0]);
  const flat = list(41, (i) => { const a = (i / 40) * TAU, at = (r, y) => [0, 1, 2].map((k) => [S[k], A[k], B[k]].reduce((s, v, n) => s + v * [r * cos(a), y, r * sin(a)][n], 0)); return [at(1.4, 0.02), at(2.0, 0.02), at(2.0, -0.02), at(1.4, -0.02)]; });
  ringed.loft(flat, (i, k) => { const q = own(flat[i][k]); return [4, k === 1 || k === 2 ? 1 : 0, q[0], q[2]]; });
  const gem = [[0, 1, 0], [0, -1, 0]], belt = list(6, (k) => [0.62 * cos((k / 6) * TAU), 0, 0.62 * sin((k / 6) * TAU)]), heart = new Shape(); belt.forEach((p, k) => { const q = belt[(k + 1) % 6]; heart.tri(p, gem[0], q, [6, 0, 0, 0]).tri(q, gem[1], p, [6, 0, 0, 0]); });
  await rest();
  const lines = {}; for (const [name, make] of Object.entries(tracks())) { lines[name] = make(); await rest(); }
  // What stops one: the same, coarser, half inside and half outside of what is seen.
  const hard = facing(skin(18, 36, MOON.r * 1.0019), () => MOON.at);
  facing(tube(12, 16), (m) => { const d = m.map((v, k) => v - MOON.at[k]), s = dot(d, W), axis = MOON.at.map((v, k) => v + W[k] * s); return m.map((v, k) => 2 * v - axis[k]); }, hard);
  // A place in the middle of the ring's band is behind all four of its sides.
  facing(annulus(48), (m) => { const d = m.map((v, k) => v - MOON.at[k]), a = Math.atan2(d[2], d[0]); return onRing((RING.from + RING.to) / 2, (a / PI) * 180); }, hard);
  await rest();
  const ballHard = ball(8, 14); for (const l of LESSER) facing(ballHard.map((r) => r.map((p) => p.map((v, k) => l.at[k] + v * l.r))), () => l.at, hard);
  const near = solids(hard);
  return {
    meshes: { moon, hole: hole.mesh, ring, small: small.mesh, ringed: ringed.mesh, heart: heart.mesh },
    landmark: [...['moon', 'hole', 'ring'].map((mesh) => ({ mesh, x: 0, y: 0, z: 0 })), ...LESSER.map(({ at: [x, y, z], r, seed }) => ({ mesh: 'small', x, y, z, scale: r, seed })), { mesh: 'heart', x: HEART[0], y: HEART[1], z: HEART[2], scale: 3 }],
    tracks: [lines.skin, lines.ring, lines.heart, lines.rise], near, reach: 410, beacon: HEART,
  };
}
