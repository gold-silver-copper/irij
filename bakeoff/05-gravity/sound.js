// All that is heard: wind that rises with speed, a deep hum while sinking, and
// one bell a world, up a scale without wrong notes.
const SCALE = [0, 3, 5, 7, 10], note = (n) => 196 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);

export function sound() {
  let made = null;
  const make = ({ ctx, out }) => {
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const wind = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true }), band = new BiquadFilterNode(ctx, { type: 'bandpass', Q: 0.8 }), gust = new GainNode(ctx, { gain: 0 });
    wind.connect(band).connect(gust).connect(out); wind.start();
    const hum = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 49 }), low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 120 }), deep = new GainNode(ctx, { gain: 0 });
    hum.connect(low).connect(deep).connect(out); hum.start();
    return { ctx, out, noise, band, gust, hum, low, deep };
  };
  const bell = (m, f, loud, long, type = 'sine', wait = 0) => {
    const t = m.ctx.currentTime + wait;
    for (const [k, g] of [[1, 1], [2.76, 0.28], [5.4, 0.1]]) {
      const o = new OscillatorNode(m.ctx, { type, frequency: f * k }), a = new GainNode(m.ctx, { gain: 0 });
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(loud * g, t + 0.006); a.gain.exponentialRampToValueAtTime(0.0001, t + long / k ** 0.5);
      o.connect(a).connect(m.out); o.start(t); o.stop(t + long + 0.05);
    }
  };
  const thump = (m, from, loud, long) => { const t = m.ctx.currentTime, o = new OscillatorNode(m.ctx, { frequency: from }), a = new GainNode(m.ctx, { gain: loud }); o.frequency.exponentialRampToValueAtTime(30, t + long); a.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(a).connect(m.out); o.start(t); o.stop(t + long); };
  const on = (audio) => { if (!audio) return null; made ??= make(audio); return made; };
  return {
    hear(audio, { speed, held, ground, flame }) {
      const m = on(audio); if (!m) return;
      const t = m.ctx.currentTime;
      m.band.frequency.setTargetAtTime(250 + speed * (ground ? 9 : 16), t, 0.08);
      m.gust.gain.setTargetAtTime(Math.min(0.32, speed * speed * 0.000016), t, 0.1);
      m.low.frequency.setTargetAtTime(90 + speed * 3.4, t, 0.08);
      m.hum.frequency.setTargetAtTime(41 + speed * 0.22, t, 0.12);
      m.deep.gain.setTargetAtTime(held ? 0.16 : ground ? 0.04 : 0, t, held ? 0.04 : 0.15);
      m.out.gain.setTargetAtTime(flame < 3 ? 0.3 + 0.2 * flame / 3 : 0.5, t, 0.2);
    },
    world(audio, n, clean) { const m = on(audio); if (!m) return; bell(m, note(n), 0.22, 1.6); if (clean) bell(m, note(n + 2), 0.14, 1.4, 'sine', 0.07); },
    land(audio, hard) { const m = on(audio); if (m) thump(m, 90 + 60 * hard, 0.25 + 0.35 * hard, 0.22); },
    hop(audio) { const m = on(audio); if (m) thump(m, 190, 0.14, 0.12); },
    sun(audio, n) { const m = on(audio); if (!m) return; thump(m, 220, 0.8, 1.2); [0, 2, 4, 5, 7, 10].forEach((k, i) => bell(m, note(n % 3 + k), 0.2, 3.2, 'triangle', i * 0.075)); },
    out(audio) { const m = on(audio); if (!m) return; [7, 4, 2, 0].forEach((k, i) => bell(m, note(k - 5), 0.15, 0.9, 'triangle', i * 0.1)); },
  };
}
