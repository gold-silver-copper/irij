// The toy theatre: sheets of cut paper stood across the way one after another,
// with a valley cut in each where the ramps go through, and what stands on them.

import { basis } from '../shared/vec.js';
import { clamp, mix, smooth, thrown } from './ramps.js';
import { chance } from './shapes.js';

const { sin, cos, hypot, max, min, abs, floor, PI } = Math;
const hex = (s) => [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255));
const RED = ['#e8442a', '#8f2030'], PALE = ['#ffe3b4', '#c4604e'];
/** An hour of the day to each stage: sky, glow round the sun, far, near, ink, cut edge, sun, the lit face of a ramp and its other, and where the sun stands (radians up). */
export const HOURS = [
  ['#efb79c', '#fdebcf', '#e6a897', '#8d4f62', '#3d2443', '#ffe7cd', '#fffaf0', ...RED, 0.16],
  ['#86c2c0', '#f6efd4', '#9cc3b7', '#3f7779', '#17394b', '#f4f0d6', '#fffdf0', ...RED, 0.42],
  ['#ecd9a0', '#fcf5da', '#e0bd74', '#8a5a34', '#43241e', '#fff0c2', '#fffef4', ...RED, 0.62],
  ['#e2913f', '#fee3a2', '#dc8d50', '#76322a', '#33141f', '#ffdf9e', '#fff4d2', ...RED, 0.34],
  ['#63284d', '#f5774a', '#b8475a', '#4d2042', '#200f29', '#ffb07a', '#ffdca6', ...PALE, 0.10],
  ['#142347', '#6590aa', '#3f6786', '#1b3156', '#0a1430', '#b9d6da', '#f1f3e2', '#ff6a3c', '#7d2440', 0.30],
  ['#0c1a2f', '#2f7d74', '#2a6d78', '#113440', '#061721', '#b4ecce', '#f3f5dc', '#ff6a3c', '#7d2440', 0.52],
  ['#5d6fa6', '#ffd9b0', '#c98fa6', '#4c4476', '#231c42', '#ffe9d2', '#fff6e0', ...RED, 0.12],
].map((h) => h.map((c) => (typeof c === 'string' ? hex(c) : c)));
export const NAMES = ['top', 'glow', 'far', 'near', 'ink', 'rim', 'disc', 'lit', 'shade'];

/** The colours `at` stages into the course: an hour holds, then turns into the next. */
export function hour(at) {
  const i = clamp(floor(at), 0, 7), a = HOURS[i], b = HOURS[min(7, i + 1)], t = smooth(0.72, 1, at - i), out = {};
  NAMES.forEach((n, k) => { out[n] = a[k].map((v, j) => mix(v, b[k][j], t)); });
  out.high = mix(a[9], b[9], t);
  out.night = smooth(4.6, 5.3, at) * (1 - smooth(6.8, 7.1, at));
  return out;
}

const hill = (u, salt) => { const i = floor(u), t = (1 - cos(PI * (u - i))) / 2, at = (n) => (n & 1 ? 0.55 + 0.45 * chance(n, salt) : 0.3 * chance(n, salt)); return at(i) + (at(i + 1) - at(i)) * t; };
/** A range is made of itself: the same line a third of the size laid over it, and again. */
const range = (u, salt) => { let y = 0, size = 1; for (let k = 0; k < 5; k++) { y += hill(u / size + k * 31, salt + k) * size; size /= 3.1; } return y; };

/** How far apart the sheets stand, how wide they are, and the width of a strip of one (m). */
const APART = 74, WIDE = 900, STRIP = 15;
const VALLEY = 52;

/** The way itself, ramps and flights, a point every dozen metres: { p, yaw, stage }. */
export function way(ramps) {
  const out = [];
  for (const r of ramps) {
    const from = r.from;
    for (let t = 0; t < r.air; t += 0.2) { const { pos, vel } = thrown(from, t); out.push({ p: pos, yaw: Math.atan2(vel[0], -vel[2]), stage: r.spec.stage, flies: true }); }
    for (const q of r.stations) if (q.s >= 30 && floor(q.s / 12) !== floor((q.s - 5) / 12)) out.push({ p: q.p, yaw: q.yaw, stage: r.spec.stage });
  }
  return out;
}

export function theatre(ramps) {
  const path = way(ramps), sheets = [], stands = [];
  let gone = -260, last = null, n = 0;
  // Where the way is near a place, by the level, and the lowest it is there.
  const cells = new Map(), key = (x, z) => `${floor(x / 60)} ${floor(z / 60)}`;
  for (const q of path) { const k = key(q.p[0], q.p[2]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q.p); }
  const under = (x, z, wide) => { let low = Infinity; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of cells.get(key(x + i * 60, z + j * 60)) ?? []) { const d = hypot(p[0] - x, p[2] - z); if (d < wide) low = min(low, p[1] - 34 + 26 * smooth(wide * 0.55, wide, d)); } return low; };
  const sheet = (q, k) => {
    const [, r] = basis(q.yaw), { stage } = q, count = (2 * WIDE) / STRIP, tops = [], tall = [95, 70, 80, 170, 80, 60, 95, 70][stage];
    for (let i = 0; i <= count; i++) {
      const a = -WIDE + i * STRIP, x = q.p[0] + r[0] * a, z = q.p[2] + r[2] * a, off = abs(a + 40 * sin(k * 1.7));
      const y = q.p[1] - 78 + tall * smooth(30, 330, off) * (0.35 + range((a + k * 211) / 190, k % 13));
      tops.push([x, min(y, under(x, z, VALLEY)), z, a]);
    }
    for (let i = 0; i < count; i++) {
      const [a, b] = [tops[i], tops[i + 1]], lit = clamp((a[1] - b[1]) / STRIP * 1.4, -1, 1), foot = q.p[1] - 330, u = (t) => t[3] + k * 97;
      const c = (t, y, d) => [t[0], y, t[2], u(t), d, lit, stage];
      const p = c(a, a[1], 0), s = c(b, b[1], 0), v = c(b, foot, b[1] - foot), w = c(a, foot, a[1] - foot);
      sheets.push(...p, ...s, ...v, ...p, ...v, ...w);
    }
    const put = (shape, x, y, z, yaw, size, flip = 1) => stands.push({ stage, shape, at: [x, y, z, yaw], size: size * flip, tall: size });
    // Where on the sheet something stands, clear of the way.
    const on = (a, shape, size) => { const i = clamp(Math.round((a + WIDE) / STRIP), 0, count), t = tops[i]; if (under(t[0], t[2], 40 + size * 5) === Infinity) put(shape, t[0], t[1] - 1, t[2], q.yaw, size, chance(k, i) > 0.5 ? 1 : -1); };
    for (let i = 0; i < [5, 3, 5, 5, 7, 2, 6, 3][stage]; i++) {
      const a = (chance(k, 60 + i) * 2 - 1), far = Math.sign(a) * (55 + 330 * a * a), size = 1 + 0.9 * chance(k, 80 + i);
      if (stage === 0) on(far, 0, 7 * size); else if (stage === 1) on(far, 1, 4 * size); else if (stage === 2) on(far * 0.8, 2, 5.5 * size); else if (stage === 3) on(far, 3, 4.5 * size);
      else if (stage === 4) on(far * 0.8, 4, 3.6 * size); else if (stage === 5) on(far, 0, 7 * size); else if (stage === 6) on(far, 6, 5 * size); else on(far, 7, 9 * size);
    }
    if (stage === 5) for (let i = 0; i < 12; i++) { const a = (chance(k, 100 + i) * 2 - 1) * 170, y = q.p[1] - 60 + 150 * chance(k, 120 + i), x = q.p[0] + r[0] * a, z = q.p[2] + r[2] * a; if (abs(a) > 26) put(5, x, y, z, q.yaw, 2.6 + 2.6 * chance(k, 140 + i)); }
    if (stage === 7 || stage === 0) for (let i = 0; i < 2; i++) { const a = (chance(k, 160 + i) * 2 - 1) * 420; put(7, q.p[0] + r[0] * a, q.p[1] + 110 + 90 * chance(k, 170 + i), q.p[2] + r[2] * a, q.yaw, 6 + 6 * chance(k, 180 + i)); }
  };
  let long = 0;
  for (const q of path) {
    if (last) long += hypot(q.p[0] - last.p[0], q.p[2] - last.p[2]);
    last = q;
    // The cage of ribs closes over the way itself.
    if (q.stage === 1) { const [f, r] = basis(q.yaw); for (const hand of [-1, 1]) stands.push({ stage: 1, shape: 1, at: [q.p[0] + r[0] * hand * 27 + f[0] * 4, q.p[1] - 36, q.p[2] + r[2] * hand * 27 + f[2] * 4, q.yaw], size: 5.6 * -hand, tall: 5.6 }); }
    if (long - gone >= APART) { gone = long; sheet(q, n++); }
  }
  // Beyond the end the country goes on.
  const end = path.at(-1), [f] = basis(end.yaw);
  for (let i = 1; i < 9; i++) sheet({ ...end, p: [end.p[0] + f[0] * i * 90, end.p[1], end.p[2] + f[2] * i * 90] }, n++);
  return { sheets: new Float32Array(sheets), stands };
}

/** A ring of paper to fly through, toothed like the sun's own. Seven numbers a corner, as the sheets. */
export function gate({ p, yaw }, stage) {
  const out = [], [, r] = basis(yaw), N = 72;
  const at = (a, rad) => [p[0] + r[0] * cos(a) * rad, p[1] + sin(a) * rad, p[2] + r[2] * cos(a) * rad];
  for (let i = 0; i < N; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / N) * 2 * PI), out_ = (k) => (floor(k / 3) % 2 ? 20.5 : 18.6), o = out_(i), c = (a_, rad, d) => [...at(a_, rad), a_ * 18, d, 0.6, stage];
    const [p0, p1, p2, p3] = [c(a, 15, 0), c(b, 15, 0), c(b, o, 1), c(a, o, 1)];
    out.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
  }
  return out;
}

/** The ghost: a bird folded from a sheet of light, nose along -z, its wings `up`. */
export function crane(up) {
  const v = 0.55 * up, body = [[0, 0.1, -2.2], [0.35, 0, 0], [0, 0.45, 0.2], [-0.35, 0, 0], [0, 0.9, 2.3], [2.7, 0.3 + 2.2 * v, 0.7], [-2.7, 0.3 + 2.2 * v, 0.7], [0, 1.25, -2.0], [0, 0.95, -2.75]];
  return [[0, 1, 2], [0, 2, 3], [1, 4, 2], [3, 2, 4], [2, 1, 5], [2, 6, 3], [0, 7, 2], [0, 8, 7]].flatMap((t) => t.flatMap((i) => body[i]));
}
