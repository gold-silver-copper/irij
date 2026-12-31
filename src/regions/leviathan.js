// Leviathan: a sea of cloud at evening, and asleep in it, coiled about the
// middle, a creature that is half whale and half cathedral. One rides up its
// bowed nose, and down its back from brow to tail, or off its brow and from fin
// to fin. Another of its kind swims high overhead.

import { Track, gutter, ridge } from '../ramps.js';
import { bank } from './descent-line.js';
import { BARB, BONE, DEEP, EYE, SKIN, SWIMMER, WEB, WIDE, body, outline, spineProfile, ways } from './leviathan-body.js';
import { look } from './leviathan-look.js';
import { voice } from './leviathan-voice.js';
import { Shape, solids } from './tools.js';
import { along, cross, sub, unit } from '../vec.js';

const { PI, sin, cos, max, min, hypot, abs, floor, round } = Math;
const rest = () => new Promise((on) => { setTimeout(on); }), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A sheet of `n` by `m` fields: `f(i, k)`, both 0 to 1, a place; `paint` the same. */
function sheet(o, n, m, f, paint) {
  const P = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, k) => f(i / n, k / m))), T = P.map((r, i) => r.map((_, k) => paint(i / n, k / m)));
  const N = P.map((r, i) => r.map((_, k) => unit(cross(sub(P[min(n, i + 1)][k], P[max(0, i - 1)][k]), sub(P[i][min(m, k + 1)], P[i][max(0, k - 1)]))) ?? [0, 1, 0]));
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const c = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]], g = (A) => c.map(([a, b]) => A[a][b]), p = g(P), q = g(N), t = g(T); o.tri(p[0], p[1], p[2], [t[0], t[1], t[2]], [q[0], q[1], q[2]]).tri(p[0], p[2], p[3], [t[0], t[2], t[3]], [q[0], q[2], q[3]]); }
}
/** A bar with four sides along `points`, as thick as `thick(i)`. */
function bar(o, points, thick, paint) {
  const rings = points.map((p, i) => { const on = unit(sub(points[min(points.length - 1, i + 1)], points[max(0, i - 1)])), a = unit(cross(on, [0.3, 0.2, 0.9])), b = cross(on, a), t = thick(i / (points.length - 1)); return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => along(along(p, a, u * t), b, v * t)); });
  o.loft(rings, (i) => paint(i / (points.length - 1)));
}
/** A thorn of stone from `p` along `d`, with smaller ones about its foot. */
function thorn(o, p, d, h, r, deep, paint) {
  const a = unit(cross(d, [0.31, 0.1, 0.94])), b = cross(d, a), tip = along(p, d, h), c = [0, 1, 2, 3, 4].map((i) => along(along(along(p, d, -h * 0.15), a, cos(i * 1.2566) * r), b, sin(i * 1.2566) * r));
  for (let i = 0; i < 5; i++) o.tri(c[i], c[(i + 1) % 5], tip, paint);
  if (deep) for (let i = 0; i < 3; i++) thorn(o, along(along(p, a, cos(i * 2.1 + 0.5) * r * 1.3), b, sin(i * 2.1 + 0.5) * r * 1.3), unit(along(along(d, a, cos(i * 2.1 + 0.5) * 0.16), b, sin(i * 2.1 + 0.5) * 0.16)), h * 0.5, r * 0.5, deep - 1, paint);
}

async function sleeper(w, tracks) {
  const o = new Shape(), hard = new Shape(), { L, put, frame } = body(w), at = (s, uv) => put(frame(s), uv);
  // Its skin, from the nose to the tail's stem; how far it breathes is nothing by the lips of the way.
  const A = -128, N = 330, M = 34, S = (i) => A + (L - A) * i, girth = (k) => (k - 0.5) * 2;
  for (let part = 0; part < 22; part++) {
    sheet(o, N / 22, M, (i, k) => { const s = S((part + i) / 22), q = outline(s, M + 1)[round(k * M)]; return at(s, q); }, (i, k) => { const s = S((part + i) / 22); return [s, girth(k) * (WIDE(s) + DEEP(s)) * 1.25, SKIN, sin(k * PI) ** 2 * smooth(A, 0, s) * smooth(L, L - 300, s)]; });
    await rest();
  }
  for (const [end, n, to] of [[A, 13, o], [L, 13, o], [A, 17, hard], [L, 17, hard]]) { const q = outline(end, n).map((uv) => at(end, uv)), m = at(end, [0, -2]); for (let i = 0; i < n - 1; i++) to.tri(...(end === A ? [m, q[i], q[i + 1]] : [m, q[i + 1], q[i]]), [end, 0, SKIN, 0]); }
  sheet(hard, 54, 16, (i, k) => at(S(i), outline(S(i), 17)[round(k * 16)]), () => [0, 0, 0, 0]);
  await rest();
  // Ribs: pointed arches over its back, out of one flank and into the other, three and then a greater one.
  for (let n = 0; n < 46; n++) {
    const s = 150 + n * 28.6, big = n % 4 === 0 ? 1.32 : n % 2 ? 0.94 : 1.06, W = WIDE(s) * 0.98, tall = (44 + W * 0.34) * big * (0.55 + 0.45 * smooth(L + 40, L - 420, s)) * (1.45 - 0.45 * smooth(200, 800, s)), f = frame(s), arc = (way) => Array.from({ length: 13 }, (_, i) => { const t = i / 12; return put(f, [way * W * (1 - t ** 2.3), -0.22 * DEEP(s) + (tall + 0.22 * DEEP(s)) * sin(t * PI / 2) ** 0.92]); });
    if (s > L - 60) break;
    for (const way of [1, -1]) bar(o, [put(f, [way * W * 0.70, -0.46 * DEEP(s)]), ...arc(way)], (t) => (1.7 - 0.75 * t) * big * (0.5 + W / 70), (t) => [s, t * 60, BONE, 0]);
    if (n % 4 === 0) {
      // The great ones have a rose under their point, and a thorn on it.
      const c = put(f, [0, tall * 0.80]), r = tall * 0.115, u = [-f.out[0], 0, -f.out[2]], p = (a, k) => along(along(c, u, cos(a) * k), [0, 1, 0], sin(a) * k);
      bar(o, Array.from({ length: 19 }, (_, i) => p((i / 18) * 2 * PI, r)), () => 0.55 * big, () => [s, 30, BONE, 0]);
      for (let i = 0; i < 6; i++) bar(o, [p((i / 6) * 2 * PI, 0.4), p((i / 6) * 2 * PI, r)], () => 0.26 * big, () => [s, 30, BONE, 0]);
      thorn(o, put(f, [0, tall - 1]), [0, 1, 0], tall * 0.42, 1.7 * big, 1, [s, 60, BONE, 0]);
    }
    if (n % 4 === 3) await rest();
  }
  // Thorns along its outer shoulder and down its keel, in a rhythm that repeats itself smaller.
  for (let n = 0; n < 92; n++) {
    const s = 130 + n * 14.2, big = n % 8 === 0 ? 2.2 : n % 4 === 0 ? 1.5 : n % 2 === 0 ? 1 : 0.65, f = frame(s), q = outline(s, 17), k = smooth(L, L - 500, s) * 0.7 + 0.3;
    if (s > L - 30) break;
    for (const [i, u, v] of [[3, 0.9, 0.55], [13, -0.95, 0.4]]) thorn(o, put(f, q[i]), unit([-f.out[0] * u - f.on[0] * 0.5, v, -f.out[2] * u - f.on[2] * 0.5].map((x, c) => x + (c === 1 ? 0 : 0))), 9 * big * k, 0.95 * big * k, big > 1.4 ? 1 : 0, [s, 40, BONE, 0]);
    if (n % 12 === 11) await rest();
  }
  // Horns, two great and two less, swept back over the brow: by them one knows it from afar.
  for (const way of [1, -1]) for (const [s, k, wide] of [[-58, 1, 30], [-84, 0.6, 22]]) {
    const f = frame(s), W = WIDE(s), arc = (n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return along(put(f, [way * (W * 0.72 + wide * sin(t * PI * 0.72)), -6 + 128 * k * t ** 0.9]), [f.on[0], 0, f.on[2]], 74 * k * t ** 1.8); });
    bar(o, arc(22), (t) => (4.6 * (1 - t) ** 0.8 + 0.15) * (0.6 + 0.4 * k) * (1 + 0.10 * cos(t * 120)), (t) => [s, t * 90, BONE, 0]); bar(hard, arc(5), (t) => 4.2 * k * (1 - t) + 0.2, () => [0, 0, 0, 0]);
  }
  await rest();
  // The eyes: one looks out over the clouds, one into the ring.
  const eye = (way) => { const s = -44, f = frame(s), q = outline(s, 33)[way > 0 ? 9 : 23], c = put(f, [q[0] - way * 1.5, q[1]]), out = f.out.map((v) => -v * way), R = 9.5, up = [0, 1, 0]; sheet(o, 10, 28, (i, k) => { const a = k * 2 * PI * way, b = i * 1.5; return along(along(along(c, out, cos(b) * R * 0.52), f.on, cos(a) * sin(b) * R * 1.35), up, sin(a) * sin(b) * R); }, (i, k) => [cos(k * 2 * PI) * sin(i * 1.5), sin(k * 2 * PI) * sin(i * 1.5), EYE, 0]); return { c, out, f }; };
  const seeing = eye(1); eye(-1);
  // The flukes, flat on the cloud, raised a little at their tips.
  const e = frame(L), back = e.on.map((v, k) => (k === 1 ? 0 : v));
  for (const way of [1, -1]) sheet(o, 18, 12, (i, k) => { const u = 4 + i * 96, c = (34 * (1 - 0.7 * i) * Math.sqrt(1.0002 - i ** 4)) * (0.6 + 1.4 * i * (1 - i)), z = 6 - 34 * i ** 1.7 * -1 + (k * 2 - 1) * c; return along(along([e.at[0], e.at[1] - 4 + 15 * i * i, e.at[2]], e.out, -way * u), back, z); }, (i, k) => [i * 96, (k * 2 - 1) * 34, WEB, 0]);
  await rest();
  // The fins: webs from its flank to the rims that are ridden, and past them a frayed edge.
  for (const [n, t] of tracks.entries()) {
    const rim = (i, k) => { const f = clamp(i) * t.count, a = min(t.count - 1, floor(f)), p = t.rings[a].ring[k], q = t.rings[a + 1].ring[k]; return p.map((v, c) => v + (q[c] - v) * (f - a)); }, ring = t.rings[0].ring.length, foot = ring - 2, out = 0;
    // Where along its body each part of a fin grows from: nearest by the turn of the coil.
    const near = (p) => { let best = 1e9, at_ = 0; for (let s = 0; s < L - 60; s += 12) { const c = w.spine.at(s).at, d = hypot(c[0] - p[0], (c[1] - p[1]) * 1.5, c[2] - p[2]); if (d < best) { best = d; at_ = s; } } return at_; };
    const s0 = max(20, near(rim(0.12, foot))), s1 = max(s0 + 90, near(rim(0.88, foot))), root = (i) => { const s = s0 + (s1 - s0) * (0.14 + 0.72 * i); return at(s, outline(s, 17)[5]); };
    const web = (i, k) => { const a = root(i), b = rim(i, foot), g = k ** 1.5; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * g - 9 * sin(k * PI) * (0.6 + 0.4 * cos(i * 6 * PI)), a[2] + (b[2] - a[2]) * k]; };
    sheet(o, 56, 14, web, (i, k) => [i * t.long, k * 90, WEB, 0]);
    await rest();
    for (const way of [0, 1]) sheet(hard, 14, 3, (i, k) => web(i, abs(way - k) * 0.985), () => [0, 0, 0, 0]);
    sheet(o, 72, 5, (i, k) => { const p = rim(i, out), q = rim(i, foot), d = unit([p[0] - q[0], 0, p[2] - q[2]]), l = k * (17 + 15 * abs(sin(i * PI * 9))) * Math.sqrt(max(0.05, sin(i * PI))); return [p[0] + d[0] * l, p[1] - 0.5 * l - 0.012 * l * l, p[2] + d[2] * l]; }, (i, k) => [i * t.long, 90 + k * 30, WEB, 0]);
    for (let i = 1; i < 12; i++) { const p = rim(i / 12, out), q = rim(i / 12, foot), d = unit([p[0] - q[0], -9, p[2] - q[2]]); thorn(o, p, d, i % 3 ? 11 : 20, i % 3 ? 0.8 : 1.4, i % 3 ? 0 : 1, [i * 20, 40, BONE, 0]); }
    await rest();
  }
  // The barb by its eye: black, hooked, and hot.
  const b = frame(-4), p0 = put(b, [13, 6]), lean = unit([-b.out[0] * 0.42, 1, -b.out[2] * 0.42]), a = unit(cross(lean, b.on)), g = cross(lean, a), tall = 34, turn = (y, r, k, n) => along(along(along(p0, lean, y), a, cos((k / n) * 2 * PI) * r), g, sin((k / n) * 2 * PI) * r);
  for (const s of [o, hard]) { const rings = [[-8, 1.1], [tall * 0.72, 0.8], [tall * 0.76, 1.9], [tall * 0.80, 0.7], [tall, 0.05]].map(([y, r]) => Array.from({ length: 6 }, (_, k) => turn(y, r, k, 6))); s.loft(rings, (i) => [i * 8, 0, BARB, 0]); }
  for (let k = 0; k < 5; k++) for (let i = 0; i < 3; i++) { const y = 4 + k * 5, q = i * 2 + k * 0.7; o.tri(turn(y + 2.6, 0.6, q, 6), turn(y - 1, 0.7, q + 0.5, 6), turn(y - 3.4, 5.4 - k * 0.5, q, 6), [y, 1, BARB, 0]).tri(turn(y - 1, 0.7, q - 0.5, 6), turn(y + 2.6, 0.6, q, 6), turn(y - 3.4, 5.4 - k * 0.5, q, 6), [y, 1, BARB, 0]); }
  return { mesh: o.mesh, hard: hard.triangles, beacon: along(p0, lean, 13), seeing };
}
/** One that swims: straight along z, its head at +130; the shader bends it and leads it round. */
function swimmer() {
  const o = new Shape(), L = 260, w = (t) => (t < 0.21 ? 19 * Math.sqrt(max(0, 1 - (1 - t / 0.21) ** 2)) : 1.3 + 17.7 * (1 - smooth(0.21, 1, t)) ** 1.1), z = (t) => L / 2 - t * L;
  sheet(o, 46, 18, (i, k) => { const a = k * 2 * PI, r = w(i); return [cos(a) * r, sin(a) * r * (sin(a) > 0 ? 0.62 : 0.86), z(i)]; }, (i, k) => [i * L, (k - 0.5) * 60, SWIMMER, 0]);
  for (const s of [1, -1]) {
    sheet(o, 14, 8, (i, k) => [s * (10 + 78 * i), -4 - 6 * i * i, 62 - 46 * i ** 1.5 + (k - 0.5) * 34 * (1 - 0.75 * i)], (i, k) => [i * 80, k * 30, SWIMMER, i * i]);
    sheet(o, 10, 6, (i, k) => [s * (1 + 40 * i), 0, -L / 2 + 6 - 20 * i ** 1.6 + (k - 0.5) * 22 * (1 - 0.7 * i)], (i, k) => [i * 40, k * 20, SWIMMER, 0]);
  }
  for (let n = 0; n < 9; n++) { const t = 0.2 + n * 0.075, r = w(t), h = 13 * (1 - n * 0.07) * (n % 2 ? 0.75 : 1); for (const s of [1, -1]) bar(o, Array.from({ length: 7 }, (_, i) => { const q = i / 6; return [s * r * (1 - q ** 2.2), (r * 0.62 + h) * sin(q * PI / 2), z(t)]; }), () => 0.7, () => [n * 10, 0, SWIMMER, 0]); }
  return o.mesh;
}

export default {
  ...look, voice, clear: 40, sides: [7, 10, 12], start: [-394, 26, 195, 0.85, 0.22],
  async build() {
    const w = ways(), wide = (s) => 1 + 0.5 * max(0, 1 - s / 40), tracks = [];
    await rest();
    for (const t of [
      { rises: true, kind: 3, path: w.nose.path, profile: (s) => gutter(8 * wide(s)) },
      { kind: 2, path: w.spine.path, profile: spineProfile },
      { kind: 2, path: w.fins[0].path, profile: (s) => bank(-1, 9 * wide(s), 10 * wide(s), 0.85) },
      ...w.fins.slice(1).map((f) => ({ path: f.path, profile: (s, left) => ridge(17 * (0.75 + 0.25 * clamp(left / 30)) * (1 + 0.25 * max(0, 1 - s / 40))) })),
    ]) { tracks.push(new Track(t)); await rest(); }
    const it = await sleeper(w, tracks.slice(2)), parts = [];
    for (let i = 0, n = it.hard.length, k = Math.ceil(n / 4); i < n; i += k) { await rest(); parts.push(solids(it.hard.slice(i, i + k), 40)); }
    const near = (lo, hi, out) => { for (const p of parts) p(lo, hi, out); };
    await rest();
    const swims = swimmer();
    return { meshes: { sleeper: it.mesh, swimmer: swims, bone: (() => { const o = new Shape(); thorn(o, [0, 0, 0], [0, 1, 0], 6, 0.6, 2, [0, 40, BONE, 0]); return o.mesh; })() }, landmark: [{ mesh: 'sleeper', x: 0, y: 0, z: 0 }, { mesh: 'swimmer', x: 0, y: 0, z: 0, seed: 0.3, far: true }], tracks, near, reach: 419, beacon: it.beacon };
  },
  /** Thorns that stand out of the cloud, in small groves. */
  strew: (r, x, z, side) => { const out = []; for (let n = 0; n < 3; n++) { const a = x + r() * side, b = z + r() * side; for (let i = 0; i < 4; i++) out.push({ mesh: 'bone', x: a + (r() - 0.5) * 16, y: -1.5, z: b + (r() - 0.5) * 16, yaw: r() * 6, scale: 0.5 + 1.5 * r() * r(), seed: 0.05 + 0.9 * r() }); } return out; },
};
