// The feathers: what is surfed. Each is a ridge with two steep faces, pointed
// at both ends, that dips and rises to a leap; the next begins under its end,
// so that who is slow drops onto it and who is fast flies far along it. From the third on some have a second beside them, higher and
// narrower; a cathedral on the way leaves room for one, down the middle. Their triangles are what is drawn and what is ridden.

import { METRE } from './body.js';
import { PERIOD, nave, roll, stone, wayX, wayY } from './field.js';
import { sweep, triangle } from './solid.js';
import { along, cross, dot, sub, unit } from './vec.js';

/** The rise of a face to its run: 53.5 degrees, a normal 0.6 up. */
const STEEP = 1.35;
/** How long a piece of a feather is (m), and where the first begins. */
const PIECE = 5, FIRST = 16;
/** How much higher a feather ends than the next begins (m). */
const RISE = 23;
/** How far under the way the cloud takes who falls (m), and how far to a side. */
const LOST = 100, ASTRAY = 520;

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const stageOf = (s) => Math.max(0, Math.floor((s - FIRST) / PERIOD));

/** One feather: `j` 0 is the way itself, 1 the high one beside it. */
class Feather {
  constructor(k, j) {
    const r = (n) => roll(k, n, 90 + j), hand = k % 2 ? 1 : -1;
    this.from = k ? FIRST + k * PERIOD + (j ? 24 : 0) : -4;
    this.long = k ? 5 * Math.round((j ? 400 : 545 + 30 * r(1)) / 5) : 575;
    this.wide = j ? 14 : nave(k) ? 22 : 23 + 4 * r(2);
    this.off = k === 0 || nave(k) ? 0 : hand * (j ? -50 - 10 * r(3) : 5 + 7 * r(3));
    this.high = j ? 17 : 0;
    this.bow = k === 0 || nave(k) ? 0 : hand * (8 + 20 * r(4)) * (j ? -0.5 : 1);
    this.dip = k === 0 ? 0 : 8 + 7 * r(5);
    this.pieces = new Map();
    this.count = this.long / PIECE;
  }
  /** Its ridge `t` metres on, and half its width there. */
  at(t) {
    const s = this.from + t, u = t / this.long;
    const taper = Math.min(clamp((t + 1) / 75) ** 0.8, clamp((this.long - t + 1) / 110) ** 0.6);
    return {
      x: wayX(s) + this.off + this.bow * Math.sin(Math.PI * u), z: -s, w: this.wide * taper,
      y: wayY(s) + this.high - RISE / 2 + RISE * smooth(0.2, 1, u) - this.dip * Math.sin(Math.PI * Math.min(1, u * 1.2)) + (this.from < 0 ? 16 * (1 - u) : 0),
    };
  }
  /** The corners round it `t` metres on: the ridge, an edge, the keel, the other edge. */
  ring(t) {
    const { x, y, z, w } = this.at(t);
    return [[x, y, z], [x + w, y - STEEP * w, z], [x, y - STEEP * w * 0.62 - 0.8, z], [x - w, y - STEEP * w, z]];
  }
  /** Its triangles in one piece, in units, to be swept through. */
  piece(i) {
    let held = this.pieces.get(i);
    if (!held) {
      const [a, b] = [this.ring(i * PIECE), this.ring((i + 1) * PIECE)].map((r) => r.map((p) => p.map((v) => v * METRE))), middle = a[0].map((v, k) => (v + b[2][k]) / 2);
      held = [0, 1, 2, 3].flatMap((n) => { const m = (n + 1) % 4; return [[a[n], a[m], b[m]], [a[n], b[m], b[n]]]; })
        .map(([p, q, r]) => (dot(cross(sub(q, p), sub(r, p)), sub(p, middle)) < 0 ? [p, r, q] : [p, q, r])).map((t) => triangle(...t, true)).filter(Boolean);
      this.pieces.set(i, held);
    }
    return held;
  }
  /** What is drawn of it: a place from its beginning, a normal, and how far from the ridge, along it and from the edge, and whether it is the under side. */
  shape() {
    const out = [], base = [wayX(this.from), wayY(this.from), -this.from];
    const slope = (t) => { const [p, q] = [this.at(Math.max(0, t - 2)), this.at(Math.min(this.long, t + 2))]; return [(q.x - p.x) / (p.z - q.z), (q.y - p.y) / (p.z - q.z)]; };
    for (let i = 0; i < this.count; i++) {
      const [a, b] = [i * PIECE, (i + 1) * PIECE].map((t) => ({ t, ring: this.ring(t), w: this.at(t).w, by: slope(t) }));
      for (const [n, m, hand, under] of [[0, 1, 1, 0], [3, 0, -1, 0], [1, 2, 1, 1], [2, 3, -1, 1]]) {
        const corner = (e, which) => {
          const p = e.ring[which], far = which === 0 || which === 2 ? 0 : e.w, [dx, dy] = e.by, up = under ? -1 : 1, lean = hand * (under ? 0.5 : STEEP);
          return [...sub(p, base), ...unit([lean, up, lean * dx + up * dy]), far * 1.68, this.from + e.t, (e.w - far) * 1.68, under];
        };
        const [p, q, r, s] = [corner(a, n), corner(a, m), corner(b, m), corner(b, n)];
        out.push(p, q, r, p, r, s);
      }
    }
    return { base, vertices: new Float32Array(out.flat()), n: out.length };
  }
}

/** The place one sets out from: a round table over the first feather. */
const TABLE = { at: [wayX(0), wayY(0) + 14, 6], r: 7 };
export const START = { pos: [TABLE.at[0] * METRE, (TABLE.at[1] + 0.02) * METRE, 8 * METRE], yaw: 0, pitch: -0.12 };
const rim = (i) => { const a = (i / 8 + 1 / 16) * 2 * Math.PI; return [TABLE.at[0] + TABLE.r * Math.cos(a), TABLE.at[1], TABLE.at[2] + TABLE.r * Math.sin(a)]; };
const table = Array.from({ length: 8 }, (_, i) => [[TABLE.at, rim(i + 1), rim(i)], [[TABLE.at[0], TABLE.at[1] - 5, TABLE.at[2]], rim(i), rim(i + 1)]]).flat();
export const tableShape = () => ({
  base: TABLE.at, n: table.length * 3,
  vertices: new Float32Array(table.flatMap((t, i) => { const n = unit(cross(sub(t[1], t[0]), sub(t[2], t[0]))); return t.flatMap((p, k) => [...sub(p, TABLE.at), ...n, k ? TABLE.r : 0, 0, k ? 0 : TABLE.r, i % 2]); })),
});

export class World {
  constructor() {
    this.held = new Map();
    this.table = table.map((t) => triangle(...t.map((p) => p.map((v) => v * METRE)), true)).filter(Boolean);
  }
  /** The feathers of a stage, the way itself first. */
  stage(k) {
    let held = this.held.get(k);
    if (!held) {
      if (this.held.size > 40) this.held.clear();
      held = [new Feather(k, 0)];
      if (k > 1 && !nave(k) && roll(k, 0, 89) < 0.55) held.push(new Feather(k, 1));
      this.held.set(k, held);
    }
    return held;
  }

  trace(a, delta, mins, maxs) {
    const b = along(a, delta, 1), z = [-(Math.max(a[2], b[2]) + maxs[2] + 1) / METRE, -(Math.min(a[2], b[2]) + mins[2] - 1) / METRE], near = [];
    if (z[0] < 4) near.push(...this.table);
    for (let k = stageOf(z[0]); k <= stageOf(z[1]); k++) for (const f of this.stage(k)) {
      for (let i = Math.max(0, Math.floor((z[0] - f.from) / PIECE)); i <= Math.min(f.count - 1, Math.floor((z[1] - f.from) / PIECE)); i++) near.push(...f.piece(i));
    }
    const t = sweep(near, a, delta, mins, maxs);
    return this.stone(t, a, delta, mins, maxs);
  }
  /** The stone, met by a ball as high as the hull: a wall and nothing to stand in. */
  stone(t, a, delta, mins, maxs) {
    const long = Math.sqrt(dot(delta, delta)) * t.fraction / METRE, r = (maxs[1] - mins[1]) / 2 / METRE, c = a.map((v, k) => (v + (mins[k] + maxs[k]) / 2) / METRE);
    let gone = 0, d = stone(...c) - r;
    if (d > long || !long) return t;
    const way = unit(delta);
    for (let i = 0; i < 40; i++) {
      const p = along(c, way, gone);
      d = stone(...p) - r;
      if (d < 0.004) {
        const e = 0.02, n = unit([0, 1, 2].map((k) => { const h = [0, 0, 0]; h[k] = e; return stone(...along(p, h, 1)) - stone(...along(p, h, -1)); }));
        // Going off it, or along it, it is let go.
        if (!n || dot(way, n) >= -1e-3) return t;
        const fraction = Math.max(0, gone * METRE / Math.sqrt(dot(delta, delta)));
        return { ...t, fraction, end: along(a, delta, fraction), normal: n };
      }
      gone += d;
      if (gone >= long) return t;
    }
    return t;
  }

  /** Whether the cloud has a body, and where it is given back: over the feather it left, still going. */
  lost(pos) { const [x, y, z] = pos.map((v) => v / METRE); return y < wayY(-z) - LOST || Math.abs(x - wayX(-z)) > ASTRAY || z > 60; }
  back(pos, speed) {
    const s = -pos[2] / METRE, k = stageOf(s), f = this.stage(k)[0], t = 34, { x, y, z } = f.at(t), on = f.at(t + 5), side = pos[0] / METRE < x ? -1 : 1;
    const way = unit([on.x - x, on.y - y, on.z - z]), fast = Math.min(2600, Math.max(1500, speed * 0.8));
    return { pos: [(x + side * 5) * METRE, (y + 1.5) * METRE, z * METRE], vel: way.map((v) => v * fast), yaw: Math.atan2(way[0], -way[2]) };
  }
}
