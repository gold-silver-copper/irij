// What is heard over the cloud: a slow heart under all of it, a chord that opens
// with the speed, and the sleeper, which breathes and murmurs, and sings once it
// is awake. Every hop is a bell in the same chord.

const BEAT = 60 / 159, SCALE = [0, 4, 7, 9, 14], ROOTS = [0, -3, 5, -5];
const note = (n) => 55 * 2 ** (n / 12);

export function voice(ctx, out) {
  const all = new GainNode(ctx, { gain: 0.55 }), hall = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
  for (const c of [0, 1]) { const h = hall.getChannelData(c); for (let i = 0; i < h.length; i++) h[i] = (Math.random() * 2 - 1) * (1 - i / h.length) ** 3.2; }
  const room = new ConvolverNode(ctx, { buffer: hall }), wet = new GainNode(ctx, { gain: 0.55 });
  all.connect(out); room.connect(wet).connect(all);
  const veil = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 200, Q: 0.5 }), pad = new GainNode(ctx, { gain: 0 });
  veil.connect(pad).connect(all);
  const held = [0, 7, 16, 23].flatMap((n) => [-5, 5].map((detune) => { const o = new OscillatorNode(ctx, { type: 'sawtooth', frequency: note(n), detune }); o.connect(new GainNode(ctx, { gain: 0.045 })).connect(veil); o.start(); return { o, n }; }));
  let next = 0, from = 0, step = 0, wait = 1.5;
  const tone = (type, f, when, loud, long, to = all, rise = 0.005) => { const o = new OscillatorNode(ctx, { type, frequency: f }), g = new GainNode(ctx, { gain: 0 }); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(loud, when + rise); g.gain.setTargetAtTime(0, when + rise, long); o.connect(g).connect(to); o.start(when); o.stop(when + rise + long * 7); return o; };
  /** A call: a voice that glides up and falls back, and dies away in the hall. */
  const call = (n, loud, long, bend) => { const t = ctx.currentTime + 0.02; for (const [k, share] of [[1, 1], [2, 0.32], [3.01, 0.10]]) { const o = tone('sine', note(n) * k, t, loud * share, long * 0.22, room, long * 0.3); o.frequency.setTargetAtTime(note(n) * k * bend, t + long * 0.1, long * 0.14); o.frequency.setTargetAtTime(note(n) * k, t + long * 0.42, long * 0.18); } };
  return {
    beat: 0,
    play({ speed, air, surf, awake = 0 }) {
      const now = ctx.currentTime, k = Math.min(1, speed / 2900), root = ROOTS[(step >> 5) % 4];
      if (next < now - 0.1) { next = from = now + 0.03; wait = now + 1; }
      veil.frequency.setTargetAtTime(210 + 1500 * k * k + (air ? 350 : 0) + 260 * awake, now, 0.35); pad.gain.setTargetAtTime(0.75, now, 0.4);
      while (next < now + 0.1) {
        // A heart: two beats, and a rest; faster folk hear a pulse in it.
        const q = step % 8, t = next, r = ROOTS[(step >> 5) % 4];
        if (step % 32 === 0) held.forEach(({ o, n }) => o.frequency.setTargetAtTime(note(n + r), t, 0.25));
        if (q === 0 || q === 1) { const o = tone('sine', 62, t, q ? 0.28 : 0.42, 0.09); o.frequency.exponentialRampToValueAtTime(38, t + 0.12); }
        if (surf && k > 0.3) tone('triangle', note(24 + r + SCALE[(step * 2) % 5]), t + BEAT / 2, 0.05 * k, 0.09, room);
        if (awake > 0.5 && q % 2 === 0) tone('triangle', note(24 + r + SCALE[(step >> 1) % 5]), t, 0.055, 0.2, room);
        next += BEAT; step++;
      }
      if (now > wait) { if (awake > 0.5) { const n = SCALE[Math.floor(Math.random() * 5)]; call(12 + root + n, 0.20, 4, Math.random() < 0.5 ? 1.12 : 0.89); if (Math.random() < 0.6) call(root + n, 0.16, 5, 1.06); wait = now + 2.2 + 2.4 * Math.random(); } else { call(root - 5, 0.15, 5, 0.86); wait = now + 7 + 3 * Math.random(); } }
      this.beat = Math.max(0, 1 - ((((now - from) / (BEAT * 2)) % 1) + 1) % 1) ** 2;
    },
    hop(n) { const t = ctx.currentTime, k = Math.min(n, 14), f = note(24 + ROOTS[(step >> 5) % 4] + SCALE[k % 5] + 12 * Math.floor(k / 5)); tone('sine', f, t, 0.24, 0.24); tone('sine', f * 2.76, t, 0.05, 0.06); tone('triangle', f, t, 0.06, 0.4, room); if (n % 8 === 0) tone('sine', f / 4, t, 0.22, 0.3); },
    hush() { pad.gain.setTargetAtTime(0, ctx.currentTime, 0.15); this.beat = 0; },
  };
}
