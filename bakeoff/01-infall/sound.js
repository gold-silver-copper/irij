// A tone that falls for ever and never gets lower, wind, and the seams as strings.

const OCTAVES = 6;
export class Sound {
  constructor(it) { this.it = it; this.made = null; }
  get on() {
    const a = this.it.sound();
    if (a && !this.made) this.make(a);
    return a && this.made;
  }
  make({ ctx, out }) {
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
    const wind = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true }), band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 400, Q: 0.7 }), loud = new GainNode(ctx, { gain: 0 });
    wind.connect(band).connect(loud).connect(out); wind.start();
    const bed = new GainNode(ctx, { gain: 0 }); bed.connect(out);
    const falling = Array.from({ length: OCTAVES }, () => { const o = new OscillatorNode(ctx, { type: 'triangle' }), g = new GainNode(ctx, { gain: 0 }); o.connect(g).connect(bed); o.start(); return { o, g }; });
    const hall = new DelayNode(ctx, { delayTime: 0.31 }), back = new GainNode(ctx, { gain: 0.42 }), dull = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600 });
    hall.connect(dull).connect(back).connect(hall); back.connect(out);
    this.made = { ctx, out, band, loud, bed, falling, hall, noise };
  }
  /** Each frame: `deep` turns the falling tone, `speed` 0 to 1 the wind, `scrape` the ground. */
  air(deep, speed, scrape, light) {
    const m = this.on; if (!m) return;
    const t = m.ctx.currentTime;
    m.falling.forEach(({ o, g }, k) => {
      const x = (((k - deep / 6) % OCTAVES) + OCTAVES) % OCTAVES;
      // Where a voice wraps round it is silent.
      o.frequency.setValueAtTime(41 * 2 ** x, t);
      g.gain.setTargetAtTime(Math.sin((Math.PI * x) / OCTAVES) ** 2 * 0.09, t, 0.03);
    });
    m.bed.gain.setTargetAtTime(0.25 + 0.55 * speed, t, 0.1);
    m.loud.gain.setTargetAtTime(0.02 + 0.16 * speed * speed + 0.3 * scrape, t, 0.06);
    m.band.frequency.setTargetAtTime(300 + 1500 * speed + 900 * scrape + 200 * light, t, 0.08);
  }
  quiet() { const m = this.on; if (!m) return; const t = m.ctx.currentTime; m.bed.gain.setTargetAtTime(0, t, 0.2); m.loud.gain.setTargetAtTime(0, t, 0.2); }
  /** A string, the `step`th of a pentatonic scale. */
  pluck(step, loud) {
    const m = this.on; if (!m) return;
    const t = m.ctx.currentTime, f = 196 * 2 ** ([0, 2, 4, 7, 9][step % 5] / 12 + Math.floor(step / 5));
    for (const [r, g, life] of [[1, 0.2, 0.9], [2.01, 0.09, 0.45], [5.4, 0.035, 0.12]]) {
      const o = new OscillatorNode(m.ctx, { frequency: f * r }), a = new GainNode(m.ctx, { gain: 0 });
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g * loud, t + 0.004); a.gain.exponentialRampToValueAtTime(1e-4, t + life);
      o.connect(a); a.connect(m.out); a.connect(m.hall); o.start(t); o.stop(t + life);
    }
  }
  /** A fall into the next world: the tone opens. */
  dive() { for (let k = 0; k < 6; k++) this.pluck(k * 2, 0.5); }
  shatter() {
    const m = this.on; if (!m) return;
    const t = m.ctx.currentTime;
    const n = new AudioBufferSourceNode(m.ctx, { buffer: m.noise }), f = new BiquadFilterNode(m.ctx, { type: 'highpass', frequency: 1800 }), g = new GainNode(m.ctx, { gain: 0.5 });
    g.gain.exponentialRampToValueAtTime(1e-3, t + 0.35); n.connect(f).connect(g).connect(m.out); n.start(t, Math.random()); n.stop(t + 0.4);
    for (let k = 0; k < 14; k++) {
      const at = t + Math.random() ** 2 * 0.6, o = new OscillatorNode(m.ctx, { frequency: 1400 + Math.random() * 4200 }), a = new GainNode(m.ctx, { gain: 0 });
      a.gain.setValueAtTime(0.09, at); a.gain.exponentialRampToValueAtTime(1e-4, at + 0.25);
      o.connect(a); a.connect(m.out); a.connect(m.hall); o.start(at); o.stop(at + 0.3);
    }
  }
}
