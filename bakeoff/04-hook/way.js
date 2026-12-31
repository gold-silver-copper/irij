// The way from the top of one tower to the top of the next. Ramps lie under the
// arc of one who leaves the last at a fair speed. From some one is slung up by a
// great lantern; and in every stretch a wall winds up the flank of a great spire,
// with a current in it that carries whoever surfs it.

import { hash, smooth } from './noise.js';
import { Ramp, RISE } from './ramps.js';

const G = 800 * 0.0254, STEP = 2;
/** What a landing costs over what its angle says, what leaning on a face costs a metre (m²/s²), and the most a gap is laid for (m/s). */
const COST = 1.8, LEAN = 2.2, TOP = 54;
/** How fast one leaves a ramp (m/s): one who was slung up to it, an ordinary one, and the current of a wall. */
const SLUNG = 36, WANT = 42;
export const CURRENT = 54;
/** The way round a great spire: how far out one rides, and how far in from there the wall's ridge is. */
const ROUND = 172, OUT = 15;
const PLAN = [['up', 'wind', 'ridge', 'up', 'wind'], ['cornice', 'up', 'wind', 'fork', 'ridge', 'up', 'wind'], ['fork', 'cornice', 'up', 'wind', 'ridge', 'up', 'wind'], ['ridge', 'up', 'up', 'wind', 'fork', 'cornice', 'up', 'wind']];
const mix = (a, b, t) => a + (b - a) * t;

export class Stage {
  /** Tower `k`, from where the way last ended: { p, v, up, heading, slings }. The first begins at a ledge. */
  constructor(k, { p, v, up, heading, slings }) {
    Object.assign(this, { k, from: p, heading, slings, rows: [], holds: [], lamps: [], greats: [], points: [[p[0], p[2], heading]] });
    this.end = { s: 0, y: p[1], v, up };
    if (k) this.add('ridge', 22); else this.start();
    for (const kind of PLAN[Math.min(k, PLAN.length - 1)]) kind === 'up' ? this.sling() : kind === 'wind' ? this.wind() : this.add(kind);
    this.bend(this.end.s + 80);
    // Over the top one flies: through the ring that stands on it.
    const e = this.end, far = e.v * 0.34; this.long = e.s; this.gate = { p: this.at(e.s + far, 0, e.y + e.up * far - 0.5 * G * 0.34 ** 2 + 1), s: e.s + far, a: this.turn(e.s + far) };
    for (const r of this.rows) r.ramps.forEach((q) => { q.stage = this; q.row = r; });
  }
  /** Where the next stage takes over. */
  get last() { const e = this.end; return { p: this.at(e.s, 0, e.y), v: e.v, up: e.up, heading: this.turn(e.s), slings: this.slings }; }
  turn(s) { return this.points[Math.min(this.points.length - 1, Math.max(0, Math.round(s / STEP)))][2]; }
  /** The way goes on to `s`, straight, or turning by `curve(share)` radians a metre. */
  bend(s, curve = () => 0) {
    const from = (this.points.length - 1) * STEP;
    for (let q = from; q < s; q += STEP) { const [x, z, a] = this.points[this.points.length - 1], b = a + curve((q - from) / (s - from)) * STEP, m = (a + b) / 2; this.points.push([x + Math.sin(m) * STEP, z - Math.cos(m) * STEP, b]); }
  }
  /** A gentle turn over a ramp, back toward where the whole city runs. */
  veer(from, long, n) { this.bend(from); const to = Math.max(-0.55, Math.min(0.55, -this.turn(from) * 0.75 + (hash(this.k * 97 + n, 21) - 0.5) * 0.5)); this.bend(from + long, (t) => (to / long) * (Math.PI / 2) * Math.sin(Math.PI * t)); }

  /** A place `off` to the right of the way, `s` metres on. */
  at(s, off, y) { const i = Math.min(this.points.length - 2, Math.max(0, Math.floor(s / STEP))), p = this.points[i], q = this.points[i + 1], f = s / STEP - i, a = p[2] + (q[2] - p[2]) * Math.min(1, Math.max(0, f)); return [p[0] + (q[0] - p[0]) * f + Math.cos(a) * off, y, p[1] + (q[1] - p[1]) * f + Math.sin(a) * off]; }

  lay(kind, tall, end, start, v, lip) {
    const k = this.rows.length, ramps = tall.map(({ from, long, path, off, wide, beside, ...rest }) => new Ramp({ ...rest, beside, kind, long, wide, from, line: (t) => this.at(from + t, off(t), start + path(t) + RISE * beside) }));
    const row = { k, kind, ramps, from: ramps[0].from, to: end, y0: start, y1: start + tall[0].path(tall[0].long), v };
    this.rows.push(row); this.end = { s: end, y: row.y1, v, up: lip };
    return row;
  }
  /** The great roof under the top one starts from: steep at first, so that one is fast at once. */
  start() {
    const long = 236, steep = 0.25, from = 0, drop = (t) => { const a = Math.min(18, Math.max(0, t)), b = Math.max(0, t - 95), c = Math.min(125, b); return -9 * (1 - Math.exp(-Math.max(0, t) / 13)) - steep * ((a * a) / 36 + Math.max(0, t - 18)) + ((steep - 0.02) * c * c) / 250 + (steep - 0.02) * (b - c); };
    this.bend(long);
    this.lay('ridge', [{ from, long, path: drop, off: () => 0, wide: 22, beside: 4 }], from + long, this.end.y - 6, 42, 0.02);
  }

  /** Down at first as one falls, then what is to be lost, then level or a little up at the lip. */
  profile(long, into, gives, lip, waves = 0, head = 30) {
    const tail = 34, base = (-gives - into * head * 0.5 - lip * tail * 0.5) / (long - (head + tail) * 0.5);
    return (t) => { const c = Math.min(long, Math.max(0, t)), a = Math.min(head, c), b = Math.max(0, c - (long - tail)); return into * a - (into - base) * (a * a) / (2 * head) + base * Math.max(0, c - head) + (lip - base) * (b * b) / (2 * tail) + (t - c) * (t < 0 ? into : lip) - waves * Math.sin(Math.PI * smooth(0.15, 0.85, c / long)) ** 2; };
  }

  add(kind, wide = 0) {
    const n = this.rows.length, h = (i) => hash(this.k * 97 + n, i), { s, y, v, up } = this.end;
    const air = 0.48 + 0.18 * h(2), gap = v * air, clear = 6, sink = (t) => up - (G * t) / v, into = Math.max(-0.34, sink(air + 0.3) * 0.72), from = s + gap, long = (kind === 'fork' ? 170 : 120) + 60 * h(3), start = y + up * gap - 0.5 * G * air * air - clear;
    this.veer(from, long, n);
    let t = air; for (let over = clear; over > 0 && t < 3; t += 0.01) over = clear + up * v * (t - air) - 0.5 * G * (t * t - air * air) - into * v * (t - air);
    const hit = 0.6 * (into - sink(t)) * v, then = v * v + 2 * G * -(up * v * t - 0.5 * G * t * t) - hit * hit * COST - LEAN * long, gives = Math.max(-6, Math.min(26, (WANT * WANT - then) / (2 * G))) - into * v * (t - air), lip = 0.03 + 0.05 * h(4);
    const path = this.profile(long, into, gives, lip, kind === 'ridge' && h(5) < 0.5 && n > 2 ? 4 : 0), tall = [];
    if (kind === 'fork') {
      const side = h(6) < 0.5 ? -1 : 1, bump = (q) => Math.sin(Math.PI * Math.min(1, Math.max(0, q / long))) ** 2, off = (d) => (q) => d * (8.5 + 9 * bump(q));
      tall.push({ from, long, path, off: off(-side), wide: 19, beside: 4.5 }, { from, long, path: (q) => path(q) - 12 * bump(q), off: off(side), wide: 11.5, beside: 4.5, fast: true });
    } else if (kind === 'cornice') { const side = h(6) < 0.5 ? -1 : 1; tall.push({ from, long, path, off: () => -side * 9, wide: 24, beside: 9, sides: [side] }); }
    else tall.push({ from, long, path, off: () => 0, wide: wide || 16 + 3 * h(8), beside: 4 });
    // A lantern on the arc itself, and on the narrow line of a fork three more.
    this.lamps.push(this.at(s + gap * 0.75, 0, y + up * gap * 0.75 - 0.5 * G * (air * 0.75) ** 2 + 1.2));
    const row = this.lay(kind, tall, from + long, start, Math.min(TOP, Math.sqrt(Math.max(1700, then + 2 * G * (-path(long) + into * v * (t - air))))), lip);
    for (const q of row.ramps) if (q.fast) for (const f of [0.3, 0.5, 0.7]) { const p = q.line(q.long * f); this.lamps.push([p[0], p[1] + 2.2, p[2]]); }
    if (kind === 'cornice') { const q = row.ramps[0], r = q.rings[q.count >> 1]; this.lamps.push([r.p[0] + r.right[0] * q.sides[0] * 1.5, r.p[1] + 1.6, r.p[2] + r.right[2] * q.sides[0] * 1.5]); }
  }

  /**
   * A great lantern ahead, and beyond it the ramp one is swung up to. The first hangs low in the line of
   * flight and leaves most of a second to let go in; each one after is higher and wants it better timed.
   */
  sling() {
    const n = this.rows.length, h = (i) => hash(this.k * 97 + n, i), { s, y } = this.end, hard = Math.min(1, this.slings++ / 9);
    const ahead = mix(95, 86, hard), high = ahead * Math.tan(mix(0.41, 0.60, hard)), from = s + ahead + mix(14, -2, hard), long = 200 + 24 * h(5), lip = 0.04 + 0.04 * h(6), size = mix(4.2, 2.8, hard);
    this.bend(s + ahead); this.veer(from, long, n);
    this.holds.push({ p: this.at(s + ahead, 0, y + high), s: s + ahead, size, near: mix(0.60, 0.36, hard) });
    this.lay('up', [{ from, long, path: this.profile(long, -0.33, 13, lip, 0, 50), off: () => 0, wide: mix(30, 25, hard), beside: 4, lifts: true }], from + long, y + mix(12, 28, hard), SLUNG, lip);
    this.lamps.push(this.at(from + 18, 0, y + mix(12, 28, hard) + 12));
  }

  /** A wall on the flank of a great spire, round it and up. */
  wind() {
    const n = this.rows.length, h = (i) => hash(this.k * 97 + n, i), { s, y, v, up } = this.end, air = 0.5, gap = v * air, from = s + gap, long = 250 + 50 * h(3), lip = 0.12, climb = 52 + 12 * h(4);
    this.bend(from);
    // Round toward the side that brings the way back to its heading.
    const a = this.turn(from), hand = Math.abs(a) < 0.08 ? (h(6) < 0.5 ? -1 : 1) : -Math.sign(a), start = y + up * gap - 0.5 * G * air * air - 6, into = -0.26;
    this.bend(from + long + 12, () => hand / ROUND);
    const c = this.at(from, hand * ROUND, 0), high = start + RISE * OUT;
    this.greats.push({ x: c[0], z: c[2], r: ROUND - OUT - 0.35, y0: start - 60, y1: high + climb + 16, hand, a });
    const path = this.profile(long, into, -climb, lip, 0, 56), row = this.lay('wind', [{ from, long, path, off: () => hand * OUT, wide: 40, beside: OUT, sides: [-hand], lifts: true }], from + long, start, CURRENT - 9, lip);
    // Along the ridge, where it is hardest to be, a row of lamps.
    const q = row.ramps[0]; for (const f of [0.35, 0.5, 0.65, 0.8]) { const p = q.rings[Math.round(q.count * f)]; this.lamps.push([p.p[0] - p.right[0] * hand * 6, p.p[1] - 5, p.p[2] - p.right[2] * hand * 6]); }
    this.lamps.push(this.at(s + gap * 0.75, 0, y + up * gap * 0.75 - 0.5 * G * (air * 0.75) ** 2 + 1.2));
  }

  /** How near the way comes to a place, seen from above, and how low its ramps hang there. */
  near(x, z) {
    let d = 1e9, at = 0; const n = Math.min(this.points.length - 1, Math.ceil((this.long + 60) / STEP));
    for (let i = 0; i <= n; i += 5) { const p = this.points[i], q = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (q < d) { d = q; at = i; } }
    const s = at * STEP; let low = 1e9, high = -1e9; for (const r of this.rows) if (r.to > s - 60 && r.from < s + 60) { low = Math.min(low, r.y0, r.y1); high = Math.max(high, r.y0, r.y1); }
    if (low > 1e8) low = high = this.end.y;
    return { d: Math.sqrt(d), s, low, high };
  }
}

export class Way {
  constructor() { this.stages = [new Stage(0, { p: [0, 0, 0], v: 0, up: 0, heading: 0, slings: 0 })]; }
  stage(k) { while (this.stages.length <= k) { const was = this.stages[this.stages.length - 1]; this.stages.push(new Stage(was.k + 1, was.last)); } return this.stages[k]; }
}
