// The course, laid out in time: a phrase of two bars is a ramp and the flight
// from it, so that at a fair speed every landing is a downbeat.

import { length } from '../shared/vec.js';
import { random } from './score.js';
import { atOnce, find } from './surf.js';

/** Metres a second a ramp of each kind is left with, how far it turns, the beats of flight before it, and its faces' width. */
const KIND = {
  groove: { fast: [49, 56], turn: 0.40, air: 2, wide: 18 },
  build: { fast: [41, 45], turn: 0.10, air: 1.8, wide: 18 },
  drop: { fast: [58, 66], turn: 0.70, air: 2, wide: 19 },
  break: { fast: [52, 58], turn: 0.50, air: 4, wide: 22 },
};
/** So many ramps go straight on, on one face; after that every so often it is the other. */
const STRAIGHT = 5, SAME = 4;

export class Course {
  constructor(field, score, seed) {
    this.field = field; this.score = score; this.r = random(seed + 5); this.list = []; this.side = 1; this.work = null; this.whole = score.phrases;
    while (this.list.length < 3) this.take(atOnce(this.next()));
  }
  section(k) { return this.score.section(k * 2); }
  kind(k) { return this.section(k).kind; }
  first(k) { return this.section(k).from === k * 2; }
  cliff(k) { return this.kind(k) === 'drop' && this.first(k); }
  /** The seconds flown before ramp `k`: whole beats, of the section one leaves. */
  air(k) { return k === 0 ? 0.8 : k >= this.whole ? 1 : (this.cliff(k) ? 3 : KIND[this.kind(k)].air) * 60 / this.section(k - 1).bpm; }
  *next() {
    const k = this.list.length, before = this.list[k - 1], from = before?.leave ?? { p: [0, 0, 0], v: [0, -3, -27] }, kind = this.kind(k), it = KIND[kind], cliff = this.cliff(k), last = kind === 'build' && !this.first(k), r = this.r;
    // To the other face from ramp to ramp, and never at the great drop, or out of a long flight.
    const other = k >= STRAIGHT && k % SAME === 1 && !cliff && kind !== 'break', side = this.side = other ? -this.side : this.side, straight = k < STRAIGHT;
    // What is left of eight beats for the ride; a flight is met a little before its time. The length is found by riding it.
    const due = 8 * 60 / this.section(k).bpm - this.air(k + 1) * 0.89, swift = r(), bent = 0.35 + 0.65 * r(); let scale = 1, tried = null;
    const ramp = yield* find(this.field, from, (i) => {
      if (tried?.good) scale *= Math.max(0.7, Math.min(1.35, due / tried.ride));
      tried = null;
      const calm = Math.max(0, 1 - i / 18), fast = k === 0 ? 46 : cliff ? 64 : before?.cliff ? 76 : last ? 37 : it.fast[0] + (it.fast[1] - it.fast[0]) * swift, mean = k === 0 ? 38 : (length(from.v) + fast) / 2;
      return { air: this.air(k), long: Math.max(75, mean * due * scale), turn: straight ? 0 : side * it.turn * bent * calm, side, fast, wide: k < 3 ? 26 - k : cliff ? 24 : it.wide, down: k === 0 ? 0.6 : 0.52, rise: last ? 0.46 : 0.2, after: k === 1 || k === 2 ? before : null, held: !other && k > 0 };
    }, before, (ramp) => { tried = ramp; return Math.abs(ramp.ride - due) < 0.06; });
    return Object.assign(ramp, { k, kind, cliff });
  }
  take(ramp) { this.list.push(ramp); }
  /** A little more of the way for a frame, so that there is always enough of it ahead of ramp `k`. */
  tend(k) {
    for (let i = k - 5; i >= 0 && this.list[i].pieces.length; i--) this.list[i].clear();
    if (!this.work && this.list.length < Math.min(this.whole, k + 5)) this.work = this.next();
    if (!this.work) return;
    const until = performance.now() + (this.list.length < k + 3 ? 9 : 2.5);
    do { const { done, value } = this.work.next(); if (done) { this.take(value); this.work = null; return; } } while (performance.now() < until);
  }
}
