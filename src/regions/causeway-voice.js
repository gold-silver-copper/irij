// What the Causeway sounds like: a plucked tune that every hop goes on by a
// bar's half, with more hands in it the longer one has not stopped. A hop on the
// level is two beats at 159 a minute, and what comes between two hops is laid by
// how long the last ones took, so that the tune goes as one goes.

import { depth } from '../map.js';
import { NEEDLE } from './causeway-organ.js';

const D = 146.832, f = (n) => D * 2 ** (n / 12);
/** Two hops to a chord, as steps over D: its bass and three notes. */
const CHORDS = [[-12, 7, 12, 16], [-17, 5, 9, 14], [-15, 9, 12, 16], [-17, 4, 11, 14], [-19, 5, 9, 12], [-12, 4, 7, 14], [-10, 5, 9, 14], [-17, 7, 11, 14],
  [-12, 7, 12, 16], [-19, 9, 12, 17], [-15, 9, 14, 16], [-17, 7, 11, 16], [-19, 5, 12, 16], [-17, 7, 11, 14], [-12, 7, 12, 16], [-12, 7, 12, 16]];
/** The tune, a note a hop. */
const TUNE = [16, 19, 21, 19, 16, 14, 11, 14, 12, 16, 19, 16, 14, 17, 14, 11, 24, 23, 21, 24, 28, 26, 23, 19, 21, 24, 26, 23, 19, 16, 12, 12];
const HOP = 60 / 159 * 2;

export function voice(ctx, out) {
  const node = (Kind, props, to) => { const n = new Kind(ctx, props); if (to) n.connect(to); return n; };
  const all = node(GainNode, { gain: 0.82 }, out), echo = node(DelayNode, { delayTime: (HOP * 3) / 8, maxDelayTime: 1 }), back = node(GainNode, { gain: 0.38 }, echo);
  echo.connect(node(BiquadFilterNode, { type: 'lowpass', frequency: 2400 }, back)); echo.connect(node(GainNode, { gain: 0.42 }, all));
  // The sea, that breathes, and a chord far off that opens with the chain.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), w = noise.getChannelData(0);
  for (let i = 0, last = 0; i < w.length; i++) w[i] = (last = last * 0.96 + (Math.random() * 2 - 1) * 0.2);
  const sea = node(GainNode, { gain: 0 }, all), surf = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  surf.connect(node(BiquadFilterNode, { type: 'lowpass', frequency: 700 }, sea)); surf.start();
  const choir = node(GainNode, { gain: 0 }, all), veil = node(BiquadFilterNode, { type: 'lowpass', frequency: 260, Q: 0.3 }, choir), pads = [0, 1, 2, 3].map((k) => [-5, 5].map((detune) => { const o = new OscillatorNode(ctx, { type: 'sawtooth', frequency: f(CHORDS[0][k]), detune }); o.connect(node(GainNode, { gain: k ? 0.018 : 0.026 }, veil)); o.start(); return o; }));

  // The crystal on the needle hums to who comes up to it.
  const glass = node(GainNode, { gain: 0 }, all), shiver = node(GainNode, { gain: 0.5 }, glass), sway = new OscillatorNode(ctx, { frequency: 5.3 });
  sway.connect(node(GainNode, { gain: 0.35 }, shiver.gain)); sway.start();
  for (const [n, a] of [[36, 0.5], [43, 0.35], [50.02, 0.2]]) { const o = new OscillatorNode(ctx, { type: 'sine', frequency: f(n) }); o.connect(node(GainNode, { gain: a }, shiver)); o.start(); }
  let close = false;

  /** A string plucked: two sines an octave apart that die fast, the higher the faster. */
  const pluck = (n, t, loud, long = 0.5, wet = 0.5) => {
    const g = node(GainNode, { gain: 0 }, all), to = f(n);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.004); g.gain.setTargetAtTime(0, t + 0.01, long * 0.34);
    if (wet) g.connect(node(GainNode, { gain: wet }, echo));
    for (const [k, a, d] of [[1, 1, 1], [2.001, 0.42, 0.45], [4.01, 0.16, 0.16]]) { const o = new OscillatorNode(ctx, { type: k === 1 ? 'triangle' : 'sine', frequency: to * k }), h = node(GainNode, { gain: a }, g); h.gain.setTargetAtTime(0, t + 0.01, long * 0.4 * d); o.connect(h); o.start(t); o.stop(t + long * 2.4); }
  };
  const bass = (n, t, loud) => { const o = new OscillatorNode(ctx, { type: 'triangle', frequency: f(n) }), g = node(GainNode, { gain: 0 }, all); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.02); g.gain.setTargetAtTime(0, t + 0.12, 0.2); o.connect(node(BiquadFilterNode, { type: 'lowpass', frequency: 420 }, g)); o.start(t); o.stop(t + 1.3); };

  let at = 0, last = -9, took = HOP, due = [], beatAt = 0, idle = 0, still = true;
  const chord = (t) => { const c = CHORDS[(at >> 1) % CHORDS.length]; pads.forEach((two, k) => two.forEach((o) => o.frequency.setTargetAtTime(f(c[k]), t, 0.12))); return c; };
  return {
    beat: 0,
    play({ speed, chain, at: here }) {
      const now = ctx.currentTime, mid = [0, 2].map((k) => Math.round((here?.[k] ?? 0) / 1400) * 1400), off = here ? Math.hypot(here[0] - mid[0] - NEEDLE[0], here[1] - depth(...mid) - NEEDLE[1] - 3, here[2] - mid[1] - NEEDLE[2]) : 99;
      glass.gain.setTargetAtTime(0.09 * Math.max(0, 1 - off / 32) ** 2, now, 0.15);
      if (off < 12 && !close) [24, 31, 36, 40, 43, 48].forEach((n, i) => pluck(n, now + i * 0.07, 0.07, 1.4, 0.9));
      close = off < (close ? 18 : 12);
      if (still) { still = false; idle = now + 0.25; surf.playbackRate.value = 1; }
      sea.gain.setTargetAtTime(0.055 + 0.03 * Math.sin(now * 0.55), now, 0.3);
      choir.gain.setTargetAtTime(0.5 + 0.9 * Math.min(1, chain / 24), now, 0.4);
      veil.frequency.setTargetAtTime(240 + 60 * Math.min(chain, 28) + Math.min(700, speed * 0.25), now, 0.3);
      if (chain < 1) due = due.filter((n) => n.free);
      while (due.length && due[0].t < now + 0.03) { const n = due.shift(); pluck(n.n, Math.max(now, n.t), n.loud, n.long); }
      // Nobody hops: the tune is only thought of, a note now and then.
      if (now - last > 1.6 && now > idle) { const c = chord(now), k = Math.floor(Math.random() * 3) + 1; pluck(c[k] + 12, now, 0.07, 1.1, 0.8); if (at % 2 === 0) bass(c[0], now, 0.10); at++; idle = now + HOP * (Math.random() < 0.4 ? 1 : 2); }
      const long = now - last < 1.6 ? took / 2 : HOP / 2, k = ((now - beatAt) / long) % 1;
      this.beat = (1 - k) ** 2;
    },
    hop(n, size = 0) {
      const now = ctx.currentTime, gap = now - last;
      if (gap > 0.35 && gap < 1.5) took += (gap - took) * 0.5; else took = HOP;
      last = beatAt = now;
      if (n <= 1) at = 0;
      const c = chord(now), top = TUNE[at % TUNE.length], step = took / 4, add = (k, note, loud, long = 0.32) => due.push({ t: now + k * step, n: note, loud, long });
      due = [];
      pluck(top, now, 0.17, 0.75, 0.55);
      bass(c[0], now, 0.2);
      if (size === 2) pluck(c[1], now, 0.10, 1.2);
      // The second hand, the third, and at last all of them.
      if (n > 3) add(2, c[1 + (at % 3)] + 12, 0.10);
      if (n > 7) { add(1, c[1], 0.075); add(3, c[3], 0.075); }
      if (n > 13) { pluck(top - 5 - (at % 2) * 3 + (((top - 5 - (at % 2) * 3) % 12 + 12) % 12 === 6 ? 1 : 0), now, 0.06, 0.6); add(2, c[0] + 12, 0.10, 0.4); }
      if (n > 21) { add(1, c[2] + 24, 0.04, 0.2); add(3, c[3] + 12, 0.05, 0.2); pluck(top + 12, now, 0.055, 0.9, 0.9); }
      due.sort((a, b) => a.t - b.t);
      at++;
    },
    hush() { if (still) return; still = true; due = []; close = false; glass.gain.setTargetAtTime(0, ctx.currentTime, 0.15); sea.gain.setTargetAtTime(0, ctx.currentTime, 0.2); choir.gain.setTargetAtTime(0, ctx.currentTime, 0.15); this.beat = 0; },
  };
}
