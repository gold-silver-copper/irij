// The Moons' music: a music box in the dark, wound up by how fast one goes. Four
// slow chords, a soft bass on the beat, bells that turn about each other in
// threes and fours, and thin air rushing past.

const BEAT = 60 / 159, EIGHTH = BEAT / 2, hz = (n) => 220 * 2 ** (n / 12);
/** The chords, each for four bars' half: a root, and what is laid over it. */
const CHORDS = [[-24, [0, 4, 7, 11, 14]], [-27, [-3, 4, 7, 12, 16]], [-20, [-3, 4, 9, 12, 16]], [-17, [-5, 2, 7, 11, 14]]];
/** Five tones that sound well over all four. */
const SCALE = [0, 2, 4, 7, 11], tone = (n) => SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5);

export function voice(ctx, out) {
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const main = gain(0, out), wet = gain(0.42, main), echo = ctx.createDelay(1), back = gain(0.36, echo), dim = ctx.createBiquadFilter();
  echo.delayTime.value = BEAT * 1.5; dim.type = 'lowpass'; dim.frequency.value = 2600; echo.connect(dim); dim.connect(back); dim.connect(wet);
  const both = gain(1, main); both.connect(echo);
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const band = ctx.createBiquadFilter(), wind = gain(0, main); band.type = 'bandpass'; band.Q.value = 0.8; band.connect(wind);
  let noise = null, on = false, step = 0, next = 0, pace = 0, sleep = 0;

  const note = (f, at, loud, long, to, type = 'sine', rise = 0.004) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + rise); g.gain.exponentialRampToValueAtTime(1e-4, at + long); o.connect(g); g.connect(to); o.start(at); o.stop(at + long + 0.02); return o; };
  const bell = (n, at, loud, long = 1.1) => { note(hz(n), at, loud, long, both); note(hz(n) * 3.01, at, loud * 0.22, long * 0.45, both); note(hz(n) * 6.3, at, loud * 0.07, long * 0.2, both); };
  const thud = (at, loud) => { const o = note(120, at, loud, 0.2, main, 'sine', 0.003); o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(44, at + 0.12); };
  const lay = (at, awake) => {
    const [root, chord] = CHORDS[Math.floor(step / 32) % 4], s = step % 32, fast = pace;
    if (s === 0) { for (const n of chord) for (const by of [0.9985, 1.0015]) note(hz(n - 12) * by, at, 0.016, 7.4, both, 'triangle', 1.2); }
    if (s % 8 === 0 || (fast > 0.35 && s % 8 === 3) || (fast > 0.65 && s % 8 === 6)) note(hz(root + (s % 16 === 14 ? 7 : 0)), at, 0.13, 0.7, main, 'triangle', 0.01);
    if (fast > 0.2 && s % 4 === 0) thud(at, 0.10 + 0.14 * fast);
    // Three against four: two rounds of the box that meet again every other bar.
    if (s % 3 === 0 || fast > 0.55) bell(chord[(step * 2) % 5] + 12, at, 0.035 + 0.022 * fast);
    if (s % 4 === 2) bell(chord[(step >> 2) % 5] + 24, at, 0.026 + 0.012 * fast, 1.5);
    if (fast > 0.75 && s % 2) bell(tone(step % 7 + 5) + 12, at, 0.018, 0.5);
    if (awake > 0.5 && s % 8 === 4) { const n = tone([9, 7, 8, 5, 6, 7, 4, 5][Math.floor(step / 8) % 8]); bell(n + 12, at, 0.055, 2.4); note(hz(n), at, 0.03, 1.6, both, 'triangle', 0.06); }
  };
  return {
    beat: 0,
    play({ speed, air, surf, awake = 0 }) {
      const now = ctx.currentTime;
      if (!on) { on = true; clearTimeout(sleep); main.gain.cancelScheduledValues(now); main.gain.setTargetAtTime(0.9, now, 0.12); next = now + 0.06; step = Math.ceil(step / 8) * 8; if (!noise) { noise = ctx.createBufferSource(); noise.buffer = hiss; noise.loop = true; noise.connect(band); noise.start(); } }
      pace += (Math.min(1, speed / 2600) - pace) * 0.03;
      if (next < now - 0.3) next = now + 0.03;
      while (next < now + 0.14) { lay(next, awake); next += EIGHTH; step++; }
      band.frequency.setTargetAtTime(350 + speed * 0.55, now, 0.1); wind.gain.setTargetAtTime(Math.min(0.10, speed * speed * 9e-9) * (air ? 1 : surf ? 0.7 : 0.4), now, 0.12);
      const since = (next - now) / BEAT - (step % 2) / 2, p = 1 - (((since % 1) + 1) % 1); this.beat = (1 - p) ** 2;
    },
    /** A bell a step higher at every hop, up two octaves and round again. */
    hop(n) { bell(tone((n - 1) % 11) + 12, ctx.currentTime + 0.005, 0.12, 1.3); },
    hush() {
      this.beat = 0; if (!on) return; on = false;
      const now = ctx.currentTime; main.gain.cancelScheduledValues(now); main.gain.setTargetAtTime(0, now, 0.12);
      sleep = setTimeout(() => { if (!on && noise) { noise.stop(); noise.disconnect(); noise = null; } }, 900);
    },
  };
}
