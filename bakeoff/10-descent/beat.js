// What is heard: a pulse that drives, a bass that opens with the speed, the
// air and the scrape of the ramp, and a bell for every light, higher each time.

const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27, 29, 31, 34, 36], ROOTS = [0, 0, -4, -4, 3, 3, -2, -2];
const note = (n) => 55 * 2 ** (n / 12);

export class Beat {
  constructor({ ctx, out }) {
    Object.assign(this, { ctx, out, at: 0, next: ctx.currentTime + 0.05, key: 0, open: 0, low: 0, chain: 0, last: 0 });
    const noise = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, frequency, Q) => { const s = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true }), f = new BiquadFilterNode(ctx, { type, frequency, Q }), g = new GainNode(ctx, { gain: 0 }); s.connect(f).connect(g).connect(out); s.start(); return { f, g }; };
    this.air = loop('bandpass', 400, 0.6); this.edge = loop('bandpass', 2400, 1.2);
    this.echo = new DelayNode(ctx, { delayTime: 0.32 });
    const back = new GainNode(ctx, { gain: 0.42 });
    this.echo.connect(back).connect(this.echo); this.echo.connect(new GainNode(ctx, { gain: 0.5 })).connect(out);
  }

  tone(type, n, when, loud, long, to = this.out, cut = 0) {
    const { ctx } = this, o = new OscillatorNode(ctx, { type, frequency: note(n) }), g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(loud, when + 0.005); g.gain.setTargetAtTime(0, when + 0.01, long);
    if (cut) o.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: cut, Q: 5 })).connect(g); else o.connect(g);
    g.connect(to); o.start(when); o.stop(when + long * 7);
    return o;
  }
  hit(pitch, loud, long, Q = 1.2, when = this.ctx.currentTime) {
    const s = new AudioBufferSourceNode(this.ctx, { buffer: this.noise }), f = new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency: pitch, Q }), g = new GainNode(this.ctx, { gain: loud });
    g.gain.setTargetAtTime(0, when, long); s.connect(f).connect(g).connect(this.out); s.start(when, Math.random()); s.stop(when + long * 7);
  }

  /** Each frame: speed 0..1, on a ramp, how little light is left 0..1, how slow time is. */
  tend(speed, ramp, low, slow) {
    const { ctx } = this, now = ctx.currentTime;
    this.air.f.frequency.setTargetAtTime(250 + 1700 * speed, now, 0.06); this.air.g.gain.setTargetAtTime((0.03 + 0.42 * speed * speed) * (slow < 1 ? 0.4 : 1), now, 0.06);
    this.edge.f.frequency.setTargetAtTime(1300 + 2600 * speed, now, 0.05); this.edge.g.gain.setTargetAtTime(ramp ? 0.04 + 0.14 * speed : 0, now, 0.025);
    this.open += (speed - this.open) * 0.05;
    if (this.next < now) this.next = now;
    while (this.next < now + 0.12) {
      const step = this.at++ % 16, bar = Math.floor(this.at / 16) % ROOTS.length, t = this.next, root = ROOTS[bar] + this.key;
      if (step % 4 === 0) { const o = this.tone('sine', 0, t, 0.5, 0.07); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11); }
      if (step % 4 === 2) this.hit(7000, 0.10 + 0.1 * this.open, 0.018, 0.8, t);
      this.tone('sawtooth', root + (step % 8 === 6 ? 12 : 0), t, step % 4 ? 0.15 : 0.05, 0.07, this.out, 180 + 1700 * this.open ** 1.5);
      if (this.open > 0.35 && step % 3 === 0) this.tone('triangle', root + 24 + SCALE[(step + bar) % 5], t, 0.05 * this.open, 0.09, this.echo);
      if (low > 0.55 && step % 2 === 0) this.tone('square', root + 36, t, 0.03 * low, 0.03);
      this.next += (60 / (126 + 18 * low) / 4) / Math.max(slow, 0.5);
    }
  }
  mote() { const now = this.ctx.currentTime; this.chain = now - this.last < 1.2 ? Math.min(this.chain + 1, SCALE.length - 1) : 0; this.last = now; this.tone('sine', this.key + 36 + SCALE[this.chain], now, 0.17, 0.16); this.tone('triangle', this.key + 48 + SCALE[this.chain], now, 0.05, 0.1, this.echo); }
  gate() { const now = this.ctx.currentTime; [0, 7, 12, 15, 19, 24].forEach((n, i) => this.tone('triangle', this.key + 24 + n, now + i * 0.045, 0.13, 0.4, i % 2 ? this.echo : this.out)); this.hit(900, 0.7, 0.25, 0.5); }
  death() { const now = this.ctx.currentTime, o = this.tone('sawtooth', 12, now, 0.3, 0.16, this.out, 900); o.frequency.exponentialRampToValueAtTime(28, now + 0.5); this.hit(300, 1.4, 0.12, 0.6); }
  zip(up) { const now = this.ctx.currentTime, o = this.tone('sine', 30, now, 0.2, 0.09, this.echo); o.frequency.exponentialRampToValueAtTime(up ? 1500 : 200, now + 0.12); }
}
