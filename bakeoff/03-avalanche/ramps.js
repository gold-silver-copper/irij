// A ramp: a ridge with two faces too steep to stand on, or one of them alone.
// Its triangles are what is ridden and what is drawn. Metres here; only what is
// swept through is in Source's units.

import { METRE } from '../shared/body.js';
import { triangle } from '../shared/solid.js';

/** The rise of a face to its run: 53 degrees, a normal 0.6 up. */
export const RISE = 1.333;
const PIECE = 4, KEEL = 0.5;
/**
 * No one stands on an edge: whatever lies flat over one is left out, so that a crest is never ground.
 * Nor is one ever stopped by a seam between two pieces: what faces along the way `on` goes too, and
 * who comes in a little low is held by the face instead of hitting its beginning like a wall.
 */
const sharp = (p, on) => ({ ...p, planes: p.planes.filter((_, i) => { const k = i - (i % 4); return k < 8 || (p.planes[k + 1] < 0.7 && Math.abs(p.planes[k] * on[0] + p.planes[k + 2] * on[2]) < 0.8); }) });

export class Ramp {
  /** `line(t)` gives the ridge `t` metres on, `wide` is a face from ridge to foot along the slope, `sides` which faces there are. */
  constructor({ line, long, wide, sides = [-1, 1], ...rest }) {
    Object.assign(this, rest, { line, long, wide, sides, count: Math.round(long / PIECE), held: new Map(), mesh: null });
    this.piece_ = long / this.count;
    this.rings = Array.from({ length: this.count + 1 }, (_, i) => {
      const t = i * this.piece_, p = line(t), a = line(t - 0.5), b = line(t + 0.5), x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z);
      return { t, p, right: [-z / l, 0, x / l], on: [x / l, 0, z / l], grade: (b[1] - a[1]) / l, w: wide * 0.6 };
    });
    this.boxes = Array.from({ length: Math.ceil(this.count / 6) }, (_, k) => this.box(k * 6, Math.min(this.count, k * 6 + 6)));
    this.whole = this.box(0, this.count);
  }
  box(i, j) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let k = i; k <= j; k++) for (const s of [-1, 0, 1]) { const q = this.corner(k, s).map((v) => v * METRE); for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], q[a]); hi[a] = Math.max(hi[a], q[a]); } }
    return { lo, hi };
  }
  /** The ridge of ring `i`, or the foot of its face on a side. */
  corner(i, s) { const r = this.rings[i], w = r.w * Math.abs(s); return [r.p[0] + r.right[0] * s * r.w, r.p[1] - RISE * w, r.p[2] + r.right[2] * s * r.w]; }

  /**
   * The triangles a sweep through a box (units) from `a` could meet, into `out`: only of
   * the face one is over. Held by both at once, one would stop dead on the crest.
   */
  near(lo, hi, out, a) {
    const apart = (b) => b.lo[0] > hi[0] || b.hi[0] < lo[0] || b.lo[1] > hi[1] || b.hi[1] < lo[1] || b.lo[2] > hi[2] || b.hi[2] < lo[2];
    if (apart(this.whole)) return;
    this.boxes.forEach((b, k) => { if (!apart(b)) for (let i = k * 6; i < Math.min(this.count, k * 6 + 6); i++) { const r = this.rings[i], side = this.sides.length > 1 ? (a[0] / METRE - r.p[0]) * r.right[0] + (a[2] / METRE - r.p[2]) * r.right[2] : this.sides[0], held = this.piece(i)[side < 0 ? 0 : 1]; if (held) out.push(...held); } });
  }
  /** The left and the right face of a piece, or nothing where there is none. */
  piece(i) {
    let held = this.held.get(i);
    if (!held) {
      const u = (p) => p.map((v) => v * METRE), a = u(this.corner(i, 0)), b = u(this.corner(i + 1, 0));
      held = [-1, 1].map((s) => { if (!this.sides.includes(s)) return null; const c = u(this.corner(i, s)), d = u(this.corner(i + 1, s)); return (s > 0 ? [[a, d, b], [a, c, d]] : [[a, b, d], [a, d, c]]).map((t) => triangle(...t, true)).filter(Boolean).map((q) => sharp(q, this.rings[i].on)); });
      this.held.set(i, held);
    }
    return held;
  }
  /** Where a place (m) is on it: how far along, how far to the right of the ridge, and how high over its face. */
  where([x, y, z]) {
    const r = this.rings, first = r[0], dx = x - first.p[0], dz = z - first.p[2];
    let i = Math.min(this.count, Math.max(0, Math.round((dx * (r[this.count].p[0] - first.p[0]) + dz * (r[this.count].p[2] - first.p[2])) / Math.hypot(r[this.count].p[0] - first.p[0], r[this.count].p[2] - first.p[2]) / this.piece_)));
    for (let n = 0; n < 14; n++) { const q = r[i], a = ((x - q.p[0]) * q.on[0] + (z - q.p[2]) * q.on[2]) / this.piece_; if (Math.abs(a) <= 0.55) break; const j = Math.min(this.count, Math.max(0, i + Math.round(a))); if (j === i) break; i = j; }
    const q = r[i], a = (x - q.p[0]) * q.on[0] + (z - q.p[2]) * q.on[2], side = (x - q.p[0]) * q.right[0] + (z - q.p[2]) * q.right[2];
    return { t: q.t + a, side, over: y - (q.p[1] + q.grade * a - RISE * Math.abs(side)) };
  }

  /** What is drawn: a place from its first ridge point, a normal, metres from the ridge, along, from the foot, and what it is (0 a face, 1 underneath, 2 ice hanging) with a number of its piece's own. */
  shape(hang = 1) {
    const out = [], base = this.rings[0].p, from = (p) => [p[0] - base[0], p[1] - base[1], p[2] - base[2]], roll = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7 + this.whole.lo[0]) * 43758.5453; return x - Math.floor(x); };
    const tri = (a, b, c) => out.push(...a, ...b, ...c);
    for (let i = 0; i < this.count; i++) {
      const mark = roll(i, 0) * 0.9, A = this.rings[i], B = this.rings[i + 1];
      for (const s of [-1, 1]) {
        const real = this.sides.includes(s), n = (r) => { const k = [r.right[0] * s * 0.8 - r.on[0] * r.grade * 0.6, 0.6, r.right[2] * s * 0.8 - r.on[2] * r.grade * 0.6], l = Math.hypot(...k); return k.map((v) => v / l); };
        const at = (r, j, foot) => [...from(this.corner(j, foot ? s : 0)), ...n(r), foot ? r.w / 0.6 : 0, r.t, foot ? 0 : r.w / 0.6, mark];
        if (real) { const a = at(A, i, 0), b = at(B, i + 1, 0), c = at(A, i, 1), d = at(B, i + 1, 1); tri(a, b, d); tri(a, d, c); }
        // Underneath, back in to a keel; a wall alone drops straight.
        const keel = (r, j) => { const p = this.corner(j, 0); return [...from([p[0], p[1] - RISE * r.w * (real ? 1 + KEEL * 0.35 : 1.25) - 1.2, p[2]]), r.right[0] * s * (real ? 0.3 : 1), real ? -0.95 : 0, r.right[2] * s * (real ? 0.3 : 1), 0, r.t, r.w / 0.6, 1 + mark]; };
        const edge = (r, j) => { const p = this.corner(j, real ? s : 0); return [...from(p), r.right[0] * s * (real ? 0.3 : 1), real ? -0.95 : 0, r.right[2] * s * (real ? 0.3 : 1), r.w / 0.6, r.t, 0, 1 + mark]; };
        const a = edge(A, i), b = edge(B, i + 1), c = keel(A, i), d = keel(B, i + 1); tri(a, b, d); tri(a, d, c);
        if (real) for (let k = 0; k < 2 * hang; k++) {
          const f = (k + roll(i, k + 3)) / (2 * hang), p = a.slice(0, 3).map((v, q) => v + (b[q] - v) * f), l = 0.8 + 5.5 * roll(i, k + 9 + s) ** 3 * Math.min(1, A.w / 5), w = 0.10 + l * 0.055, v = (x, y, z, nx, nz) => [p[0] + x, p[1] + y, p[2] + z, nx, 0.1, nz, l, A.t + f * this.piece_, y + l, 2 + mark];
          for (let q = 0; q < 4; q++) { const g = q * 1.571, h = g + 1.571; tri(v(Math.cos(g) * w, 0.05, Math.sin(g) * w, Math.cos(g), Math.sin(g)), v(Math.cos(h) * w, 0.05, Math.sin(h) * w, Math.cos(h), Math.sin(h)), v(0, -l, 0, Math.cos(g), Math.sin(g))); }
        }
      }
    }
    // Both ends are cut straight, so that no nose stands in the way of who comes in low.
    for (const [i, back] of [[0, -1], [this.count, 1]]) {
      const r = this.rings[i], n = r.on.map((v) => v * back), ridge = this.corner(i, 0), keel = [ridge[0], ridge[1] - RISE * r.w * (1 + KEEL * 0.35) - 1.2, ridge[2]], at = (p, d) => [...from(p), ...n, d, r.t, 0, 1];
      for (const s of this.sides) tri(at(ridge, 0), at(this.corner(i, s), r.w / 0.6), at(keel, 0));
    }
    return { base, vertices: new Float32Array(out), n: out.length / 10 };
  }
}
