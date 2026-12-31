// A music box of wood that keeps time with who hops: it plays by itself, fuller
// the faster one goes and the longer the row of hops, and every hop is its melody.

const SCALE = [0, 2, 4, 7, 9], LINE = [0, 4, 2, 5, 3, 6, 4, 2, 1, 4, 3, 7, 5, 4, 2, 3], BASS = [0, -3, -5, -2];
/** An eighth note: four of them to a hop. */
const TICK = 0.755 / 4;

export function voice(ctx, all) {
  const out = new GainNode(ctx, { gain: 0.72 }); out.connect(all);
  const echo = new DelayNode(ctx, { delayTime: TICK * 1.5 }), back = new GainNode(ctx, { gain: 0.34 }), dull = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2300 });
  echo.connect(dull).connect(back).connect(echo); back.connect(out);
  let next = 0, n = 0, struck = -9;
  const tone = (f, loud, life, at, type = 'sine', wet = true) => {
    const o = new OscillatorNode(ctx, { frequency: f, type }), g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.004); g.gain.exponentialRampToValueAtTime(1e-4, at + life);
    o.connect(g); g.connect(out); if (wet) g.connect(echo);
    o.start(at); o.stop(at + life + 0.02);
  };
  const note = (k, octave = 0) => 220 * 2 ** (SCALE[((k % 5) + 5) % 5] / 12 + Math.floor(k / 5) + octave);
  const bar = (k, loud, at) => { const f = note(k); tone(f, loud, 0.5, at); tone(f * 3.98, loud * 0.28, 0.12, at); tone(f * 10.1, loud * 0.07, 0.04, at, 'sine', false); };
  const drum = (at, loud) => { const o = new OscillatorNode(ctx, { frequency: 130 }), g = new GainNode(ctx, { gain: loud }); o.frequency.exponentialRampToValueAtTime(44, at + 0.09); g.gain.exponentialRampToValueAtTime(1e-3, at + 0.2); o.connect(g).connect(out); o.start(at); o.stop(at + 0.22); };
  return {
    get beat() { const t = (ctx.currentTime - struck) / (TICK * 2); return t < 0 || t > 1 ? 0 : (1 - t) ** 2; },
    play({ speed, chain, awake = 0 }) {
      const now = ctx.currentTime, fast = Math.min(1, speed / 2600), full = Math.min(4, chain * 0.5) + awake * 1.5;
      if (next < now - 0.3) next = now + 0.05;
      while (next < now + 0.12) {
        const b = n++, at = next; next += TICK;
        if (b % 2 === 0 || full + fast * 3 > 2) bar(LINE[b % 16] + (full > 2 && b % 4 === 3 ? 5 : 0), (0.035 + 0.012 * full + 0.03 * fast) * (b % 4 ? 0.8 : 1), at);
        if (b % 16 === 0) tone(110 * 2 ** (BASS[(b >> 4) % 4] / 12), 0.13, 2.2, at, 'triangle', false);
        if (b % 4 === 0) { struck = at; if (full > 0.4 || fast > 0.4) drum(at, 0.10 + 0.035 * full); }
        if (awake && b % 32 === 0) [0, 2, 4].forEach((k) => tone(note(k + 5), 0.022 * awake, 5, at, 'triangle'));
      }
    },
    hop(k, size = 0) { const at = ctx.currentTime, m = Math.min(k, 16); bar(m + 2, 0.19, at); bar(m + 4, 0.08, at + 0.05); drum(at, 0.2); if (size === 2) bar(m - 3, 0.12, at); },
    hush() { next = 0; },
  };
}
