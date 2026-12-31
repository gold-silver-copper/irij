// A music box that keeps time with the ride: it plays by itself, faster and
// fuller the better one surfs, and landings are its melody.

const SCALE = [0, 2, 4, 7, 9];
const LINE = [0, 4, 2, 5, 3, 6, 4, 2, 1, 4, 3, 7, 5, 4, 2, 3], BASS = [0, 0, -3, -5];

export class Sound {
  constructor(it) { this.it = it; this.made = null; this.next = 0; this.beat = 0; this.key = 0; }
  get on() { const a = this.it.sound(); if (a && !this.made) this.make(a); return a && this.made; }
  make({ ctx, out }) {
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
    const hiss = (type, frequency, Q) => { const n = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true }), f = new BiquadFilterNode(ctx, { type, frequency, Q }), g = new GainNode(ctx, { gain: 0 }); n.connect(f).connect(g).connect(out); n.start(); return { f, g }; };
    const echo = new DelayNode(ctx, { delayTime: 0.27 }), back = new GainNode(ctx, { gain: 0.35 }), dull = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2200 });
    echo.connect(dull).connect(back).connect(echo); back.connect(out);
    this.made = { ctx, out, noise, wind: hiss('bandpass', 500, 0.6), slide: hiss('bandpass', 1800, 0.8), echo };
    this.next = ctx.currentTime;
  }
  tone(f, loud, life, at, wave = 'sine', wet = true) {
    const { ctx, out, echo } = this.made, o = new OscillatorNode(ctx, { frequency: f, type: wave }), g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.005); g.gain.exponentialRampToValueAtTime(1e-4, at + life);
    o.connect(g); g.connect(out); if (wet) g.connect(echo);
    o.start(at); o.stop(at + life + 0.02);
  }
  note(step, octave = 0) { const n = SCALE.length, s = ((step % n) + n) % n; return 220 * 2 ** ((SCALE[s] + this.key) / 12 + Math.floor(step / n) + octave); }
  /** A wooden bar, struck. */
  bar(step, loud, at) { const f = this.note(step); this.tone(f, loud, 0.5, at); this.tone(f * 3.98, loud * 0.28, 0.12, at); this.tone(f * 10.1, loud * 0.08, 0.04, at, 'sine', false); }

  /** Each frame. `fear` is how near the night is, 0 to 1. */
  play({ speed, ground, chain, fear, asleep, key }) {
    const m = this.on; if (!m) return;
    const t = m.ctx.currentTime, s = Math.min(1, speed / 80);
    this.key = key;
    m.wind.g.gain.setTargetAtTime(asleep ? 0.02 : 0.02 + 0.16 * s * s * (ground ? 0.6 : 1), t, 0.08); m.wind.f.frequency.setTargetAtTime(300 + 1300 * s, t, 0.1);
    m.slide.g.gain.setTargetAtTime(ground && !asleep ? 0.03 + 0.12 * s : 0, t, 0.03); m.slide.f.frequency.setTargetAtTime(900 + 2600 * s, t, 0.05);
    if (this.next < t - 0.3) this.next = t;
    while (this.next < t + 0.12) {
      const b = this.beat++, at = this.next, quick = asleep ? 0.42 : 0.215 - 0.05 * s;
      this.next += quick;
      if (asleep) { if (b % 4 === 0) this.bar(LINE[(b / 4) % 16] - 5, 0.08, at); continue; }
      if (b % 2 === 0 || chain > 2) this.bar(LINE[b % 16] + (chain > 2 && b % 4 === 3 ? 5 : 0), 0.045 + 0.02 * Math.min(4, chain), at);
      if (b % 8 === 0) this.tone(this.note(BASS[(b >> 4) % 4], -2), 0.22, 1.2, at, 'triangle', false);
      if (chain > 0 && b % 4 === 0) this.thump(at, 0.16 + 0.05 * Math.min(4, chain));
      if (fear > 0.05 && b % 4 < 2) this.thump(at, 0.5 * fear, 48);
    }
  }
  thump(at, loud, f = 70) { const { ctx, out } = this.made, o = new OscillatorNode(ctx, { frequency: f * 2 }), g = new GainNode(ctx, { gain: loud }); o.frequency.exponentialRampToValueAtTime(f * 0.6, at + 0.09); g.gain.exponentialRampToValueAtTime(1e-3, at + 0.22); o.connect(g).connect(out); o.start(at); o.stop(at + 0.24); }
  puff(loud, f, life) { const { ctx, out, noise } = this.made, t = ctx.currentTime, n = new AudioBufferSourceNode(ctx, { buffer: noise }), b = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: f }), g = new GainNode(ctx, { gain: loud }); g.gain.exponentialRampToValueAtTime(1e-3, t + life); n.connect(b).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + life); }
  land(chain) { const m = this.on; if (!m) return; const t = m.ctx.currentTime, k = Math.min(chain, 10) - 1; this.thump(t, 0.7, 62); this.puff(0.22, 2600, 0.16); [0, 2, 4].forEach((s, i) => this.bar(k + s + 3, 0.26, t + i * 0.055)); }
  soft() { if (this.on) { this.thump(this.made.ctx.currentTime, 0.4); this.puff(0.16, 1400, 0.14); } }
  bad() { if (this.on) { const t = this.made.ctx.currentTime; this.thump(t, 0.9, 44); this.puff(0.5, 700, 0.3); this.tone(this.note(-4), 0.12, 0.3, t, 'triangle'); this.tone(this.note(-4) * 1.06, 0.12, 0.3, t, 'triangle'); } }
  gate() { if (this.on) { const t = this.made.ctx.currentTime; [0, 2, 4, 5].forEach((s, i) => this.bar(s + 2, 0.22, t + i * 0.06)); } }
  record() { if (this.on) { const t = this.made.ctx.currentTime; [0, 2, 4, 5, 7, 9, 10].forEach((s, i) => this.bar(s + 2, 0.24, t + i * 0.07)); } }
}
