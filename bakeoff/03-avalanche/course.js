// The way down: rows of ramps, each laid where one who leaves the last at a fair
// speed comes down on the upper half of a face. `s` is the way on (minus z), in
// metres. What a fair speed is follows from the fall and from what landings cost.

import { hash, smooth } from './noise.js';
import { Ramp, RISE } from './ramps.js';

/** Source's gravity, in metres. */
export const G = 800 * 0.0254;
export const RIDGE = 'ridge', FORK = 'fork', CORNICE = 'cornice', FALL = 'fall';
const OPENING = [RIDGE, RIDGE, FALL, FORK, RIDGE, CORNICE, FALL, FORK];
/** How far beside the ridge one is thought to ride. */
const BESIDE = 4;
/** Gaps are never laid for one faster than this (m/s). */
const TOP = 54;
/** What a landing costs, over what the angle alone would say, and what leaning on a face does, a metre (m²/s²). */
const COST = 1.8, LEAN = 2.2;

/** The middle of the valley: bends of more than 200 m. */
export const middle = (s) => { const k = smooth(150, 700, s); return k * (46 * Math.sin(s / 118) + 30 * Math.sin(s / 71 + 1.3) * 0.5 + 60 * Math.sin(s / 260 + 0.6)); };

export class Course {
  constructor() { this.rows = []; this.end = { s: 26, y: 0, v: 0, up: 0 }; this.add(); }

  /** Rows as far as `s`. */
  to(s) { while (this.end.s < s) this.add(); }

  add() {
    const k = this.rows.length, h = (n) => hash(k, n), { s, y, v, up } = this.end, late = Math.min(1, s / 6000);
    const kind = k < OPENING.length ? OPENING[k] : (() => { const x = h(1), was = this.rows[k - 1].kind; if (was !== FORK && x < 0.3) return FORK; return x < 0.52 ? CORNICE : x < 0.70 ? FALL : RIDGE; })();
    if (k === 0) {
      // The first: a great roof right under the start.
      const long = 236, steep = 0.40, drop = (t) => { const a = Math.min(18, Math.max(0, t)), b = Math.max(0, t - 95), c = Math.min(125, b); return -steep * ((a * a) / 36 + Math.max(0, t - 18)) + ((steep - 0.02) * c * c) / 250 + (steep - 0.02) * (b - c); };
      return this.lay(kind, [{ from: 0, long, path: drop, off: () => 0, wide: 22, beside: BESIDE }], long, 0, 46);
    }
    // Through the air: down by gravity from the last ridge's end. The next begins
    // well under that, so that who comes a little slower still comes in over it.
    const air = 0.48 + 0.18 * h(2) + 0.12 * late, gap = v * air, clear = 6 + 0.8 * late, sink = (t) => up - (G * t) / v, into = Math.max(-0.34, sink(air + 0.3) * 0.72);
    const from = s + gap, long = (kind === FALL ? 104 : kind === FORK ? 176 : 118) + 70 * h(3), start = y + up * gap - 0.5 * G * air * air - clear;
    let t = air; for (let over = clear; over > 0 && t < 3; t += 0.01) over = clear + (up * v * (t - air) - 0.5 * G * (t * t - air * air)) - into * v * (t - air);
    // Landing costs what goes straight into the face; the ramp gives back what is fair, or takes what is too much.
    const hit = 0.6 * (into - sink(t)) * v, fell = -(up * v * t - 0.5 * G * t * t), then = v * v + 2 * G * fell - hit * hit * COST - LEAN * long, want = 47 + 7 * late + (kind === FALL ? 6 : 2.5 * Math.sin(k * 1.7));
    const down = Math.max(kind === FALL ? 14 : -6, Math.min(kind === FALL ? 44 : 26, (want * want - then) / (2 * G))), gives = down - into * v * (t - air);
    // Down at first as one falls, then what is left, then level or a little up at the lip.
    const lip = kind === FALL ? -0.06 : 0.02 + 0.07 * h(4), head = 30, tail = 34, base = (-gives - into * head * 0.5 - lip * tail * 0.5) / (long - (head + tail) * 0.5);
    const waves = kind === RIDGE && h(5) < 0.55 && k > 3 ? 5 : 0;
    const path = (t) => {
      const c = Math.min(long, Math.max(0, t)), a = Math.min(head, c), b = Math.max(0, c - (long - tail));
      const y0 = into * a - (into - base) * (a * a) / (2 * head) + base * Math.max(0, c - head) + (lip - base) * (b * b) / (2 * tail);
      return y0 + (t - c) * (t < 0 ? into : lip) - waves * Math.sin(Math.PI * smooth(0.15, 0.85, c / long)) ** 2;
    };
    const tall = [];
    if (kind === FORK) {
      // Wide and calm on one hand; on the other a narrow one that dives, and is faster for it.
      const side = h(6) < 0.5 ? -1 : 1, off = (d) => (t) => d * (8.5 + 9 * Math.sin(Math.PI * Math.min(1, Math.max(0, t / long))) ** 2), dip = 11 + 5 * h(7);
      tall.push({ from, long, path, off: off(-side), wide: 19, beside: 4.5, safe: true });
      tall.push({ from, long, path: (t) => path(t) - dip * Math.sin(Math.PI * Math.min(1, Math.max(0, t / long))) ** 2, off: off(side), wide: 11.5, beside: 4.5, fast: true });
    } else if (kind === CORNICE) { const side = h(6) < 0.5 ? -1 : 1; tall.push({ from, long, path, off: () => -side * 9, wide: 24, beside: 9, sides: [side] }); }
    else tall.push({ from, long, path, off: () => 0, wide: kind === FALL ? 20 : 17 - 3 * late + 3 * h(8), beside: BESIDE });
    return this.lay(kind, tall, from + long, start, Math.min(TOP, Math.sqrt(Math.max(1700, then + 2 * G * (-path(long) + into * v * (t - air))))), lip);
  }

  lay(kind, tall, end, start, v, lip = 0) {
    const k = this.rows.length, ramps = tall.map(({ from, long, path, off, wide, beside, ...rest }) => new Ramp({
      ...rest, kind, k, long, wide, from,
      line: (t) => { const s = from + t; return [middle(s) + off(t), start + path(t) + RISE * beside, -s]; },
    }));
    const row = { k, kind, ramps, from: ramps[0].from, to: end, y0: start, y1: start + tall[0].path(tall[0].long), v };
    this.rows.push(row);
    this.end = { s: end, y: row.y1, v, up: lip };
    return row;
  }

  /** The row one is on or flying to. */
  row(s) { this.to(s + 400); let k = Math.min(this.rows.length - 1, Math.max(0, Math.floor(s / 170))); while (k > 0 && this.rows[k].from > s) k--; while (this.rows[k + 1] && this.rows[k].to < s) k++; return this.rows[k]; }
  /** How high the way runs at `s`, evened out: what the mountain below follows. */
  high(s) {
    if (s < 0) return -s * 0.28;
    const r = this.row(s), next = this.rows[r.k + 1], was = this.rows[r.k - 1], mid = (q) => [(q.from + q.to) / 2, (q.y0 + q.y1) / 2], m = mid(r);
    const [a, b] = s < m[0] ? [was ? mid(was) : [-60, 14], m] : [m, mid(next)], t = (s - a[0]) / (b[0] - a[0]);
    return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
  }
  near(lo, hi, out, a) { const s = -hi[2] * 0.0254, r = this.row(s); for (let k = Math.max(0, r.k - 1); k <= r.k + 2 && k < this.rows.length; k++) for (const q of this.rows[k].ramps) q.near(lo, hi, out, a); }
}
