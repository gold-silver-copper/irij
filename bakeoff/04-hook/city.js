// The city: spires that carry spires, coral that branches as it grows, roots from
// above. All of it is cones, so what is seen, hooked and bumped into is one thing.
// It keeps clear of the way, and stands under it. The further, the stranger.

import { METRE } from '../shared/body.js';
import { triangle } from '../shared/solid.js';
import { smooth } from './noise.js';
import { RISE } from './ramps.js';

export const CELL = 44, STRIDE = 12;
/** What a cone is of. A lantern can be hooked; a gate is only light; a great spire is too wide for the others' shape. */
export const STONE = 0, CORAL = 1, ROOT = 2, LANTERN = 3, GATE = 4, GREAT = 5;
/** How far under the way the city's feet are. */
const DEEP = 210;
const mix = (a, b, t) => a + (b - a) * t;
let way = null, here = 0;
export const follow = (w, k) => { way = w; here = k; };

/** A stream of numbers of its own for each place. */
function stream(a, b) { let t = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) | 0; return () => { t = (t + 0x6d2b79f5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

class Growth {
  constructor(i, j, foot) { this.v = []; this.foot = foot; this.rnd = stream(i + 5000, j); }
  cone(a, ra, b, rb, kind) { this.v.push(a[0], a[1], a[2], ra, b[0], b[1], b[2], rb, kind, this.rnd(), 0, 0); }

  /** A spire in four steps, with smaller ones of itself leaning at its foot. */
  spire(x, z, top, r, depth, odd, plain = false) {
    const { rnd, foot } = this, high = top - foot, steps = depth ? [0, 0.56, 0.76, 0.9, 1] : [0, 0.78, 1], widths = depth ? [1, 0.74, 0.5, 0.28] : [1, 0.55];
    const bend = odd * 0.12 * high, lean = rnd() * 6.283, at = (t) => { const k = Math.max(0, t - 0.5) ** 2 * bend * 4; return [x + Math.cos(lean) * k, foot + high * t, z + Math.sin(lean) * k]; };
    const crown = depth > 0 && !plain && rnd() < odd * 1.25;
    for (let i = 0; i < widths.length; i++) { const last = i === widths.length - 1; if (last && crown) break; this.cone(at(steps[i]), r * widths[i], at(steps[i + 1]), last ? 0.12 : r * widths[i] * (0.86 - 0.1 * odd), STONE); }
    if (crown) this.coral(at(steps[widths.length - 1]), [0, 1, 0], high * 0.10 + r * 1.6, r * 0.34, depth + 1, 0.35 + 0.55 * odd);
    if (!depth) return;
    const n = 4 + Math.floor(rnd() * 3), turn = rnd() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * 6.283, d = r * 1.28, t = foot + high * (0.60 + 0.20 * rnd()), cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d;
      this.spire(cx, cz, t, r * 0.30, depth - 1, odd, plain);
      // A flying buttress, back to the one that bore it.
      if (r > 3) { const y = t - high * 0.09; this.cone([cx, y - r * 0.9, cz], r * 0.12, [mix(cx, x, 0.75), y + r * 0.6, mix(cz, z, 0.75)], r * 0.10, STONE); }
    }
    if (rnd() < odd * 0.8 && r > 4) this.coil(x, z, r * 1.5, foot + high * 0.45, foot + high * 0.8, r * 0.13);
  }
  /** What grows round a spire once nobody tends it. */
  coil(x, z, r, y0, y1, thick) { const n = 16, at = (i) => { const a = i * 0.72, k = r * (1 + 0.25 * Math.sin(i * 1.3)); return [x + Math.cos(a) * k, mix(y0, y1, i / n), z + Math.sin(a) * k]; }; for (let i = 0; i < n; i++) this.cone(at(i), thick * (1 - i / n * 0.7), at(i + 1), thick * (1 - (i + 1) / n * 0.7), CORAL); }

  coral(p, d, long, r, depth, spread) {
    const { rnd } = this, q = p.map((x, i) => x + d[i] * long);
    this.cone(p, r, q, r * 0.72, CORAL);
    if (!depth) return;
    const n = depth > 2 ? 4 : 3, turn = rnd() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * 6.283, k = Math.tan(spread * (0.6 + 0.8 * rnd())), e = [d[0] + Math.cos(a) * k, d[1] + 0.18, d[2] + Math.sin(a) * k], l = Math.hypot(...e);
      this.coral(q, e.map((x) => x / l), long * (0.60 + 0.16 * rnd()), r * 0.66, depth - 1, spread);
    }
  }

  /** A root from out of the fog above down to its tip, letting smaller ones down. */
  root(x, y, z, r, long, depth, odd) {
    const { rnd } = this, n = depth ? 7 : 4, a = rnd() * 6.283, w = r * (0.9 + 2.2 * odd), at = (t) => [x + Math.sin(a + t * 5) * w * t * t, y + long * t, z + Math.cos(a * 1.7 + t * 4) * w * t * t];
    for (let i = 0; i < n; i++) this.cone(at((i + 1) / n), r * (0.25 + 0.85 * (i + 1) / n), at(i / n), i ? r * (0.25 + 0.85 * i / n) : r * 0.12, ROOT);
    if (depth) for (let i = 1; i < 5; i++) { const p = at(0.12 + i * 0.14), b = a + i * 2.4, o = r * (1.8 + rnd() * 2); const q = [p[0] + Math.cos(b) * o, p[1] - r * (1 + 2 * rnd()), p[2] + Math.sin(b) * o]; this.cone(p, r * 0.32, q, r * 0.22, ROOT); this.root(q[0], q[1] - r * (3 + 5 * rnd()), q[2], r * 0.22, r * (3 + 5 * rnd()), 0, odd); }
  }
  /** A ring of light to fly through, facing the way `a`. */
  ring([x, y, z], r, a) { const n = 18, at = (i) => { const t = (i / n) * 6.2832; return [x + Math.cos(a) * Math.cos(t) * r, y + Math.sin(t) * r, z + Math.sin(a) * Math.cos(t) * r]; }; for (let i = 0; i < n; i++) this.cone(at(i), 0.75, at(i + 1), 0.75, GATE); }
}

const cells = new Map();
/** All that stands in a cell: its cones, and the box round each. */
export function cell(i, j) {
  const key = i * 1048576 + j;
  let c = cells.get(key);
  if (c) return c;
  const near = [], g = new Growth(i, j, 0), { rnd } = g, x = (i + 0.25 + 0.5 * rnd()) * CELL, z = (j + 0.25 + 0.5 * rnd()) * CELL, mine = (p) => Math.floor(p[0] / CELL) === i && Math.floor(p[2] / CELL) === j;
  for (let k = Math.max(0, here - 1); k <= here + 2; k++) near.push([k, way.stage(k)]);
  const [k, w] = near.map(([n, q]) => [n, q.near(x, z)]).sort((a, b) => a[1].d - b[1].d)[0], odd = smooth(0.4, 5, k + 0.4) * (0.55 + 0.45 * rnd()), r = 4.6 + 5.6 * rnd();
  g.foot = w.low - DEEP;
  const great = near.some(([, q]) => q.greats.some((e) => Math.hypot(e.x - x, e.z - z) < e.r + 30));
  if (great) { /* Nothing grows where a great spire stands. */ }
  else if (w.d > 30 + r * 1.7) { const wide = smooth(40, 200, w.d); if (rnd() < 0.86) g.spire(x, z, mix(w.low, w.high, 0.5) + 5 + (70 + 60 * wide) * rnd() ** 1.3, r, 2, odd); else g.root(x, w.high + 15 + 40 * rnd(), z, 3 + 2 * rnd(), 170, 1, odd); }
  else if (rnd() < 0.8) g.spire(x, z, w.low - 34 - 40 * rnd(), r * 0.8, 1, 0);
  for (const [n, q] of near) {
    // Every ramp is carried: a pier under either end of it.
    for (const row of q.rows) if (row.kind !== 'wind') for (const ramp of row.ramps) for (const f of [0.14, 0.5, 0.86]) { const p = ramp.line(ramp.long * f); if (mine(p)) { g.foot = p[1] - DEEP; g.spire(p[0], p[2], p[1] - RISE * ramp.wide * 0.6 * 1.06 - 1, 2.5, 1, odd * 0.5, true); } }
    for (const h of q.holds) if (mine(h.p)) g.cone([h.p[0], h.p[1] - h.size * 0.68, h.p[2]], h.size, [h.p[0], h.p[1] + h.size * 0.68, h.p[2]], h.size, LANTERN);
    if (n === 0 && mine([4, 0, 8])) { g.foot = -DEEP; g.spire(4, 8, -5, 6, 1, 0, true); }
    if (mine(q.gate.p)) { const { p, a } = q.gate; g.foot = p[1] - DEEP - 40; g.spire(p[0], p[2], p[1] - 14, 17, 2, 0, true); g.ring(p, 14, a); }
  }
  c = { i, j, ...closed(g.v), x: (i + 0.5) * CELL, z: (j + 0.5) * CELL };
  cells.set(key, c);
  return c;
}
/** Cones with the box round each, not yet on the card. */
function closed(list) {
  const v = new Float32Array(list), n = v.length / STRIDE, boxes = new Float32Array(n * 6);
  for (let o = 0, m = 0; m < n; o += STRIDE, m++) { const t = Math.max(v[o + 3], v[o + 7]); for (let q = 0; q < 3; q++) { boxes[m * 6 + q] = (Math.min(v[o + q], v[o + 4 + q]) - t) * METRE; boxes[m * 6 + 3 + q] = (Math.max(v[o + q], v[o + 4 + q]) + t) * METRE; } }
  return { v, n, boxes, held: [], mesh: null };
}

/**
 * The great spires of a stage, each as two parts: its shell in tiers, and what stands on them:
 * a ring of smaller spires on every ledge, and the corbels that bear the wall one surfs.
 */
export function greats(stage) {
  return stage.halls ??= stage.greats.flatMap((e, m) => {
    const shell = new Growth(m, stage.k + 900, 0), trim = new Growth(m, stage.k + 950, 0), { x, z, r } = e, tier = (y0, r0, y1, r1) => shell.cone([x, y0, z], r0, [x, y1, z], r1, GREAT);
    tier(e.y0 - DEEP, r + 26, e.y0, r); tier(e.y0, r, e.y1, r);
    let y = e.y1, wide = r;
    for (const [k, high] of [[0.80, 62], [0.58, 74], [0.36, 88], [0.17, 130]]) {
      const n = Math.max(6, Math.round(wide / 8)), next = r * k; trim.foot = y - 4;
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; trim.spire(x + Math.cos(a) * (wide + next) * 0.5, z + Math.sin(a) * (wide + next) * 0.5, y + 24 + high * 0.42 * (i % 2 ? 0.7 : 1), Math.min(5.5, (wide - next) * 0.2), i % 2 ? 0 : 1, 0, true); }
      tier(y, next, y + high, k < 0.2 ? 0.3 : next * 0.93); y += high; wide = next;
    }
    const ramp = stage.rows.filter((q) => q.kind === 'wind')[m].ramps[0];
    for (let i = 3; i < ramp.count; i += 6) { const f = ramp.corner(i, ramp.sides[0]), q = ramp.rings[i], s = -ramp.sides[0], back = [q.p[0] + q.right[0] * s * 2.5, f[1] - 17, q.p[2] + q.right[2] * s * 2.5]; trim.cone([f[0] + q.right[0] * s, f[1] - 0.6, f[2] + q.right[2] * s], 0.7, back, 1.9, STONE); trim.cone(back, 1.9, [back[0], back[1] - 13, back[2]], 0.2, STONE); }
    return [{ ...closed(shell.v), x, z, r: r + 26, shell: true }, { ...closed(trim.v), x, z, r }];
  });
}
/** A cone's own triangles, in units, made when something first comes near it. */
function solid(c, m) {
  let held = c.held[m];
  if (!held) {
    const o = m * STRIDE, v = c.v, a = [v[o], v[o + 1], v[o + 2]], b = [v[o + 4], v[o + 5], v[o + 6]], z = b.map((x, i) => x - a[i]), l = Math.hypot(...z), d = z.map((x) => x / l), up = Math.abs(d[1]) > 0.97 ? [1, 0, 0] : [0, 1, 0];
    let x = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]]; const k = Math.hypot(...x); x = x.map((q) => q / k); const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]], great = v[o + 8] === GREAT, sides = great ? 96 : 8;
    const at = (e, r, i) => { const t = (i / sides) * 6.2832; return e.map((q, n) => (q + (x[n] * Math.cos(t) + y[n] * Math.sin(t)) * r * (great ? 1 : 0.92)) * METRE); }, out = [];
    // A great spire is kept side by side, to ask only those one is near.
    if (great) { c.held[m] = held = Array.from({ length: sides }, (_, i) => { const p = at(a, v[o + 3], i), q = at(a, v[o + 3], i + 1), s = at(b, v[o + 7], i + 1), t = at(b, v[o + 7], i); return [[p, q, s], [p, s, t], [t, s, b.map((e) => e * METRE)]].map((e) => triangle(...e, true)).filter(Boolean); }); return held; }
    for (let i = 0; i < sides; i++) { const p = at(a, v[o + 3], i), q = at(a, v[o + 3], i + 1), s = at(b, v[o + 7], i + 1), t = at(b, v[o + 7], i); out.push([p, q, s], [p, s, t], [t, s, b.map((e) => e * METRE)], [q, p, a.map((e) => e * METRE)]); }
    c.held[m] = held = out.map((t) => triangle(...t, true)).filter(Boolean);
  }
  return held;
}
/** The city's triangles a sweep through a box (units) could meet, into `out`. Lanterns only for a claw: who is slung up goes through them. */
export function stones(lo, hi, out, claw = false) {
  const from = (c) => {
    const b = c.boxes;
    for (let m = 0, o = 0; m < c.n; m++, o += 6) { const kind = c.v[m * STRIDE + 8]; if (b[o] <= hi[0] && b[o + 3] >= lo[0] && b[o + 1] <= hi[1] && b[o + 4] >= lo[1] && b[o + 2] <= hi[2] && b[o + 5] >= lo[2] && kind !== GATE && (claw || kind !== LANTERN)) { const held = solid(c, m); if (kind === GREAT) { const n = held.length, i = Math.floor((Math.atan2((lo[0] + hi[0]) / 2 - c.x * METRE, (lo[2] + hi[2]) / 2 - c.z * METRE) / 6.2832 + 1) * n); for (let q = -2; q <= 2; q++) out.push(...held[(i + q + n) % n]); } else out.push(...held); } }
  };
  for (let k = Math.max(0, here - 1); k <= here + 1; k++) for (const c of greats(way.stage(k))) from(c);
  const q = 40 * METRE, f = (v) => Math.floor(v / (CELL * METRE));
  for (let i = f(lo[0] - q); i <= f(hi[0] + q); i++) for (let j = f(lo[2] - q); j <= f(hi[2] + q); j++) from(cell(i, j));
}
/** Forgets what is far behind; `gone` lets the card forget it too. */
export function forget(x, z, gone) { if (cells.size < 900) return; for (const [k, c] of cells) if (Math.hypot(c.x - x, c.z - z) > 700) { gone(c); cells.delete(k); } }
