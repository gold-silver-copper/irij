// The music of Spires: an organ in the fog, a low bell on the bar, plucked
// notes that run up the tower with whoever does.

const hz = (n) => 110 * 2 ** (n / 12), BEAT = 0.755;
const CHORDS = [[0, 7, 12, 15, 22], [-4, 3, 8, 15, 20], [-2, 5, 10, 14, 17], [-5, 2, 7, 14, 19], [0, 7, 15, 19, 24], [3, 10, 15, 19, 22], [-4, 8, 12, 15, 19], [-5, 7, 11, 14, 17]], SCALE = [0, 3, 5, 7, 10];

export function voice(ctx, out) {
  const node = (Kind, props, ...to) => { const n = new Kind(ctx, props); for (const t of to) n.connect(t); return n; };
  const bus = node(GainNode, { gain: 0 }), long = ctx.createBuffer(2, ctx.sampleRate * 3.4, ctx.sampleRate);
  for (const c of [0, 1]) { const d = long.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3 * 0.5; }
  const hall = node(ConvolverNode, { buffer: long }, node(GainNode, { gain: 0.6 }, bus)), veil = node(BiquadFilterNode, { type: 'lowpass', frequency: 500 }, bus, hall);
  // Each pipe three stops high.
  const pipes = CHORDS[0].flatMap((n, i) => [1, 2, 4].map((m) => { const o = node(OscillatorNode, { type: m === 1 ? 'triangle' : 'sine', frequency: hz(n) * m }, node(GainNode, { gain: 0.036 / m }, veil)); o.start(); return [o, i, m]; }));
  let next = 0, step = 0, awake = false;
  const pluck = (f, loud, at) => { const g = node(GainNode, { gain: 0 }, bus, hall); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.004); g.gain.exponentialRampToValueAtTime(1e-4, at + 0.9); for (const [k, a] of [[1, 1], [2, 0.4], [3.01, 0.18]]) { const o = node(OscillatorNode, { frequency: f * k }, node(GainNode, { gain: a }, g)); o.start(at); o.stop(at + 0.9); } };
  const toll = (f, loud, at) => { const g = node(GainNode, { gain: 0 }, bus, hall); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.01); g.gain.exponentialRampToValueAtTime(1e-4, at + 2.6); for (const [k, a] of [[1, 1], [2.01, 0.5], [2.41, 0.35], [3.9, 0.15]]) { const o = node(OscillatorNode, { frequency: f * k }, node(GainNode, { gain: a }, g)); o.start(at); o.stop(at + 2.6); } };
  return {
    beat: 0,
    play({ speed, chain }) {
      const now = ctx.currentTime, fast = Math.min(1, speed / 3000);
      if (!awake) { awake = true; bus.connect(out); bus.gain.cancelScheduledValues(now); bus.gain.setTargetAtTime(0.85, now, 0.15); next = Math.ceil((now + 0.05) / BEAT) * BEAT; step = Math.round(next / BEAT) * 2; }
      veil.frequency.setTargetAtTime(380 + 1700 * fast + Math.min(chain, 20) * 30, now, 0.3);
      while (next < now + 0.12) {
        const chord = CHORDS[Math.floor(step / 16) % CHORDS.length];
        if (step % 16 === 0) { for (const [o, i, m] of pipes) o.frequency.setTargetAtTime(hz(chord[i]) * m, next, 0.08); toll(hz(chord[0]) / 2, 0.16, next); }
        else if (step % 4 === 0) toll(hz(chord[0]) / 2, 0.05, next);
        if (fast > 0.25 || step % 4 === 2) pluck(hz(chord[[1, 2, 3, 4, 3, 2, 4, 3][step % 8]] + (fast > 0.7 && step % 4 === 3 ? 12 : 0)), 0.022 + 0.05 * fast, next);
        next += BEAT / 2; step++;
      }
      this.beat = Math.exp(-((now % BEAT) / BEAT) * 3);
    },
    hop(n) { const k = Math.min(n, 19), chord = CHORDS[Math.floor(step / 16) % CHORDS.length]; pluck(hz(12 + SCALE[k % 5] + 12 * Math.floor(k / 5) - (k > 14 ? 12 : 0)), 0.15, ctx.currentTime); if (n % 5 === 4) pluck(hz(chord[3] + 12), 0.08, ctx.currentTime + 0.08); },
    hush() { if (!awake) return; awake = false; this.beat = 0; const now = ctx.currentTime; bus.gain.cancelScheduledValues(now); bus.gain.setTargetAtTime(0, now, 0.12); setTimeout(() => { if (!awake) bus.disconnect(); }, 800); },
  };
}
