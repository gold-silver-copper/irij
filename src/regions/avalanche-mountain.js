// The mountain of Blue Hour: one leaning summit whose ridges run down and split,
// and split again, each like the whole; two lifts of light up it, the glacier's
// gully down round it, and a tube of ice that goes in and out through its ridges.

import { METRE } from '../body.js';
import { STEEP, Track } from '../ramps.js';
import { triangle } from '../solid.js';
import { cross, sub, unit } from '../vec.js';

const { sin, cos, PI, hypot, abs, min, max, floor, exp } = Math;
const TALL = 374, WIDE = 412, HOLLOW = 1.38;
/** How high over the water the gully runs so far from the middle. */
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
  const from = -PI / 2;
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

/** Where the snow comes from: sides turned to it are gentle and white, those in the lee steep and bare. */
const WIND = [-0.98, 0.18];
/** The ridges: from a place at a height, one way, so long and falling so much; at its end each splits into two smaller ones. */
const RIDGES = [], PEAK = [14, -8];
(function crest([x, z], y, a, long, fall, deep, k) {
  const to = [x + cos(a) * long, z + sin(a) * long];
  // Its two sides are planes, one as steep as the lee is.
  const u = cos(a), v = sin(a), lean = u * WIND[1] - v * WIND[0], steep = [-lean, lean].map((c) => mix(deep > 1 ? 0.88 : 1.02, deep > 1 ? 1.65 : 1.95, smooth(0.75, -0.75, c)));
  RIDGES.push({ x, z, y, u, v, long, fall, steep });
  if (deep) for (const side of [-1, 1]) { const m = k * 2 + (side > 0 ? 1 : 0), r = sin(m * 12.9898) * 43758.5453, w = r - floor(r); crest(to, y - fall, a + side * (side > 0 ? 0.30 + 0.16 * w : 0.52 + 0.20 * w), long * (side > 0 ? 1.34 : 1.02), fall * (side > 0 ? 0.92 : 1.02), deep - 1, m); }
  return crest;
})(PEAK, 316, -1.80, 84, 104, 2, 2)(PEAK, 316, -0.45, 64, 122, 2, 3)(PEAK, 316, 0.70, 80, 118, 2, 5)(PEAK, 316, 1.90, 86, 116, 2, 7)(PEAK, 316, 3.05, 92, 110, 2, 9);
/** The summit on it, a leaning tooth: a long shoulder one way, and sheer on the other. */
const TIP = [30, -14];
for (const [a, long, fall, p, q] of [[3.02, 74, 74, 2.5, 1.9], [-1.95, 34, 92, 1.9, 2.7], [1.45, 38, 96, 2.7, 1.9], [-0.35, 15, 104, 3.2, 3.2]]) RIDGES.push({ x: TIP[0], z: TIP[1], y: TALL, u: cos(a), v: sin(a), long, fall, steep: [p, q] });
/** The skirt all of it stands on: a flat pyramid of uneven sides. */
const SKIRT = [[0.1, 0.42], [0.95, 0.29], [1.75, 0.27], [2.45, 0.40], [3.35, 0.25], [4.15, 0.245], [4.95, 0.37], [5.6, 0.33]].map(([a, k]) => [cos(a), sin(a), k]);
const skirt = (x, z) => 82 - max(...SKIRT.map(([u, v, k]) => (x * u + z * v) * k)) - 13 * max(0, sin(x / 41 + 1.7 * sin(z / 67)) * sin(z / 47 + 1.1 * sin(x / 59))) * smooth(95, 230, hypot(x, z));

const GRID = 6, N = 140;
/** Heights over a square grid, cut away for the tracks and filled in under the gully. Each ridge and each track asks only the places it reaches. */
export async function mountain(ride, rest) {
  const W = N + 1, h = new Float32Array(W * W), ice = new Float32Array(W * W), aside = new Float32Array(W * W * 2), on = new Uint8Array(W * W), from = (v) => clamp(Math.ceil(v / GRID + N / 2), 0, N), to = (v) => clamp(floor(v / GRID + N / 2), 0, N);
  for (let k = 0; k < W * W; k++) h[k] = max(-30, skirt(((k % W) - N / 2) * GRID, (floor(k / W) - N / 2) * GRID));
  const bare = new Float32Array(W * W);
  const over = (r, a, b) => { const t = a * r.u + b * r.v, d = b * r.u - a * r.v; return r.y - r.fall * clamp(t / r.long) - max(-t, t - r.long, 0) * 1.7 - abs(d) * r.steep[d > 0 ? 1 : 0]; };
  for (const r of RIDGES) {
    const far = r.y / 0.88, x0 = r.x + min(0, r.u * r.long) - far, x1 = r.x + max(0, r.u * r.long) + far, z0 = r.z + min(0, r.v * r.long) - far, z1 = r.z + max(0, r.v * r.long) + far;
    for (let j = from(z0); j <= to(z1); j++) {
      if ((j & 15) === 0) await rest();
      for (let i = from(x0); i <= to(x1); i++) { const k = j * W + i, y = over(r, (i - N / 2) * GRID - r.x, (j - N / 2) * GRID - r.z); if (y > h[k]) h[k] = y; }
    }
  }
  // Corners next to a crest are drawn onto it, so that a crest is a line and no saw.
  const close = new Float32Array(W * W).fill(GRID * 0.72);
  for (const r of RIDGES) {
    await rest();
    const x1 = r.x + r.u * r.long, z1 = r.z + r.v * r.long;
    for (let j = from(min(r.z, z1) - GRID); j <= to(max(r.z, z1) + GRID); j++) for (let i = from(min(r.x, x1) - GRID); i <= to(max(r.x, x1) + GRID); i++) {
      const a = (i - N / 2) * GRID - r.x, b = (j - N / 2) * GRID - r.z, t = a * r.u + b * r.v, d = b * r.u - a * r.v, k = j * W + i, y = r.y - (r.fall * t) / r.long;
      if (t < 0 || t > r.long || abs(d) >= close[k] || y < 1) continue;
      const x = r.x + r.u * t, z = r.z + r.v * t; if (RIDGES.some((o) => o !== r && over(o, x - o.x, z - o.z) > y + 0.4)) continue;
      close[k] = abs(d); on[k] = 1; h[k] = y; aside[k * 2] = d * r.v; aside[k * 2 + 1] = -d * r.u;
    }
  }
  bare.set(h);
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
  for (let k = 0; k < W * W; k++) if (h[k] !== bare[k]) aside[k * 2] = aside[k * 2 + 1] = on[k] = 0;
  const at = (i, j) => h[clamp(j, 0, N) * (N + 1) + clamp(i, 0, N)], place = (i, j) => { const k = (j * (N + 1) + i) * 2; return [(i - N / 2) * GRID + aside[k], at(i, j), (j - N / 2) * GRID + aside[k + 1]]; };
  // A square is cut along the crest that goes through it.
  const corners = (n) => { const i = (n >> 1) % N, j = floor((n >> 1) / N), k = n & 1; return across(i, j) ? (k ? [[i, j + 1], [i + 1, j + 1], [i + 1, j]] : [[i, j], [i, j + 1], [i + 1, j]]) : k ? [[i, j], [i + 1, j + 1], [i + 1, j]] : [[i, j], [i, j + 1], [i + 1, j + 1]]; };
  // Where the tube goes through its side the mountain is open.
  const across = (i, j) => { const k = j * W + i; return on[k + 1] && on[k + W] && !(on[k] && on[k + W + 1]); }, hole = new Uint8Array(N * N * 2);
  for (const r of ride.pipe.rings) {
    await rest();
    for (let i = floor(r.at[0] / GRID + N / 2) - 5; i < r.at[0] / GRID + N / 2 + 5; i++) for (let j = floor(r.at[2] / GRID + N / 2) - 5; j < r.at[2] / GRID + N / 2 + 5; j++) if (i >= 0 && j >= 0 && i < N && j < N) for (const k of [0, 1]) {
      const [a, b, c] = corners((j * N + i) * 2 + k).map((q) => place(...q)), lo = min(a[1], b[1], c[1]), hi = max(a[1], b[1], c[1]), away = hypot((a[0] + b[0] + c[0]) / 3 - r.at[0], (a[2] + b[2] + c[2]) / 3 - r.at[2]);
      if (away < 17 && lo < r.at[1] + 33 && hi > r.at[1] - 1) hole[(j * N + i) * 2 + k] = 1;
    }
  }
  const gone = (n) => hole[n] || corners(n).every(([i, j]) => at(i, j) < -4);
  return { at, ice, corners, place, gone, height: (x, z) => { const u = clamp(x / GRID + N / 2, 0, N - 0.001), v = clamp(z / GRID + N / 2, 0, N - 0.001), i = floor(u), j = floor(v), f = u - i, g = v - j; return f < g ? at(i, j) + (at(i, j + 1) - at(i, j)) * g + (at(i + 1, j + 1) - at(i, j + 1)) * f : at(i, j) + (at(i + 1, j) - at(i, j)) * f + (at(i + 1, j + 1) - at(i + 1, j)) * g; } };
}
/** What can be met of it: its own triangles, each made when something first comes near. */
export function met(m) {
  const held = new Map(), f = (v) => clamp(floor(v / GRID + N / 2), 0, N - 1);
  return (lo, hi, out) => {
    if (lo[1] > TALL + 10 || abs(lo[0]) > 425 || abs(lo[2]) > 425) return;
    for (let i = f(lo[0] - 4); i <= f(hi[0] + 4); i++) for (let j = f(lo[2] - 4); j <= f(hi[2] + 4); j++) for (const k of [0, 1]) {
      const n = (j * N + i) * 2 + k;
      let t = held.get(n);
      if (t === undefined) { t = m.gone(n) ? null : triangle(...m.corners(n).map(([a, b]) => m.place(a, b).map((v) => v * METRE)), true); if (held.size > 9000) held.clear(); held.set(n, t); }
      if (t) out.push(t);
    }
  };
}
/** Its skin as a mesh, every facet flat: paint is how open to the sky, how much glacier, 0, 0. */
export async function skin(m, rest) {
  let size = 0; const v = new Float32Array(N * N * 60), open = (i, j) => clamp(0.5 + (m.at(i, j) - (m.at(i - 3, j) + m.at(i + 3, j) + m.at(i, j - 3) + m.at(i, j + 3)) / 4) / 26);
  for (let n = 0; n < N * N * 2; n++) {
    if (n % 256 === 0) await rest();
    if (m.gone(n)) continue;
    const c = m.corners(n), p = c.map(([i, j]) => m.place(i, j)), q = unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))) ?? [0, 1, 0];
    c.forEach(([i, j], k) => { v.set(p[k], size); v.set(q, size + 3); v[size + 6] = open(i, j); v[size + 7] = m.ice[j * (N + 1) + i]; size += 10; });
  }
  return v.slice(0, size);
}

/** Where the skirt meets the water it breaks off: blocks of ice, higher toward the land, some already adrift. As triangles, facing out. */
export async function shelf(m, ride, rest) {
  const out = [], S = 21, dice = (i, j, k) => { const x = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return x - floor(x); };
  // Corners shared by three blocks each, pushed about.
  const corner = (i, j, k) => { const x = (i + (j & 1) / 2) * S, z = j * S * 0.866, a = ((k + 0.5) / 6) * 2 * PI, u = x + (cos(a) * S) / 1.732, v = z + (sin(a) * S) / 1.732, p = Math.round(u * 2), q = Math.round(v * 2); return [u + (dice(p, q, 1) - 0.5) * 9, v + (dice(p, q, 2) - 0.5) * 9]; };
  for (let j = -23; j <= 23; j++) {
    await rest();
    for (let i = -20; i <= 20; i++) {
      const c = Array.from({ length: 6 }, (_, k) => corner(i, j, k)), x = c.reduce((s, p) => s + p[0] / 6, 0), z = c.reduce((s, p) => s + p[1] / 6, 0), own = m.height(x, z), land = (f) => { let y = -9; for (let k = 0; k < 8; k++) y = max(y, m.height(x + cos(k * 0.7854) * f, z + sin(k * 0.7854) * f)); return y; };
      if (hypot(x, z) > 390 || own > 5) continue;
      // The first row clings to the coast, the second has broken loose here and there.
      const first = own > -2 || land(17) > 0; if (!first && (land(36) < 0 || dice(i, j, 3) < 0.5)) continue;
      const top = first ? max(1.6 + 4.6 * dice(i, j, 4) ** 1.5, own + 0.8) : 0.5 + 0.9 * dice(i, j, 4), tilt = [(dice(i, j, 5) - 0.5) * 0.12, (dice(i, j, 6) - 0.5) * 0.12], gap = first ? 1.0 : 2.6;
      if (ride.tracks.some((t) => t.rings.some((q) => abs(q.at[0] - x) < 34 && hypot(q.at[0] - x, q.at[2] - z) < 34 && q.at[1] < top + 9))) continue;
      const ring = c.map(([u, v]) => { const l = hypot(u - x, v - z), k = max(0.3, 1 - gap / l); return [x + (u - x) * k, z + (v - z) * k]; }).map(([u, v]) => [u, max(0.4, top + (u - x) * tilt[0] + (v - z) * tilt[1]), v]), low = ring.map(([u, , v]) => [x + (u - x) * 1.03, -9, z + (v - z) * 1.03]);
      for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; if (k > 0 && k < 5) out.push([ring[0], ring[n], ring[k]]); out.push([ring[k], ring[n], low[n]], [ring[k], low[n], low[k]]); }
    }
  }
  return out;
}
