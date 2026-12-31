// Everything one hears is noise in a filter, and a few bells.

export class Sound {
  constructor() {
    // The noise is made while the title stands, so that pressing Play costs nothing.
    const n = 48000 * 3; this.on = null; this.hiss = new Float32Array(n); this.rumble = new Float32Array(n); let low = 0;
    for (let i = 0; i < n; i++) { this.hiss[i] = Math.random() * 2 - 1; low = (low + 0.02 * this.hiss[i]) / 1.02; this.rumble[i] = low * 3.2 * Math.min(1, i / 9000, (n - i) / 9000); }
  }

  start({ ctx, out }) {
    const held = (d) => { const b = ctx.createBuffer(1, d.length, 48000); b.copyToChannel(d, 0); return b; }, white = held(this.hiss), deep = held(this.rumble);
    const loop = (buffer, rate = 1) => { const s = new AudioBufferSourceNode(ctx, { buffer, loop: true, playbackRate: rate }); s.start(); return s; };
    const voice = (source, type, frequency, Q) => { const f = new BiquadFilterNode(ctx, { type, frequency, Q }), g = new GainNode(ctx, { gain: 0 }), p = new StereoPannerNode(ctx); source.connect(f).connect(g).connect(p).connect(out); return { f, g, p }; };
    this.on = { ctx, out, white, wind: voice(loop(white), 'bandpass', 500, 0.6), snow: voice(loop(white, 0.8), 'bandpass', 1800, 0.8), roar: voice(loop(deep, 0.7), 'lowpass', 120, 0.4), roar2: voice(loop(deep, 1.7), 'lowpass', 380, 0.3) };
    // A low chord the night hums; it opens with speed.
    const pad = new GainNode(ctx, { gain: 0 }), soft = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 300, Q: 2 }); pad.connect(soft).connect(out);
    for (const [f, t] of [[73.42, -4], [110, 5], [146.83, 3], [174.61, -6], [220, 4]]) { const o = new OscillatorNode(ctx, { type: 'sawtooth', frequency: f, detune: t }), g = new GainNode(ctx, { gain: 0.18 }); o.connect(g).connect(pad); o.start(); }
    Object.assign(this.on, { pad, soft });
  }
  /** Once a frame. */
  move(sound, r) {
    if (!sound) return;
    if (!this.on) this.start(sound);
    const { ctx, wind, snow, roar, roar2, pad, soft } = this.on, t = ctx.currentTime, to = (p, v, k = 0.07) => p.setTargetAtTime(v, t, k), v = r.speed;
    to(wind.g.gain, r.dead ? 0.02 : Math.min(0.42, (v / 60) ** 1.7 * (r.air ? 0.75 : 0.5))); to(wind.f.frequency, 260 + v * 17 + (r.air ? 260 : 0));
    const cut = r.air || r.dead ? 0 : Math.min(1, Math.abs(r.lean) * (0.25 + r.held * 0.7)) * Math.min(1, v / 25);
    to(snow.g.gain, r.air || r.dead ? 0 : 0.035 + cut * 0.34, 0.03); to(snow.f.frequency, (r.ice > 0.5 ? 3400 : 900) + v * 18 + Math.min(r.held, 1.5) * 900 * cut); to(snow.p.pan, r.lean * 0.35);
    const near = r.dead ? 1.25 : Math.max(0, Math.min(1, 1 - r.gap / 165)) ** 1.4;
    to(roar.g.gain, 0.35 + near * 2.2, 0.15); to(roar.f.frequency, 80 + near * 170); to(roar2.g.gain, near * near * 1.3, 0.15);
    to(pad.gain, r.dead ? 0.03 : 0.055 + r.flow * 0.012, 0.4); to(soft.frequency, 200 + v * 9 + r.flow * 130, 0.3);
  }
  bell(f, at = 0, loud = 0.12, long = 0.7) {
    const { ctx, out } = this.on, t = ctx.currentTime + at, g = new GainNode(ctx, { gain: 0 }); g.connect(out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.006); g.gain.exponentialRampToValueAtTime(1e-4, t + long);
    for (const [k, a] of [[1, 1], [2.76, 0.28], [5.4, 0.1]]) { const o = new OscillatorNode(ctx, { frequency: f * k }); o.connect(new GainNode(ctx, { gain: a })).connect(g); o.start(t); o.stop(t + long); }
  }
  puff(frequency, loud, long, pan = 0, to = frequency) {
    const { ctx, out, white } = this.on, t = ctx.currentTime, s = new AudioBufferSourceNode(ctx, { buffer: white, loop: true }), f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency, Q: 0.8 }), g = new GainNode(ctx, { gain: loud });
    f.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.exponentialRampToValueAtTime(1e-4, t + long);
    s.connect(f).connect(g).connect(new StereoPannerNode(ctx, { pan })).connect(out); s.start(t, Math.random() * 2); s.stop(t + long);
  }
  thump(loud, f = 90) {
    const { ctx, out } = this.on, t = ctx.currentTime, o = new OscillatorNode(ctx, { frequency: f }), g = new GainNode(ctx, { gain: loud });
    o.frequency.exponentialRampToValueAtTime(34, t + 0.16); g.gain.exponentialRampToValueAtTime(1e-4, t + 0.3); o.connect(g).connect(out); o.start(t); o.stop(t + 0.3);
  }
  tell(sound, [what, a, b, c]) {
    if (!sound || !this.on) return;
    const scale = [293.66, 349.23, 440, 523.25, 587.33, 698.46, 880];
    if (what === 'snap') { this.puff(1400, 0.35, 0.22, 0, 3600); this.bell(scale[Math.min(6, b)], 0, 0.05 + 0.05 * a, 0.5); }
    else if (what === 'jump') { this.puff(500, 0.3 + 0.3 * a, 0.25, 0, 1800); this.thump(0.25 + 0.3 * a, 120); }
    else if (what === 'clean') { this.thump(0.55, 85); this.puff(900, 0.5, 0.3, 0, 300); if (b || c) for (let i = 0; i < 2 + b / 180; i++) this.bell(scale[Math.min(6, 2 + i)], i * 0.06, 0.11, 0.9); }
    else if (what === 'thud') { this.thump(0.3); this.puff(700, 0.22, 0.2, 0, 300); }
    else if (what === 'sketchy' || what === 'wash') this.puff(2400, 0.4, 0.35, 0, 700);
    else if (what === 'fall' || what === 'tree') { this.thump(0.8, 70); this.puff(500, 0.8, 0.5, 0, 180); }
    else if (what === 'close') this.puff(700, 0.5, 0.28, -a * 0.8, 260);
    // Ice giving way: a snap, its echo off the valley, and the weight coming down.
    else if (what === 'crack') { this.puff(3200, 0.75 * a, 0.05, b, 1200); this.puff(900, 0.5 * a, 0.22, b * 0.5, 240); this.thump(0.7 * a, 150); if (a > 0.35) this.bell(1180 + 500 * Math.random(), 0.01, 0.05 * a, 0.22); }
    else if (what === 'arch') [0, 2, 4].forEach((k, i) => this.bell(scale[k] * 2, i * 0.05, 0.09, 1.2));
    else if (what === 'caught') { this.thump(1.2, 60); this.puff(300, 1.4, 1.6, 0, 90); }
  }
}
