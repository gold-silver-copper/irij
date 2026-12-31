// The machine's music, at 159 a minute, two beats a hop. A long chain and speed
// bring in layer after layer; awake, the whole band plays. A hop that is a
// little off the beat draws the beat to itself.

import { Score } from './pulse-score.js';
import { LAYERS, Synth } from './pulse-synth.js';

const BEAT = 60 / 159, AHEAD = 0.13;
/** At how much of the whole each layer comes in. */
const COMES = { kick: -1, hat: 0.10, bass: 0.20, clap: 0.34, pad: 0.02, arp: 0.46, full: 0.62, lead: 0.76 };
const clamp = (x) => Math.min(1, Math.max(0, x));

export function voice(ctx, out) {
  const score = new Score(20), level = new GainNode(ctx, { gain: 0.225 });
  let band = null, live = false, zero = 0, told = 0, full = 0, off = 0;
  /** The time of a beat. */
  const at = (b) => zero + b * BEAT;
  function bar(n) {
    const b = score.bar(n % score.end), move = n * 4 - b.at, { s } = b, all = [], put = (when, f) => all.push([when + move, f]);
    for (const e of b.kicks) put(e.b, (t) => band.kick(t, e.loud, BEAT));
    for (const e of b.hats) put(e.b, (t) => band.hat(t, e.loud, e.open));
    for (const e of b.claps) put(e.b, (t) => band.clap(t));
    for (const e of b.rolls) put(e.b, (t) => band.roll(t, e.k));
    for (const e of b.toms) put(e.b, (t) => band.tom(t, e.m));
    for (const e of b.bass) put(e.b, (t) => band.bass(t, e.m, e.long * BEAT));
    for (const e of b.stabs) put(e.b, (t) => band.stab(t, e.notes));
    const cut = s.kind === 'build' ? b.i / s.long : s.kind === 'break' ? 0.15 + 0.4 * b.i / s.long : 0.45 + 0.35 * Math.sin(b.i * 0.4);
    for (const e of b.arp) put(e.b, (t) => band.arp(t, e.m, e.loud, clamp(cut + 0.012 * (e.i % 4))));
    for (const e of b.notes) put(e.b, (t) => band.lead(t, e.m, e.long * BEAT));
    if (b.pad) put(b.pad.b, (t) => band.pad(t, b.pad.notes, b.pad.long * BEAT, s.kind === 'build' ? [b.i / 4, (b.i + 1) / 4] : [0.2, 0.35]));
    if (s.kind === 'build' && b.i === 2 && full > 0.4) put(b.at, (t) => band.riser(t, 8 * BEAT));
    if (s.kind === 'drop' && b.i === 0) put(b.at, (t) => band.crash(t, full));
    return all.sort((p, q) => p[0] - q[0]);
  }
  let sheet = [], next = 0;
  const heard = () => { const n = Math.floor(Math.max(0, (ctx.currentTime - zero) / BEAT) / 4); return score.bar(n % score.end); };
  function begin() {
    if (!band) { band = new Synth({ ctx, out: level }); band.mix(Object.fromEntries(LAYERS.map((k) => [k, 0])), 0.5, BEAT); }
    clearTimeout(off); level.connect(out);
    const t = ctx.currentTime;
    level.gain.cancelScheduledValues(t); level.gain.setTargetAtTime(0.225, t, 0.04);
    live = true; zero = t + 0.06; told = 0; next = 0; sheet = [];
  }
  return {
    beat: 0,
    play({ speed, chain, awake }) {
      if (!live) begin();
      const now = ctx.currentTime, want = Math.max(clamp(speed / 3400) * 0.55 + clamp(chain / 14) * 0.6, awake > 0.5 ? 0.9 : 0);
      full += (want - full) * (want > full ? 0.03 : 0.012);
      // After a long sleep of the page: on from here.
      if (at(told) < now - 0.5) { zero = now + 0.05 - told * BEAT; }
      for (;;) {
        if (!sheet.length) { if (at(next * 4) > now + AHEAD + 0.1) break; sheet = bar(next++); continue; }
        if (at(sheet[0][0]) > now + AHEAD) break;
        const [b, f] = sheet.shift(); told = Math.max(told, b); f(Math.max(now, at(b)));
      }
      band.mix(Object.fromEntries(LAYERS.map((k) => [k, clamp((full - COMES[k]) / 0.07)])), 0.72 + 0.28 * full, BEAT);
      const p = (now - zero) / BEAT;
      this.beat = p < 0 ? 0 : Math.exp(-(p % 1) * 4);
    },
    /** A key of the chord that sounds, higher the longer the chain, and the beat comes a little toward it. */
    hop(n, size) {
      if (!live) return;
      const now = ctx.currentTime, p = (now - zero) / BEAT, late = (p - Math.round(p)) * BEAT;
      if (p > 0.5) zero += late * 0.55;
      const b = heard(), v = b.pad?.notes ?? score.voicing, k = (n - 1) % 8, m = v[k % 4] + 12 + 12 * Math.floor(k / 4);
      const g = band.env(now, 0.26, 0.002, 0.5); g.connect(level); g.connect(band.echo);
      band.osc('triangle', 440 * 2 ** ((m - 69) / 12), now, now + 0.8).connect(g);
      band.osc('sine', 440 * 2 ** ((m - 57) / 12), now, now + 0.3).connect(new GainNode(ctx, { gain: 0.3 })).connect(g);
      if (size === 2) band.osc('sine', 440 * 2 ** ((m - 93) / 12), now, now + 0.8).connect(g);
      if (n % 8 === 0) band.crash(now, 0.35);
    },
    hush() { if (!live) return; live = false; this.beat = 0; full = 0; level.gain.setTargetAtTime(0, ctx.currentTime, 0.12); off = setTimeout(() => level.disconnect(), 900); },
  };
}
