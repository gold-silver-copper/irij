// An organ in the fog, the wind, and ropes that creak.

const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27];
const note = (k) => 220 * 2 ** ((SCALE[k % SCALE.length] + (k >= SCALE.length ? 12 : 0)) / 12);
const CHORDS = [[110, 164.81, 220, 261.63], [87.31, 130.81, 174.61, 261.63], [98, 146.83, 196, 233.08], [73.42, 146.83, 174.61, 220]];

export class Sound {
  start({ ctx, out }) {
    const n = ctx.sampleRate * 2, white = ctx.createBuffer(1, n, ctx.sampleRate), d = white.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const loop = (rate) => { const s = new AudioBufferSourceNode(ctx, { buffer: white, loop: true, playbackRate: rate }); s.start(); return s; };
    const voice = (source, type, frequency, Q) => { const f = new BiquadFilterNode(ctx, { type, frequency, Q }), g = new GainNode(ctx, { gain: 0 }); source.connect(f).connect(g).connect(out); return { f, g }; };
    // A creak is a slow saw heard through a narrow gap.
    const saw = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 31 }); saw.start();
    const hall = new ConvolverNode(ctx, { buffer: this.room(ctx) }), wet = new GainNode(ctx, { gain: 0.55 }); hall.connect(wet).connect(out);
    const organ = new GainNode(ctx, { gain: 0 }), soft = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 420 }); organ.connect(soft); soft.connect(out); soft.connect(hall);
    const pipes = CHORDS[0].map((f) => [1, 2, 4].map((m) => { const o = new OscillatorNode(ctx, { frequency: f * m, type: m > 1 ? 'sine' : 'triangle' }); o.connect(new GainNode(ctx, { gain: 0.16 / m })).connect(organ); o.start(); return [o, m]; }));
    this.on = { ctx, out, white, hall, wind: voice(loop(1), 'bandpass', 400, 0.7), air: voice(loop(0.6), 'highpass', 2600, 0.3), creak: voice(saw, 'bandpass', 900, 9), slide: voice(loop(0.9), 'bandpass', 2400, 0.9), saw, abyss: voice(loop(0.23), 'lowpass', 130, 3), organ, soft, pipes, chord: 0 };
  }
  room(ctx) { const n = ctx.sampleRate * 2.6, b = ctx.createBuffer(2, n, ctx.sampleRate); for (const c of [0, 1]) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3 * 0.3; } return b; }

  /** Once a frame. */
  move(sound, r) {
    if (!sound) return;
    if (!this.on) this.start(sound);
    const { ctx, wind, air, creak, slide, saw, abyss, organ, soft, pipes } = this.on, t = ctx.currentTime, to = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k), v = r.speed, load = r.load;
    to(wind.g.gain, Math.min(0.6, (v / 58) ** 2 * 0.55)); to(wind.f.frequency, 180 + v * 15); to(air.g.gain, Math.max(0, v - 26) * 0.0032);
    to(creak.g.gain, Math.min(0.20, Math.max(0, load - 1.1) * 0.05), 0.04); to(saw.frequency, 17 + load * 7 + Math.random() * 5); to(creak.f.frequency, 500 + load * 210 + Math.random() * 90);
    to(slide.g.gain, r.surf * Math.min(0.2, 0.05 + v * 0.0022), 0.03); to(slide.f.frequency, 1500 + v * 28); to(abyss.g.gain, 0.2 + r.fall * 2, 0.2);
    to(organ.gain, 0.20 + Math.min(0.12, r.chain * 0.006), 0.5); to(soft.frequency, 260 + v * 11 + Math.min(20, r.chain) * 45, 0.3);
    const k = Math.floor(r.time / 7) % CHORDS.length; if (k !== this.on.chord) { this.on.chord = k; pipes.forEach((p, i) => p.forEach(([o, m]) => to(o.frequency, CHORDS[k][i] * m, 0.35))); }
  }
  bell(f, at = 0, loud = 0.12, long = 0.9) { const { ctx, out, hall } = this.on, t = ctx.currentTime + at, g = new GainNode(ctx, { gain: 0 }); g.connect(out); g.connect(hall); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.005); g.gain.exponentialRampToValueAtTime(1e-4, t + long); for (const [k, a] of [[1, 1], [2, 0.35], [3.01, 0.2]]) { const o = new OscillatorNode(ctx, { frequency: f * k }); o.connect(new GainNode(ctx, { gain: a })).connect(g); o.start(t); o.stop(t + long); } }
  puff(from, to, loud, long, Q = 1.2) { const { ctx, out, hall, white } = this.on, t = ctx.currentTime, s = new AudioBufferSourceNode(ctx, { buffer: white, loop: true }), f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: from, Q }), g = new GainNode(ctx, { gain: 0 }); f.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + long * 0.25); g.gain.exponentialRampToValueAtTime(1e-4, t + long); s.connect(f).connect(g); g.connect(out); g.connect(hall); s.start(t, Math.random()); s.stop(t + long); }
  knock(f, loud, long = 0.16) { const { ctx, out, hall } = this.on, t = ctx.currentTime, o = new OscillatorNode(ctx, { frequency: f, type: 'triangle' }), g = new GainNode(ctx, { gain: loud }); o.frequency.exponentialRampToValueAtTime(f * 0.35, t + long); g.gain.exponentialRampToValueAtTime(1e-4, t + long); o.connect(g); g.connect(out); g.connect(hall); o.start(t); o.stop(t + long); }
  tell(sound, [what, a, b]) {
    if (!sound || !this.on) return;
    if (what === 'throw') this.puff(900, 3800, 0.30, 0.13);
    else if (what === 'hold') { this.knock(420, 0.5); this.puff(2600, 700, 0.22, 0.12); }
    else if (what === 'miss') this.puff(1400, 400, 0.12, 0.3);
    else if (what === 'land') { this.knock(150, 0.35 + 0.2 * Math.min(1.5, a), 0.18); this.puff(1800, 600, 0.25, 0.25); if (a > 0.9) this.bell(note(1), 0, 0.05, 0.8); }
    else if (what === 'release') this.puff(1200, 2400, 0.16, 0.14);
    else if (what === 'sweet') { this.puff(700, 5200, 0.34 + 0.3 * a, 0.34); this.bell(note(Math.min(16, b)), 0, 0.10, 1.1); this.bell(note(Math.min(18, b + 2)), 0.07, 0.10, 1.3); }
    else if (what === 'sling') { this.knock(95, 1.1, 0.4); this.puff(300, 5200, 0.8, 0.5); [0, 2, 4, 7].forEach((k, i) => this.bell(note(k), i * 0.04, 0.08, 1.2)); }
    else if (what === 'lamp') { this.bell(note(3 + b % 9), 0, 0.15, 1.0); this.bell(note(3 + b % 9) * 2, 0.05, 0.07, 1.2); }
    else if (what === 'touch') { this.knock(130, 0.9, 0.25); this.puff(600, 180, 0.5, 0.3); }
  }
}
