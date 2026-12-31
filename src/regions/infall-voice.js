// A chord that falls for ever and never gets lower, and strings plucked over it.

const VOICES = 6, SCALE = [0, 2, 4, 7, 9], TICK = 0.755 / 4, LINE = [0, 3, 5, 2, 7, 4, 8, 5];

export function voice(ctx, out) {
  const bed = new GainNode(ctx, { gain: 0 }), veil = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 500, Q: 0.5 }), hall = new DelayNode(ctx, { delayTime: 0.31 }), back = new GainNode(ctx, { gain: 0.42 }), dull = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600 });
  bed.connect(veil).connect(out); hall.connect(dull).connect(back).connect(hall); back.connect(out);
  const falling = [1, 1.5].flatMap((fifth) => Array.from({ length: VOICES }, (_, k) => { const o = new OscillatorNode(ctx, { type: 'triangle', frequency: 60 }), g = new GainNode(ctx, { gain: 0 }); o.connect(g).connect(bed); o.start(); return { o, g, k, fifth }; }));
  let deep = 0, last = ctx.currentTime, next = 0, n = 0, struck = -9;
  const pluck = (step, loud, at) => {
    const f = 196 * 2 ** (SCALE[((step % 5) + 5) % 5] / 12 + Math.floor(step / 5));
    for (const [r, g, life] of [[1, 0.8, 0.9], [2.01, 0.36, 0.45], [5.4, 0.12, 0.12]]) { const o = new OscillatorNode(ctx, { frequency: f * r }), a = new GainNode(ctx, { gain: 0 }); a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(g * loud, at + 0.004); a.gain.exponentialRampToValueAtTime(1e-4, at + life); o.connect(a); a.connect(out); a.connect(hall); o.start(at); o.stop(at + life + 0.02); }
  };
  return {
    get beat() { const t = (ctx.currentTime - struck) / (TICK * 2); return t < 0 || t > 1 ? 0 : (1 - t) ** 2; },
    play({ speed, chain, air, at, awake = 0 }) {
      const now = ctx.currentTime, fast = Math.min(1, speed / 3000), dt = Math.min(0.1, Math.max(0, now - last)); last = now;
      // The faster one goes the faster it falls.
      deep += dt * (0.02 + 0.10 * fast + 0.05 * awake);
      for (const { o, g, k, fifth } of falling) { const x = (((k - deep) % VOICES) + VOICES) % VOICES; o.frequency.setValueAtTime(43.65 * fifth * 2 ** x, now); g.gain.setTargetAtTime(Math.sin((Math.PI * x) / VOICES) ** 2 * (fifth > 1 ? 0.035 : 0.06), now, 0.04); }
      bed.gain.setTargetAtTime(0.75 + 0.35 * fast, now, 0.2); veil.frequency.setTargetAtTime(350 + 1500 * fast + (air ? 500 : 0) + 500 * awake + Math.min(400, Math.max(0, at?.[1] ?? 0)), now, 0.25);
      if (next < now - 0.3) next = now + 0.05;
      while (next < now + 0.12) { const b = n++, t = next; next += TICK; if (b % 4 === 0) struck = t; if (b % 2 === 0 && (b % 4 === 0 || chain > 2 || fast > 0.45 || awake)) pluck(LINE[(b >> 1) % 8] + (b % 64 > 31 ? -1 : 0), 0.030 + 0.03 * fast + 0.008 * Math.min(5, chain), t); }
    },
    hop(k, size = 0) { const at = ctx.currentTime, m = Math.min(k, 16); pluck(m, 0.17, at); if (k > 3) pluck(m + 2, 0.06, at + 0.05); if (size === 2) pluck(m - 5, 0.12, at); },
    hush() { bed.gain.setTargetAtTime(0, ctx.currentTime, 0.2); next = 0; },
  };
}
