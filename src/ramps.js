// What is surfed: tracks, each a line through the air with a profile across it,
// and the net of them that is hung over the whole ground. The triangles that are
// drawn are the ones that are ridden.
//
// The net has storeys. The ways of one lie along the lines of a square lattice,
// every other storey's half a cell aside; climbs join the storeys over the
// corners, and ramps from the ground lead into the lowest. Light goes up the
// climbs and carries who rides them.

import { METRE } from './body.js';
import { CELL, clamp, depth, region, roll, smooth } from './map.js';
import { triangle } from './solid.js';
import { add, along, cross, dot, sub, unit } from './vec.js';

/** The rise of a face to its run: 53.5 degrees, a normal 0.6 up. */
export const STEEP = 1.35;
/** How long a piece of a track is, and the boxes its pieces are filed by (m). */
const PIECE = 5, BOX = 48;
/** How far over a track one still belongs to it (m). */
const OVER = 6;
/** How high the storeys hang over the ground, and what is left open about a crossing. The second crosses over the landmarks: it is higher than any of them and their rides. */
export const STOREYS = [46, 480, 780, 1080], OPEN = 130;
const { sin, cos, PI, floor, max, min, hypot, abs, round, sqrt } = Math;

/** A piece no one can stand on the edge of: of its planes that lie flat only a face's own are left, so who comes down on a ridge goes down a side. */
const sharp = (p) => ({ ...p, planes: p.planes.filter((_, i) => i < 8 || p.planes[i - (i % 4) + 1] < 0.999) });

/** A ridge half `w` wide, and a gutter that is `i` and `o` wide to its two sides, as profiles: points across and up. */
export const ridge = (w) => [[-w, -STEEP * w], [0, 0], [w, -STEEP * w]];
export const gutter = (i, o = i) => [[-i, STEEP * i], [0, 0], [o, STEEP * o]];

export class Track {
  /**
   * `path(t)`, t 0 to 1, gives `{ at, out, up }`: a place, the way to its right as one
   * goes on, and up (both may be left out on a line without a bank). `profile(s, left)`
   * is the line across `s` metres on and `left` before the end. Who rides one that
   * `rises` is carried on along it. `keel` how thick it is.
   */
  constructor({ path, profile, rises = false, step = PIECE, keel = 3.5, kind = 0 }) {
    Object.assign(this, { rises, kind, rings: [], boxes: new Map(), pieces: new Map() });
    let t = 0, long = 0, last = null;
    const full = (u) => { const p = path(u), h = u < 0.5 ? 1e-4 : -1e-4, on = unit(sub(path(u + h).at, p.at).map((v) => v * Math.sign(h))), out = p.out ?? unit([-on[2], 0, on[0]]); return { at: p.at, on, out, up: p.up ?? [0, 1, 0] }; };
    for (;;) {
      const r = full(t);
      if (last) long += hypot(...sub(r.at, last));
      last = r.at;
      this.rings.push(Object.assign(r, { s: long }));
      if (t === 1) break;
      t = min(1, t + (step * 1e-4) / hypot(...sub(path(min(1, t + 1e-4)).at, path(min(1, t + 1e-4) - 1e-4).at)));
    }
    this.long = long;
    this.count = this.rings.length - 1;
    for (const r of this.rings) {
      const line = profile(r.s, long - r.s), low = line.length >> 1, p = ([a, b]) => along(along(r.at, r.out, a), r.up, b), under = line.reduce((m, q) => min(m, q[1]), 0);
      r.w = max(...line.map((q) => abs(q[0])));
      r.ring = [...line, [0, under * (line[0][1] < 0 ? 0.62 : 1) - keel * clamp((long - r.s) / 40) - 0.4]].map(p);
      r.far = line.map((_, k) => { let d = 0; for (let n = min(k, low); n < max(k, low); n++) d += hypot(line[n][0] - line[n + 1][0], line[n][1] - line[n + 1][1]); return d; });
      r.far.push(0);
    }
    const all = this.rings.flatMap((r) => r.ring);
    [this.lo, this.hi] = [min, max].map((f) => [0, 1, 2].map((k) => all.reduce((m, p) => f(m, p[k]), all[0][k])));
    this.mid = this.lo.map((v, k) => (v + this.hi[k]) / 2);
    this.round = hypot(...sub(this.hi, this.mid));
    for (let n = 0; n < this.count; n++) {
      const about = [...this.rings[n].ring, ...this.rings[n + 1].ring], [a, b] = [[min, -OVER], [max, OVER]].map(([f, e]) => [0, 1, 2].map((k) => floor((f(...about.map((p) => p[k])) + e) / BOX)));
      for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) { const key = `${x} ${y} ${z}`; if (!this.boxes.has(key)) this.boxes.set(key, []); this.boxes.get(key).push(n); }
    }
  }
  /** Its faces between two rings: the corners each is between, whether it is an under one, and a place over it. */
  faces(n) {
    const [a, b] = [this.rings[n], this.rings[n + 1]], last = a.ring.length - 1, to = along(a.at, a.up, 14);
    return a.ring.map((_, k) => ({ a, b, k, m: (k + 1) % (last + 1), under: k >= last - 1, to }));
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
  /** The pieces that reach into a box (m), into `near`. */
  near(a, b, near) {
    if ([0, 1, 2].some((k) => b[k] < this.lo[k] - 1 || a[k] > this.hi[k] + 1)) return;
    const seen = new Set(), [p, q] = [a, b].map((v) => v.map((x) => floor(x / BOX)));
    for (let x = p[0]; x <= q[0]; x++) for (let y = p[1]; y <= q[1]; y++) for (let z = p[2]; z <= q[2]; z++) for (const n of this.boxes.get(`${x} ${y} ${z}`) ?? []) if (!seen.has(n)) { seen.add(n); near.push(...this.piece(n)); }
  }
  /** The ring nearest to a place (m) and how far off it is, or nothing if none is close. */
  nearest(p) {
    if ([0, 1, 2].some((k) => p[k] < this.lo[k] - OVER || p[k] > this.hi[k] + OVER)) return null;
    let best = null, close = 40;
    for (const n of this.boxes.get(p.map((x) => floor(x / BOX)).join(' ')) ?? []) { const d = hypot(...sub(this.rings[n].at, p)); if (d < close) { close = d; best = this.rings[n]; } }
    return best;
  }
  /**
   * What is drawn: ten numbers a corner. A place from `base`, a normal, how far from
   * the middle along the face, how far along the track, how far from the lip, and
   * `kind` + 0.5 if it is an under side; along is negative on one that rises.
   */
  shape(base, out = []) {
    for (let n = 0; n < this.count; n++) for (const { a, b, k, m, under, to } of this.faces(n)) {
      const half = (a.ring.length - 1) >> 1;
      const corner = (r, c) => {
        const normal = unit(cross(sub(r.ring[m], r.ring[k]), r.on)) ?? r.up, up = dot(normal, sub(to, r.ring[c])) > 0 === under ? normal.map((v) => -v) : normal, lip = r.far[k < half || k === r.far.length - 1 ? 0 : r.far.length - 2];
        return [...sub(r.ring[c], base), ...up, r.far[c], this.rises ? -1 - r.s : r.s, lip - r.far[c], this.kind + (under ? 0.5 : 0)];
      };
      const [p, q, r, s] = [corner(a, k), corner(a, m), corner(b, m), corner(b, k)];
      out.push(...p, ...q, ...r, ...p, ...r, ...s);
    }
    return out;
  }
}

/** A straight line's track: `to(u)` gives how far aside and how high it is at a share of its length. */
function feather([x, z], [dx, dz], long, wide, point, to, rises = false) {
  return new Track({
    rises,
    path: (t) => { const [a, y] = to(t), l = t * long; return { at: [x + dx * l - dz * a, y, z + dz * l + dx * a] }; },
    profile: (s, left) => ridge(max(0.3, wide * min(clamp((s + 0.6) / point), clamp((left + 0.6) / point)) ** 0.7)),
  });
}

/** How far a storey's lines stand aside: the lowest run between the regions, the next over their landmarks. */
const aside = (k) => (k & 1 ? 0 : CELL / 2);
const ground = (x, z) => depth(x, z);
/** The feathers of the way from one crossing of a storey to the next, by the number of its line, its own along that, and the storey. `axis` 0 goes along z, 1 along x. */
function way(axis, line, n, k) {
  const r = (i) => roll(line, n, axis * 64 + i, 5 + k * 101), start = n * CELL + aside(k) + OPEN, third = (CELL - 2 * OPEN) / 3, at = line * CELL + aside(k), out = [];
  const place = (t) => (axis ? [t, at] : [at, t]), [h0, h1] = [start - OPEN, start - OPEN + CELL].map((t) => ground(...place(t))), foot = (t) => STOREYS[k] + h0 + ((h1 - h0) * (t - start + OPEN)) / CELL;
  const put = (t, long, ...f) => { const [wide, point, to] = f; out.push(feather(place(t), axis ? [1, 0] : [0, 1], long, wide, point, (u) => { const [a, y] = to(u); return [a, y + foot(t + u * long)]; })); };
  for (let i = 0; i < 3; i++) {
    const kind = r(i * 8), a = r(i * 8 + 1) * 2 - 1, b = r(i * 8 + 2), from = start + i * third, long = third - 34;
    // Both ends rise, that one leaps whichever way one goes.
    const lift = (u) => 7 * smooth(0.35, 1, abs(2 * u - 1));
    if (kind < 0.34) put(from, long, 21 + 6 * b, 80, (u) => [30 * a * sin(PI * u), lift(u) - (14 + 12 * b) * sin(PI * u)]);
    else if (kind < 0.52) for (const h of [0, PI]) put(from, long, 13, 60, (u) => [30 * cos(h + 2 * PI * u), lift(u) + 2 + 19 * sin(h + 2 * PI * u)]);
    else if (kind < 0.68) for (let m = 0; m < 4; m++) put(from + (m * long) / 4, long / 4 - 9, 17, 30, (u) => [(m % 2 ? 22 : -22) * (a < 0 ? -1 : 1), -4 + 5 * sin(m * 2.1 + b * 6) + 5 * abs(2 * u - 1)]);
    else if (kind < 0.86) put(from, long, 19, 70, (u) => [18 * a * sin(2 * PI * u), -6 + (36 + 26 * b) * sin(PI * u) ** 2]);
  }
  // From the ground at either crossing up to where the way begins.
  if (k === 0) for (const end of [0, 1]) {
    const t0 = end ? start + CELL - 2 * OPEN + 112 : start - 112, d = end ? -1 : 1, low = ground(...place(t0)), high = foot(end ? start + CELL - 2 * OPEN : start) + 9;
    out.push(feather(place(t0), axis ? [d, 0] : [0, d], 100, 13, 14, (u) => [0, low + 5 + (high - low - 5) * (0.35 * u + 0.65 * u * u)], true));
  }
  return out;
}
/** The number of the crossing half a cell on, up or down a storey, along one axis. */
const beside = (k, line, on) => (k & 1 ? (on ? line : line - 1) : on ? line + 1 : line);
/** The corners, 0 to 3, that climbs lead to from a crossing: none by which one comes up to it from below, where the two would run into one another. */
function ways(line, n, k) {
  if (k < 0 || k > STOREYS.length - 2) return [];
  const free = [0, 1, 2, 3].filter((c) => !ways(beside(k, line, c & 1), beside(k, n, c & 2), k - 1).includes(3 - c)), first = floor(roll(line, n, 1, 900 + k * 101) * free.length), more = k === 0 || roll(line, n, 2, 900 + k * 101) < 0.5;
  return more && free.length > 1 ? [free[first], free[(first + (free.length >> 1)) % free.length]] : free.slice(first, first + 1);
}
/** Those that rise from a crossing to one of the storey over it, over the corners of the cell. The lowest begin on the ground. */
function climbs(line, n, k) {
  const at = [line * CELL + aside(k), n * CELL + aside(k)], low = k === 0, from = low ? 30 : OPEN;
  return ways(line, n, k).map((c) => {
    const d = [c & 1 ? Math.SQRT1_2 : -Math.SQRT1_2, c & 2 ? Math.SQRT1_2 : -Math.SQRT1_2], b = roll(line, n, 3 + c, 900 + k * 101), hand = b < 0.5 ? -1 : 1, long = CELL * Math.SQRT1_2 - from - OPEN;
    const p = [at[0] + d[0] * from, at[1] + d[1] * from], h0 = ground(...p), h1 = ground(at[0] + d[0] * CELL * Math.SQRT1_2, at[1] + d[1] * CELL * Math.SQRT1_2), y0 = h0 + (low ? 5 : STOREYS[k] - 8), y1 = h1 + STOREYS[k + 1] + 6;
    return feather(p, d, long, low ? 23 : 25, low ? 22 : 80, (u) => [hand * 18 * sin(2 * PI * u * (b * 4 % 1 < 0.5 ? 1 : 2)) * smooth(0, 0.15, u) * smooth(0, 0.15, 1 - u), y0 + (y1 - y0) * (low ? u + 0.03 * sin(2 * PI * u) : u - 0.035 * sin(2 * PI * u))], true);
  });
}

/** The net, by its parts: `axis` 0 and 1 the ways along z and x, 2 the climbs from a crossing. */
export class Net {
  constructor() { this.held = new Map(); }
  part(axis, line, n, k) {
    const key = `${axis} ${line} ${n} ${k}`;
    let held = this.held.get(key);
    if (!held) {
      if (this.held.size > 1200) this.held.clear();
      this.held.set(key, held = k < 0 || k >= STOREYS.length ? [] : axis === 2 ? climbs(line, n, k) : way(axis, line, n, k));
    }
    return held;
  }
  /** Which region's a part is, and its middle. */
  place(axis, line, n, k) {
    const a = line * CELL + aside(k), b = n * CELL + aside(k), p = axis === 2 ? [a, b] : axis ? [b + CELL / 2, a] : [a, b + CELL / 2];
    return { x: p[0], z: p[1], y: axis === 2 ? (STOREYS[k] + (STOREYS[k + 1] ?? STOREYS[k])) / 2 : STOREYS[k], kind: region(...p).kind };
  }
  /** Every part that could reach within `far` of a place. */
  *about([x, y, z], far) {
    for (let k = 0; k < STOREYS.length; k++) {
      // A storey's ways, and the climbs from it to the next.
      if (y + far < (k ? STOREYS[k] - 90 : -60) || y - far > (STOREYS[k + 1] ?? STOREYS[k]) + 90) continue;
      const u = (x - aside(k)) / CELL, v = (z - aside(k)) / CELL, e = far / CELL;
      for (let i = floor(u - e); i <= Math.ceil(u + e); i++) for (let j = floor(v - e); j <= Math.ceil(v + e); j++) {
        if (abs(i - u) * CELL < far + 80) yield [0, i, j, k];
        if (abs(j - v) * CELL < far + 80) yield [1, j, i, k];
        yield [2, i, j, k];
      }
    }
  }
  near(a, b, out) {
    const mid = add(a, b).map((v) => v / 2);
    for (const p of this.about(mid, 90)) for (const t of this.part(...p)) t.near(a, b, out);
  }
  /** The track that carries who is at a place (m) on its face. */
  carrier(p) { for (const q of this.about(p, 60)) for (const t of this.part(...q)) if (t.rises) { const r = t.nearest(p); if (r) return r.on; } return null; }
}
