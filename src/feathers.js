// The feathers: ridges with two steep faces, pointed at both ends, that lead
// between the islands. Those of a storey lie along the lines where its cells
// meet and can be ridden either way: long ones, pairs that wind round one
// another, flights of short blades, high arches; and here and there nothing but
// air. From every crossing one or two more rise to the storey over it, and the light in
// them carries up who rides them.
// Their triangles are what is drawn and what is ridden.

import { METRE } from './body.js';
import { PITCH, STOREY, cellOf, isle, rideAt, roll } from './field.js';
import { triangle } from './solid.js';
import { along, cross, dot, sub, unit } from './vec.js';

/** The rise of a face to its run: 53.5 degrees, a normal 0.6 up. */
const STEEP = 1.35;
/** How long a piece of a feather is (m), what is left open about a crossing, and how far a feather may stray from its line. */
const PIECE = 5, OPEN = 130, STRAY = 110;
/** The height of the ways over their storey's foot (m). */
const HIGH = 112;

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const { sin, cos, PI } = Math;

/** A piece no one can stand on the edge of: the plane that lies flat over it is left out, and who comes down on a ridge goes down a side. */
const sharp = (p) => ({ ...p, planes: p.planes.filter((_, i) => p.planes[i - (i % 4) + 1] < 0.999) });

/** One feather. `to` gives its middle's place at a share of its length: across its line, and up. */
class Feather {
  /** From a place on the level, `long` metres one way. Who rides one that `rises` is carried up it. */
  constructor([x, z], [dx, dz], long, wide, point, to, rises = false) {
    Object.assign(this, { x, z, dx, dz, long, wide, point, to, rises, pieces: new Map(), count: long / PIECE });
    const ys = Array.from({ length: 17 }, (_, i) => to(i / 16)[1]);
    this.low = Math.min(...ys) - STEEP * wide - 6;
    this.high = Math.max(...ys) + 6;
  }
  /** Its ridge `t` metres on, and half its width there. */
  at(t) {
    const [across, y] = this.to(t / this.long), w = this.wide * Math.min(clamp((t + 0.6) / this.point), clamp((this.long - t + 0.6) / this.point)) ** 0.7;
    return { x: this.x + this.dx * t + this.dz * across, y, z: this.z + this.dz * t - this.dx * across, w };
  }
  /** How far along it, and across, a place is (m). */
  along([x, , z]) { const a = x - this.x, b = z - this.z; return [a * this.dx + b * this.dz, a * this.dz - b * this.dx]; }
  /** The corners round it `t` metres on: the ridge, an edge, the keel, the other edge. */
  ring(t) {
    const { x, y, z, w } = this.at(t), [a, b] = [this.dz * w, -this.dx * w];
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
  /** What is drawn of it: a place from its beginning, a normal, and how far from the ridge, along it and from the edge, and whether it is the under side: 1, a quarter if there is one behind it, or nothing if it is seen from both. */
  shape() {
    const out = [], first = this.at(0), base = [first.x, first.y, first.z];
    const slope = (t) => { const p = this.at(Math.max(0, t - 2)), q = this.at(Math.min(this.long, t + 2)), d = Math.min(this.long, t + 2) - Math.max(0, t - 2); return [(this.along([q.x, 0, q.z])[1] - this.along([p.x, 0, p.z])[1]) / d, (q.y - p.y) / d]; };
    for (let i = 0; i < this.count; i++) {
      const [a, b] = [i * PIECE, (i + 1) * PIECE].map((t) => ({ t, ring: this.ring(t), w: this.at(t).w, by: slope(t) }));
      for (const [n, m, hand, under] of [[0, 1, 1, 0], [3, 0, -1, 0], [1, 2, 1, 1], [2, 3, -1, 1]]) {
        const corner = (e, which) => {
          const p = e.ring[which], far = which === 0 || which === 2 ? 0 : e.w, [dx, dy] = e.by, up = under ? -1 : 1, lean = hand * (under ? 0.5 : STEEP);
          const on = -lean * dx - up * dy;
          return [...sub(p, base), ...unit([this.dx * on + this.dz * lean, up, this.dz * on - this.dx * lean]), far * 1.68, this.rises ? e.t : -1 - e.t, (e.w - far) * 1.68, under || 0.25];
        };
        const [p, q, r, s] = [corner(a, n), corner(a, m), corner(b, m), corner(b, n)];
        out.push(p, q, r, p, r, s);
      }
    }
    return { base, vertices: new Float32Array(out.flat()), n: out.length };
  }
}

/** How long a piece of a ride is, and the side of the boxes the pieces are filed by (m). */
const STEP = 6, BOX = 48;
/** A line across a ride, from one lip by the bottom to the other: out to the side and up (m), `s` metres on and `left` before the end. */
const ACROSS = {
  // The outer bank carries who is fast. The inner one is high only where one drops in.
  corkscrew: (s, left) => { const more = 1 - smooth(0, 180, s), less = clamp((left + 1) / 70) ** 0.7, i = (5 + 24 * more) * less, o = (27 + 14 * more) * less; return [[-i, STEEP * i], [0, 0], [o, STEEP * o]]; },
  // Closed over, but for a slit.
  tube: (s, left) => { const less = clamp((left + 1) / 60) ** 0.7, w = 14 * less * (1 + 0.9 * (1 - smooth(0, 90, s))), wall = [[w, STEEP * w], [w + 3 * less, STEEP * w + 11 * less], [w - 5 * less, STEEP * w + 20 * less]]; return [...wall.map(([a, b]) => [-a, b]).reverse(), [0, 0], ...wall]; },
  pipe: (s, left) => { const w = 25 * clamp((Math.min(s, left) + 6) / 40) ** 0.5; return [[-w, STEEP * w], [0, 0], [w, STEEP * w]]; },
  drop: (s, left) => { const w = 48 * clamp((s + 25) / 60) ** 0.5 * clamp((left + 2) / 120) ** 0.6; return [[-w, STEEP * w], [0, 0], [w, STEEP * w]]; },
};
ACROSS['great pipe'] = ACROSS.pipe;
/** The great ride of an island: a gutter of steep faces along its line. */
class Ride {
  constructor(it) {
    this.kind = it.ride;
    this.rings = [];
    this.boxes = new Map();
    this.pieces = new Map();
    let t = 0, long = 0, last = null;
    for (;;) {
      const { at, out, up } = rideAt(it, t), h = t < 0.5 ? 1e-4 : -1e-4, on = sub(rideAt(it, t + h).at, at).map((v) => v * Math.sign(h));
      if (last) long += Math.hypot(...sub(at, last));
      last = at;
      this.rings.push({ at, out, up, on: unit(on), s: long });
      if (t === 1) break;
      t = Math.min(1, t + (STEP * 1e-4) / Math.hypot(...on));
    }
    this.count = this.rings.length - 1;
    this.long = long;
    for (const r of this.rings) {
      const line = ACROSS[it.ride](r.s, long - r.s), low = line.length >> 1, p = ([a, b]) => along(along(r.at, r.out, a), r.up, b);
      r.ring = [...line, [0, -3.5 * clamp((long - r.s) / 40) - 0.4]].map(p);
      // How far each corner is from the bottom, along the faces.
      r.far = line.map((_, k) => { let d = 0; for (let n = Math.min(k, low); n < Math.max(k, low); n++) d += Math.hypot(line[n][0] - line[n + 1][0], line[n][1] - line[n + 1][1]); return d; });
      r.far.push(0);
    }
    this.bottom = (this.rings[0].ring.length - 1) >> 1;
    const all = this.rings.flatMap((r) => r.ring);
    [this.lo, this.hi] = [Math.min, Math.max].map((f) => [0, 1, 2].map((k) => all.reduce((m, p) => f(m, p[k]), all[0][k])));
    this.mid = this.lo.map((v, k) => (v + this.hi[k]) / 2);
    this.round = Math.hypot(...sub(this.hi, this.mid));
    for (let n = 0; n < this.count; n++) {
      const about = [...this.rings[n].ring, ...this.rings[n + 1].ring], [a, b] = [Math.min, Math.max].map((f) => [0, 1, 2].map((k) => Math.floor(f(...about.map((p) => p[k])) / BOX)));
      for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) { const key = `${x} ${y} ${z}`; if (!this.boxes.has(key)) this.boxes.set(key, []); this.boxes.get(key).push(n); }
    }
  }
  /** Its faces between two rings: the corners each is between, and the middle of what it faces, or turns its back to when it is an `under` one. */
  faces(n) {
    const [a, b] = [this.rings[n], this.rings[n + 1]], last = a.ring.length - 1, to = along(a.at, a.up, 14);
    // A tube is walls and nothing under them. Its upper ones are left out where one comes in and goes out, and for a window here and there.
    const open = last === 7 && (a.s < 90 || this.long - b.s < 60 || a.s % 130 > 95);
    return a.ring.map((_, k) => ({ a, b, k, m: (k + 1) % (last + 1), under: k >= last - 1, to })).filter(({ k }) => last !== 7 || (open ? k === 2 || k === 3 : k < 6));
  }
  piece(n) {
    let held = this.pieces.get(n);
    if (!held) {
      held = this.faces(n).flatMap(({ a, b, k, m, under, to }) => [[a.ring[k], a.ring[m], b.ring[m]], [a.ring[k], b.ring[m], b.ring[k]]].map(([p, q, r]) => (dot(cross(sub(q, p), sub(r, p)), sub(to, p)) > 0 === under ? [p, r, q] : [p, q, r])))
        .map((t) => triangle(...t.map((p) => p.map((v) => v * METRE)), true)).filter(Boolean).map(sharp);
      this.pieces.set(n, held);
    }
    return held;
  }
  near(a, b, near) {
    if ([0, 1, 2].some((k) => b[k] < this.lo[k] - 1 || a[k] > this.hi[k] + 1)) return;
    const seen = new Set(), [p, q] = [a, b].map((v) => v.map((x) => Math.floor(x / BOX)));
    for (let x = p[0]; x <= q[0]; x++) for (let y = p[1]; y <= q[1]; y++) for (let z = p[2]; z <= q[2]; z++) for (const n of this.boxes.get(`${x} ${y} ${z}`) ?? []) if (!seen.has(n)) { seen.add(n); near.push(...this.piece(n)); }
  }
  shape() {
    const out = [], base = this.rings[0].at;
    for (let n = 0; n < this.count; n++) for (const { a, b, k, m, under, to } of this.faces(n)) {
      const corner = (r, c) => {
        const across = sub(r.ring[m], r.ring[k]), normal = unit(cross(across, r.on)) ?? r.up, up = dot(normal, sub(to, r.ring[c])) > 0 === under ? normal.map((v) => -v) : normal, lip = r.far[k < this.bottom || k === r.far.length - 1 ? 0 : r.far.length - 2];
        return [...sub(r.ring[c], base), ...up, r.far[c], -1 - r.s, lip - r.far[c], under ? 1 : a.ring.length === 8 ? 0 : 0.25];
      };
      const [p, q, r, s] = [corner(a, k), corner(a, m), corner(b, m), corner(b, k)];
      out.push(p, q, r, p, r, s);
    }
    return { base, vertices: new Float32Array(out.flat()), n: out.length };
  }
}

/** How far a storey's lines stand aside. */
const aside = (k) => (k & 1 ? PITCH / 2 : 0);
/** The feathers of the way from one crossing of a storey to the next, by the number of its line and its own along that. */
function way(axis, line, n, k) {
  const r = (i) => roll(line, n, axis * 64 + i, 5 + k * 101), start = n * PITCH + aside(k) + OPEN, third = (PITCH - 2 * OPEN) / 3, at = line * PITCH + aside(k), foot = k * STOREY, high = foot + HIGH, out = [];
  for (let i = 0; i < 3; i++) {
    const kind = r(i * 8), a = r(i * 8 + 1) * 2 - 1, b = r(i * 8 + 2), from = start + i * third, long = 5 * Math.floor((third - 34) / 5);
    const add = (t, ...f) => out.push(new Feather(axis ? [t, at] : [at, t], axis ? [1, 0] : [0, 1], ...f));
    // Both ends rise, that one leaps whichever way one goes.
    const lift = (u) => high + 7 * smooth(0.35, 1, Math.abs(2 * u - 1));
    if (kind < 0.25) add(from, long, 21 + 6 * b, 80, (u) => [30 * a * sin(PI * u), lift(u) - (14 + 16 * b) * sin(PI * u)]);
    else if (kind < 0.43) for (const h of [0, PI]) add(from, long, 13, 60, (u) => [30 * cos(h + 2 * PI * u * (a < 0 ? 1 : 1.5)), lift(u) + 2 + 21 * sin(h + 2 * PI * u * (a < 0 ? 1 : 1.5))]);
    else if (kind < 0.60) for (let m = 0; m < 5; m++) add(from + (m * long) / 5, 5 * Math.floor((long / 5 - 8) / 5), 17, 34, (u) => [(m % 2 ? 24 : -24) * (a < 0 ? -1 : 1), high - 4 + 5 * sin(m * 2.1 + b * 6) + 5 * Math.abs(2 * u - 1)]);
    else if (kind < 0.74) add(from, long, 18, 70, (u) => [18 * a * sin(2 * PI * u), high - 6 + (44 + 26 * b) * sin(PI * u) ** 2]);
  }
  return out;
}
/** Those that rise from a crossing to crossings of the storey over it: one, or two that part, of the four over the corners of the cell. */
function climbs(line, n, k) {
  const at = [line * PITCH + aside(k), n * PITCH + aside(k)], first = Math.floor(roll(line, n, 1, 900 + k * 101) * 4), long = 5 * Math.floor((PITCH * Math.SQRT1_2 - 2 * OPEN) / 5), foot = k * STOREY + HIGH;
  const more = roll(line, n, 2, 900 + k * 101);
  return (more < 0.4 ? [first, (first + 2) % 4] : [first]).map((c) => {
    const way = [c & 1 ? Math.SQRT1_2 : -Math.SQRT1_2, c & 2 ? Math.SQRT1_2 : -Math.SQRT1_2], b = roll(line, n, 3 + c, 900 + k * 101), hand = b < 0.5 ? -1 : 1;
    return new Feather([at[0] + way[0] * OPEN, at[1] + way[1] * OPEN], way, long, 25, 80, (u) => [hand * 18 * sin(2 * PI * u * (b * 4 % 1 < 0.5 ? 1 : 2)) * smooth(0, 0.15, u) * smooth(0, 0.15, 1 - u), foot - 8 + (STOREY + 12) * (u - 0.035 * sin(2 * PI * u))], true);
  });
}

/** The place one sets out from, a round table over the first crossing, and the four feathers that fall away from it. */
const TABLE = { at: [0, 172, 0], r: 8 };
export const START = { pos: [0, (TABLE.at[1] + 0.02) * METRE, 0], yaw: 0, pitch: -0.12 };
const FALLS = [[0, 1], [0, -1], [1, 0], [-1, 0]].map((d) => new Feather([d[0] * 5, d[1] * 5], d, 180, 19, 22, (t) => [5 * (1 - smooth(0.3, 1, t)), 158 - 66 * smooth(0, 0.8, t) + 16 * smooth(0.62, 1, t)]));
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
  /** Those of one kind, `axis` 0 and 1 a storey's ways along z and x, 2 the climbs from a crossing, by their numbers. */
  way(axis, line, n, k) {
    const key = `${axis} ${line} ${n} ${k}`;
    let held = this.held.get(key);
    if (!held) {
      if (this.held.size > 1500) this.held.clear();
      this.held.set(key, held = axis === 2 ? climbs(line, n, k) : way(axis, line, n, k));
      if (key === '0 0 0 0') held.push(...FALLS);
    }
    return held;
  }
  /** The ride of an island, by its lattice and its cell; nothing where there is none. */
  ride(i, id) {
    const key = `ride ${i} ${id}`;
    if (!this.held.has(key)) { const it = isle(i, id); this.held.set(key, it && new Ride(it)); }
    return this.held.get(key);
  }
  /** Those that reach into a box (m). */
  *about(a, b) {
    for (let k = Math.floor((a[1] - 200) / STOREY); k <= Math.floor((b[1] + 40) / STOREY); k++) for (const axis of [0, 1]) {
      const [across, along] = axis ? [2, 0] : [0, 2], off = aside(k), line = Math.round(((a[across] + b[across]) / 2 - off) / PITCH), to = line * PITCH + off;
      if (Math.min(Math.abs(a[across] - to), Math.abs(b[across] - to)) > STRAY) continue;
      for (let n = Math.floor((a[along] - off) / PITCH); n <= Math.floor((b[along] - off) / PITCH); n++) yield* this.way(axis, line, n, k);
    }
    for (let k = Math.floor((a[1] - 60) / STOREY) - 1; k <= Math.floor((b[1] - 60) / STOREY); k++) {
      const off = aside(k), [x, z] = [0, 2].map((i) => Math.floor(((a[i] + b[i]) / 2 - off) / PITCH));
      for (const i of [0, 1]) for (const j of [0, 1]) yield* this.way(2, x + i, z + j, k);
    }
    if (Math.max(Math.abs(a[0]), Math.abs(a[2])) < 200 && a[1] < 200 && b[1] > 0) yield* FALLS;
  }
  /** The triangles a sweep through a box (units) could meet, into `near`. */
  near(lo, hi, near) {
    const [a, b] = [lo, hi].map((p) => p.map((v) => v / METRE)), mid = a.map((v, i) => (v + b[i]) / 2);
    if (Math.max(Math.abs(mid[0]), Math.abs(mid[2])) < 30 && a[1] < 200 && b[1] > 100) near.push(...this.table);
    for (const i of [0, 1]) this.ride(i, cellOf(i, mid))?.near(a, b, near);
    for (const f of new Set(this.about(a, b))) {
      if (b[1] < f.low || a[1] > f.high) continue;
      const [t, across] = f.along(mid), half = (Math.abs(f.dx) * (b[0] - a[0]) + Math.abs(f.dz) * (b[2] - a[2])) / 2;
      if (Math.abs(across) > STRAY) continue;
      for (let i = Math.max(0, Math.floor((t - half) / PIECE)); i <= Math.min(f.count - 1, Math.floor((t + half) / PIECE)); i++) near.push(...f.piece(i));
    }
  }
  /** Which way up the climb one rides goes (a direction), or nothing if one rides none. */
  current(pos) {
    const p = pos.map((v) => v / METRE);
    for (const f of this.about(p, p)) {
      if (!f.rises || p[1] < f.low || p[1] > f.high) continue;
      const [t] = f.along(p);
      if (t < 0 || t > f.long) continue;
      const here = f.at(t), off = Math.hypot(p[0] - here.x, p[2] - here.z);
      if (off > here.w + 2 || Math.abs(p[1] - here.y + STEEP * off) > 3) continue;
      const on = f.at(Math.min(f.long, t + 3)), from = f.at(Math.max(0, t - 3));
      return unit([on.x - from.x, on.y - from.y, on.z - from.z]);
    }
    return null;
  }
}
