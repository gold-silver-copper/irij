// The air going by, the feet, the hook, and the regions' own music, each turned
// up where one is. A region without music has a chord of its own, and every hop
// is the next note over it.

const note = (n) => 110 * 2 ** (n / 12), SCALE = [0, 2, 4, 7, 9];
const CHORDS = [[0, 7, 16], [-3, 4, 12], [5, 12, 21], [-5, 7, 14], [2, 9, 17], [-7, 5, 12], [3, 10, 19], [-2, 5, 14], [-4, 8, 15], [1, 8, 17], [-5, 2, 11]];

export class Sound {
  constructor(regions) { this.regions = regions; this.ctx = null; this.on = false; this.voices = []; this.beat = 0; }
  open() {
    const ctx = (this.ctx = new AudioContext()), node = (Kind, props, to) => { const n = new Kind(ctx, props); if (to) n.connect(to); return n; };
    this.node = node;
    const end = node(DynamicsCompressorNode, { threshold: -14, ratio: 5 }, ctx.destination);
    this.out = node(GainNode, { gain: 0.6 }, end);
    const b = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.band = node(BiquadFilterNode, { type: 'bandpass', frequency: 300, Q: 0.6 }, (this.wind = node(GainNode, { gain: 0 }, this.out)));
    const s = new AudioBufferSourceNode(ctx, { buffer: b, loop: true });
    s.connect(this.band); s.start();
    const hall = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate);
    for (const c of [0, 1]) { const h = hall.getChannelData(c); for (let i = 0; i < h.length; i++) h[i] = (Math.random() * 2 - 1) * (1 - i / h.length) ** 3.2; }
    this.room = node(ConvolverNode, { buffer: hall }, node(GainNode, { gain: 0.4 }, this.out));
  }
  rest(still) { this.on = !still; if (still) this.ctx?.suspend(); else { if (!this.ctx) this.open(); this.ctx.resume(); } }

  /** The music of a kind of region, made when it is first heard. */
  voice(kind) {
    let v = this.voices[kind];
    if (v) return v;
    const { ctx } = this, out = this.node(GainNode, { gain: 0 }, this.out), r = this.regions[kind];
    if (r.voice) v = r.voice(ctx, out);
    else {
      const veil = this.node(BiquadFilterNode, { type: 'lowpass', frequency: 300, Q: 0.4 }, out);
      for (const n of CHORDS[kind]) for (const detune of [-6, 6]) { const o = new OscillatorNode(ctx, { type: 'triangle', frequency: note(n), detune }); o.connect(this.node(GainNode, { gain: 0.05 }, veil)); o.start(); }
      v = { play: ({ speed }) => veil.frequency.setTargetAtTime(220 + 1500 * Math.min(1, speed / 2500), ctx.currentTime, 0.4) };
    }
    return (this.voices[kind] = Object.assign(v, { out }));
  }
  /** Once a frame. `region` as the map gives it, `speed` in u/s, `awake(kind)` how far a region is woken. */
  play({ region, awake, ...how }) {
    if (!this.on || !this.ctx) return;
    const now = this.ctx.currentTime, k = Math.min(how.speed / 3500, 1.5);
    this.band.frequency.setTargetAtTime(180 + 1500 * k + (how.surf ? 500 * k : 0), now, 0.06);
    this.wind.gain.setTargetAtTime(Math.min(0.8, k * k * 1.4 + k * 0.08) * (how.surf ? 1.3 : 1), now, 0.08);
    this.region = region;
    const share = { [region.kind]: 1 - region.share, [region.other]: region.share };
    for (const kind of [region.kind, region.other]) if (share[kind] > 0.01) this.voice(kind);
    this.voices.forEach((v, i) => { const s = share[i] ?? 0; v.out.gain.setTargetAtTime(s, now, 0.4); if (s > 0.01) v.play?.({ ...how, awake: awake(i) }); else v.hush?.(); });
    this.beat = this.voices[region.kind]?.beat ?? 0;
  }
  tone(f, loud, long, type = 'sine', wait = 0) {
    if (!this.on) return;
    const t = this.ctx.currentTime + wait, o = new OscillatorNode(this.ctx, { type, frequency: f }), g = new GainNode(this.ctx, { gain: 0 });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + long);
    o.connect(g); g.connect(this.out); g.connect(this.room); o.start(t); o.stop(t + long + 0.02);
  }
  puff(pitch, loud, long, Q = 1.5) {
    if (!this.on) return;
    const t = this.ctx.currentTime, s = new AudioBufferSourceNode(this.ctx, { buffer: this.noise }), f = new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency: pitch, Q }), g = new GainNode(this.ctx, { gain: loud });
    g.gain.setTargetAtTime(0, t, long); s.connect(f).connect(g); g.connect(this.out); s.start(t, Math.random() * 2, long * 7);
  }
  /** The `n`-th hop in a row, on a platform of a size. */
  hop(n, size) {
    const kind = this.region?.kind ?? 0, v = this.voices[kind];
    if (v?.hop) { v.hop(n, size); return; }
    const k = Math.min(n, 14), f = note(12 + CHORDS[kind][0] + SCALE[k % 5] + 12 * Math.floor(k / 5));
    this.tone(f, 0.16, 0.5, 'triangle'); if (n > 4) this.tone(f * 2, 0.05, 0.35); if (n % 4 === 0) this.tone(f / 4, 0.2, 0.4); if (size === 2) this.tone(f / 2, 0.12, 0.8);
  }
  splash(speed) { this.puff(900, 0.5, 0.09, 0.6); this.puff(260, Math.min(0.6, speed / 1500), 0.12); }
  thud(hard) { this.puff(130, Math.min(1.4, hard / 500), 0.05); }
  ring(flown) { const f = note(24 + SCALE[Math.min(4, Math.floor(flown * 2))]); this.tone(f, 0.12, 1); this.tone(f * 2.76, 0.03, 0.3); }
  bite() { this.puff(2600, 1, 0.03, 3); this.tone(1240, 0.08, 0.15, 'square'); }
  whoosh() { this.puff(700, 1, 0.16, 0.7); }
  chime() { [0, 4, 7, 12, 16].forEach((n, i) => this.tone(note(24 + n), 0.2, 1.6, 'triangle', i * 0.09)); }
}
