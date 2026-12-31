// One bowed glass that sings while one draws, wind, and plucked notes for
// whatever is met. All of it goes through one long hall.

const SCALES = [[0, 3, 5, 7, 10], [0, 2, 5, 7, 9], [0, 2, 3, 7, 10], [0, 2, 4, 7, 9]], ROOTS = [45, 50, 43, 48];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export class Sound {
  constructor(it) { this.it = it; this.mood = 0; this.step = 0; this.last = 0; this.quiet = 0; }
  /** The instruments, made at the first sound that is wanted. */
  get on() {
    const s = this.it.sound(); if (!s) return null;
    if (!this.ctx) this.build(s);
    return s.ctx;
  }
  build({ ctx, out }) {
    this.ctx = ctx;
    const n = ctx.sampleRate * 4.5, room = ctx.createBuffer(2, n, ctx.sampleRate), hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const k = i / n; low += ((Math.random() * 2 - 1) - low) * (0.75 - 0.6 * k); d[i] = low * (1 - k) ** 3 * Math.min(1, i / 900); } }
    const h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
    this.dry = new GainNode(ctx, { gain: 0.8 }); this.wet = new GainNode(ctx, { gain: 0.9 });
    this.dry.connect(out); this.wet.connect(new ConvolverNode(ctx, { buffer: room })).connect(out);
    const noise = new AudioBufferSourceNode(ctx, { buffer: hiss, loop: true });
    this.hiss = hiss;
    this.windTone = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 300, Q: 0.7 }); this.wind = new GainNode(ctx, { gain: 0 });
    noise.connect(this.windTone).connect(this.wind).connect(this.dry);
    // The brush: its hiss on the paper, and the tone it draws out.
    this.hairTone = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2500, Q: 1.1 }); this.hair = new GainNode(ctx, { gain: 0 });
    noise.connect(this.hairTone).connect(this.hair).connect(this.dry); noise.start();
    this.voice = new GainNode(ctx, { gain: 0 }); this.tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 700, Q: 1.5 });
    this.sings = [[1, 'triangle', 0.5], [1.003, 'sawtooth', 0.12], [2.001, 'sine', 0.22], [0.5, 'sine', 0.4]].map(([k, type, g]) => { const o = new OscillatorNode(ctx, { type, frequency: 220 }); o.connect(new GainNode(ctx, { gain: g })).connect(this.tone); o.start(); return [o, k]; });
    this.tone.connect(this.voice); this.voice.connect(this.wet); this.voice.connect(new GainNode(ctx, { gain: 0.35 })).connect(this.dry);
    // What is always there, very low.
    this.bed = new GainNode(ctx, { gain: 0 }); this.bed.gain.setTargetAtTime(0.10, ctx.currentTime, 3); this.bed.connect(this.wet);
    this.drones = [0, 7, 12, 14].map((k, i) => { const o = new OscillatorNode(ctx, { type: i < 2 ? 'triangle' : 'sine', detune: i * 3 - 4 }); o.connect(new GainNode(ctx, { gain: [0.6, 0.35, 0.22, 0.12][i] })).connect(this.bed); o.start(); return [o, k]; });
    this.tune(this.mood);
  }
  tune(mood) { this.mood = mood % 4; if (this.ctx) for (const [o, k] of this.drones) o.frequency.setTargetAtTime(hz(ROOTS[this.mood] - 12 + k), this.ctx.currentTime, 1.2); }
  note(i) { const s = SCALES[this.mood]; return ROOTS[this.mood] + s[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5); }
  /** Once a frame: `v` metres a second, writing or not, how high from 0 to 1. */
  air(v, writes, high, rides) {
    const ctx = this.on; if (!ctx) return;
    const t = ctx.currentTime, k = Math.min(1, v / 85), set = (p, x, s = 0.08) => p.setTargetAtTime(x, t, s);
    set(this.wind.gain, 0.30 * k * k); set(this.windTone.frequency, 180 + 1300 * k * k);
    set(this.hair.gain, writes ? 0.012 + 0.045 * k : 0, 0.05); set(this.hairTone.frequency, 1500 + 2800 * k);
    set(this.voice.gain, writes ? 0.10 : rides ? 0.13 : 0, writes || rides ? 0.12 : 0.35); set(this.tone.frequency, 350 + 1500 * k * (rides ? 1.6 : 1));
    const f = hz(this.note(5 + Math.round(high * 11)));
    for (const [o, m] of this.sings) set(o.frequency, f * m, 0.07);
  }
  pluck(note, loud = 0.2, late = 0, long = 1.4) {
    const ctx = this.on; if (!ctx) return;
    const t = ctx.currentTime + late, g = new GainNode(ctx, { gain: 0 }), f = hz(note);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + long);
    for (const [m, a, type] of [[1, 1, 'sine'], [2.001, 0.35, 'sine'], [3.98, 0.12, 'triangle']]) { const o = new OscillatorNode(ctx, { type, frequency: f * m }); o.connect(new GainNode(ctx, { gain: a })).connect(g); o.start(t); o.stop(t + long); }
    g.connect(this.wet); g.connect(this.dry);
  }
  flower() { const ctx = this.on; if (!ctx) return; this.step = ctx.currentTime - this.last < 2.2 ? this.step + 1 : 0; this.last = ctx.currentTime; this.pluck(this.note(10 + (this.step % 11)), 0.17); }
  bloom() { const ctx = this.on; if (!ctx || ctx.currentTime < this.quiet) return; this.quiet = ctx.currentTime + 0.09; this.pluck(this.note(15 + Math.floor(Math.random() * 8)), 0.05, 0, 2.2); }
  lit() { for (let i = 0; i < 16; i++) this.pluck(this.note(i + 2), 0.15, i * 0.075, 4); this.boom(60, 0.6, 2.5); }
  boom(f, loud, long) {
    const ctx = this.on; if (!ctx) return;
    const t = ctx.currentTime, o = new OscillatorNode(ctx, { frequency: f }), g = new GainNode(ctx, { gain: loud });
    o.frequency.exponentialRampToValueAtTime(f * 0.45, t + long); g.gain.exponentialRampToValueAtTime(0.001, t + long);
    o.connect(g).connect(this.dry); g.connect(this.wet); o.start(); o.stop(t + long);
  }
  splash() {
    const ctx = this.on; if (!ctx) return;
    const t = ctx.currentTime, s = new AudioBufferSourceNode(ctx, { buffer: this.hiss }), f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600 }), g = new GainNode(ctx, { gain: 0.5 });
    f.frequency.exponentialRampToValueAtTime(120, t + 1.1); g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    s.connect(f).connect(g); g.connect(this.wet); g.connect(this.dry); s.start(); s.stop(t + 1.3);
    this.boom(110, 0.5, 1); [4, 2, 0].forEach((n, i) => this.pluck(this.note(5 + n), 0.14, i * 0.13, 2.5));
  }
}
