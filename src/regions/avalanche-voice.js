// The music of Blue Hour: a slow chord with the cold in it, a drum far under the
// ice, and bells of ice that come thicker the faster one is.

const hz = (n) => 146.83 * 2 ** (n / 12), BEAT = 0.755;
const CHORDS = [[-12, 0, 3, 7, 14], [-16, -4, 3, 8, 12], [-9, -2, 3, 7, 10], [-14, -2, 2, 5, 10]], SCALE = [0, 3, 5, 7, 10];

export function voice(ctx, out) {
  const node = (Kind, props, ...to) => { const n = new Kind(ctx, props); for (const t of to) n.connect(t); return n; };
  const bus = node(GainNode, { gain: 0 }), long = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
  for (const c of [0, 1]) { const d = long.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.6 * 0.5; }
  const hall = node(ConvolverNode, { buffer: long }, node(GainNode, { gain: 0.5 }, bus)), veil = node(BiquadFilterNode, { type: 'lowpass', frequency: 400, Q: 0.7 }, bus, hall);
  const pad = CHORDS[0].flatMap((n, i) => [-5, 5].map((detune) => { const o = node(OscillatorNode, { type: i ? 'sawtooth' : 'triangle', frequency: hz(n), detune }, node(GainNode, { gain: i ? 0.013 : 0.06 }, veil)); o.start(); return [o, i]; }));
  let next = 0, step = 0, awake = false;
  const bell = (f, loud, at, dry = bus) => { const g = node(GainNode, { gain: 0 }, dry, hall); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.004); g.gain.exponentialRampToValueAtTime(1e-4, at + 1.5); for (const [k, a] of [[1, 1], [2.76, 0.22], [5.4, 0.06]]) { const o = node(OscillatorNode, { frequency: f * k }, node(GainNode, { gain: a }, g)); o.start(at); o.stop(at + 1.5); } };
  const drum = (loud, at) => { const g = node(GainNode, { gain: loud }, bus, hall), o = node(OscillatorNode, { frequency: 78 }, g); o.frequency.exponentialRampToValueAtTime(36, at + 0.22); g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(1e-4, at + 0.5); o.start(at); o.stop(at + 0.5); };
  return {
    beat: 0,
    play({ speed, chain }) {
      const now = ctx.currentTime, fast = Math.min(1, speed / 3000);
      if (!awake) { awake = true; bus.connect(out); bus.gain.cancelScheduledValues(now); bus.gain.setTargetAtTime(0.85, now, 0.15); next = Math.ceil((now + 0.05) / BEAT) * BEAT; step = Math.round(next / BEAT) * 2; }
      veil.frequency.setTargetAtTime(330 + 1500 * fast + Math.min(chain, 20) * 25, now, 0.3);
      // Half beats, laid a little ahead.
      while (next < now + 0.12) {
        const bar = Math.floor(step / 16) % CHORDS.length, chord = CHORDS[bar], half = step % 2;
        if (step % 16 === 0) for (const [o, i] of pad) o.frequency.setTargetAtTime(hz(chord[i]), next, 0.25);
        if (!half) drum(step % 8 === 0 ? 0.3 : 0.12 * fast, next);
        if (Math.random() < 0.12 + 0.6 * fast) bell(hz(chord[1 + ((step * 3) % 4)] + 12 * (1 + (step % 3 === 0))), 0.018 + 0.022 * fast, next, hall);
        next += BEAT / 2; step++;
      }
      this.beat = Math.exp(-((now % BEAT) / BEAT) * 3.2);
    },
    hop(n) { const k = Math.min(n, 19); bell(hz(12 + SCALE[k % 5] + 12 * Math.floor(k / 5) - (k > 9 ? 12 : 0)), 0.13, ctx.currentTime); if (n % 5 === 4) bell(hz(24 + SCALE[k % 5]), 0.05, ctx.currentTime + 0.09); },
    hush() { if (!awake) return; awake = false; this.beat = 0; const now = ctx.currentTime; bus.gain.cancelScheduledValues(now); bus.gain.setTargetAtTime(0, now, 0.12); setTimeout(() => { if (!awake) bus.disconnect(); }, 800); },
  };
}
