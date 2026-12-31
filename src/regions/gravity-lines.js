// The Moons' rides: a riser to the pole of the giant one; from there a gutter
// down over its curve, another out onto its ring and round it, and one that
// turns back and dives right through its heart.

import { Track } from '../ramps.js';

const { min, max, sin, cos, PI, hypot, round } = Math, RAD = PI / 180;
export const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

/** The giant: where its middle is, how large; the way through it, and half how wide; its ring: from how far out to how far, the angle it is highest at, and how much it leans. */
export const MOON = { at: [0, 166, 0], r: 140 }, HOLE = { way: [0, -sin(31 * RAD), cos(31 * RAD)], r: 34 }, RING = { from: 198, to: 256, high: -10, lean: 19 };
const M = MOON.at, R = MOON.r;
/** A place on the ring, `r` out at an angle (degrees). */
export const onRing = (r, deg) => { const a = deg * RAD; return [M[0] + r * cos(a), M[1] + r * Math.tan(RING.lean * RAD) * cos((deg - RING.high) * RAD), M[2] + r * sin(a)]; };

const spline = (points) => {
  const n = points.length, at = (i) => (i < 0 ? points[0].map((v, k) => 2 * v - points[1][k]) : i >= n ? points[n - 1].map((v, k) => 2 * v - points[n - 2][k]) : points[i]);
  return (t) => { const u = min(1, max(0, t)) * (n - 1), i = min(n - 2, Math.floor(u)), f = u - i, w = [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6]; return [0, 1, 2].map((k) => w.reduce((s, q, m) => s + q * at(i - 1 + m)[k], 0)); };
};
/** A line through the air near its points, laid anew at even steps and drawn smooth. */
function thread(points, gap = 26, passes = 5) {
  const rough = spline(points), fine = Array.from({ length: 1401 }, (_, i) => rough(i / 1400)), far = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + hypot(...fine[i].map((v, k) => v - fine[i - 1][k])));
  const n = round(far.at(-1) / gap); let j = 1, even = Array.from({ length: n + 1 }, (_, i) => { const d = (far.at(-1) * i) / n; while (j < fine.length - 1 && far[j] < d) j++; const t = (d - far[j - 1]) / (far[j] - far[j - 1] || 1); return fine[j].map((v, k) => fine[j - 1][k] + (v - fine[j - 1][k]) * min(1, t)); });
  for (let p = 0; p < passes; p++) even = even.map((q, i) => (i === 0 || i === n ? q : q.map((v, k) => 0.5 * v + 0.25 * (even[i - 1][k] + even[i + 1][k]))));
  const line = spline(even);
  return (t) => ({ at: line(t) });
}
const steps = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
/** A place over the giant's skin, `off` metres from it: `tip` degrees from its pole, `deg` round it. */
const over = (tip, deg, off) => { const r = R + off, a = deg * RAD, t = tip * RAD; return [M[0] + r * sin(t) * cos(a), M[1] + r * cos(t), M[2] + r * sin(t) * sin(a)]; };

// The first winds off to the left of the pole; the others leave it where that one comes by only later and far below.
const SKIN = [
  [-8, 312, 5], [-20, 312, -4], [-38, 311, -18],
  ...steps(30, (t) => over(mix(25, 116, t), mix(-158, -548, t), 20)),
  [-134, 86, 84], [-122, 76, 128], [-116, 66, 172], [-115, 57, 216], [-118, 50, 260],
];
const RINGED = [
  [12, 312, 15], [30, 312, 14], [50, 309, 8], [80, 302, 0], [112, 292, -10], [144, 281, -22], [174, 270, -32], [200, 261, -34],
  ...steps(18, (t) => { const p = onRing(228, mix(-2, 166, t)); return [p[0], p[1] + 5, p[2]]; }),
  // Out over its edge, and only then down.
  [-247, 93, 20], [-272, 90, -18], [-292, 81, -62], [-306, 68, -108], [-315, 56, -154], [-320, 47, -200],
];
/** How far under the hole's middle line its gutter runs. */
export const DOWN = 14;
const inHole = (d, down) => [M[0] + HOLE.way[0] * d, M[1] + HOLE.way[1] * d - down, M[2] + HOLE.way[2] * d];
const HEART = [
  // Under the ramps that come in over the corners, round, and back.
  [10, 312, -10], [18, 312, -24], [30, 309, -44], [48, 300, -72], [68, 285, -102], [88, 269, -134], [102, 257, -168], [106, 250, -204], [94, 247, -238], [68, 246, -260], [36, 246, -262], [10, 246, -246], [0, 243, -214],
  ...steps(12, (t) => inHole(mix(-190, 150, t), DOWN)),
  [0, 64, 166], [0, 52, 202], [0, 43, 240], [0, 37, 276], [0, 33, 312],
];
const RISE = [
  // It comes out of the ground, wherever that lies.
  ...steps(6, (t) => { const a = mix(94, 116, t) * RAD; return [350 * cos(a), mix(-29, 20, t), 350 * sin(a)]; }), ...steps(16, (t) => { const a = mix(122, 234, t) * RAD, r = mix(344, 172, smooth(0.3, 1, t)); return [r * cos(a), mix(34, 246, t), r * sin(a)]; }),
  [-80, 268, -124], [-62, 287, -101], [-46, 301, -78], [-32, 309, -56], [-20, 312, -36],
];

const PLAIN = 53.471;
/** A gutter whose bank to one side (`hand`) grows hollow by `h`, so that it holds who is thrown against it. */
function hollow(inner, wide, h, hand = 1) {
  const n = 6, long = mix(wide * 1.68, 38, h), right = [], left = [];
  for (let i = n; i > 0; i--) left.push([(-inner * i) / n, (1.35 * inner * i) / n]);
  let x = 0, y = 0;
  for (let i = 1; i <= n - 1; i++) { for (let k = 0; k < 4; k++) { const l = (long * (i - 1 + (k + 0.5) / 4)) / (n - 1), a = mix(PLAIN, PLAIN + 48 * smooth(5, 34, l), h) * RAD, d = long / (n - 1) / 4; x += cos(a) * d; y += sin(a) * d; } right.push([x, y]); }
  right.push([mix(x + 1, x + 3.5, h), mix(y - 1.5, y * 0.4, h)]);
  const line = [...left, [0, 0], ...right];
  return hand > 0 ? line : line.map(([p, q]) => [-p, q]).reverse();
}
/** Each by its name, to be made when called: every one takes a while. */
export const tracks = () => {
  // Narrow at first, wide to the last: who comes off an end is fast.
  const ends = (s, left) => max(left < 60 ? 0.8 : 0.12, min(1, (left + 5) / 34));
  return {
    skin: () => new Track({ kind: 1, path: thread(SKIN), profile: (s, left) => { const e = ends(s, left), more = 1 - smooth(10, 80, s); return hollow((8 + 7 * more) * e, 15 * e, smooth(40, 130, s) * smooth(60, 190, left)); } }),
    ring: () => new Track({ kind: 2, path: thread(RINGED), profile: (s, left) => { const e = ends(s, left), more = 1 - smooth(10, 90, s); return hollow((9 + 6 * more) * e, 15 * e, smooth(60, 170, s) * smooth(60, 200, left), -1); } }),
    heart: () => new Track({ kind: 3, path: thread(HEART, 22, 4), profile: (s, left) => { const e = ends(s, left), more = 1 - smooth(10, 70, s); return hollow((10 + 5 * more) * e, 15 * e, smooth(50, 120, s) * smooth(50, 250, left)); } }),
    rise: () => new Track({ kind: 4, rises: true, path: thread(RISE), profile: (s, left) => { const e = max(0.25, min(1, (left + 8) / 26)), wide = 1 - smooth(120, 190, s); return hollow((11 + 4 * wide) * e, (13 + 2 * wide) * e, smooth(170, 260, s) * smooth(40, 130, left), -1); } }),
  };
};
