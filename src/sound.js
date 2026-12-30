// The air going by, the claw and the ground, which are noise, shaped; and the
// music, a slow chord that changes with every feather and opens with the
// speed, and a bell for every landing.

/** The chords the feathers go through, in half tones from the lowest note, and the bell's notes over each. */
const CHORDS = [[0, 7, 14, 16], [-4, 8, 12, 15], [-7, 5, 12, 21], [-2, 5, 14, 17]], BELLS = [24, 28, 31, 35, 38, 43];
const note = (n) => 98 * 2 ** (n / 12);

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
    // A great room: three seconds of noise that dies away.
    const hall = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
    for (const c of [0, 1]) { const d = hall.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
    this.room = new ConvolverNode(ctx, { buffer: hall });
    this.room.connect(new GainNode(ctx, { gain: 0.5 })).connect(this.out);
    this.veil = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 300, Q: 0.4 });
    this.veil.connect(this.out);
    this.veil.connect(this.room);
    this.voices = CHORDS[0].flatMap((n, i) => [-5, 5].map((detune) => {
      const o = new OscillatorNode(ctx, { type: i ? 'triangle' : 'sawtooth', frequency: note(n), detune });
      o.connect(new GainNode(ctx, { gain: 0.045 })).connect(this.veil);
      o.start();
      return o;
    }));
    this.chord = 0;
  }

  /** The speed in units a second, and whether a face is close under the hull. */
  air(speed, riding) {
    const now = this.ctx.currentTime, s = Math.min(speed / 3500, 1.5);
    this.band.frequency.setTargetAtTime(160 + 1500 * s + (riding ? 500 * s : 0), now, 0.06);
    this.wind.gain.setTargetAtTime(Math.min(1, s * s * 2.2 + s * 0.12) * (riding ? 1.25 : 1), now, 0.08);
  }

  /** The chord of a stage, and how far the speed opens it. */
  music(stage, speed) {
    const now = this.ctx.currentTime, chord = stage % CHORDS.length;
    this.veil.frequency.setTargetAtTime(260 + 1900 * Math.min(1, speed / 3300) ** 2, now, 0.5);
    if (chord === this.chord) return;
    this.chord = chord;
    this.voices.forEach((v, i) => v.frequency.setTargetAtTime(note(CHORDS[chord][i >> 1]), now, 0.18));
  }

  /** A landing, higher the longer one was in the air (s). */
  bell(flown) {
    const { ctx } = this, now = ctx.currentTime, n = note(CHORDS[this.chord][0] % 12 + BELLS[Math.min(BELLS.length - 1, Math.floor(flown * 2))]);
    for (const [times, loud, long] of [[1, 0.11, 0.7], [2.76, 0.035, 0.25], [5.4, 0.015, 0.1]]) {
      const o = new OscillatorNode(ctx, { frequency: n * times }), g = new GainNode(ctx, { gain: 0 });
      g.gain.setTargetAtTime(loud, now, 0.004);
      g.gain.setTargetAtTime(0, now + 0.03, long);
      o.connect(g);
      g.connect(this.room);
      g.connect(this.out);
      o.start(now);
      o.stop(now + long * 8);
    }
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
