// The band. Every voice is struck at a time of the audio clock, on the bus of
// its layer, and the layers are opened and shut by how well one rides.

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export const LAYERS = ['kick', 'hat', 'bass', 'clap', 'pad', 'arp', 'full', 'lead'];

export class Synth {
  constructor({ ctx, out }) {
    this.ctx = ctx;
    this.all = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 18000, Q: 0.5 }); this.level = new GainNode(ctx, { gain: 1 });
    this.all.connect(this.level).connect(out);
    // What gives way to the kick.
    this.duck = new GainNode(ctx); this.duck.connect(this.all);
    const rate = ctx.sampleRate, hall = ctx.createBuffer(2, rate * 2.6, rate), hiss = ctx.createBuffer(1, rate * 2, rate);
    for (let c = 0; c < 2; c++) { const d = hall.getChannelData(c); let low = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; low += (Math.random() * 2 - 1 - low) * (0.8 - 0.62 * k); d[i] = low * (1 - k) ** 3.2; } }
    const h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
    this.hiss = hiss;
    this.hall = new GainNode(ctx, { gain: 0.5 });
    this.hall.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 220 })).connect(new ConvolverNode(ctx, { buffer: hall })).connect(this.duck);
    // Echoes of a dotted eighth, from side to side.
    this.echo = new GainNode(ctx, { gain: 0.42 });
    this.lines = [-0.6, 0.6].map((pan) => { const d = new DelayNode(ctx, { maxDelayTime: 1.5, delayTime: 0.36 }), p = new StereoPannerNode(ctx, { pan }); d.connect(p).connect(this.duck); d.connect(new GainNode(ctx, { gain: 0.3 })).connect(this.hall); return d; });
    const f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1700, Q: 0.4 });
    this.echo.connect(this.lines[0]); this.lines[0].connect(f).connect(new GainNode(ctx, { gain: 0.62 })).connect(this.lines[1]); this.lines[1].connect(new GainNode(ctx, { gain: 0.5 })).connect(this.lines[0]);
    this.bus = Object.fromEntries(LAYERS.map((k) => [k, new GainNode(ctx, { gain: k === 'kick' || k === 'lead' ? 1 : 0 })]));
    for (const k of LAYERS) this.bus[k].connect(['kick', 'hat', 'clap'].includes(k) ? this.all : this.duck);
    this.bus.clap.connect(new GainNode(ctx, { gain: 0.3 })).connect(this.hall);
    this.bus.pad.connect(new GainNode(ctx, { gain: 0.5 })).connect(this.hall);
    this.bus.arp.connect(new GainNode(ctx, { gain: 0.35 })).connect(this.echo);
    this.bus.full.connect(new GainNode(ctx, { gain: 0.5 })).connect(this.echo); this.bus.full.connect(new GainNode(ctx, { gain: 0.4 })).connect(this.hall);
    this.bus.lead.connect(new GainNode(ctx, { gain: 0.55 })).connect(this.echo); this.bus.lead.connect(new GainNode(ctx, { gain: 0.35 })).connect(this.hall);
  }
  /** The layers' loudness by name, how open the whole is (0 to 1), and the length of a beat. */
  mix(levels, open, beat) {
    const t = this.ctx.currentTime;
    for (const k of LAYERS) this.bus[k].gain.setTargetAtTime(levels[k], t, 0.09);
    this.all.frequency.setTargetAtTime(260 * 70 ** open, t, 0.07);
    this.lines.forEach((d) => d.delayTime.setTargetAtTime(beat * 0.75, t, 0.2));
  }
  env(t, peak, attack, decay) { const g = new GainNode(this.ctx, { gain: 0 }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.setTargetAtTime(0, t + attack, decay / 4); return g; }
  osc(type, f, t, end, detune = 0) { const o = new OscillatorNode(this.ctx, { type, frequency: f, detune }); o.start(t); o.stop(end); return o; }
  noise(t, end) { const s = new AudioBufferSourceNode(this.ctx, { buffer: this.hiss, loop: true }); s.start(t, Math.random()); s.stop(end); return s; }
  filter(type, frequency, Q = 0.7) { return new BiquadFilterNode(this.ctx, { type, frequency, Q }); }

  kick(t, loud = 1, beat = 0.48, bare = false) {
    const o = this.osc('sine', 52, t, t + 0.5), g = this.env(t, 0.84 * loud, 0.002, bare ? 0.30 : 0.42);
    o.frequency.setValueAtTime(bare ? 95 : 190, t); o.frequency.exponentialRampToValueAtTime(bare ? 48 : 62, t + 0.045); o.frequency.exponentialRampToValueAtTime(43, t + 0.28);
    o.connect(g).connect(this.bus.kick);
    if (!bare) { const n = this.noise(t, t + 0.03), c = this.env(t, 0.34 * loud, 0.001, 0.014); n.connect(this.filter('highpass', 2200)).connect(c).connect(this.bus.kick); }
    const d = this.duck.gain; d.cancelScheduledValues(t); d.setValueAtTime(1 - 0.78 * loud, t); d.linearRampToValueAtTime(1, t + beat * 0.62);
  }
  hat(t, loud, open) { const n = this.noise(t, t + 0.3), g = this.env(t, 0.40 * loud, 0.001, open ? 0.2 : 0.045); n.connect(this.filter('highpass', open ? 7200 : 8800, 1.2)).connect(g).connect(this.bus.hat); }
  clap(t) {
    const f = this.filter('bandpass', 1450, 1.1), n = this.noise(t, t + 0.4), g = new GainNode(this.ctx, { gain: 0 });
    for (const [k, v] of [[0, 0.9], [0.011, 0.75], [0.023, 1.1]]) { g.gain.setValueAtTime(v, t + k); g.gain.exponentialRampToValueAtTime(0.09, t + k + 0.010); }
    g.gain.setValueAtTime(0.8, t + 0.034); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    n.connect(f).connect(g).connect(this.bus.clap);
  }
  roll(t, k) { const n = this.noise(t, t + 0.16), g = this.env(t, 0.20 + 0.45 * k, 0.001, 0.09); n.connect(this.filter('bandpass', 900 + 2600 * k, 0.8)).connect(g); g.connect(this.bus.clap); const o = this.osc('triangle', 170 + 130 * k, t, t + 0.1), q = this.env(t, 0.16, 0.001, 0.06); o.connect(q).connect(this.bus.clap); }
  tom(t, m) { const f = hz(m), o = this.osc('sine', f, t, t + 0.3), g = this.env(t, 0.30, 0.002, 0.16); o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); o.connect(g).connect(this.bus.full); }
  bass(t, m, long) {
    const f = hz(m), end = t + long + 0.12, low = this.filter('lowpass', 200, 7), g = new GainNode(this.ctx, { gain: 0 });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.36, t + 0.006); g.gain.setTargetAtTime(0.25, t + 0.01, 0.08); g.gain.setTargetAtTime(0, t + long * 0.85, 0.025);
    low.frequency.setValueAtTime(120, t); low.frequency.exponentialRampToValueAtTime(1150, t + 0.012); low.frequency.exponentialRampToValueAtTime(230, t + Math.min(long, 0.3));
    this.osc('sawtooth', f, t, end, -5).connect(new GainNode(this.ctx, { gain: 0.6 })).connect(low); this.osc('square', f, t, end, 6).connect(new GainNode(this.ctx, { gain: 0.35 })).connect(low);
    low.connect(g); this.osc('sine', f, t, end).connect(new GainNode(this.ctx, { gain: 0.9 })).connect(g); g.connect(this.bus.bass);
  }
  pad(t, notes, long, bright) {
    const low = this.filter('lowpass', 420, 0.8), g = new GainNode(this.ctx, { gain: 0 }), end = t + long + 0.9;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.105, t + 0.35); g.gain.setValueAtTime(0.105, t + long - 0.05); g.gain.linearRampToValueAtTime(0, end);
    low.frequency.setValueAtTime(350 + 500 * bright[0], t); low.frequency.linearRampToValueAtTime(350 + 3600 * bright[1], t + long);
    notes.forEach((m, i) => { const p = new StereoPannerNode(this.ctx, { pan: (i / 3 - 0.5) * 1.3 }); for (const d of [-9, 8]) this.osc('sawtooth', hz(m), t, end, d + i).connect(p); p.connect(low); });
    low.connect(g).connect(this.bus.pad);
  }
  stab(t, notes) {
    const low = this.filter('lowpass', 900, 3), g = this.env(t, 0.14, 0.003, 0.2);
    low.frequency.setValueAtTime(2600, t); low.frequency.exponentialRampToValueAtTime(420, t + 0.18);
    for (const m of notes) this.osc('sawtooth', hz(m), t, t + 0.4, (m % 5) * 3 - 6).connect(low);
    low.connect(g).connect(this.bus.full);
  }
  arp(t, m, loud, cut) { const low = this.filter('lowpass', 700 + 2600 * cut, 4), g = this.env(t, 0.17 * loud, 0.002, 0.13); this.osc('square', hz(m), t, t + 0.25).connect(low).connect(g).connect(this.bus.arp); }
  lead(t, m, long, loud = 1) {
    const f = hz(m), g = this.env(t, 0.40 * loud, 0.003, 0.26 + long * 0.55), end = t + 1.1, fm = this.osc('sine', f * 2, t, end), depth = this.env(t, f * 1.6, 0.001, 0.2), o = this.osc('triangle', f, t, end), low = this.filter('lowpass', 4200);
    fm.connect(depth).connect(o.frequency); o.connect(low); this.osc('sine', f / 2, t, end).connect(new GainNode(this.ctx, { gain: 0.35 })).connect(low); low.connect(g).connect(this.bus.lead);
  }
  /** Wind that rises through a build, and stops dead at its end. */
  riser(t, long) {
    const n = this.noise(t, t + long), f = this.filter('bandpass', 300, 1.6), g = new GainNode(this.ctx, { gain: 0.0001 }), o = this.osc('sawtooth', 110, t, t + long), og = new GainNode(this.ctx, { gain: 0.0001 }), lp = this.filter('lowpass', 1400);
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + long); g.gain.exponentialRampToValueAtTime(0.42, t + long);
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(440, t + long); og.gain.exponentialRampToValueAtTime(0.09, t + long);
    n.connect(f).connect(g).connect(this.duck); o.connect(lp).connect(og).connect(this.duck);
  }
  crash(t, loud) {
    const n = this.noise(t, t + 3), g = this.env(t, 0.40 * loud, 0.002, 2.1); n.connect(this.filter('highpass', 4200)).connect(g); g.connect(this.all); g.connect(this.hall);
    const o = this.osc('sine', 80, t, t + 1.6), b = this.env(t, 0.5 * loud, 0.004, 1.3); o.frequency.exponentialRampToValueAtTime(29, t + 1.1); o.connect(b).connect(this.all);
  }
  /** At once, for the hand: struck well, or into something, or into nothing. */
  hand(kind, m) {
    const t = this.ctx.currentTime + 0.001;
    if (kind === 'hit') { const n = this.noise(t, t + 0.4), f = this.filter('lowpass', 3000), g = this.env(t, 0.45, 0.001, 0.3); f.frequency.exponentialRampToValueAtTime(160, t + 0.3); n.connect(f).connect(g).connect(this.level); return; }
    if (kind === 'off') { const o = this.osc('square', 92, t, t + 0.08), g = this.env(t, 0.06, 0.001, 0.05); o.connect(this.filter('lowpass', 700)).connect(g).connect(this.level); return; }
    const n = this.noise(t, t + 0.08), g = this.env(t, 0.13, 0.001, 0.03); n.connect(this.filter('bandpass', 3200, 1.5)).connect(g).connect(this.level);
    if (kind === 'best') [m, m + 7].forEach((k, i) => { const o = this.osc('sine', hz(k + 12), t, t + 0.4), q = this.env(t + i * 0.02, 0.06, 0.002, 0.24); o.connect(q); q.connect(this.level); q.connect(this.hall); });
  }
  /** The end: everything runs down like a stopped record, and one thin tone is left. */
  stop() {
    const t = this.ctx.currentTime, o = this.osc('sine', 440, t + 0.25, t + 30), g = new GainNode(this.ctx, { gain: 0.05 });
    this.all.frequency.cancelScheduledValues(t); this.all.frequency.setTargetAtTime(60, t, 0.12);
    o.connect(g).connect(this.level); this.tone = { o, g };
  }
  begin() { const t = this.ctx.currentTime; if (this.tone) { this.tone.g.gain.setTargetAtTime(0, t, 0.02); this.tone.o.stop(t + 0.2); this.tone = null; } this.duck.gain.cancelScheduledValues(t); this.duck.gain.setValueAtTime(1, t); this.level.gain.setValueAtTime(1, t); }
  /** Lets everything already asked of the band fall silent, for a new beginning. */
  hush() { this.level.gain.setTargetAtTime(0, this.ctx.currentTime, 0.012); }
}
