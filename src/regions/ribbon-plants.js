// What grows in the Night Garden: branches, and flowers that are a square each,
// cut out and opened by the shader. Paint: when it wakes (0 to 1), what it is
// (0 wood, 1 and a seed a flower, 3 and a seed a petal of its own), and where on it.

import { add, along, cross, mul, sub, unit } from '../vec.js';
import { Shape, circle } from './tools.js';

const TAU = 2 * Math.PI, GOLDEN = 2.39996323, { sin, cos, hypot, min } = Math;
export const die = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const across = (d) => { const u = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); return [u, cross(u, d)]; };
/** `d` leaned by `lean` toward the side `round`. */
const leaned = (d, lean, round) => { const [u, v] = across(d); return unit(along(mul(d, cos(lean)), add(mul(u, cos(round)), mul(v, sin(round))), sin(lean))); };

export class Plant extends Shape {
  branch(a, b, r0, r1, t0, t1, sides = 3) {
    const d = unit(sub(b, a)); if (!d) return this;
    const [u, v] = across(d), way = (i) => { const w = (i / sides) * TAU; return add(mul(u, cos(w)), mul(v, sin(w))); };
    for (let i = 0; i < sides; i++) {
      const p = way(i), q = way(i + 1), A = along(a, p, r0), B = along(b, p, r1), C = along(b, q, r1), D = along(a, q, r0), s = [t0, 0, 0, 0], e = [t1, 0, 1, 0];
      this.tri(A, C, B, [s, e, e], [p, q, p]).tri(A, D, C, [s, s, e], [p, q, q]);
    }
    return this;
  }
  /** A flower at a place, facing `d`; a full one has a second, smaller one in it. */
  flower(at, d, size, t, seed, full = false) {
    const [u, v] = across(d), c = (i, j, k, h) => add(at, add(mul(d, h), add(mul(u, i * k), mul(v, j * k)))), p = (i, j) => [t, 1 + 0.98 * seed, i, j];
    for (const [k, h, s] of full ? [[size, 0, seed], [size * 0.56, size * 0.16, (seed + 0.37) % 1]] : [[size, 0, seed]]) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; this.tri(...[0, 1, 2].map((n) => c(...q[n], k, h)), [0, 1, 2].map((n) => { const w = p(...q[n]); w[1] = 1 + 0.98 * s; return w; }), [d, d, d]).tri(...[0, 2, 3].map((n) => c(...q[n], k, h)), [0, 2, 3].map((n) => { const w = p(...q[n]); w[1] = 1 + 0.98 * s; return w; }), [d, d, d]); }
    return this;
  }
}

/** A frond of fronds, curled as a fern is; `n` pieces long. */
export function fern(r) {
  const m = new Plant(), curl = 0.17;
  (function frond(p, d, side, len, depth, t, bend) {
    let at = p, dir = d; const n = depth ? 6 : 15, piece = len / n;
    for (let i = 0; i < n; i++) {
      const k = i / n, next = along(at, dir, piece * (1.4 - k)), out = (1 - k) * len * 0.42, up = cross(side, dir);
      m.branch(at, next, len * 0.018 * (1 - k) + 0.03, len * 0.018 * (1 - k) + 0.02, t + k * 0.3, t + (k + 1 / n) * 0.3, depth ? 2 : 4);
      if (!depth && i > 1) for (const s of [-1, 1]) frond(next, unit(along(mul(side, s), dir, 0.7)), mul(up, s), out, 1, t + k * 0.45 + 0.12, bend * 2.2);
      else if (depth && i > 1) for (const s of [-1, 1]) m.flower(along(next, side, s * out * 0.3), up, 0.3 + 0.2 * (1 - k), t + 0.2 + k * 0.2, r());
      dir = unit(along(dir, up, bend * (0.5 + 2.2 * k * k))); at = next;
    }
  })([0, -1, 0], [0, 1, 0], [1, 0, 0], 15, 0, 0, curl);
  return m;
}
/** An umbel of umbels on a stalk. */
export function umbel(r) {
  const m = new Plant(), c = [0.6, 11, 0.3]; m.branch([0, -2, 0], [0.2, 5, 0.4], 0.22, 0.17, 0, 0.1, 5).branch([0.2, 5, 0.4], c, 0.17, 0.12, 0.1, 0.2, 5);
  for (let i = 0; i < 26; i++) {
    const y = 1 - (2 * (i + 0.5)) / 26, a = i * GOLDEN, s = Math.sqrt(1 - y * y), way = [s * cos(a), y, s * sin(a)], end = along(c, way, 4.6 + r() * 0.8);
    m.branch(c, end, 0.07, 0.04, 0.2, 0.5, 2);
    for (let j = 0; j < 8; j++) { const w = leaned(way, 0.2 + j * 0.12, j * GOLDEN + r()), e = along(end, w, 1.8); m.branch(end, e, 0.03, 0.02, 0.5, 0.7, 2).flower(e, w, 0.62, 0.65 + r() * 0.2, r()); }
  }
  return m;
}
/** A snow crystal on a stem, six arms with arms with arms. */
export function crystal(r) {
  const m = new Plant(), c = [0, 9.5, 0]; m.branch([0, -2, 0], c, 0.2, 0.1, 0, 0.1, 4);
  for (let i = 0; i < 6; i++) (function arm(p, a, len, depth, t) {
    const end = add(p, [cos(a) * len, sin(a) * len, depth * 0.05]);
    m.branch(p, end, 0.06 + len * 0.014, 0.04, t, t + 0.25, 3);
    if (depth < 2) for (const k of [0.38, 0.7]) for (const s of [-1, 1]) arm(add(p, [cos(a) * len * k, sin(a) * len * k, 0]), a + (s * TAU) / 6, len * (0.66 - k * 0.45), depth + 1, t + 0.25 * k + 0.12);
    m.flower(end, [0, 0, 1], 0.32 + len * 0.09, t + 0.3, r());
  })(c, (i / 6) * TAU + 0.26, 6.8, 0, 0.1);
  return m;
}
/** A tall bare tree out of the water, forking as it rises. */
export function reed(r) {
  const m = new Plant();
  (function up(p, d, len, w, depth, t) {
    let at = p, dir = d;
    for (let i = 0; i < 3; i++) { const next = along(at, dir, len / 3); m.branch(at, next, w * (1 - i * 0.13), w * (0.87 - i * 0.13), t + i * 0.05, t + 0.05 + i * 0.05, depth < 2 ? 5 : 3); at = next; dir = leaned(dir, 0.1 + depth * 0.04, r() * TAU); }
    if (depth > 2) for (let i = 0; i < 2; i++) m.flower(add(at, [r() - 0.5, r() - 0.5, r() - 0.5]), leaned(dir, 0.6, r() * TAU), 1.1 + r() * 0.5, t + 0.2, r());
    if (depth === 4) return;
    const a = r() * TAU;
    for (let i = 0; i < 2; i++) up(at, leaned(dir, 0.32 + r() * 0.3, a + i * Math.PI), len * 0.64, w * 0.62, depth + 1, t + 0.16);
  })([0, -3, 0], [0, 1, 0], 24, 0.75, 0, 0);
  return m;
}
/** A lotus on the water, whorl in whorl by the golden angle. */
export function lotus() {
  const m = new Plant();
  for (let i = 0; i < 44; i++) {
    const k = i / 44, a = i * GOLDEN, out = [cos(a), 0, sin(a)], side = [-out[2], 0, out[0]], long = 0.9 + 2.5 * k, rise = 1.3 - 1.05 * k, tip = along(mul(out, cos(rise) * long), [0, 1, 0], sin(rise) * long), mid = add(mul(tip, 0.55), [0, -0.12, 0]), w = 0.22 + k * 0.46, o = [0, 0, 0], p = (z) => [0.6 - k * 0.5, 3 + 0.98 * k, z, 0];
    m.tri(o, tip, along(mid, side, w), [p(0), p(1), p(0.55)]).tri(o, along(mid, side, -w), tip, [p(0), p(0.55), p(1)]);
  }
  return m;
}

/**
 * The great dead tree. `ways` are the rides, `{ points, wide }`, which nothing grows into;
 * `under` the one a bough of its own lies under, and `nest` the place the crown reaches up to.
 */
export async function tree({ ways, under, nest }, breathe) {
  const r = die(4711), m = new Plant(), H = 262, cells = new Map(), key = (p) => `${Math.round(p[0] / 24)} ${Math.round(p[1] / 24)} ${Math.round(p[2] / 24)}`;
  for (const { points, wide } of ways) for (let i = 0; i < points.length; i += 5) { if (i % 50 === 0) await breathe(); const p = points[i]; for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) for (let c = -2; c < 3; c++) { const k = key([p[0] + a * 24, p[1] + b * 24, p[2] + c * 24]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([p, wide]); } }
  const free = (p, more = 0) => !(cells.get(key(p)) ?? []).some(([q, w]) => p[1] - q[1] > -24 - more && p[1] - q[1] < 34 && hypot(p[0] - q[0], p[2] - q[2]) < w + 5 + more);
  const lean = (y) => [5 * sin(y / 70), y, 6 * sin(y / 90 + 1) - 5], thick = (y) => 6.2 * (1 - y / H) ** 0.8 + 2.2 + 11 * Math.exp(-(y + 4) / 11);
  await breathe();
  // The trunk, ribbed and turning on itself.
  const rings = Array.from({ length: 25 }, (_, i) => { const y = -4 + (i / 24) * H, [cx, , cz] = lean(y), n = 14; return circle(cx, y, cz, thick(y), n, y / 60).map((p, k) => { const f = 1 + 0.16 * sin(k * 2.7 + y * 0.03) * (0.6 + 2 * Math.exp(-y / 14)); return [cx + (p[0] - cx) * f, y, cz + (p[2] - cz) * f]; }); });
  m.loft(rings, (i) => [(i / 24) * 0.42, 0, 0, 0], true);
  const trunk = m.triangles.slice(0, 14 * 2 * 18);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r() * 0.4, o = (d, y) => [cos(a + d * 0.006) * d, y, sin(a + d * 0.006) * d]; m.branch(o(9, 13), o(20, 4), 4.2, 2.8, 0, 0, 7).branch(o(20, 4), o(36, 0.5), 2.8, 1.8, 0, 0, 6).branch(o(36, 0.5), o(50, -4), 1.8, 0.7, 0, 0, 5); }
  await breathe();
  let work = [];
  const grow = (p, d, len, w, depth, t) => work.push([p, d, len, w, depth, t]);
  for (let i = 0; i < 15; i++) { const k = i / 14, y = 84 + k * 160, a = i * GOLDEN + 0.4; grow(lean(y), unit([cos(a), 0.34 + 0.75 * k, sin(a)]), 60 - 25 * k, thick(y) * (0.66 - 0.1 * k), 0, 0.2 + 0.22 * k); }
  grow(lean(H - 6), [0.1, 1, 0], 26, 2.6, 1, 0.42);
  // The boughs that carry: one under the long ride, one up to the beacon.
  const carry = (line, w0, w1, t0) => line.forEach((p, i) => { if (!i) return; const k = i / line.length, w = w0 + (w1 - w0) * k; m.branch(line[i - 1], p, w0 + (w1 - w0) * (i - 1) / line.length, w, t0 + k * 0.3 - 0.3 / line.length, t0 + k * 0.3, 9); if (i % 2 && i > 2) for (const s of [-1, 1]) grow(p, leaned(unit(sub(p, line[i - 1])), 1.1, s * 1.57 + r() - 0.5), 24 * (1 - 0.4 * k), w * 0.5, 2, t0 + k * 0.3); });
  carry([lean(196), ...under.filter((_, i) => i > 24 && i % 14 === 0).slice(0, 17).map((p) => [p[0], p[1] - 24, p[2]])], 5.2, 1.6, 0.3);
  carry([lean(214), [nest[0] * 0.35, 228, nest[2] * 0.35], [nest[0] * 0.75, 238, nest[2] * 0.7], [nest[0] * 1.02, nest[1] - 24, nest[2] * 0.95], [nest[0], nest[1] - 12, nest[2]]], 4.2, 1.4, 0.34);
  while (work.length) {
    const [p, d, len, w, depth, t] = work.pop(); let at = p, dir = d; const n = depth < 2 ? 4 : 2; let cut = false;
    for (let i = 0; i < n && !cut; i++) {
      const next = along(at, dir, len / n), k = i / n;
      if (!free(next, depth < 3 ? 4 : 0) || next[1] > 312 || hypot(next[0], next[2]) > 205) { cut = true; break; }
      m.branch(at, next, w * (1 - 0.35 * k), w * (1 - 0.35 * (k + 1 / n)), t + k * 0.09, t + (k + 1 / n) * 0.09, depth < 2 ? 8 : depth < 4 ? 5 : 3);
      at = next; dir = unit(add(leaned(dir, 0.15, r() * TAU), [0, depth > 4 ? -0.16 : 0.06, 0]));
      if (depth > 4 || (depth > 2 && r() < 0.35)) m.flower(add(at, mul(dir, 0.4)), leaned(dir, 0.9 * r(), r() * TAU), 2.4 + r() * 2, t + 0.1 + r() * 0.08, r(), true);
    }
    if (depth < 7 && !(cut && depth < 1)) { const f = depth < 3 ? 3 : 2, a = r() * TAU; for (let i = 0; i < f; i++) grow(at, leaned(dir, 0.42 + r() * 0.3, a + (i / f) * TAU), len * (0.72 + r() * 0.1), w * 0.62, depth + 1, min(0.92, t + 0.1)); }
    await breathe();
  }
  // Round the beacon the crown stands open, a ring of flowers looking in.
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, o = [cos(a), sin(a * 3) * 0.12, sin(a)]; m.flower(add(nest, mul(o, 13 + (i % 2) * 2)), unit(mul(o, -1)), 3.4, 0.8 + 0.1 * (i % 2), r(), true); }
  // Millions of numbers: not all at once.
  const mesh = new Float32Array(m.v.length); for (let i = 0; i < mesh.length; i += 300000) { await breathe(); mesh.set(m.v.slice(i, i + 300000), i); }
  return { mesh, trunk };
}
/** Twigs with blossoms out of the lips of the rides, under the edge, that open as one goes by. */
export function vines(tracks) {
  const r = die(97), m = new Plant();
  for (const t of tracks) for (let i = 4; i < t.rings.length - 3; i += 2) for (const [k, hand] of [[0, -1], [2, 1]]) {
    if (r() < 0.35) continue;
    const { ring, out, on } = t.rings[i], lip = ring[k], o = unit([out[0] * hand, 0, out[2] * hand]), a = along(lip, o, 0.2), T = 0.3 + 0.5 * r();
    let at = add(a, [0, -0.8, 0]), d = unit(add(add(o, mul(on, r() - 0.5)), [0, 0.5 + r(), 0]));
    for (let j = 0; j < 3; j++) { const next = along(at, d, 1.5 + r() * 1.6); m.branch(at, next, 0.16 - j * 0.04, 0.12 - j * 0.04, T, T, 3); at = next; m.flower(at, leaned(d, 0.9, r() * TAU), 0.9 + r() * 0.9, T, r(), j === 2); d = leaned(d, 0.5, r() * TAU); }
  }
  return m;
}
