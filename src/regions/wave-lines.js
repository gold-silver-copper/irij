// The Tiki Sea's rides: where they go and how they are cut across. A riser to the
// crown of the greatest head; from there the great wave, round it, in at the
// back of its skull and out of its mouth; and a gutter down over its brow.

import { Track } from '../ramps.js';

const { min, max, abs, sin, cos, PI, hypot } = Math, RAD = PI / 180;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

/** The head: how high, half as wide and deep, where its crown is flat, and the way through: from its floor to its roof, and half its width. */
export const HEAD = { high: 300, wide: 86, deep: 54, crown: 288, low: 36, top: 128, half: 43 };

const spline = (points) => {
  const n = points.length, at = (i) => (i < 0 ? points[0].map((v, k) => 2 * v - points[1][k]) : i >= n ? points[n - 1].map((v, k) => 2 * v - points[n - 2][k]) : points[i]);
  return (t) => { const u = min(1, max(0, t)) * (n - 1), i = min(n - 2, Math.floor(u)), f = u - i, w = [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6]; return [0, 1, 2].map((k) => w.reduce((s, q, m) => s + q * at(i - 1 + m)[k], 0)); };
};
/** A line through the air that comes near its points, laid anew at even steps and drawn smooth, so that no bend is sharper than it was meant. */
export function thread(points, gap = 26, passes = 6) {
  const rough = spline(points), fine = Array.from({ length: 1201 }, (_, i) => rough(i / 1200)), far = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + hypot(...fine[i].map((v, k) => v - fine[i - 1][k])));
  const n = Math.round(far.at(-1) / gap);
  let even = Array.from({ length: n + 1 }, (_, i) => { const d = (far.at(-1) * i) / n; let j = far.findIndex((v) => v >= d - 1e-9); j = max(1, j); const t = (d - far[j - 1]) / (far[j] - far[j - 1] || 1); return fine[j].map((v, k) => fine[j - 1][k] + (v - fine[j - 1][k]) * t); });
  for (let p = 0; p < passes; p++) even = even.map((q, i) => (i === 0 || i === n ? q : q.map((v, k) => 0.5 * v + 0.25 * (even[i - 1][k] + even[i + 1][k]))));
  const line = spline(even);
  return (t) => ({ at: line(t) });
}

/** Points an even way apart on an arc, from one angle to another and one height to another. */
const arc = (cx, cz, r, a0, a1, y0, y1, n) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = mix(a0, a1, t) * RAD; return [cx + r * cos(a), mix(y0, y1, t), cz + r * sin(a)]; });

/** How far the wave's ring is from the middle, and how tight it turns in at the back of the head. */
const RING = 236, TURN = 98, BACK = -Math.sqrt(RING * RING - 2 * RING * TURN), JOIN = Math.atan2(BACK, TURN) / RAD;
const WAVE = [
  [54, 293, -30], [54, 293.5, -8], [54, 294, 14], [55, 294, 36], [57, 293, 60], [62, 285, 88], [71, 270, 116], [86, 250, 146], [108, 233, 178],
  ...arc(0, 0, RING, 54, JOIN, 217, 122, 12),
  ...arc(TURN, BACK, TURN, JOIN - 14, -180, 116, 70, 8).slice(0, -1),
  [0, 67, BACK + 4], [0, 62, -60], [0, 58, -20], [0, 55, 20], [0, 53, 60], [2, 52, 100], [8, 52, 140], [18, 54, 178], [30, 58, 212],
];
/** Once round the head, well clear of its corners: over the brow, past the right ear, behind, and out past the left cheek. */
const round = (deg) => { const c = cos(deg * RAD), k = sin(deg * RAD); return [126 * Math.sign(c) * abs(c) ** 0.78, 0, (k > 0 ? 112 : 116) * Math.sign(k) * abs(k) ** 0.78]; };
const SLIDE = [
  [-22, 293, -30], [-46, 294, -32], [-70, 295, -31], [-94, 295, -24],
  ...Array.from({ length: 24 }, (_, i) => { const t = i / 23, [x, , z] = round(mix(168, -186, t)); return [x, mix(286, 66, t ** 0.94), z]; }),
  [-128, 58, 50], [-126, 51, 86], [-126, 45, 124], [-130, 41, 164], [-138, 40, 204],
];
const RISE = [
  [-118, 3, 352], [-150, 8, 338], [-190, 20, 312], [-232, 40, 272], [-266, 64, 220], [-286, 90, 160], [-292, 116, 96], [-286, 142, 30], [-266, 162, -36], [-236, 180, -96], [-198, 194, -148], [-154, 208, -190], [-106, 230, -212], [-60, 253, -210], [-24, 274, -188], [-4, 286, -152], [0, 290, -112], [0, 291, -76], [0, 291, -52],
];

/** The slope of the great wave's wall by how far up it one is (degrees), and how long it is. */
const PLAIN = 53.471, LONG = 56, curl = (l) => PLAIN + 35 * smooth(4, 22, l) + 116 * smooth(20, LONG, l);
const SIDE = 13;
/** How far the wave has gone over, `s` metres on and `left` before the end. */
export const open = (s, left) => smooth(150, 290, s) * (1 - smooth(330, 250, left));
/** Its cut across: an inner bank, the bottom, the wall and lip, and down behind it again. */
export function barrel(s, left) {
  const o = open(s, left), wide = mix(mix(17, 13, smooth(0, 90, s)), 11, smooth(400, 200, left)) * min(1, (left + 6) / 30), long = mix(wide * 1.68, LONG, o), inner = mix(wide, 6.5, o), out = [];
  for (let i = SIDE; i > 0; i--) out.push([(-inner * i) / SIDE, (1.35 * inner * i) / SIDE]);
  out.push([0, 0]);
  let x = 0, y = 0, far = 0;
  for (let i = 1; i <= SIDE - 3; i++) { const l = (long * i) / (SIDE - 3), d = l - far; for (let k = 0; k < 4; k++) { const a = mix(PLAIN, curl(far + (d * (k + 0.5)) / 4), o) * RAD; x += (cos(a) * d) / 4; y += (sin(a) * d) / 4; } far = l; out.push([x, y]); }
  const widest = out.reduce((m, p) => max(m, p[0]), 0), high = out.reduce((m, p) => max(m, p[1]), 0);
  out.push([mix(x + 1.2, x + 6, o), mix(y, high + 2.5, o)], [mix(x * 0.7 + 1.5, widest + 5, o), mix(y * 0.7, high * 0.55, o)], [mix(2, widest + 9, o), -2.5]);
  return out;
}
/** Where the tip of the lip is in that cut. */
export const TIP = SIDE + SIDE - 3;

/** A gutter whose outer bank grows hollow, `h` 0 to 1, so that it holds who is thrown against it; `hand` 1 has that bank to the right. */
function hollow(inner, wide, h, hand = 1) {
  const n = 6, long = mix(wide * 1.68, 38, h), right = [], left = [];
  for (let i = n; i > 0; i--) left.push([(-inner * i) / n, (1.35 * inner * i) / n]);
  let x = 0, y = 0;
  for (let i = 1; i <= n - 1; i++) { for (let k = 0; k < 4; k++) { const l = (long * (i - 1 + (k + 0.5) / 4)) / (n - 1), a = mix(PLAIN, PLAIN + 48 * smooth(5, 34, l), h) * RAD, d = long / (n - 1) / 4; x += cos(a) * d; y += sin(a) * d; } right.push([x, y]); }
  right.push([mix(x + 1, x + 3.5, h), mix(y - 1.5, y * 0.4, h)]);
  const line = [...left, [0, 0], ...right];
  return hand > 0 ? line : line.map(([p, q]) => [-p, q]).reverse();
}
export const tracks = () => {
  const ends = (s, left) => max(0.12, min(1, (left + 5) / 34));
  return {
    wave: new Track({ kind: 1, path: thread(WAVE), profile: barrel, keel: 5 }),
    slide: new Track({ kind: 2, path: thread(SLIDE), profile: (s, left) => { const e = ends(s, left), more = 1 - smooth(10, 80, s); return hollow((8 + 7 * more) * e, 15 * e, smooth(40, 140, s) * smooth(60, 190, left)); } }),
    rise: new Track({ kind: 3, rises: true, path: thread(RISE), profile: (s, left) => { const e = max(0.25, min(1, (left + 8) / 26)), wide = 1 - smooth(0, 60, s); return hollow((11 + 4 * wide) * e, (13 + 2 * wide) * e, smooth(560, 680, s) * smooth(40, 130, left), -1); } }),
  };
};
export { smooth, mix };
