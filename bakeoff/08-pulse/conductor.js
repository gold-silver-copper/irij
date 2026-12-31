// The one who makes the music fit the ride. It knows how long it is to the
// next landing, and has it on a downbeat: by leaving out a beat or saying one
// again, by a rest in the air with a pickup out of it, and by no more than a
// hair of tempo. The ride is never touched.

import { Synth } from './synth.js';
import { smooth } from './surf.js';

const AHEAD = 0.13;
/** The tempo keeps this near to its section's. */
const GIVE = 0.04;
/** At how much of the whole each layer comes in. */
const COMES = { hat: 0.08, bass: 0.18, clap: 0.32, pad: 0.44, arp: 0.58, full: 0.72, lead: 0.86 };
export const LAYERS = ['kick', ...Object.keys(COMES)];
/** What keeps silent in the air. */
const GROUNDED = new Set(['kick', 'hat', 'clap', 'bass', 'tom', 'stab', 'roll']);

export class Conductor {
  constructor(it, score) {
    this.it = it; this.score = score; this.t = 0; this.off = null; this.late = 0; this.full = 0.12; this.dull = 0; this.filled = true;
    this.level = Object.fromEntries(LAYERS.map((k) => [k, k === 'kick' ? 1 : 0])); this.last = Object.fromEntries(LAYERS.map((k) => [k, -99]));
    this.begin(0, 4);
  }
  /** A phrase begins now, and will be landed out of in `seconds`: as many beats as go into that, and what is over is a rest. */
  begin(k, seconds) {
    const from = this.next ?? 0, pace = this.score.section(k * 2).bpm / 60, room = seconds * pace;
    let n = Math.round(room); if (n / room > 1 + GIVE) n--;
    this.k = k; this.from = from; this.beat = from; this.told = Math.max(this.told ?? 0, from); this.pace = pace;
    this.count = Math.max(4, Math.min(16, n)); this.next = from + this.count;
    this.rate = this.first = pace * Math.max(1 - GIVE, Math.min(1 + GIVE, this.count / room)); this.left = seconds; this.block = null; this.filled = false;
  }
  /** After a fall: at once on a downbeat, wherever one was. */
  again(k, seconds) { this.next = Math.ceil(Math.max(this.beat, this.told) + 0.02); this.beat = this.next; this.told = this.next; this.begin(k, seconds); this.full = 0; this.dull = 1; }

  /**
   * On by `dt`. `left`: seconds until the next landing as it looks now. `air`: how many
   * of them are flown. Keeps to the audio's clock while there is one.
   */
  step(dt, left, air) {
    this.t += dt; if (this.done) return;
    const s = this.it.sound(), t0 = this.t;
    if (s && s.ctx.state === 'running') {
      if (!this.band) { this.band = new Synth(s); this.band.begin(); }
      const late = Math.min(0.12, (s.ctx.outputLatency || 0) + (s.ctx.baseLatency || 0));
      this.late += (late - this.late) * (this.off === null ? 1 : 0.01);
      const heard = s.ctx.currentTime - this.late;
      if (this.off !== null && Math.abs(heard - this.off - this.t) > 0.09) this.off = null;
      if (this.off === null) this.off = heard - this.t;
      this.t += (heard - this.off - this.t) * 0.04;
    } else this.off = null;
    const gone = dt + this.t - t0;
    if (left > 0.02) this.left = left; else this.left = Math.max(0.02, this.left - gone);
    const want = this.pace * Math.max(1 - GIVE, Math.min(1 + GIVE, (this.next - this.beat) / this.left / this.pace));
    this.rate += (want - this.rate) * Math.min(1, dt * 9);
    this.beat = Math.min(this.next - 0.004, this.beat + this.rate * gone);
    this.flown = this.next - air * this.rate;
    if (this.off !== null) this.tell(s.ctx); else this.pass();
    this.pickup();
    for (const k of Object.keys(COMES)) this.level[k] = smooth((this.full - COMES[k] + 0.03) / 0.07);
    this.dull = Math.max(0, this.dull - dt * 1.4);
    if (this.off !== null) this.band.mix(this.level, Math.max(0, Math.min(1, 0.74 + 0.26 * this.full - 0.4 * this.dull)), 1 / this.rate);
  }

  /** The beat of the score that is said next: the first ones in order, the last two last, and between them one again or one less. */
  choose(from) {
    const j = Math.round(from - this.from), left = this.count - j, part = left <= 2 ? 8 - left : j < 6 ? j : 4 + (j % 2);
    this.block = { from, list: this.sheet(this.k * 8 + part, from) };
  }
  /** Where more than a third of a beat is left over before a landing, drums lead out of the rest, told backward from it. */
  pickup() {
    const rest = this.left - (this.next - this.beat) / this.rate, beat = 1 / this.rate;
    if (this.filled || this.left > 0.75 * beat + 0.12 || this.left < 0.1) return;
    this.filled = true; const n = Math.min(3, Math.floor(rest / beat * 4 - 0.3)); if (n < 1 || this.off === null) return;
    for (let i = n; i > 0; i--) this.band.roll(this.off + this.t + this.left - i * beat / 4, 0.75 - 0.18 * i);
  }
  sheet(at, from) {
    const bar = this.score.bar(Math.floor(at / 4)), all = [], { s } = bar, move = from - at, put = (layer, b, f) => { if (b >= at - 0.001 && b < at + 0.999) all.push({ layer, b: b + move, f }); }, beat = () => 1 / this.rate;
    for (const e of bar.kicks) put('kick', e.b, (t) => { if (this.level.bass > 0.1) this.band.kick(t, e.loud, beat()); else { this.band.kick(t, 0.85, 0.5, true); this.band.kick(t + 0.17, 0.45, 0.5, true); } });
    for (const e of bar.hats) put('hat', e.b, (t) => this.band.hat(t, e.loud, e.open));
    for (const e of bar.claps) put('clap', e.b, (t) => this.band.clap(t));
    for (const e of bar.rolls) put('roll', e.b, (t) => this.band.roll(t, e.k));
    for (const e of bar.toms) put('tom', e.b, (t) => this.band.tom(t, e.m));
    for (const e of bar.bass) put('bass', e.b, (t) => this.band.bass(t, e.m, e.long * beat()));
    for (const e of bar.stabs) put('stab', e.b, (t) => this.band.stab(t, e.notes));
    const cut = s.kind === 'build' ? bar.i / s.long : s.kind === 'break' ? 0.15 + 0.4 * bar.i / s.long : 0.45 + 0.35 * Math.sin(bar.i * 0.4);
    for (const e of bar.arp) put('arp', e.b, (t) => this.band.arp(t, e.m, e.loud, Math.max(0, Math.min(1, cut + 0.012 * (e.i % 4)))));
    for (const e of bar.notes) put('lead', e.b, (t) => this.band.lead(t, e.m, e.long * beat()));
    if (bar.pad) put('pad', bar.pad.b, (t) => this.band.pad(t, bar.pad.notes, bar.pad.long * beat(), s.kind === 'build' ? [bar.i / 4, (bar.i + 1) / 4] : s.kind === 'break' ? [0.35, 0.5] : [0.12, 0.2]));
    if (s.kind === 'build' && bar.i === 2) put('pad', bar.at, (t) => this.band.riser(t, this.count * beat()));
    if (at % 8 === 0) put('kick', bar.at, (t) => this.band.crash(t, bar.i === 0 && s.kind === 'drop' ? 0.4 + 0.6 * this.full : 0.22 * this.full));
    return all.sort((a, b) => a.b - b.b);
  }
  /** Everything a little ahead, each at its own time. The downbeat of a landing is told only when the landing is that near. */
  each(till, f) {
    const end = this.left < AHEAD ? this.next + 0.001 : this.next - 0.004;
    till = Math.min(till, end);
    while (this.told < till) {
      if (this.told >= this.next - 0.004) return; // What comes after the landing waits for it.
      if (!this.block || this.told >= this.block.from + 0.999) { const from = this.block ? this.block.from + 1 : this.from; if (from >= this.next - 0.01) return; this.choose(from); }
      const stop = Math.min(till, this.block.from + 0.9995);
      for (const e of this.block.list) if (e.b >= this.told - 1e-6 && e.b < stop && (e.b < this.flown - 0.05 || !GROUNDED.has(e.layer))) f(e);
      this.told = stop === till ? till : this.block.from + 1;
    }
  }
  /** The song is over: one last chord on the next beat, left to ring. */
  finish() {
    this.done = true; if (this.off === null) return;
    const t = this.off + this.t + 0.12, bar = this.score.bar(this.score.end - 1), root = this.score.section(this.score.end - 1).root;
    this.band.kick(t, 1); this.band.crash(t, 1); this.band.pad(t, bar.pad?.notes ?? [root + 12, root + 15, root + 19, root + 24], 5, [0.5, 0.05]); this.band.bass(t, root - 12, 3); [0, 7, 12, 15, 19, 24].forEach((k, i) => this.band.lead(t + i * 0.12, root + 24 + k, 1));
  }
  tell(ctx) {
    this.each(this.beat + this.rate * (AHEAD + this.late), (e) => { const t = this.t + (e.b - this.beat) / this.rate; e.f(Math.max(ctx.currentTime, this.off + t)); this.mark(e); });
  }
  pass() { this.each(this.beat + this.rate * AHEAD, (e) => this.mark(e)); }
  mark(e) { const k = e.layer === 'roll' ? 'clap' : e.layer === 'tom' || e.layer === 'stab' ? 'full' : e.layer; (this.queue ??= []).push([k, e.b]); }
  /** How lately a layer sounded, 1 at that moment and then less. */
  glow() {
    this.queue = (this.queue ?? []).filter(([k, b]) => { if (b > this.beat) return true; this.last[k] = Math.max(this.last[k], b); return false; });
    return LAYERS.map((k) => Math.exp(-Math.max(0, this.beat - this.last[k]) * 5));
  }
}
