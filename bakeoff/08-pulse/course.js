// The course, laid out in time: a phrase of two bars is a ramp and the flight
// from it, so that at a fair speed every landing is a downbeat.

import { length } from '../shared/vec.js';
import { atOnce, find } from './surf.js';
import { random } from './score.js';

/** What the lengths are reckoned by; the music itself then follows whoever rides. */
const PACE = 126;
const PHRASE = 8 * 60 / PACE;
/** Metres a second a ramp of each kind is left with, how far it turns, and the seconds of flight before it. */
const KIND = {
  groove: { fast: [48, 56], turn: 0.40, air: [0.85, 1.1], wide: 17 },
  build: { fast: [40, 44], turn: 0.10, air: [0.8, 0.95], wide: 17 },
  drop: { fast: [58, 67], turn: 0.72, air: [0.85, 1.15], wide: 18 },
  break: { fast: [52, 58], turn: 0.55, air: [2.0, 2.4], wide: 21 },
};

export class Course {
  constructor(field, score, seed) {
    this.field = field; this.score = score; this.r = random(seed + 5); this.list = []; this.side = -1; this.work = null;
    while (this.list.length < 3) this.take(atOnce(this.next()));
  }
  kind(k) { return this.score.section(k * 2).kind; }
  first(k) { return this.score.section(k * 2).from === k * 2; }
  air(k) {
    const cliff = this.kind(k) === 'drop' && this.first(k), [a, b] = KIND[this.kind(k)].air;
    return k === 0 ? 0.8 : cliff ? 1.5 : a + (b - a) * this.r();
  }
  *next() {
    const k = this.list.length, before = this.list[k - 1], from = before?.leave ?? { p: [0, 0, 0], v: [0, -3, -27] }, kind = this.kind(k), it = KIND[kind], cliff = kind === 'drop' && this.first(k), last = kind === 'build' && !this.first(k);
    const after = this.kind(k + 1) === 'break' ? 2.2 : last ? 1.5 : 1, r = this.r, side = this.side = k % 5 === 4 ? this.side : -this.side;
    const ramp = yield* find(this.field, from, (i) => {
      const calm = 1 - i / 20, fast = k === 0 ? 45 : cliff ? 68 : last ? 36 : it.fast[0] + (it.fast[1] - it.fast[0]) * r(), mean = k === 0 ? 38 : (length(from.v) + fast) / 2;
      return { air: this.air(k), long: Math.max(80, mean * (PHRASE - after) * (0.95 + 0.1 * r())), turn: k === 0 ? 0 : side * it.turn * (0.35 + 0.65 * r()) * calm, side, fast, wide: k === 0 ? 26 : cliff ? 24 : it.wide, down: k === 0 ? 0.36 : 0.5, rise: last ? 0.46 : 0.2 };
    }, before);
    return Object.assign(ramp, { k, kind, cliff });
  }
  take(ramp) { this.list.push(ramp); this.fresh?.(ramp); }
  /** A little more of the way for a frame, so that there is always enough of it ahead of ramp `k`. */
  tend(k) {
    for (let i = k - 5; i >= 0 && this.list[i].pieces.length; i--) this.list[i].clear();
    if (!this.work && this.list.length < k + 5) this.work = this.next();
    if (!this.work) return;
    const until = performance.now() + (this.list.length < k + 3 ? 9 : 2.5);
    do { const { done, value } = this.work.next(); if (done) { this.take(value); this.work = null; return; } } while (performance.now() < until);
  }
}
