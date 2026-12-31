// The sea under the band: a roar that comes from behind the nearer the curl is,
// the hiss of the edge, the hollow of the barrel. All of it soft: the band plays.
const UNDER = 0.33;
export function sound() {
  let m = null;
  const make = ({ ctx, out: end }) => {
    const out = new GainNode(ctx, { gain: UNDER }), b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = b.getChannelData(0); let brown = 0; out.connect(end);
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; brown = (brown + 0.03 * w) / 1.03; d[i] = w * 0.35 + brown * 2.2; }
    // The open air's sounds go through a door that shuts as the wave closes over one.
    const door = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 18000, Q: 0.4 }); door.connect(out);
    const voice = (type, frequency, Q, to = door) => { const s = new AudioBufferSourceNode(ctx, { buffer: b, loop: true }), f = new BiquadFilterNode(ctx, { type, frequency, Q }), g = new GainNode(ctx, { gain: 0 }); s.connect(f).connect(g).connect(to); s.start(0, Math.random() * 3); return { f, g }; };
    return { ctx, out, b, door, roar: voice('lowpass', 220, 0.6, out), hiss: voice('bandpass', 2600, 0.7), tube: voice('bandpass', 190, 5, out), wind: voice('bandpass', 700, 0.5) };
  };
  const on = (audio) => { if (!audio) return null; m ??= make(audio); return m; };
  return {
    hear(audio, { speed, near, rail, close, air }) {
      if (!on(audio)) return; const t = m.ctx.currentTime, set = (p, v, k = 0.1) => p.setTargetAtTime(v, t, k);
      set(m.roar.g.gain, 0.25 + 0.75 * near); set(m.roar.f.frequency, 150 + 260 * near);
      set(m.hiss.g.gain, air ? 0 : 0.05 + 0.5 * rail, 0.04); set(m.hiss.f.frequency, 1500 + speed * 90, 0.05);
      set(m.door.frequency, 18000 * 0.035 ** close, 0.08); set(m.tube.g.gain, 1.7 * close * close, 0.15); set(m.tube.f.frequency, 150 + 40 * Math.sin(t * 1.7) + near * 60);
      set(m.wind.g.gain, (air ? 0.3 : 0.05) + speed * 0.006, 0.06); set(m.wind.f.frequency, 500 + speed * 35);
    },
    /** Out of the great wave: the door flies open. */
    burst(audio) { if (!on(audio)) return; const t = m.ctx.currentTime, s = new AudioBufferSourceNode(m.ctx, { buffer: m.b }), f = new BiquadFilterNode(m.ctx, { type: 'bandpass', frequency: 500, Q: 0.4 }), g = new GainNode(m.ctx, { gain: 2 }); f.frequency.exponentialRampToValueAtTime(5200, t + 0.35); g.gain.exponentialRampToValueAtTime(0.001, t + 1.5); s.connect(f).connect(g).connect(m.out); s.start(t); s.stop(t + 1.6); },
    hit(audio, loud) { if (!on(audio)) return; const t = m.ctx.currentTime, o = new OscillatorNode(m.ctx, { frequency: 120 }), g = new GainNode(m.ctx, { gain: 1.2 * loud }); o.frequency.exponentialRampToValueAtTime(34, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(g).connect(m.out); o.start(t); o.stop(t + 0.4); },
  };
}
