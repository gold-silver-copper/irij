// The garden's music: four slow chords, a bowed glass that sings with the
// speed, and plucked notes, more of them the faster and the longer one hops.
// Two beats are a hop: 159 a minute.

const hz = (m) => 440 * 2 ** ((m - 69) / 12), BEAT = 60 / 159;
/** Chords of eight beats, lowest first, and the notes that go with each. */
const CHORDS = [[45, 57, 60, 64, 71], [41, 53, 60, 64, 69], [48, 55, 60, 64, 74], [43, 55, 59, 62, 69]], NOTES = [[69, 72, 76, 79, 81, 84, 88], [69, 72, 77, 79, 81, 84, 89], [67, 72, 76, 79, 83, 84, 88], [67, 71, 74, 78, 81, 83, 86]];
const FIGURE = [0, 3, 2, 5, 1, 4, 2, 6, 0, 2, 4, 3, 5, 1, 6, 4];

export function voice(ctx, out) {
  const node = (Kind, props, to) => { const n = new Kind(ctx, props); if (to) n.connect(to); return n; };
  const all = node(GainNode, { gain: 0.44 }, out), rate = ctx.sampleRate, hall = ctx.createBuffer(2, rate * 3, rate);
  for (const c of [0, 1]) { const h = hall.getChannelData(c); let low = 0; for (let i = 0; i < h.length; i++) { const k = i / h.length; low += (Math.random() * 2 - 1 - low) * (0.7 - 0.55 * k); h[i] = low * (1 - k) ** 3 * Math.min(1, i / 600); } }
  const wet = node(GainNode, { gain: 0.8 }); wet.connect(node(ConvolverNode, { buffer: hall }, all));
  const echo = node(DelayNode, { maxDelayTime: 2, delayTime: BEAT * 1.5 }, wet); echo.connect(node(GainNode, { gain: 0.4 }, echo)); echo.connect(node(GainNode, { gain: 0.35 }, all));
  let live = null, next = 0, step = 0, busy = 0, first = 0;
  const env = (t, peak, attack, long, to) => { const g = node(GainNode, { gain: 0 }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0004, t + long); for (const q of to) g.connect(q); return g; };
  const osc = (type, f, t, end, to, detune = 0) => { const o = new OscillatorNode(ctx, { type, frequency: f, detune }); o.connect(to); o.start(t); o.stop(end); return o; };
  const pluck = (t, m, loud, long = 1.6) => { const g = env(t, loud, 0.004, long, [all, wet, echo]); osc('sine', hz(m), t, t + long, g); osc('sine', hz(m) * 2.001, t, t + long * 0.6, node(GainNode, { gain: 0.35 }, g)); osc('triangle', hz(m) * 3.98, t, t + 0.25, node(GainNode, { gain: 0.10 }, g)); };
  const drum = (t, loud) => { const g = env(t, loud, 0.003, 0.34, [all]), o = osc('sine', 92, t, t + 0.36, g); o.frequency.exponentialRampToValueAtTime(44, t + 0.12); };
  const pad = (t, notes, loud) => { const f = node(BiquadFilterNode, { type: 'lowpass', frequency: 500 + 1500 * busy, Q: 0.4 }), g = node(GainNode, { gain: 0 }), long = BEAT * 8; f.connect(g); g.connect(all); g.connect(wet); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.9); g.gain.setValueAtTime(loud, t + long - 0.3); g.gain.linearRampToValueAtTime(0, t + long + 1.2); notes.forEach((m, i) => { for (const d of [-5, 6]) osc(i ? 'triangle' : 'sine', hz(m), t, t + long + 1.3, f, d + i); }); };
  const begin = () => {
    const g = node(GainNode, { gain: 0 }), f = node(BiquadFilterNode, { type: 'lowpass', frequency: 600, Q: 1.2 }, g); g.connect(wet); g.connect(node(GainNode, { gain: 0.3 }, all));
    live = { g, f, sings: [[1, 'triangle', 0.5], [1.004, 'sawtooth', 0.10], [2.002, 'sine', 0.22]].map(([k, type, a]) => { const o = new OscillatorNode(ctx, { type, frequency: 220 }); o.connect(node(GainNode, { gain: a }, f)); o.start(); return [o, k]; }) };
    all.gain.cancelScheduledValues(ctx.currentTime); all.gain.setTargetAtTime(0.44, ctx.currentTime, 0.05);
    next = first = ctx.currentTime + 0.05; step = 0;
  };
  const say = (s, t) => {
    const bar = Math.floor(s / 16) % 4, k = s % 16, n = NOTES[bar];
    if (k === 0) pad(t, CHORDS[bar], 0.052);
    if (k % 4 === 0) drum(t, 0.20 + 0.22 * busy);
    // A half beat each: a note where the figure has one, and more as it grows busy.
    if (k % 4 === 0 || (busy > 0.2 && k % 2 === 0) || (busy > 0.5 && k % 4 !== 3) || busy > 0.8) pluck(t, n[FIGURE[(s * 5 + bar) % 16]] - (k % 8 === 4 ? 12 : 0), 0.05 + 0.045 * busy);
    if (busy > 0.35 && k % 4 === 2) pluck(t, CHORDS[bar][0] + 12, 0.09, 0.7);
  };
  return {
    beat: 0,
    play({ speed, air, surf, chain }) {
      if (!live) begin();
      const now = ctx.currentTime, want = Math.min(1, speed / 3000 + Math.min(chain, 16) / 22);
      busy += (want - busy) * 0.03;
      if (next < now - 0.3) { next = first = now + 0.05; step = 0; }
      while (next < now + 0.14) { say(step++, next); next += BEAT / 2; }
      const bar = Math.floor(Math.max(0, step - 1) / 16) % 4, m = NOTES[bar][Math.min(6, Math.floor(speed / 520))] - 12, k = Math.min(1, speed / 3000);
      live.g.gain.setTargetAtTime(surf ? 0.05 + 0.06 * k : air ? 0.05 * k : 0, now, surf ? 0.15 : 0.4); live.f.frequency.setTargetAtTime(350 + 2200 * k, now, 0.1);
      for (const [o, q] of live.sings) o.frequency.setTargetAtTime(hz(m) * q, now, 0.09);
      this.beat = Math.exp(-((((now - first) / BEAT) % 1) + 1) % 1 * 4);
    },
    /** The next note of the chord that sounds, higher the longer the chain, and the beat comes toward it. */
    hop(n) { if (!live) return; const p = (ctx.currentTime - first) / BEAT, late = (p - Math.round(p)) * BEAT * 0.55; if (p > 0.5) { first += late; next += late; } const bar = Math.floor(Math.max(0, step - 1) / 16) % 4, q = NOTES[bar], k = (n - 1) % 10; pluck(ctx.currentTime, q[k % 7] + (k > 6 ? 12 : 0), 0.17, 2.2); if (n % 4 === 0) pluck(ctx.currentTime, CHORDS[bar][0] + 12, 0.16, 1.6); },
    hush() { if (!live) return; const t = ctx.currentTime; all.gain.setTargetAtTime(0, t, 0.12); for (const [o] of live.sings) o.stop(t + 0.8); live = null; },
  };
}
