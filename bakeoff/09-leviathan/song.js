// What is heard: the air, the board, and the creature. It sings in a room of
// its own, one voice at first and low; every barb that goes gives it another.

const SCALE = [0, 7, 12, 16, 19, 24, 26, 31, 35, 38, 43];
const note = (n) => 55 * 2 ** (n / 12);

export class Song {
  constructor({ ctx, out }, key) {
    Object.assign(this, { ctx, out, key, voices: [], next: 0 });
    const noise = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const hall = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate);
    for (const c of [0, 1]) { const h = hall.getChannelData(c); for (let i = 0; i < h.length; i++) h[i] = (Math.random() * 2 - 1) * (1 - i / h.length) ** 3.4; }
    this.room = new ConvolverNode(ctx, { buffer: hall });
    this.room.connect(new GainNode(ctx, { gain: 0.9 })).connect(out);
    const hiss = (type, frequency, Q) => { const s = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true }), f = new BiquadFilterNode(ctx, { type, frequency, Q }), g = new GainNode(ctx, { gain: 0 }); s.connect(f).connect(g).connect(out); s.start(); return { f, g }; };
    this.air = hiss('bandpass', 300, 0.5);
    this.board = hiss('highpass', 2600, 0.4);
    // The breath under everything.
    this.deep = [0, 0.4].map((detune) => { const o = new OscillatorNode(ctx, { type: 'sine', frequency: note(-12) + detune }), g = new GainNode(ctx, { gain: 0.16 }); o.connect(g).connect(out); o.start(); return o; });
  }

  /** Every step's worth: speed (m/s), whether it touches, how hard it carves. */
  move(speed, touch, carve) {
    const now = this.ctx.currentTime, s = Math.min(1.4, speed / 90);
    this.air.f.frequency.setTargetAtTime(180 + 1300 * s, now, 0.08);
    this.air.g.gain.setTargetAtTime(0.03 + 0.5 * s * s * (touch ? 0.7 : 1), now, 0.1);
    this.board.g.gain.setTargetAtTime(touch ? 0.02 + 0.07 * s + 0.20 * carve : 0, now, 0.03);
  }

  /** A call: a glide of the voice that swells and dies in the hall. */
  call(n, loud = 0.2, long = 3.5, bend = 1.12) {
    const { ctx } = this, now = ctx.currentTime, f = note(n + this.key), g = new GainNode(ctx, { gain: 0 });
    for (const [times, share] of [[1, 1], [2, 0.35], [3.01, 0.12]]) {
      const o = new OscillatorNode(ctx, { type: 'sine', frequency: f * times }), w = new GainNode(ctx, { gain: share });
      o.frequency.setTargetAtTime(f * times * bend, now + long * 0.12, long * 0.16); o.frequency.setTargetAtTime(f * times, now + long * 0.5, long * 0.2);
      o.connect(w).connect(g); o.start(now); o.stop(now + long + 0.2);
    }
    g.gain.setTargetAtTime(loud, now, long * 0.14); g.gain.setTargetAtTime(0, now + long * 0.5, long * 0.13);
    g.connect(this.room); g.connect(new GainNode(ctx, { gain: 0.25 })).connect(this.out);
  }

  /** The creature by itself: `ease` 0..1 how glad it is. */
  sing(dt, ease, freed) {
    if ((this.next -= dt) > 0) return;
    if (ease < 0.12) { this.call(-5, 0.16, 5, 0.86); this.next = 7; return; }
    const pick = () => SCALE[Math.floor(Math.random() * Math.min(SCALE.length, 3 + freed))];
    this.call(pick(), 0.12 + 0.05 * ease, 3 + 2 * Math.random(), Math.random() < 0.5 ? 1.12 : 0.89);
    this.next = 3.4 - 2 * ease;
  }

  hit(pitch, loud, long, Q = 1.5) {
    const { ctx } = this, now = ctx.currentTime, s = new AudioBufferSourceNode(ctx, { buffer: this.noise }), f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: pitch, Q }), g = new GainNode(ctx, { gain: loud });
    f.frequency.setTargetAtTime(pitch * 0.4, now, long); g.gain.setTargetAtTime(0, now, long);
    s.connect(f).connect(g); g.connect(this.out); g.connect(this.room); s.start(now, Math.random(), long * 7);
  }
  /** A barb comes out: iron, a blow, and then the whole creature answers. */
  freed(n) {
    this.hit(3200, 1.1, 0.05, 6); this.hit(120, 2.2, 0.16, 0.8);
    [0, 7, 12, 16, 19, 24].slice(0, 2 + n).forEach((k, i) => setTimeout(() => this.ctx.state === 'running' && this.call(k + 12, 0.17, 4.5, 1.06), 120 + i * 110));
  }
  breach() { [0, 7, 12, 16, 19, 24, 28, 31].forEach((k, i) => setTimeout(() => this.ctx.state === 'running' && this.call(k, 0.24, 8, 1.03), i * 420)); }
  splash() { this.hit(90, 3, 1.4, 0.5); this.hit(700, 1.2, 1.1, 0.4); }
}
