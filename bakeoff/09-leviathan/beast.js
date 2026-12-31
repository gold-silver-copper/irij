// The creature. It is shaped once, at rest: straight along z, tail at 0, head
// at `long`, its back a height over (x, z), and sinking from head to tail by
// `FALL`. The ramps on it are ridden at rest, where they stand still and down
// is down; the swimming bends all of it, ramps, rider and eye alike.

import { METRE } from '../shared/body.js';
import { cross, sub } from '../shared/vec.js';
import { Ramps, clamp, dice, mix } from './ramps.js';

const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** A smooth curve through knots [[x, y], ...], kept as a table over 0..1. */
function curve(knots, size = 512) {
  const at = (i) => knots[clamp(i, 0, knots.length - 1)], table = new Float64Array(size + 2);
  const slope = (i) => (at(i + 1)[1] - at(i - 1)[1]) / (at(i + 1)[0] - at(i - 1)[0]);
  for (let k = 0, i = 0; k < size + 2; k++) {
    const x = Math.min(1, k / size);
    while (i < knots.length - 2 && x > knots[i + 1][0]) i++;
    const [x0, y0] = at(i), [x1, y1] = at(i + 1), w = x1 - x0, t = (x - x0) / w, u = t * t, c = u * t;
    table[k] = y0 * (2 * c - 3 * u + 1) + y1 * (3 * u - 2 * c) + w * (slope(i) * (c - 2 * u + t) + slope(i + 1) * (c - u));
  }
  return (x) => { const f = clamp(x, 0, 1) * size, i = Math.floor(f); return table[i] + (table[i + 1] - table[i]) * (f - i); };
}

/** How much lower the tail is than the head, a metre. */
export const FALL = 0.065;
// Across the back: broad and open in the middle where the ramps stand, a low
// crest on either side, a steep flank, and a gutter.
const ACROSS = curve([[0, 0.90], [0.15, 0.89], [0.3, 0.87], [0.4, 0.86], [0.56, 0.68], [0.74, 0.40], [0.87, 0.28], [1, 0.34]]);
const WIDE = curve([[0, 16], [0.06, 24], [0.16, 48], [0.3, 104], [0.46, 158], [0.62, 194], [0.78, 196], [0.9, 172], [1, 140]]);
const HIGH = curve([[0, 20], [0.1, 38], [0.2, 62], [0.34, 92], [0.5, 104], [0.66, 108], [0.8, 116], [0.92, 138], [1, 116]]);
export const CREST = 0.4;
export const NODES = 256;

/** Each creature is greater than the last. `fins`: how far along it the way leaves its back for a fin, and on which side; each has its twin across. */
const KINDS = [
  { long: 4900, size: 1, fins: [[0.83, 1], [0.54, -1]], sails: [[0.47, 330, 150]], barbs: 5 },
  { long: 5400, size: 1.15, fins: [[0.83, -1], [0.51, 1]], sails: [[0.32, 240, 120], [0.55, 300, 180], [0.66, 210, 110]], barbs: 7 },
  { long: 7200, size: 1.3, fins: [[0.86, 1], [0.61, -1], [0.38, 1]], sails: [[0.33, 200, 100], [0.43, 260, 150], [0.54, 330, 210], [0.68, 260, 150]], barbs: 9 },
];
/** How far from the way down it a fin turns off, and how long the leap to it is (s): the clouds are under that. */
const OUT = 0.66, SKY = 1.4;
/** From the line down to a ramp's foot (m), and how far to each side the flesh follows it. */
const FOOT = 12.2, NEAR = 15, FAR = 66;

export class Beast {
  constructor(n) {
    const kind = KINDS[Math.min(n, KINDS.length - 1)], roll = dice(n * 977 + 5);
    this.n = n;
    this.long = kind.long;
    this.size = kind.size * (n < KINDS.length ? 1 : 1 + 0.05 * (n - 2));
    this.fins = [];
    /** The tail's flukes, flat and swept far back. */
    this.flukes = [-1, 1].map((side) => ({ side, z: 120, x0: 4, span: 270 * this.size, half: 88 * this.size, sweep: 190, y0: 7, droop: 0.02, curl: 0.1, phase: 2, beat: 0.11 }));
    this.sails = kind.sails.map(([u, chord, high]) => ({ z: u * this.long, chord: chord * this.size, high: high * this.size }));
    this.nodes = new Float32Array(NODES * 4 * 3);
    /** How freely it moves, from 0 in pain to 1; and what the whole of it does. */
    this.ease = 0;
    this.whole = { pitch: 0, roll: 0, up: 0 };
    this.shudder = 0;
    this.phase = [0.6, 0, 0.4];
    this.way = this.course(roll, kind.fins);
    this.mould();
    this.barbs = this.plant(kind.barbs, roll);
    this.a = new Float64Array(9);
    this.b = new Float64Array(9);
    this.swim(0);
  }

  wide(u) { const nose = clamp((u - 0.87) / 0.13, 0, 1), end = clamp((0.03 - u) / 0.03, 0, 1); return WIDE(u) * this.size * Math.sqrt(1.0001 - nose * nose) * Math.sqrt(1.0001 - end * end * 0.8); }
  high(u) { const nose = clamp((u - 0.9) / 0.1, 0, 1); return HIGH(u) * this.size * (1 - 0.72 * nose * nose * nose); }
  deep(u) { return 150 * this.size * smooth(-0.1, 0.62, u) * (1 - 1.02 * smooth(0.80, 1, u) ** 2.2) + 6; }
  /** Its back as it would be with no way on it. */
  plain(x, z) { const u = z / this.long; return this.high(u) * ACROSS(Math.abs(x) / this.wide(u)); }
  /** The height of the back at rest, over the spine, or -Infinity beside it: near the way it rises or sinks to meet the ramps' feet. */
  back(x, z) {
    const u = z / this.long;
    if (u < 0 || u > 1 || Math.abs(x) > this.wide(u)) return -Infinity;
    const y = this.plain(x, z);
    if (!this.path) return y;
    const f = clamp(z / 8, 0, this.path.length - 1.001), i = Math.floor(f), t = f - i, a = this.path[i], b = this.path[i + 1], w = mix(a.w, b.w, t) * (1 - smooth(NEAR, FAR, Math.abs(x - mix(a.x, b.x, t)) * mix(a.c, b.c, t)));
    return mix(y, mix(a.y, b.y, t), w);
  }

  chord(f, a) { return f.half * (1 - 0.72 * a) * Math.sqrt(1.0004 - a ** 5) * (0.7 + 1.1 * a * (1 - a)); }
  flukeHigh(f, a, b) { return f.y0 + f.span * (f.curl * a * a * a * 1.25 - f.droop * Math.sin(a * 1.7)) + f.half * 0.13 * b * b * smooth(0.12, 0.45, a) * (1 - a * 0.6); }

  // ---- The way down it, in Source units.

  /** From the brow to the tail over the nave, and from it, once or more, by way of a shoulder and a leap over open sky to a fin and back. */
  course(roll, fins) {
    const { long, size } = this, U = METRE, z0 = long * 0.93;
    /** Where the way would be over the back: clear of it, and on the flank higher than that. */
    const wish = (x, z) => { const u = clamp(z / long, 0, 1); return this.high(u) * Math.max(0.74, ACROSS(Math.abs(x) / this.wide(u))) + 15 + 12 * smooth(0.5, 0.1, u) + FALL * z; };
    const way = new Ramps({ speed: 1300, slope: 0.27, at: [0, (wish(0, z0) + 18) * U, z0 * U] }), at = () => way.p.map((c) => c / U);
    /** A ramp of about `length` metres that ends turned to `yaw`, as steep as brings it to where the back is. */
    const lay = (length, yaw, shape = 'ridge') => {
      const [x, y, z] = at(), mid = (way.yaw + yaw) / 2, z1 = z - Math.cos(mid) * length, drop = (y - wish(x + Math.sin(mid) * length, z1)) * U, v = way.v;
      const [least, most] = v > 2700 ? [-0.14, 0.0] : v > 2300 ? [-0.14, 0.08] : v > 1900 ? [-0.02, 0.20] : [0.10, 0.34];
      return way.ramp({ shape, length: length * U, bend: yaw - way.yaw, wide: shape === 'wall' ? 560 : 541, slope: way.steep(length * U, drop, least, most) });
    };
    way.ramp({ length: 6600, wide: 541, slope: 0.20 });
    const shapes = ['ridge', 'trough', 'wall', 'ridge'], wander = (z) => this.wide(z / long) * 0.2 * Math.sin((z / long) * 17), todo = [...fins];
    for (let k = 0; at()[2] > long * 0.11; k++) {
      if (todo.length && at()[2] < todo[0][0] * long) {
        const s = todo.shift()[1], edge = () => this.wide(at()[2] / long);
        way.leap(0.8, s);
        lay(120, s * OUT);
        // Straight on over the shoulder to where the flank ends.
        while (at()[0] * s < edge() * 0.86) { way.leap(0.72, s); lay(Math.max(95, (edge() - at()[0] * s) / Math.sin(OUT) - 20), s * OUT); }
        way.leap(SKY, -s);
        const rim = lay(250, -s * OUT);
        this.fins.push({ s, rim, faces: way.faces.slice(-4 * (rim.last - rim.first)) });
        way.leap(SKY, s);
        // From here one more leap and the turn to go straight on lead to the middle.
        const home = 135;
        for (let first = true; first || at()[0] * s > home + 35; first = false) { if (!first) way.leap(0.72, s); lay(Math.min(180, Math.max(95, (at()[0] * s - home) / Math.sin(OUT) - 10)), -s * OUT); }
        way.leap(0.75, s);
        lay(125, 0);
        continue;
      }
      const length = 115 + 60 * roll(), z1 = at()[2] - length - 60, yaw = clamp(Math.atan2(wander(z1) - at()[0], length + 60), k < 2 ? 0 : -0.42, 0.42), turn = k < 2 ? way.side : Math.abs(yaw - way.yaw) > 0.08 ? Math.sign(yaw - way.yaw) : roll() < 0.6 ? way.side : -way.side;
      way.leap(0.78 + 0.18 * roll(), turn);
      lay(length, yaw, shapes[(k + this.n) % shapes.length]);
    }
    way.leap(1.6);
    return way.solid();
  }
  /** The last way: one long low ridge down its crest, with nothing beside it, for when it leaps. */
  crown() {
    const { long } = this, z = long * 0.9, way = new Ramps({ speed: 1500, slope: 0.12, at: [0, (this.high(0.9) + 16 + FALL * z) * METRE, z * METRE] });
    way.ramp({ length: long * 0.62 * METRE, wide: 541, slope: FALL + 0.018 });
    way.leap(1.6);
    this.way = way.solid();
    this.barbs = [];
    this.mould();
    this.crowned = true;
  }
  /** Source units at rest to metres over the spine, which is how all of it is drawn. */
  rest(p) { return [p[0] / METRE, p[1] / METRE - (FALL * p[2]) / METRE, p[2] / METRE]; }

  /** By the 8 metres along it: where the way is, how high its ramps' feet are, how much the flesh follows them there, and how slantwise it goes. */
  mould() {
    this.path = null;
    const n = Math.ceil(this.long / 8) + 2, at = Array.from({ length: n }, () => null), out = new Set(this.fins.flatMap(({ rim }) => Array.from({ length: rim.last - rim.first + 1 }, (_, i) => rim.first + i)));
    this.way.line.forEach((l, i) => { const [x, y, z] = this.rest(l.p), k = Math.round(z / 8); if (k >= 0 && k < n) at[k] = { x, y: l.air ? Math.min(y - FOOT - 9, this.plain(clamp(x, -this.wide(z / this.long), this.wide(z / this.long)), z)) : y - FOOT - 3, w: Number(!(out.has(i) && !this.crowned && this.way.ramps.length > 1)), c: Math.cos(l.yaw) }; });
    const first = at.find(Boolean), last = at.findLast(Boolean);
    for (let i = 0; i < n; i++) at[i] ??= i < n / 2 ? { ...first, w: 0 } : { ...last, w: 0 };
    // Between two that are known there is one between them.
    this.path = at.map((_, i) => { const near = at.slice(Math.max(0, i - 2), i + 3), sum = (k) => near.reduce((s, p) => s + p[k], 0) / near.length; return { x: sum('x'), y: Math.min(sum('y'), at[i].y + 2), w: sum('w'), c: sum('c') }; });
  }

  /** The barbs, spread down the way: one on every fin, the others high on a crest, or low by a foot, where the easy line does not go. */
  plant(count, roll) {
    const { ramps } = this.way, fins = this.fins.map((f) => ramps.indexOf(f.rim)), rest = count - fins.length;
    const where = [...fins, ...Array.from({ length: rest }, (_, i) => { let k = i ? Math.round(mix(0, ramps.length - 2, i / (rest - 1))) : 0; while (fins.includes(k)) k--; return k; })].sort((a, b) => a - b);
    return where.map((k, i) => {
      const r = ramps[k], t = i ? 0.6 + 0.15 * roll() : 0.4, d = i === 0 ? 0.36 : fins.includes(k) ? 0.12 : i % 2 ? 0.86 : 0.02, p = this.way.on(r, t, d);
      return { p, at: this.rest(p), side: r.side, state: 'in', t: 0, near: 1e9 };
    });
  }

  // ---- Its motion.

  /** On by `dt`: freer is wider and slower in its bends, and never sudden. */
  swim(dt) {
    const e = this.ease;
    this.phase[0] += dt * (0.34 + 0.1 * e);
    this.phase[1] += dt * 0.11;
    this.phase[2] += dt * (0.42 + 0.12 * e);
    this.shudder = Math.max(0, this.shudder - dt * 0.7);
    this.swell = 0.07 + 0.09 * e;
    this.turn = 0.10 + 0.14 * e;
    this.bank = 0.09 + 0.16 * e;
  }
  yaw(s) { return this.turn * Math.sin((s - this.long / 2) * 0.0013 - this.phase[1]) + this.shudder * 0.012 * Math.sin(s * 0.02 + this.phase[2] * 60); }
  /** The spine's three directions at `s`, a row each: across, up, along. */
  frame(s, out) {
    const m = s - this.long / 2, a = this.yaw(s);
    const b = this.whole.pitch + this.swell * Math.sin(m * 0.0066 - this.phase[0]) * (0.75 + 0.25 * Math.cos(m * 0.001));
    const c = this.whole.roll + this.bank * Math.sin(this.phase[1] * 2.3 + m * 0.0012);
    const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sc = Math.sin(c), cc = Math.cos(c);
    const y0 = -sb * sa, y1 = cb, y2 = -sb * ca;
    out[0] = ca * cc + y0 * sc; out[1] = y1 * sc; out[2] = -sa * cc + y2 * sc;
    out[3] = y0 * cc - ca * sc; out[4] = y1 * cc; out[5] = y2 * cc + sa * sc;
    out[6] = sa * cb; out[7] = sb; out[8] = ca * cb;
    return out;
  }
  /** The bent spine as the card gets it: places, then across, then up. */
  bend() {
    const { nodes, a } = this, step = this.long / (NODES - 1), mid = NODES >> 1;
    const lay = (i) => { this.frame(i * step, a); nodes.set([a[0], a[1], a[2], 0], (NODES + i) * 4); nodes.set([a[3], a[4], a[5], 0], (2 * NODES + i) * 4); };
    const go = (from, to, way) => { this.frame(((from + to) / 2) * step, a); for (let k = 0; k < 3; k++) nodes[to * 4 + k] = nodes[from * 4 + k] + (a[6 + k] + a[3 + k] * FALL) * step * way; };
    nodes.set([0, this.whole.up, 0, 0], mid * 4);
    for (let i = mid; i < NODES - 1; i++) go(i, i + 1, 1);
    for (let i = mid; i > 0; i--) go(i, i - 1, -1);
    for (let i = 0; i < NODES; i++) lay(i);
  }
  /** A place at rest to where it is now, as the vertex shader does it; `axes` is given the three directions there. */
  place(p, axes, out = [0, 0, 0]) {
    const { nodes } = this, f = clamp((p[2] / this.long) * (NODES - 1), 0, NODES - 1.001), i = Math.floor(f), t = f - i, over = p[2] - clamp(p[2], 0, this.long), j = i * 4;
    const g = (row, k) => { const q = (row * NODES) * 4 + j + k; return nodes[q] + (nodes[q + 4] - nodes[q]) * t; };
    const x = [g(1, 0), g(1, 1), g(1, 2)], y = [g(2, 0), g(2, 1), g(2, 2)];
    const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    if (axes) axes.push(x, y, z);
    for (let k = 0; k < 3; k++) out[k] = g(0, k) + x[k] * p[0] + y[k] * p[1] + z[k] * over;
    return out;
  }

  // ---- Its flesh: 12 numbers a corner: place, normal, kind, u, v, light, beat, which fin.

  mesh() {
    const v = [], ix = [];
    const SKIN = 0, STONE = 1, GLASS = 2, EYE = 3, RAMP = 4;
    /** A sheet over (0..1)², its normals from its neighbours. `skin(i, j)` gives the last six numbers. */
    const sheet = (nu, nv, f, skin, turn = 1) => {
      const first = v.length / 12, P = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(f(i / nu, j / nv));
      const at = (i, j) => P[clamp(i, 0, nu) * (nv + 1) + clamp(j, 0, nv)];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const a = at(i + 1, j), b = at(i - 1, j), c = at(i, j + 1), d = at(i, j - 1), p = at(i, j);
        const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
        let n = [(uy * vz - uz * vy) * turn, (uz * vx - ux * vz) * turn, (ux * vy - uy * vx) * turn];
        const l = Math.hypot(...n) || 1;
        v.push(...p, n[0] / l, n[1] / l, n[2] / l, ...skin(i / nu, j / nv, p));
        if (i < nu && j < nv) { const k = first + i * (nv + 1) + j; ix.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2); }
      }
    };
    /** A cone of stone with smaller ones round it, and smaller ones round those. */
    const spire = (x, y, z, r, h, deep, lean = 0) => {
      const first = v.length / 12, sides = deep > 1 ? 8 : 5;
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * TAU, c = Math.cos(a), s = Math.sin(a);
        for (const [k, w] of [[-0.4, 1], [0.42, 0.62], [0.46, 0.8], [1, 0.02]]) v.push(x + c * r * w + lean * k * h * 0.2, y + h * k, z + s * r * w - h * k * 0.22, c * 0.97, 0.24, s * 0.97, STONE, a * r, h * k, k, 0, 0);
      }
      for (let i = 0; i < sides; i++) for (let k = 0; k < 3; k++) { const q = first + i * 4 + k; ix.push(q, q + 4, q + 1, q + 1, q + 4, q + 5); }
      if (deep > 0) for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.125) * TAU; spire(x + Math.cos(a) * r * 1.15, y, z + Math.sin(a) * r * 1.15 - 0.03 * h, r * 0.42, h * 0.52, deep - 1, lean); }
    };
    /** A pointed arch over (x0, x1) at z, a bar bent to two arcs, and within it two smaller, and a ring where they meet. */
    const bar = (points, r, z, thick) => {
      const first = v.length / 12;
      points.forEach((p, i) => {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
        for (const [n, t] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) v.push(p[0] + nx * r * n, p[1] + ny * r * n, z + thick * t, nx * n * 0.8, ny * n * 0.8, t * 0.6, STONE, i * r, n * r, 0.5, 0, 0);
        if (!i || i === points.length - 1) { const q = first + i * 4; ix.push(q, q + 1, q + 2, q, q + 2, q + 3); }
        if (i) for (let k = 0; k < 4; k++) { const q = first + i * 4, m = (k + 1) % 4; ix.push(q + k - 4, q + k, q + m - 4, q + m - 4, q + k, q + m); }
      });
    };
    const arch = (x0, x1, y, z, tall, r, deep) => {
      const w = x1 - x0, side = (way) => Array.from({ length: 15 }, (_, i) => { const t = i / 14, k = 1 - (1 - t) ** 1.9; return [way < 0 ? x0 + (w / 2) * k * t ** 0.6 : x1 - (w / 2) * k * t ** 0.6, y + tall * Math.sin(t * 1.5708) ** 0.9]; });
      bar(side(-1), r, z, r * 1.6); bar(side(1), r, z, r * 1.6);
      if (!deep) return;
      // The lacework hangs in the upper part, so that the way through stays open.
      const ring = tall * 0.13, cy = y + tall * 0.80, cx = (x0 + x1) / 2;
      bar(Array.from({ length: 17 }, (_, i) => [cx + Math.cos((i / 16) * TAU) * ring, cy + Math.sin((i / 16) * TAU) * ring]), r * 0.4, z, r * 0.6);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; bar([[cx, cy], [cx + Math.cos(a) * ring, cy + Math.sin(a) * ring]], r * 0.22, z, r * 0.3); }
      arch(cx - w * 0.29, cx - w * 0.02, y + tall * 0.56, z, tall * 0.22, r * 0.4, 0);
      arch(cx + w * 0.02, cx + w * 0.29, y + tall * 0.56, z, tall * 0.22, r * 0.4, 0);
    };

    const { long } = this;
    // Closer rows where the head and tail close.
    const along = (u) => u < 0.1 ? u * 0.5 : u > 0.9 ? 0.93 + 0.07 * Math.sin((u - 0.9) * 5 * Math.PI) : 0.05 + (u - 0.1) * 1.1;
    // How far from the spine a place is along the skin, so that its lace is not stretched on a flank.
    let reach = 0, was = null;
    const girth = (j, p) => { const now = [Math.abs(p[0]), p[1]]; reach = j === 0 || !was ? 0 : reach + Math.hypot(now[0] - was[0], now[1] - was[1]); was = now; return reach; };
    const half = (z) => { let l = 0, x0 = 0, y0 = this.back(0, z); for (let k = 1; k <= 24; k++) { const x = (k / 24) * this.wide(z / long) * 0.99999, y = this.back(x, z); l += Math.hypot(x - x0, y - y0); x0 = x; y0 = y; } return l; };
    let edge = 0;
    sheet(960, 160, (i, j) => { const z = along(i) * long, x = Math.sin((j - 0.5) * Math.PI) * this.wide(along(i)) * 0.99999; return [x, this.back(x, z), z]; }, (i, j, p) => { if (j === 0) edge = half(p[2]); return [SKIN, p[2], Math.abs(edge - girth(j, p)), 1, 0, 0]; });
    sheet(420, 72, (i, j) => {
      const u = along(i), z = u * long, q = Math.sin((j - 0.5) * Math.PI), top = this.back(Math.sign(q || 1) * this.wide(u) * 0.99999, z);
      return [q * this.wide(u), top - (top + this.deep(u)) * Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 2.6)), z];
    }, (i, j, p) => [SKIN, p[2], Math.abs(p[0]) - p[1], -1, 0, 0], -1);
    this.flukes.forEach((f) => {
      for (const face of [1, -1]) sheet(80, 36, (i, j) => {
        const a = i * 0.9999, b = -Math.cos(j * Math.PI), y = this.flukeHigh(f, a, b);
        return [f.side * (f.x0 + a * f.span), face > 0 ? y : y - 1 - f.half * 0.16 * (1 - a) * (1 - b * b), f.z - f.sweep * a ** 1.6 + b * this.chord(f, a)];
      }, (i, j) => [SKIN, i * f.span, -Math.cos(j * Math.PI) * this.chord(f, i), face > 0 ? 2 : -1, i * i * f.span * f.beat, f.phase], face * f.side);
    });
    // A fin is a fan of flesh that opens out from the flank and turns up at its
    // rim, and its rim is a ramp. Its twin across is of the same shape and all skin.
    for (const { s, rim } of this.fins) for (const twin of [1, -1]) {
      const rings = rim.rings.map((r) => { const q = r.map((p) => this.rest(p)); return s > 0 ? q : q.reverse(); }), n = rings.length - 1, half = 62 * this.size, zm = (rings[0][0][2] + rings[n][0][2]) / 2, thick = 44 * this.size;
      const ring = (i, k) => { const f = clamp(i, 0, 1) * n, a = Math.min(n - 1, Math.floor(f)), t = f - a; return [0, 1, 2].map((m) => mix(rings[a][k][m], rings[a + 1][k][m], t)); };
      const root = (i) => { const z = zm + half * (1 - 2 * i), u = z / long; return [s * this.wide(u) * 0.86, this.plain(this.wide(u) * 0.86, z) * 0.55, z]; };
      const bow = (i) => Math.sqrt(Math.max(0, 1 - (2 * i - 1) ** 2));
      const over = (i, j) => { const a = root(i), b = ring(i, 0); return [mix(a[0], b[0], j), mix(a[1], b[1], j ** 2.4) + 5 * this.size * Math.sin(i * TAU * 3.5) ** 2 * j * (1 - j) * 4 * bow(i), mix(a[2], b[2], j ** 1.35)]; };
      const beneath = (i, j) => { const a = root(i), b = ring(i, 2); return [mix(a[0], b[0], j), mix(a[1] - thick * bow(i), b[1] - 0.5, j ** 1.7), mix(a[2], b[2], j ** 1.35)]; };
      const edge = (i) => 58 * this.size * bow(i) ** 0.8 * (0.72 + 0.28 * Math.abs(Math.cos(i * Math.PI * 5)));
      const wing = (i, j) => { const b = ring(i, 2), e = edge(i) * j; return [b[0] + s * e, b[1] - 0.42 * e * (1 + 0.4 * j), b[2] - e * 0.75]; };
      const over2 = (f) => (i, j) => { const p = f(i, j); p[0] *= twin; return p; }, lace = (i, j, p) => [SKIN, p[2], p[0], 3, 0, 0], side = (i, j, p) => [SKIN, p[0], p[1], 3, 0, 0];
      sheet(90, 34, over2(over), lace); sheet(90, 20, over2(beneath), lace); sheet(90, 10, over2(wing), lace);
      for (const i of [0, 1]) sheet(26, 1, over2((j, k) => (k ? beneath(i, j) : over(i, j))), side);
      if (twin < 0) for (const k of [0, 1]) sheet(90, 3, over2((i, j) => { const a = ring(i, k), b = ring(i, k + 1); return a.map((c, m) => mix(c, b[m], j)); }), lace);
      for (const i of [0, n]) { const first = v.length / 12; for (const p of rings[i]) v.push(p[0] * twin, p[1], p[2], 0, 0.1, 1, SKIN, p[0], p[1], 3, 0, 0); ix.push(first, first + 1, first + 2); }
      // Rays of stone out of its underside, smaller toward its ends.
      for (let k = 1; k < 11; k++) { const i = k / 11, p = wing(i, 0.98), h = 26 * this.size * bow(i) * (k % 3 ? 0.65 : 1); spire(p[0] * twin, p[1] - 1, p[2], h * 0.1, h, k % 3 ? 0 : 1, s * twin * 1.6); }
    }
    // An eye on either side of the head, low, where the pale of the belly begins.
    for (const side of [-1, 1]) {
      const u = 0.85, z = u * long, q = 0.975, r = 15 * this.size, top = this.back(this.wide(u) * 0.999, z), y = top - (top + this.deep(u)) * Math.sqrt(1 - q ** 2.6), x = side * this.wide(u) * q;
      sheet(12, 28, (i, j) => { const a = j * TAU, b = i * 1.45, c = Math.sin(b) * r; return [x + side * (Math.cos(b) * r * 0.55 - r * 0.12), y + Math.sin(a) * c * 0.8, z + Math.cos(a) * c * 1.25]; }, (i, j) => [EYE, i, j * TAU, 1, 0, 0], side);
    }
    // The sails: two sheets of glass, and the nave runs between them.
    const near = (x, z, room) => { const p = this.path[clamp(Math.round(z / 8), 0, this.path.length - 1)]; return Math.abs(x - p.x) < room; };
    for (const s of this.sails) for (const side of [-1, 1]) if (![-0.5, -0.25, 0, 0.25, 0.5].some((k) => near(side * (this.wide(s.z / long) * CREST + 20), s.z + k * s.chord * 1.6, 52))) sheet(40, 24, (i, j) => {
      const z = s.z + (i - 0.5) * s.chord, w = this.wide(z / long) * CREST, rise = Math.sin(Math.min(1, i * 1.35) * Math.PI * 0.5) ** 0.8 * Math.sqrt(1.001 - i ** 5);
      return [side * (w + 14 * j + 26 * j * j), this.back(w, z) - 5 + j * s.high * rise * (1.1 - 0.1 * i), z - j * s.high * 0.75];
    }, (i, j) => [GLASS, i * s.chord, j * s.high, j, 0, 0]);
    // Arches over the nave, in a rhythm that repeats itself smaller, high enough for who flies.
    for (let k = 0; k < 17; k++) {
      const u = 0.23 + k * 0.04, z = u * long + 40, w = this.wide(u) * CREST, y = Math.min(this.back(w, z), this.back(-w, z)) - 6, over = this.path[Math.round(z / 8)];
      // None where the way goes through its feet.
      if (Math.abs(Math.abs(over.x) - w) < 48 || (this.crowned && k % 2)) continue;
      const tall = Math.max(w * (k % 4 === 0 ? 2.1 : k % 2 === 0 ? 1.6 : 1.3), Math.abs(over.x) < w ? (over.y + FOOT - y) * 1.5 + 70 : 0);
      arch(-w, w, y, z, tall, 1.5 + w * 0.022, 1);
      if (k % 2 === 0) spire(0, y + tall, z, 2.4, tall * 0.3, 1);
    }
    // Pinnacles along crest and lip.
    for (let k = 0; k < 64; k++) {
      const u = 0.12 + (k / 64) * 0.8, z = u * long, big = k % 8 === 0 ? 2.1 : k % 4 === 0 ? 1.45 : k % 2 === 0 ? 1 : 0.7, w = this.wide(u), h = 15 * big * (0.35 + w / 230), over = this.path[Math.round(z / 8)];
      for (const side of [-1, 1]) for (const [q, lean] of [[CREST + 0.05, 0.9], [0.985, 1.8]]) if ((q > 0.5 || k % 2 === 0) && Math.abs(side * w * q - over.x) > 34) spire(side * w * q, this.back(w * q * side, z) - 2, z, h * 0.11, h, big > 1.4 ? 2 : 1, side * lean);
    }

    // The ramps, which grow out of it: every face, and from its feet a hollow sweep of skin down into the back.
    const rims = this.fins.map((f) => f.rim);
    for (const { at, uv, wide, kind } of [...this.way.faces, ...(this.crowned ? this.fins.flatMap((f) => f.faces) : [])]) {
      const p = at.map((c) => this.rest(c)), n = cross(sub(at[1], at[0]), sub(at[2], at[0])), l = Math.hypot(...n) * Math.sign(n[1]);
      for (let c = 0; c < 3; c++) { ix.push(v.length / 12); v.push(...p[c], n[0] / l, n[1] / l, n[2] / l, RAMP, (uv[c * 2] * wide) / METRE, uv[c * 2 + 1] / METRE, (wide / METRE) * (kind ? 1 : -1), 0, 0); }
    }
    for (const r of this.way.ramps) {
      if (rims.includes(r)) continue;
      const { rings } = r, n = rings.length - 1, cos = (i) => Math.cos(this.way.line[r.first + i].yaw), ground = (x, z) => Math.max(this.back(clamp(x, -this.wide(z / long) * 0.999, this.wide(z / long) * 0.999), clamp(z, 0, long)), -30);
      const root = (i, end, j) => {
        const g = rings[i], a = this.rest(g[end ? g.length - 1 : 0]), b = this.rest(g[end ? 0 : g.length - 1]), out = Math.sign(a[0] - b[0]), x1 = a[0] + (out * 15) / cos(i), y1 = Math.min(a[1] - 1, ground(x1, a[2]) - 1.2), x = mix(a[0], x1, j);
        return [x, mix(a[1], y1, 1 - (1 - j) ** 2.6), a[2]];
      };
      for (const end of [0, 1]) sheet(n, 7, (i, j) => root(Math.round(i * n), end, j), (i, j, p) => [SKIN, p[2], p[0], 3, 0, 0]);
      // Its two ends are drawn out into prows.
      for (const i of [0, n]) {
        const way = i ? -1 : 1, prow = (p, j) => { const z = p[2] + way * 24 * j; return [p[0], mix(p[1], Math.min(p[1], ground(p[0], z) - 1.5), 1 - (1 - j) ** 2.4), z]; }, line = [6, 4, 2].map((k) => root(i, 0, k / 7)).concat(rings[i].map((p) => this.rest(p)), [2, 4, 6].map((k) => root(i, 1, k / 7)));
        sheet(line.length - 1, 6, (a, j) => prow(line[Math.round(a * (line.length - 1))], j), (a, j, p) => [SKIN, p[2], p[0], 3, 0, 0]);
      }
    }
    return { vertices: new Float32Array(v), indices: new Uint32Array(ix) };
  }
}
