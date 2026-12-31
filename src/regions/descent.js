// Red Sun: a poster. Cream, black and one red, no shading, and a great striped
// sun low down. In the middle a mountain of black slabs, two and two, each pair
// with smaller pairs about it, and on its top a ring to be thrown through.

import { Track, gutter } from '../ramps.js';
import { bank, curve, knots, line } from './descent-line.js';
import { look } from './descent-look.js';
import { voice } from './descent-voice.js';
import { Shape, solids } from './tools.js';

const { PI, sin, cos, hypot, abs, min, max } = Math;
const rest = () => new Promise((on) => { setTimeout(on); });

/** Where the four ways go: the stair of light to the ring; the ride round the mountain; the leap from the ring into a loop that dives through the needle's eyes; and what catches one behind them. */
function ways() {
  const stair = line({ at: [-43, 5, 398], yaw: 0.36, pitch: 0.5, speed: 62, even: true, parts: [{ long: 120, turn: -0.12, to: 0.84 }, { long: 180, turn: -0.24, to: 0.88 }, { long: 188, to: 0.02 }] });
  const high = knots([[0, 262], [0.06, 248], [0.28, 168], [0.44, 132], [0.6, 84], [0.76, 32], [0.9, 17], [1, 21]]);
  const round = curve((t) => { const a = -1.1 + 9.7 * t, r = 80 + 150 * t; return [cos(a) * r, high(t), sin(a) * r]; }, 14);
  const loop = line({ at: [0, 242, -62], pitch: -0.5, speed: 74, parts: [{ long: 72, to: -0.44 }, { long: 270, turn: 1.62, to: -0.08 }, { long: 484, turn: 3.092, to: -0.115 }, { long: 112, to: 0.01 }] });
  const out = line({ at: [-44, 54, 0], yaw: -PI / 2, pitch: -0.26, speed: 88, parts: [{ long: 90, to: -0.10 }, { long: 120, to: 0.04 }, { long: 130, to: 0.24 }] });
  return { stair, round, loop, out };
}
/** Where the ring stands, the slabs under it, and the eyes in them: how high, how wide. */
const RING = [0, 297, 0], TOP = 283, SLAB = [23, 16, 84], EYE = [91, 15];

/** A box from the ground up whose faces know where on them one is, and how large they are. */
function slab(o, x, z, w, h, l, low = -4) {
  const a = [x - w / 2, x + w / 2], b = [z - l / 2, z + l / 2], f = (p, u, v, s, t) => o.quad(...p, [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, k]) => [u + i * (1 - 2 * u), v + k * (1 - 2 * v), s, t]));
  f([[a[1], low, b[1]], [a[1], low, b[0]], [a[1], h, b[0]], [a[1], h, b[1]]], 0, 0, l, h - low); f([[a[0], low, b[0]], [a[0], low, b[1]], [a[0], h, b[1]], [a[0], h, b[0]]], 0, 0, l, h - low);
  f([[a[0], low, b[1]], [a[1], low, b[1]], [a[1], h, b[1]], [a[0], h, b[1]]], 0, 0, w, h - low); f([[a[1], low, b[0]], [a[0], low, b[0]], [a[0], h, b[0]], [a[1], h, b[0]]], 0, 0, w, h - low);
  f([[a[0], h, b[1]], [a[1], h, b[1]], [a[1], h, b[0]], [a[0], h, b[0]]], 0, 0, w, l);
}
/** One of the two great slabs, with a round eye through it. */
function eyed(o, x) {
  const [, w, l] = SLAB, [ey, er] = EYE, h = TOP, low = -4, q = 30, n = 32, on = (y, z) => [(z + l / 2) / l, (y - low) / (h - low), l, h - low];
  for (const side of [-1, 1]) {
    const at = x + (side * w) / 2, put = (a, b, c, e) => { const p = [a, b, c, e].map(([y, z]) => [at, y, z]), t = [a, b, c, e].map(([y, z]) => on(y, z)); if (side > 0) o.quad(p[0], p[3], p[2], p[1], [t[0], t[3], t[2], t[1]]); else o.quad(...p, t); };
    put([low, -l / 2], [low, l / 2], [ey - q, l / 2], [ey - q, -l / 2]); put([ey + q, -l / 2], [ey + q, l / 2], [h, l / 2], [h, -l / 2]); put([ey - q, -l / 2], [ey - q, -q], [ey + q, -q], [ey + q, -l / 2]); put([ey - q, q], [ey - q, l / 2], [ey + q, l / 2], [ey + q, q]);
    const rim = (i) => { const a = (i / n) * 2 * PI, c = cos(a), s = sin(a), k = q / max(abs(c), abs(s)); return [[ey + s * er, c * er], [ey + s * k, c * k]]; };
    for (let i = 0; i < n; i++) { const [a, b] = rim(i), [c, e] = rim(i + 1); put(a, b, e, c); }
  }
  for (const z of [-1, 1]) { const b = (z * l) / 2, p = [[x - (z * w) / 2, low, b], [x + (z * w) / 2, low, b], [x + (z * w) / 2, h, b], [x - (z * w) / 2, h, b]]; o.quad(...p, [[0, 0, w, h - low], [1, 0, w, h - low], [1, 1, w, h - low], [0, 1, w, h - low]]); }
  o.quad([x - w / 2, h, l / 2], [x + w / 2, h, l / 2], [x + w / 2, h, -l / 2], [x - w / 2, h, -l / 2], [[0, 0, w, l], [1, 0, w, l], [1, 1, w, l], [0, 1, w, l]]);
  for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map((k) => { const t = (k / n) * 2 * PI; return [EYE[0] + sin(t) * er, cos(t) * er]; }); o.quad([x - w / 2, ...b], [x + w / 2, ...b], [x + w / 2, ...a], [x - w / 2, ...a], [[(i + 1) / n, 0.8, 0, -1], [(i + 1) / n, 0.8, 0, -1], [i / n, 0.8, 0, -1], [i / n, 0.8, 0, -1]]); }
}
/** The ring, `n` pieces round and `m` about. */
function ring(o, n, m, r = 17, thick = 2.6) {
  const p = (i, k) => { const a = (i / n) * 2 * PI, b = ((k + 0.5) / m) * 2 * PI, q = r + cos(b) * thick; return [RING[0] + cos(a) * q, RING[1] + sin(a) * q, sin(b) * thick]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const inner = cos(((k + 1) / m) * 2 * PI) < -0.3 ? 1 : 0; o.quad(p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1), [[i / n, inner, 0, -1], [(i + 1) / n, inner, 0, -1], [(i + 1) / n, inner, 0, -1], [i / n, inner, 0, -1]]); }
}
/** A cube with a smaller one on each of its sides, and so on. */
function blocks(deep) {
  const o = new Shape(), cube = (c, h, d, from) => {
    const s = 2 * h, P = (i, j, k) => [c[0] + i * h, c[1] + j * h, c[2] + k * h], uv = [[0, 0, s, s], [1, 0, s, s], [1, 1, s, s], [0, 1, s, s]];
    for (const q of [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]) o.quad(...q.map((v) => P(...v)), uv);
    if (d) for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (i !== -from[0] || j !== -from[1] || k !== -from[2]) cube([c[0] + i * h * 1.5, c[1] + j * h * 1.5, c[2] + k * h * 1.5], h / 2, d - 1, [i, j, k]);
  };
  cube([0, 0, 0], 1, deep, [0, 0, 0]);
  return o.mesh;
}

export default {
  start: [-150, 40, 520, 0.28, 0.14],
  ...look, voice, clear: 84, sides: [6, 8, 12],
  /** The floating blocks go up and down, all but the ones on the ground. */
  move: 'vec3 moved(vec3 p, inout vec3 n, vec4 paint, float seed) { if (seed > 0.0) p.y += 0.16 * sin(time * 0.35 + seed * 40.0); return p; }',
  async build() {
    const w = ways(), wide = (s) => 1 + 0.5 * max(0, 1 - s / 40), tracks = [];
    for (const t of [
      { rises: true, kind: 1, path: w.stair.path, profile: (s) => gutter(9 * wide(s)) },
      { kind: 2, path: w.round.path, profile: (s) => bank(-1, 8 * wide(s), 9 * wide(s)) },
      { kind: 2, path: w.loop.path, profile: (s) => bank(-1, 10 * wide(s), 11 * wide(s)) },
      { path: w.out.path, profile: (s) => gutter(12 * wide(s)) },
    ]) { tracks.push(new Track(t)); await rest(); }
    // How high something `r` wide may stand at a place, under all that is ridden and flown there.
    const ways_ = tracks.flatMap((t) => t.rings.map((q) => [q.at[0], q.at[2], q.w, q.ring.reduce((m, p) => min(m, p[1]), 1e9)]));
    for (let i = 0; i <= 12; i++) { ways_.push([0, 34 - i * 11, 10, 290 - i * 3.6], [46 - i * 9, 0, 12, 74]); }
    const room = (x, z, r) => ways_.reduce((m, [a, b, c, y]) => (hypot(a - x, b - z) < r + c + 3 ? min(m, y - 5) : m), 1e9);
    const mountain = new Shape(), body = new Shape();
    for (const o of [mountain, body]) for (const x of [-SLAB[0], SLAB[0]]) eyed(o, x);
    // Pairs of slabs about the first pair, each turned across the one it stands by, half as large and not so tall.
    const pair = (x, z, k, high, across, deep) => {
      for (const side of [-1, 1]) {
        const a = across ? [x, z + side * SLAB[0] * k, SLAB[2] * k, SLAB[1] * k] : [x + side * SLAB[0] * k, z, SLAB[1] * k, SLAB[2] * k], h = min(high * (side > 0 ? 1 : 0.86), room(a[0], a[1], hypot(a[2], a[3]) / 2));
        if (h > 9) for (const o of deep > 1 ? [mountain, body] : [mountain]) slab(o, a[0], a[1], a[2], h, a[3]);
      }
      if (deep > 1) for (const [i, j] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) pair(x + i * 57 * k, z + j * 57 * k, k / 2, high * 0.62, !across, deep - 1);
    };
    for (const [i, j] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { pair(i * 59, j * 62, 0.5, 206, true, 3); await rest(); }
    ring(mountain, 64, 10); ring(body, 16, 4);
    await rest();
    const hard = body.triangles, half = hard.length >> 1, one = solids(hard.slice(0, half), 24);
    await rest();
    const two = solids(hard.slice(half), 24), near = (lo, hi, out) => { one(lo, hi, out); two(lo, hi, out); };
    await rest();
    return { meshes: { mountain: mountain.mesh, block: blocks(2), small: blocks(1) }, landmark: [{ mesh: 'mountain', x: 0, y: 0, z: 0 }], tracks, near, reach: 415, beacon: [RING[0], RING[1] + 1, RING[2]] };
  },
  strew: (r, x, z, side) => Array.from({ length: 5 }, (_, i) => (i < 2 ? { mesh: 'block', x: x + r() * side, y: 105 + 130 * r(), z: z + r() * side, scale: 5 + 9 * r() * r(), seed: 0.05 + 0.9 * r() } : { mesh: 'small', x: x + r() * side, y: 12 + 40 * r() * r(), z: z + r() * side, scale: 1 + 1.6 * r(), seed: 0.05 + 0.9 * r() })),
};
