// Ramps to surf, laid along a line through space. The line is where the feet
// of a good ride go: down a face, a third of the way from its top. Between two
// ramps it is the arc a body flies at the speed it has by then, and the next
// ramp begins under that arc and rises to meet it.

import { STANDABLE } from '../shared/body.js';
import { Mesh, sweep } from '../shared/solid.js';
import { add, basis, cross, sub } from '../shared/vec.js';

/** What a face is, for its colour. */
export const LEFT = 0, RIGHT = 1;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);
/** A small, repeatable dice. */
export const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Rise to run of every face: its normal's up part is 0.62, too steep to stand on. */
export const STEEP = 1.27;
/** How far down a face the line goes, as a share of it, and the hull's own half width up from it. */
const DOWN = 0.34, HULL = 22;
/** One facet's length, and the tightest turn (units): 1.2 degrees a facet. */
const FACET = 128, TIGHTEST = 6000;
/** A turn is as wide as holds one on its bank: tighter, and one is thrown up over it; this many times the speed's square over the gravity. */
const BANKED = 0.8;
/** The most a ramp's fall changes from facet to facet: 1.4 degrees. */
const BEND = 0.025;
/** How many facets at a ramp's end are straight, and over how many a climb levels off, to what: who leaves it climbing flies too far. */
const LEAVE = 6, LIP = 14, LEVEL = -0.03;
/** Source's own limit is 3500 along each axis. */
const FASTEST = 3450;

const OVER = 24;
/**
 * A piece no one can stand on the edge of: of its planes that lie flat enough to stand on, only a face's own are kept, so that who comes down on a ridge goes down a side.
 * It is met a little over its highest corner then, where the sides would meet a hull's two lower edges.
 */
const sharp = (p) => Object.assign(p, { max: [p.max[0], p.max[1] + OVER, p.max[2]], planes: p.planes.filter((_, i) => i < 8 || p.planes[i - (i % 4) + 1] < STANDABLE) });

/**
 * All faces as one solid thing, of which the first can be gone. A face stops only who comes from over it, an upright one everybody.
 * Over a crest there is only the face on one's own side of it: to meet both, and at a joint four, would stop one dead.
 */
class Ground extends Mesh {
  constructor(faces) {
    super(faces.map(({ at: [a, b, c], upright }) => (upright || cross(sub(b, a), sub(c, a))[1] > 0 ? [a, b, c, !upright] : [a, c, b, true])), 512);
    this.pieces.forEach((p, i) => { sharp(p).seg = faces[i].seg; p.crest = faces[i].crest; });
    this.front = -1;
  }
  trace(a, delta, mins, maxs) {
    const near = [], b = add(a, delta);
    this.round++;
    this.reach(a.map((v, k) => Math.min(v, b[k]) + mins[k] - (k === 1 ? OVER : 1)), a.map((v, k) => Math.max(v, b[k]) + maxs[k] + 1), (key) => {
      for (const i of this.cells.get(key) ?? []) if (this.seen[i] !== this.round) { this.seen[i] = this.round; if (this.pieces[i].seg >= this.front) near.push(this.pieces[i]); }
    });
    // The nearest crest says which side one is on, for all the faces here. A way over it is two: up to it along the one side, and on from it along the other.
    let crest = null, close = Infinity;
    for (const { crest: c } of near) if (c) { const d = (a[0] - c[0]) ** 2 + (a[2] - c[1]) ** 2; if (d < close) { close = d; crest = c; } }
    if (!crest) return sweep(near, a, delta, mins, maxs);
    const beside = (q) => (q[0] - crest[0]) * crest[2] + (q[2] - crest[1]) * crest[3], from = beside(a), to = beside(b);
    const side = (way) => near.filter(({ crest: c }) => !c || (c[2] * crest[2] + c[3] * crest[3]) * way > 0), one = from || to || 1;
    if (from * to >= 0) return sweep(side(one), a, delta, mins, maxs);
    const part = from / (from - to), t = sweep(side(from), a, delta.map((v) => v * part), mins, maxs);
    if (t.fraction < 1 || t.startSolid) return { ...t, fraction: t.fraction * part };
    const u = sweep(side(to), t.end, delta.map((v) => v * (1 - part)), mins, maxs);
    return { ...u, fraction: u.fraction < 1 ? part + u.fraction * (1 - part) : 1 };
  }
}

export class Ramps {
  constructor({ gravity = 800, size = 1, speed = 900, slope = 0.3, at = [0, 0, 0] } = {}) {
    Object.assign(this, { gravity, size, line: [], faces: [], ramps: [], par: 0, path: 0, yaw: 0, slope, v: speed });
    this.p = [...at];
    /** The face ridden: 1 falls to the right (press A), -1 to the left (press D). */
    this.side = 1;
    /** How far into the next ramp a landing may come. */
    this.catch = 0;
    this.line.push({ p: this.p, yaw: 0, slope });
  }

  go(length, turn, slope) {
    const [f] = basis(this.yaw + turn / 2), c = Math.cos(slope), s = Math.sin(slope);
    this.yaw += turn; this.slope = slope;
    this.p = [this.p[0] + f[0] * length * c, this.p[1] - length * s, this.p[2] + f[2] * length * c];
    // Nothing rubs on a ramp: what is lost is lost by not being perfect.
    this.v = clamp(Math.sqrt(Math.max(0, this.v * this.v + 2 * this.gravity * length * s * (s > 0 ? 1 : 0.95))), 400, FASTEST);
    this.par += length / this.v; this.path += length;
    this.line.push({ p: this.p, yaw: this.yaw, slope });
  }

  /** Through the air for about `t` seconds to a ramp whose ridden face is `side`. */
  leap(t, side = this.side) {
    const { gravity: g, v } = this, vx = v * Math.cos(this.slope), vy = v * Math.sin(this.slope), [f] = basis(this.yaw), from = this.p, there = t * 0.78, n = Math.max(3, Math.round((v * there) / 260));
    // Who is slower than expected comes lower, and so does who has slid down the last face. If the next one falls the
    // other way, that one is on the crest's side of it: it lies lower still, and a little to where they come from.
    const across = side === this.side ? 0 : 1, under = Math.max(80 + 0.26 * 0.5 * g * t * t, across * (410 + 90 * t) * this.size), [, r] = basis(this.yaw), aside = across * 135 * this.size * this.side;
    const at = (s, k) => [from[0] + f[0] * vx * s + r[0] * aside * k, from[1] - vy * s - 0.5 * g * s * s - under * k, from[2] + f[2] * vx * s + r[2] * aside * k];
    for (let i = 1; i <= n; i++) { this.p = at((i / n) * there, ease(i / n)); this.line.push({ p: this.p, yaw: this.yaw, slope: this.slope, air: true }); }
    const down = vy + g * there;
    this.flight = { from, f, vx, vy };
    this.side = side;
    // It runs along with the arc until one is surely down: that is what makes a landing soft.
    this.slope = clamp(Math.atan2(down, vx * 1.04), 0.02, 0.72);
    this.catch = vx * (0.5 + 0.12 * t + Math.sqrt((2 * under) / g));
    this.v = clamp(Math.hypot(vx, down) * 0.99, 400, FASTEST);
    this.par += there; this.path += vx * there;
  }
  /** Where a body is, `s` seconds into the last leap. */
  aloft(s) { const { from, f, vx, vy } = this.flight; return [from[0] + f[0] * vx * s, from[1] - vy * s - 0.5 * this.gravity * s * s, from[2] + f[2] * vx * s]; }

  face(at, uv, wide, kind) { this.faces.push({ at, uv, wide, kind, seg: this.line.length }); }
  quad(a, b, c, d, v0, v1, wide, kind) { this.face([a, b, c], [0, v0, 1, v0, 1, v1], wide, kind); this.face([a, c, d], [0, v0, 1, v1, 0, v1], wide, kind); }

  /**
   * One ramp. `shape`: 'ridge' (Λ), 'wall' (one face) or 'trough' (V, with a steeper lip on either side that keeps one in); `wide`,
   * a face's level width; `bend`, the whole turn; `slope`, how
   * steeply it falls once the landing is over, or `to`, the speed it should
   * lead to; `swell`, waves in that. Its section is drawn along the line from facet to facet.
   */
  ramp({ shape = 'ridge', length, bend = 0, wide = 500, slope, to = 0, swell = 0 }) {
    const { size, side } = this, w = wide * size, h = w * STEEP, top = -DOWN * w, up = DOWN * h - HULL, foot = [top + w, up - h];
    // Neither its bend nor its flattening begins before one is down, and it ends straight, so that one leaves it straight.
    const held = this.catch, start = this.v ** 2, fast = mix(start, to ? Math.max(start, to * to) : start + 2 * this.gravity * Math.max(0, this.sink(length * size, slope)), 0.8), n = Math.ceil(Math.max(length * size, held + Math.max(1400 * size, Math.abs(bend) * Math.max(TIGHTEST * size, (BANKED * fast) / this.gravity))) / FACET) + (bend ? LEAVE : 0), free = n - Math.min(n - 1, Math.ceil(held / FACET)), turns = Math.max(1, free - LEAVE);
    slope ??= this.steep(n * FACET, (to * to - this.v * this.v) / (2 * this.gravity), -0.24, 0.34);
    let fall = this.slope;
    this.catch = 0;
    const right = { ridge: [[top - w, up - h], [top, up], foot], wall: [[top, up], foot], trough: [[top - 55 * size, up + 250 * size], [top, up], foot, [foot[0] + w * 0.9, foot[1] + h * 0.9], [foot[0] + w * 0.9 + 55 * size, foot[1] + h * 0.9 + 250 * size]] }[shape];
    const section = side > 0 ? right : right.map(([x, y]) => [-x, y]).reverse(), sides = section.slice(1).map((p, i) => (p[1] < section[i][1] ? RIGHT : LEFT));
    const ring = () => { const [, r] = basis(this.yaw); return section.map(([x, y]) => [this.p[0] + r[0] * x, this.p[1] + y, this.p[2] + r[2] * x]); };
    const ramp = { first: this.line.length - 1, p: this.p, yaw: this.yaw, slope: this.slope, v: this.v, side, shape, w, h, rings: [ring()] };
    let was = ramp.rings[0], v = this.path;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const down = i > n - free;
      if (down) fall += clamp(((n - i < LIP ? Math.max(slope, LEVEL) : slope) - fall) * 0.14, -BEND, BEND);
      this.go(FACET, down && i <= n - free + turns ? bend / turns : 0, fall + (down ? swell * Math.sin((i - n + free) / free * Math.PI * 4) * Math.min(1, (n - i) / free * 5) : 0));
      const now = ring(), z = this.path;
      for (let k = 0; k < sides.length; k++) this.quad(was[k], was[k + 1], now[k + 1], now[k], v, z, Math.hypot(section[k][0] - section[k + 1][0], section[k][1] - section[k + 1][1]), sides[k]);
      // Each side of a Λ knows where the crest is and which way it lies from there.
      if (shape === 'ridge') this.faces.slice(-4).forEach((q, k) => { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), way = k < 2 ? -1 : 1; q.crest = [now[1][0], now[1][2], c * way, s * way]; });
      ramp.rings.push(now);
      was = now; v = z;
    }
    ramp.last = this.line.length - 1;
    ramp.end = this.v;
    this.ramps.push(ramp);
    return ramp;
  }

  /** How far down a ramp of `length` to be laid next would lead, if it settled to `slope`. */
  sink(length, slope) {
    let y = 0, fall = this.slope;
    for (let s = 0; s < length; s += FACET) { if (s >= this.catch) fall += clamp(((length - s < LIP * FACET ? Math.max(slope, LEVEL) : slope) - fall) * 0.14, -BEND, BEND); y += FACET * Math.sin(fall); }
    return y;
  }

  /** The slope to settle to, between two bounds, for a ramp of `length` to lead `drop` down in all. */
  steep(length, drop, least, most) {
    for (let i = 0; i < 12; i++) { const s = (least + most) / 2; if (this.sink(length, s) < drop) least = s; else most = s; }
    return least;
  }

  /** A place on the ridden face of `ramp`: `t` along it 0..1, `d` down it 0..1, `off` it. */
  on(ramp, t, d, off = 0) {
    const { p, yaw } = this.line[Math.round(mix(ramp.first, ramp.last, t))], [, r] = basis(yaw), x = (d - DOWN) * ramp.w * ramp.side;
    return [p[0] + r[0] * x, p[1] - (d - DOWN) * ramp.h - HULL + off, p[2] + r[2] * x];
  }

  solid() { this.ground = new Ground(this.faces); return this; }

  /** Whether `p`, near the line at `seg`, has come in under a ramp's faces, where there is no way on. */
  within(p, seg) {
    const r = this.rampAt(seg), l = this.line[seg];
    if (seg < r.first || seg > r.last) return false;
    const x = ((p[0] - l.p[0]) * Math.cos(l.yaw) + (p[2] - l.p[2]) * Math.sin(l.yaw)) * r.side + DOWN * r.w, y = p[1] - l.p[1] + HULL - DOWN * r.h, deep = r.shape === 'trough' && x > r.w ? r.h * 2 - x * STEEP : x * STEEP;
    return x < r.w * (r.shape === 'trough' ? 1.9 : 1) && x > (r.shape === 'ridge' ? -r.w : 0) && y < -Math.abs(deep) - 90;
  }

  /** The nearest place of the line to `p`, looked for near where one was. */
  near(p, was) {
    let best = was, far = Infinity;
    for (let i = Math.max(0, was - 6); i < Math.min(this.line.length, was + 16); i++) { const q = this.line[i].p, d = (q[0] - p[0]) ** 2 + (q[2] - p[2]) ** 2 + ((q[1] - p[1]) * 0.5) ** 2; if (d < far) { far = d; best = i; } }
    return best;
  }
  /** The ramp one is on, or was on last, at a place of the line. */
  rampAt(seg) { let r = this.ramps[0]; for (const q of this.ramps) if (q.first <= seg) r = q; return r; }
  /** Whether it runs through itself somewhere. */
  get tangled() { const { line, size } = this; return line.some((a, i) => line.some((b, j) => j > i + 30 && Math.abs(a.p[1] - b.p[1]) < 1100 * size && Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) < 1500 * size)); }
}
