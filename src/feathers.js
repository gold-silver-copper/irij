// The feathers: ridges with two steep faces, pointed at both ends, that lead
// between the islands. They lie along the lines where the lattice's cells meet
// and can be ridden either way: long ones, pairs that wind round one another,
// flights of short blades, high arches; and here and there nothing but air.
// Their triangles are what is drawn and what is ridden.

import { METRE } from './body.js';
import { PITCH, roll } from './field.js';
import { triangle } from './solid.js';
import { cross, dot, sub, unit } from './vec.js';

/** The rise of a face to its run: 53.5 degrees, a normal 0.6 up. */
const STEEP = 1.35;
/** How long a piece of a feather is (m), what is left open about a crossing, and how far a feather may stray from its line. */
const PIECE = 5, OPEN = 130, STRAY = 110;
/** The height of the ways (m). */
const HIGH = 112;

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const { sin, cos, PI } = Math;

/** A piece no one can stand on the edge of: the plane that lies flat over it is left out, and who comes down on a ridge goes down a side. */
const sharp = (p) => ({ ...p, planes: p.planes.filter((_, i) => p.planes[i - (i % 4) + 1] < 0.999) });

/** One feather. `to` gives its middle's place at a share of its length: across its line, and up. */
class Feather {
  /** On a line along x or z (`axis` 1 or 0) that stands at `line`, `from` metres along it. */
  constructor(axis, line, from, long, wide, point, to) {
    Object.assign(this, { axis, line, from, long, wide, point, to, pieces: new Map(), count: long / PIECE });
  }
  /** Its ridge `t` metres on, and half its width there. */
  at(t) {
    const [across, y] = this.to(t / this.long), along = this.from + t, w = this.wide * Math.min(clamp((t + 0.6) / this.point), clamp((this.long - t + 0.6) / this.point)) ** 0.7;
    return this.axis ? { x: along, y, z: this.line + across, w } : { x: this.line + across, y, z: along, w };
  }
  /** The corners round it `t` metres on: the ridge, an edge, the keel, the other edge. */
  ring(t) {
    const { x, y, z, w } = this.at(t), [a, b] = this.axis ? [0, w] : [w, 0];
    return [[x, y, z], [x + a, y - STEEP * w, z + b], [x, y - STEEP * w * 0.62 - 0.8, z], [x - a, y - STEEP * w, z - b]];
  }
  /** Its triangles in one piece, in units, to be swept through. */
  piece(i) {
    let held = this.pieces.get(i);
    if (!held) {
      const [a, b] = [this.ring(i * PIECE), this.ring((i + 1) * PIECE)].map((r) => r.map((p) => p.map((v) => v * METRE))), middle = a[0].map((v, k) => (v + b[2][k]) / 2);
      held = [0, 1, 2, 3].flatMap((n) => { const m = (n + 1) % 4; return [[a[n], a[m], b[m]], [a[n], b[m], b[n]]]; })
        .map(([p, q, r]) => (dot(cross(sub(q, p), sub(r, p)), sub(p, middle)) < 0 ? [p, r, q] : [p, q, r])).map((t) => triangle(...t, true)).filter(Boolean).map(sharp);
      this.pieces.set(i, held);
    }
    return held;
  }
  /** What is drawn of it: a place from its beginning, a normal, and how far from the ridge, along it and from the edge, and whether it is the under side. */
  shape() {
    const out = [], first = this.at(0), base = [first.x, first.y, first.z];
    const slope = (t) => { const p = this.at(Math.max(0, t - 2)), q = this.at(Math.min(this.long, t + 2)), d = this.axis ? q.x - p.x : q.z - p.z; return [(this.axis ? q.z - p.z : q.x - p.x) / d, (q.y - p.y) / d]; };
    for (let i = 0; i < this.count; i++) {
      const [a, b] = [i * PIECE, (i + 1) * PIECE].map((t) => ({ t, ring: this.ring(t), w: this.at(t).w, by: slope(t) }));
      for (const [n, m, hand, under] of [[0, 1, 1, 0], [3, 0, -1, 0], [1, 2, 1, 1], [2, 3, -1, 1]]) {
        const corner = (e, which) => {
          const p = e.ring[which], far = which === 0 || which === 2 ? 0 : e.w, [dx, dy] = e.by, up = under ? -1 : 1, lean = hand * (under ? 0.5 : STEEP);
          const on = -lean * dx - up * dy;
          return [...sub(p, base), ...unit(this.axis ? [on, up, lean] : [lean, up, on]), far * 1.68, e.t, (e.w - far) * 1.68, under];
        };
        const [p, q, r, s] = [corner(a, n), corner(a, m), corner(b, m), corner(b, n)];
        out.push(p, q, r, p, r, s);
      }
    }
    return { base, vertices: new Float32Array(out.flat()), n: out.length };
  }
}

/** The feathers of the way from one crossing to the next, by the number of its line and its own along that. */
function way(axis, line, n) {
  const r = (k) => roll(line, n, axis * 64 + k, 5), from = n * PITCH + OPEN, third = (PITCH - 2 * OPEN) / 3, at = line * PITCH, out = [];
  for (let i = 0; i < 3; i++) {
    const kind = r(i * 8), a = r(i * 8 + 1) * 2 - 1, b = r(i * 8 + 2), start = from + i * third, long = 5 * Math.floor((third - 34) / 5), add = (...f) => out.push(new Feather(axis, at, ...f));
    // Both ends rise, that one leaps whichever way one goes.
    const lift = (u) => HIGH + 7 * smooth(0.35, 1, Math.abs(2 * u - 1));
    if (kind < 0.30) add(start, long, 21 + 6 * b, 80, (u) => [30 * a * sin(PI * u), lift(u) - (14 + 16 * b) * sin(PI * u)]);
    else if (kind < 0.52) for (const h of [0, PI]) add(start, long, 13, 60, (u) => [30 * cos(h + 2 * PI * u * (a < 0 ? 1 : 1.5)), lift(u) + 2 + 21 * sin(h + 2 * PI * u * (a < 0 ? 1 : 1.5))]);
    else if (kind < 0.74) for (let k = 0; k < 5; k++) add(start + (k * long) / 5, 5 * Math.floor((long / 5 - 8) / 5), 17, 34, (u) => [(k % 2 ? 24 : -24) * (a < 0 ? -1 : 1), HIGH - 4 + 5 * sin(k * 2.1 + b * 6) + 5 * Math.abs(2 * u - 1)]);
    else if (kind < 0.90) add(start, long, 18, 70, (u) => [18 * a * sin(2 * PI * u), HIGH - 6 + (44 + 26 * b) * sin(PI * u) ** 2]);
  }
  return out;
}

/** The place one sets out from, a round table over the first crossing, and the four feathers that fall away from it. */
const TABLE = { at: [0, 172, 0], r: 8 };
export const START = { pos: [0, (TABLE.at[1] + 0.02) * METRE, 0], yaw: 0, pitch: -0.12 };
const FALLS = [0, 1].flatMap((axis) => [-1, 1].map((d) => new Feather(axis, 0, d < 0 ? -185 : 5, 180, 19, 22, (u) => { const t = d < 0 ? 1 - u : u; return [d * (axis ? -5 : 5) * (1 - smooth(0.3, 1, t)), 158 - 66 * smooth(0, 0.8, t) + 16 * smooth(0.62, 1, t)]; })));
const rim = (i) => { const a = (i / 8 + 1 / 16) * 2 * PI; return [TABLE.at[0] + TABLE.r * cos(a), TABLE.at[1], TABLE.at[2] + TABLE.r * sin(a)]; };
const table = Array.from({ length: 8 }, (_, i) => [[TABLE.at, rim(i + 1), rim(i)], [[TABLE.at[0], TABLE.at[1] - 5, TABLE.at[2]], rim(i), rim(i + 1)]]).flat();
export const tableShape = () => ({
  base: TABLE.at, n: table.length * 3,
  vertices: new Float32Array(table.flatMap((t, i) => { const n = unit(cross(sub(t[1], t[0]), sub(t[2], t[0]))); return t.flatMap((p, k) => [...sub(p, TABLE.at), ...n, k ? TABLE.r : 0, 0, k ? 0 : TABLE.r, i % 2]); })),
});

export class Feathers {
  constructor() {
    this.held = new Map();
    this.table = table.map((t) => triangle(...t.map((p) => p.map((v) => v * METRE)), true)).filter(Boolean);
  }
  /** Those of one way. */
  way(axis, line, n) {
    const key = `${axis} ${line} ${n}`;
    let held = this.held.get(key);
    if (!held) {
      if (this.held.size > 400) this.held.clear();
      this.held.set(key, held = line === 0 && n === 0 ? [...way(axis, 0, 0), ...FALLS.filter((f) => f.axis === axis)] : way(axis, line, n));
    }
    return held;
  }
  /** The triangles a sweep through a box (units) could meet, into `near`. */
  near(lo, hi, near) {
    const [a, b] = [lo, hi].map((p) => p.map((v) => v / METRE));
    if (Math.max(Math.abs(a[0]), Math.abs(b[0]), Math.abs(a[2]), Math.abs(b[2])) < 30) near.push(...this.table);
    for (const axis of [0, 1]) {
      const [across, along] = axis ? [2, 0] : [0, 2], line = Math.round((a[across] + b[across]) / 2 / PITCH);
      if (Math.min(Math.abs(a[across] - line * PITCH), Math.abs(b[across] - line * PITCH)) > STRAY) continue;
      // Those that fall from the table reach back over the crossing.
      for (let n = Math.floor((a[along] - 1) / PITCH); n <= Math.floor((b[along] + 200) / PITCH); n++) for (const f of this.way(axis, line, n)) {
        for (let i = Math.max(0, Math.floor((a[along] - f.from) / PIECE)); i <= Math.min(f.count - 1, Math.floor((b[along] - f.from) / PIECE)); i++) near.push(...f.piece(i));
      }
    }
  }
}
