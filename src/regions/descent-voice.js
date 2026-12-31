// What is heard under the red sun: a drum and a bass at the pace of the hops,
// dry and few, that open with the speed; and for every hop the next note.

const BEAT = 60 / 159, SIXTEENTH = BEAT / 4, ROOTS = [0, 0, -4, -4, 3, 3, -2, -2], SCALE = [0, 3, 5, 7, 10];
const note = (n) => 55 * 2 ** (n / 12);

export function voice(ctx, out) {
  const all = new GainNode(ctx, { gain: 0.5 }), echo = new DelayNode(ctx, { delayTime: BEAT * 0.75 }), again = new GainNode(ctx, { gain: 0.4 }), noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  all.connect(out); echo.connect(again).connect(echo); echo.connect(new GainNode(ctx, { gain: 0.5 })).connect(all);
  let next = 0, from = 0, step = 0, open = 0, awake = 0;
  const tone = (type, n, when, loud, long, to = all, cut = 0) => {
    const o = new OscillatorNode(ctx, { type, frequency: note(n) }), g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(loud, when + 0.004); g.gain.setTargetAtTime(0, when + 0.01, long);
    (cut ? o.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cut, Q: 6 })) : o).connect(g).connect(to); o.start(when); o.stop(when + long * 7);
    return o;
  };
  const tick = (pitch, loud, long, when) => { const s = new AudioBufferSourceNode(ctx, { buffer: noise }), g = new GainNode(ctx, { gain: loud }); g.gain.setTargetAtTime(0, when, long); s.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: pitch, Q: 1 })).connect(g).connect(all); s.start(when, Math.random() * 0.8); s.stop(when + long * 7); };
  return {
    beat: 0,
    play({ speed, air, surf, chain, awake: up = 0 }) {
      const now = ctx.currentTime; awake = up;
      open += (Math.min(1, speed / 2900) - open) * 0.05;
      // After a silence it begins anew, on the one.
      if (next < now - 0.1) { next = from = now + 0.03; step = 0; }
      while (next < now + 0.1) {
        const k = step % 16, root = ROOTS[(step >> 4) % 8], t = next;
        if (k % 4 === 0) { const o = tone('sine', 0, t, 0.55, 0.075); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(41, t + 0.1); }
        if (k % 4 === 2 && !air) tick(7200, 0.10 + 0.12 * open, 0.014, t);
        if (k === 4 || k === 12) tick(1700, 0.16 + 0.12 * open, 0.03, t);
        if (surf && k % 2) tick(4200, 0.05 + 0.08 * open, 0.02, t);
        if (k % 4) tone('sawtooth', root + (k % 8 === 6 ? 12 : 0), t, 0.16, 0.06, all, 170 + 1500 * open ** 1.5 + (air ? 300 : 0));
        if (chain > 3 && k % 6 === 0) tone('triangle', root + 24 + SCALE[(step * 3 + chain) % 5], t, 0.07, 0.10, echo);
        if (awake > 0.5 && k % 8 === 0) for (const n of [12, 19, 24]) tone('sawtooth', root + n, t, 0.035, 0.22, echo, 900 + 1400 * open);
        next += SIXTEENTH; step++;
      }
      this.beat = Math.max(0, 1 - ((((now - from) / BEAT) % 1) + 1) % 1) ** 3;
    },
    hop(n) { const t = ctx.currentTime, k = Math.min(n, 15), m = ROOTS[(step >> 4) % 8] % 12 + 24 + SCALE[k % 5] + 12 * Math.floor(k / 5); tone('triangle', m, t, 0.24, 0.13); tone('square', m + 12, t, 0.035, 0.05, echo); if (n % 8 === 0) tone('triangle', m - 12, t, 0.2, 0.3, echo); },
    hush() { this.beat = 0; },
  };
}
