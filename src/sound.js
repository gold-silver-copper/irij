// The air going by, the claw and the ground. All of it is noise, shaped.

export class Sound {
  constructor() {
    const ctx = (this.ctx = new AudioContext()), secs = 3, noise = ctx.createBuffer(1, ctx.sampleRate * secs, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = noise;
    this.out = new GainNode(ctx, { gain: 0.5 });
    this.out.connect(ctx.destination);
    const air = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
    this.band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 200, Q: 0.6 });
    this.wind = new GainNode(ctx, { gain: 0 });
    air.connect(this.band).connect(this.wind).connect(this.out);
    air.start();
  }

  /** The speed in units a second, and whether a face is close under the hull. */
  air(speed, riding) {
    const now = this.ctx.currentTime, s = Math.min(speed / 3500, 1.5);
    this.band.frequency.setTargetAtTime(160 + 1500 * s + (riding ? 500 * s : 0), now, 0.06);
    this.wind.gain.setTargetAtTime(Math.min(1, s * s * 2.2 + s * 0.12) * (riding ? 1.25 : 1), now, 0.08);
  }

  hit(pitch, loud, long) {
    const { ctx } = this, now = ctx.currentTime, from = new AudioBufferSourceNode(ctx, { buffer: this.noise });
    const f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: pitch, Q: 2.5 }), g = new GainNode(ctx, { gain: loud });
    g.gain.setTargetAtTime(0, now, long);
    from.connect(f).connect(g).connect(this.out);
    from.start(now, Math.random() * 2, long * 8);
  }

  rest(on) { on ? this.ctx.suspend() : this.ctx.resume(); }
}
