// The mountain of Blue Hour: a peak that carries six smaller ones of itself, as
// each of those does; two lifts of light up it, the glacier's gully down round
// it, and a tube of ice that goes in and out through its lesser peaks.

import { METRE } from '../body.js';
import { STEEP, Track } from '../ramps.js';
import { triangle } from '../solid.js';
import { unit } from '../vec.js';

const { sin, cos, PI, hypot, abs, min, max, floor, exp } = Math;
const TALL = 374, WIDE = 412, HOLLOW = 1.38;
/** How high its main slope is so far from the middle. */
const slope = (r) => TALL * max(0, 1 - r / WIDE) ** HOLLOW - 6;
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A track without an under side: only what is ridden, seen from without as well. So its walls can lean in, or close. */
class Shell extends Track {
  faces(n) { return super.faces(n).filter((f) => !f.under); }
}
/** A gutter whose walls grow steeper than a face, for curves taken fast; `i` and `o` wide, `wall` how much higher it goes on. */
const trough = (i, o, wall, back = wall) => [[-i - back * 0.28, STEEP * i + back], [-i, STEEP * i], [0, 0], [o, STEEP * o], [o + wall * 0.28, STEEP * o + wall]];
/** Closed over, but for a slit. */
const tube = (w) => [[-1.6, w * 2.72], [-w * 0.72, w * 2.45], [-w * 1.14, STEEP * w + w * 0.5], [-w, STEEP * w], [0, 0], [w, STEEP * w], [w * 1.14, STEEP * w + w * 0.5], [w * 0.72, w * 2.45], [1.6, w * 2.72]];
/** A line round the middle: `r` and `y` by the share of it, from angle `a` on by `turn`. Out is away from the middle. */
const round = (a, turn, r, y) => (t) => { const q = a + turn * t; return { at: [cos(q) * r(t), y(t), sin(q) * r(t)], out: [cos(q), 0, sin(q)] }; };

/** Where a lift ends and what it throws one to begins: this far on in a straight line, as angle and radius. */
const TOP = 128, LEAP = 92, FAR = hypot(TOP, LEAP), ASIDE = Math.atan(LEAP / TOP);
export async function rides(rest) {
  const from = -PI / 2, wide = (s, left, k = 40) => clamp((min(s, left) + 8) / k) ** 0.6;
  const lift = (a) => new Shell({ rises: true, path: round(a - ASIDE - 1.95, 1.95, (t) => TOP + 274 * (1 - t) ** 1.8, (t) => 3 + 259 * (1 - (1 - t) ** 2.5)), profile: (s, left) => trough(5, 13, 9 * smooth(0, 90, s) + 0.5, 0.4) });
  // Set off as one flies in, and only then round.
  const off = (a, far, tau) => FAR + (FAR * LEAP / TOP) * tau * (1 - exp(-a / tau)) + far * a;
  const gully = new Shell({ kind: 1, path: round(from, 1.13 * PI, (t) => off(t * 1.13 * PI, 51, 0.62), (t) => max(slope(off(t * 1.13 * PI, 51, 0.62)) + 22 * (1 - t) ** 3 + 5, 5)), profile: (s, left) => { const k = 1 + 0.7 * (1 - smooth(20, 170, s)); return trough(12 * k, 15 * k, 12 * smooth(40, 160, s) * smooth(0, 90, left) * (1 - 0.8 * smooth(75, 25, abs(s - 295))) + 0.5); } });
  await rest();
  const inside = (a) => FAR + (FAR * LEAP / TOP) * 0.36 * (1 - exp(-a / 0.36)) - 34 * smooth(0.6, 3, a) + 236 * smooth(4.6, 8.1, a) ** 1.25;
  const pipe = new Shell({ kind: 2, path: round(from + PI, 2.6 * PI, (t) => inside(t * 2.6 * PI), (t) => 6 + 218 * (1 - t) ** 1.5), profile: (s, left) => { const k = smooth(120, 240, s) * smooth(6, 70, left); return k > 0.02 ? tube(11).map(([x, y], i) => { const o = trough(17, 17, 0.5), w = [o[0], o[0], o[0], o[1], o[2], o[3], o[4], o[4], o[4]][i]; return [mix(w[0], x, k), mix(w[1], y, k)]; }) : [[-17, STEEP * 17], [-17, STEEP * 17], [-17, STEEP * 17], [-17, STEEP * 17], [0, 0], [17, STEEP * 17], [17, STEEP * 17], [17, STEEP * 17], [17, STEEP * 17]].map(([x, y], i) => [x + (i < 4 ? i - 3 : i > 4 ? i - 5 : 0) * 0.05, y + (i < 4 ? 3 - i : i > 4 ? i - 5 : 0) * 0.05]); } });
  await rest();
  const a = lift(from); await rest();
  const b = lift(from + PI);
  return { tracks: [a, b, gully, pipe], gully, pipe };
}

/** All the peaks, great and small. */
const PEAKS = [];
(function grow(x, z, h, r, turn, deep) {
  PEAKS.push({ x, z, h, r, c: cos(turn), s: sin(turn) });
  if (deep) for (let i = 0; i < 6; i++) { const a = turn + (i / 6) * 2 * PI, k = 0.55 + 0.07 * sin(i * 2.4 + deep), high = 0.70 + 0.07 * sin(i * 4.1 + x); grow(x + cos(a) * r * k, z + sin(a) * r * k, h * high, r * 0.42, turn + 0.5236, deep - 1); }
})(0, 0, TALL, WIDE, 0.26, 3);
const GRID = 6, N = 140;
/** Heights over a square grid, cut away for the tracks and filled in under the gully. Each peak and each track asks only the places it reaches. */
export async function mountain(ride, rest) {
  const W = N + 1, h = new Float32Array(W * W).fill(-30), ice = new Float32Array(W * W), from = (v) => clamp(Math.ceil(v / GRID + N / 2), 0, N), to = (v) => clamp(floor(v / GRID + N / 2), 0, N);
  for (const p of PEAKS) for (let j = from(p.z - p.r); j <= to(p.z + p.r); j++) {
    if ((j & 7) === 0) await rest();
    for (let i = from(p.x - p.r); i <= to(p.x + p.r); i++) {
      const a = (i - N / 2) * GRID - p.x, b = (j - N / 2) * GRID - p.z, far = Math.sqrt(a * a + b * b);
      if (far > p.r) continue;
      // Six-sided, with sharp edges, and hollow toward the foot.
      const u = abs(a * p.c + b * p.s), v = abs(-a * p.s + b * p.c), six = max(v * 1.1547, u + v * 0.57735), d = (0.35 * far + 0.65 * six) / p.r;
      if (d < 1) h[j * W + i] = max(h[j * W + i], p.h * (1 - d) ** HOLLOW - 6);
    }
  }
  for (const t of ride.tracks) {
    const best = new Float32Array(W * W).fill(70 * 70), ring = new Int16Array(W * W).fill(-1);
    for (let n = 0; n < t.rings.length; n += 2) {
      const [x, , z] = t.rings[n].at;
      if ((n & 15) === 0) await rest();
      for (let j = from(z - 70); j <= to(z + 70); j++) for (let i = from(x - 70); i <= to(x + 70); i++) { const a = (i - N / 2) * GRID - x, b = (j - N / 2) * GRID - z, d = a * a + b * b, k = j * W + i; if (d < best[k]) { best[k] = d; ring[k] = n; } }
    }
    for (let k = 0; k < W * W; k++) {
      if (ring[k] < 0) continue;
      const q = t.rings[ring[k]].at[1], d = Math.sqrt(best[k]); let y = h[k];
      if (t === ride.pipe) { if (y > q + 24) continue; y = min(y, q - 3 + max(0, d - 17) * 1.4); }
      // The snow keeps under what is ridden, and rises again beside it.
      else y = min(y, q - 3 + max(0, d - 15) * 1.25);
      if (t === ride.gully) { if (y > q - 40) y = max(y, q - 4 - max(0, d - 19) * 1.1); ice[k] = 1 - smooth(18, 44, d); }
      h[k] = y;
    }
    await rest();
  }
  const at = (i, j) => h[clamp(j, 0, N) * (N + 1) + clamp(i, 0, N)], place = (i, j) => [(i - N / 2) * GRID, at(i, j), (j - N / 2) * GRID];
  // Where the tube goes through its side the mountain is open.
  const hole = new Uint8Array(N * N * 2);
  for (const r of ride.pipe.rings) {
    await rest();
    for (let i = floor(r.at[0] / GRID + N / 2) - 5; i < r.at[0] / GRID + N / 2 + 5; i++) for (let j = floor(r.at[2] / GRID + N / 2) - 5; j < r.at[2] / GRID + N / 2 + 5; j++) if (i >= 0 && j >= 0 && i < N && j < N) for (const k of [0, 1]) {
      const [a, b, c] = k ? [place(i, j), place(i + 1, j + 1), place(i + 1, j)] : [place(i, j), place(i, j + 1), place(i + 1, j + 1)], lo = min(a[1], b[1], c[1]), hi = max(a[1], b[1], c[1]), away = hypot((a[0] + b[0] + c[0]) / 3 - r.at[0], (a[2] + b[2] + c[2]) / 3 - r.at[2]);
      if (away < 17 && lo < r.at[1] + 33 && hi > r.at[1] - 1) hole[(j * N + i) * 2 + k] = 1;
    }
  }
  const corners = (n) => { const i = (n >> 1) % N, j = floor((n >> 1) / N); return n & 1 ? [[i, j], [i + 1, j + 1], [i + 1, j]] : [[i, j], [i, j + 1], [i + 1, j + 1]]; }, gone = (n) => hole[n] || corners(n).every(([i, j]) => at(i, j) < -20);
  return { at, ice, corners, place, gone, height: (x, z) => { const u = clamp(x / GRID + N / 2, 0, N - 0.001), v = clamp(z / GRID + N / 2, 0, N - 0.001), i = floor(u), j = floor(v), f = u - i, g = v - j; return f < g ? at(i, j) + (at(i, j + 1) - at(i, j)) * g + (at(i + 1, j + 1) - at(i, j + 1)) * f : at(i, j) + (at(i + 1, j) - at(i, j)) * f + (at(i + 1, j + 1) - at(i + 1, j)) * g; } };
}
/** What can be met of it: its own triangles, each made when something first comes near. */
export function met(m) {
  const held = new Map(), f = (v) => clamp(floor(v / GRID + N / 2), 0, N - 1);
  return (lo, hi, out) => {
    if (lo[1] > TALL + 10 || abs(lo[0]) > 425 || abs(lo[2]) > 425) return;
    for (let i = f(lo[0]); i <= f(hi[0]); i++) for (let j = f(lo[2]); j <= f(hi[2]); j++) for (const k of [0, 1]) {
      const n = (j * N + i) * 2 + k;
      let t = held.get(n);
      if (t === undefined) { t = m.gone(n) ? null : triangle(...m.corners(n).map(([a, b]) => m.place(a, b).map((v) => v * METRE)), true); if (held.size > 9000) held.clear(); held.set(n, t); }
      if (t) out.push(t);
    }
  };
}
/** Its skin as a mesh: paint is how open to the sky, how much glacier, 0, and a number that is the same all over a facet. */
export async function skin(m, rest) {
  let size = 0; const v = new Float32Array(N * N * 60), normal = (i, j) => unit([m.at(i - 1, j) - m.at(i + 1, j), 2 * GRID, m.at(i, j - 1) - m.at(i, j + 1)]), open = (i, j) => clamp(0.5 + (m.at(i, j) - (m.at(i - 3, j) + m.at(i + 3, j) + m.at(i, j - 3) + m.at(i, j + 3)) / 4) / 26);
  for (let n = 0; n < N * N * 2; n++) {
    if (n % 256 === 0) await rest();
    if (m.gone(n)) continue;
    const c = m.corners(n), p = c.map(([i, j]) => m.place(i, j)), flat = unit([(p[1][1] - p[0][1]) * (p[2][2] - p[0][2]) - (p[1][2] - p[0][2]) * (p[2][1] - p[0][1]), (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]), (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0])]);
    c.forEach(([i, j], k) => { const s = normal(i, j), q = unit(s.map((a, d) => a * 0.45 + flat[d] * 0.55)); v.set([...p[k], ...q, open(i, j), m.ice[j * (N + 1) + i], 0, 0], size); size += 10; });
  }
  return v.slice(0, size);
}
