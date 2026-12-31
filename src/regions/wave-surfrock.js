// A surf rock band that makes up its songs as it goes: a twanging lead with a
// spring reverb, a chopping second guitar, bass, drums, and what the hour asks
// for, a combo organ, bongos or vibes. The strings are plucked by the
// Karplus-Strong method, everything is made here and nothing is recorded.
//
// A song is of one key and one tempo, and goes intro, A, A an octave up, B, A,
// break, for ever, each with its melody spun from a two-bar motif. How fast one
// surfs says how much of the band plays. In the barrel it closes in to toms and
// a climbing tremolo, and bursts out of it a whole tone higher.

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
/** A die with a seed. */
function dice(seed) {
  let s = seed >>> 0;
  const roll = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return Object.assign(roll, { pick: (a) => a[Math.floor(roll() * a.length)], whole: (a, b) => a + Math.floor(roll() * (b - a + 1)) });
}

const M = [0, 4, 7], m = [0, 3, 7];
/** The hours' ways of playing: tempo, tonics, the scale, and the chords of eight bars for A and for B, each a root over the tonic and a kind. */
const STYLES = [
  { bpm: 164, keys: [52, 57, 50], scale: [0, 2, 4, 5, 7, 9, 11], a: [[[0, M], [9, m], [5, M], [7, M], [0, M], [9, m], [5, M], [7, M]], [[0, M], [0, M], [5, M], [0, M], [7, M], [5, M], [0, M], [7, M]]], b: [[[5, M], [5, M], [0, M], [0, M], [2, M], [2, M], [7, M], [7, M]], [[9, m], [9, m], [5, M], [5, M], [0, M], [0, M], [7, M], [7, M]]] },
  { bpm: 158, keys: [57, 52, 50], scale: [0, 2, 3, 5, 7, 8, 10], a: [[[0, m], [0, m], [10, M], [10, M], [8, M], [8, M], [7, M], [7, M]], [[0, m], [10, M], [8, M], [7, M], [0, m], [10, M], [8, M], [7, M]], [[0, m], [0, m], [5, m], [0, m], [8, M], [7, M], [0, m], [7, M]]], b: [[[8, M], [8, M], [3, M], [3, M], [5, m], [5, m], [7, M], [7, M]], [[3, M], [3, M], [10, M], [10, M], [8, M], [8, M], [7, M], [7, M]]] },
  { bpm: 176, keys: [52, 50, 55], scale: [0, 1, 4, 5, 7, 8, 10], a: [[[0, M], [0, M], [0, M], [0, M], [1, M], [1, M], [0, M], [0, M]], [[0, M], [0, M], [1, M], [0, M], [0, M], [0, M], [1, M], [0, M]]], b: [[[5, m], [5, m], [0, M], [0, M], [5, m], [5, m], [1, M], [0, M]], [[1, M], [1, M], [5, m], [5, m], [1, M], [1, M], [0, M], [0, M]]] },
  { bpm: 144, keys: [57, 50, 52], scale: [0, 2, 3, 5, 7, 9, 10], a: [[[0, m], [0, m], [5, M], [5, M], [0, m], [0, m], [5, M], [7, M]], [[0, m], [10, M], [5, M], [0, m], [0, m], [10, M], [8, M], [7, M]]], b: [[[8, M], [8, M], [7, M], [7, M], [8, M], [8, M], [10, M], [7, M]], [[5, M], [5, M], [0, m], [0, m], [10, M], [10, M], [7, M], [7, M]]] },
];
/** How loud each skin and plate is in the band. */
const LOUD = { kick: 0.56, snare: 1.5, ride: 1.25, hat: 1.1, crash: 0.9, tom3: 0.58, tom2: 0.7, tom1: 0.8 };
/** Two bars in eighths, how a motif is timed. Four and more are picked in a tremolo. */
const CELLS = [[1, 1, 2, 1, 1, 2, 2, 2, 4], [2, 1, 1, 2, 2, 3, 1, 4], [3, 3, 2, 2, 2, 4], [2, 2, 2, 1, 1, 2, 2, 4], [1, 1, 1, 1, 2, 2, 1, 1, 2, 4], [3, 1, 2, 2, 6, 2], [4, 2, 2, 3, 3, 2], [1, 2, 1, 2, 2, 1, 2, 1, 4]];
const LONG = [[8, 6, 2], [6, 2, 8], [4, 4, 8], [6, 2, 4, 4]];

export class SurfRock {
  constructor(ctx, out, seed = Math.floor(Math.random() * 1e9)) {
    Object.assign(this, { ctx, r: dice(seed), strings: new Map(), kit: {}, marks: [], beat: { bar: 0, beat: 0, phase: 0 }, how: { speed: 1500, inside: 0, air: false, mood: 0, rush: 0 }, step: 0, bar: 0, quiet: 0, hush: null, lead: null, climb: 0 });
    const node = (Kind, props, ...to) => { const n = new Kind(ctx, props); to.forEach((t) => n.connect(t)); return n; };
    this.node = node;
    const level = node(GainNode, { gain: 0.62 }, node(DynamicsCompressorNode, { threshold: -9, knee: 6, ratio: 8, attack: 0.003, release: 0.12 }, out));
    // The open air, which the wave shuts.
    this.door = node(BiquadFilterNode, { type: 'lowpass', frequency: 18000, Q: 0.5 }, level);
    this.dry = node(GainNode, { gain: 1 }, this.door);
    this.spring = node(ConvolverNode, { buffer: this.tank(), disableNormalization: true }, node(GainNode, { gain: 0.5 }, this.door));
    const shape = (k) => Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * k) / Math.tanh(k));
    const amp = (drive, low, bite, loud, wet, pan) => {
      const place = node(StereoPannerNode, { pan }, this.dry), end = node(GainNode, { gain: loud }, place, node(GainNode, { gain: wet }, this.spring));
      return node(BiquadFilterNode, { type: 'highpass', frequency: low }, node(BiquadFilterNode, { type: 'peaking', frequency: 2300, gain: bite, Q: 0.8 }, node(WaveShaperNode, { curve: shape(drive), oversample: '2x' }, node(BiquadFilterNode, { type: 'lowpass', frequency: 5600, Q: 0.6 }, end))));
    };
    this.twang = amp(2.2, 130, 7, 0.46, 0.95, -0.12);
    this.chop = amp(1.6, 190, 4, 0.42, 0.5, 0.42);
    this.low = node(BiquadFilterNode, { type: 'lowpass', frequency: 950, Q: 0.7 }, node(GainNode, { gain: 0.72 }, this.dry));
    this.skins = node(GainNode, { gain: 0.8 }, this.dry, node(GainNode, { gain: 0.13 }, this.spring));
    // The organ and the vibes, both shaken.
    this.keys = node(GainNode, { gain: 0.8 }, node(StereoPannerNode, { pan: -0.45 }, this.dry, node(GainNode, { gain: 0.35 }, this.spring)));
    this.shake = node(OscillatorNode, { frequency: 6.1 });
    this.shake.connect(node(GainNode, { gain: 0.25 }, this.keys.gain));
    this.shake.start();
    this.drums();
    this.song(0);
    this.at = ctx.currentTime + 0.12;
  }

  /** The spring: echoes that come back chirping, the high after the low, which is its drip. */
  tank() {
    const { sampleRate: rate } = this.ctx, long = Math.floor(rate * 2.1), b = this.ctx.createBuffer(2, long, rate);
    for (const c of [0, 1]) {
      const d = b.getChannelData(c);
      for (const [gap, loud] of [[0.0373 + c * 0.0021, 0.9], [0.0457 - c * 0.0017, 0.7]]) for (let k = 1; k < 26; k++) {
        const from = Math.floor((gap * k + 0.004) * rate), sweep = Math.floor(rate * Math.min(0.012 + 0.006 * k, 0.09)), gain = loud * 0.11 * 0.82 ** k * (k % 2 ? 1 : -1);
        let phase = 0;
        for (let i = 0; i < sweep && from + i < long; i++) { const u = i / sweep; phase += (2 * Math.PI * (120 + 4200 * u * u)) / rate; d[from + i] += gain * Math.sin(phase) * Math.sin(Math.PI * u) ** 0.5; }
      }
      let last = 0;
      for (let i = Math.floor(rate * 0.02); i < long; i++) { last += ((Math.random() * 2 - 1) - last) * 0.35; d[i] += last * 0.02 * Math.exp((-i / rate) * 3.4); }
    }
    // As loud as what goes in.
    for (const c of [0, 1]) { const d = b.getChannelData(c); let sum = 0; for (const v of d) sum += v * v; const k = 1 / Math.sqrt(sum); for (let i = 0; i < long; i++) d[i] *= k; }
    return b;
  }

  /** A plucked string, made once for each note. `bright` 0 to 1, `ring` s to a thousandth. */
  string(midi, bright, ring) {
    const key = `${midi} ${bright} ${ring}`;
    let held = this.strings.get(key);
    if (held) return held;
    const { sampleRate: rate } = this.ctx, f = hz(midi), n = rate / f, blur = 0.5 - 0.42 * bright, whole = Math.floor(n - blur - 0.1), rest = n - blur - whole, all = (1 - rest) / (1 + rest);
    const long = Math.floor(rate * Math.min(ring * 1.05, 2.4)), b = this.ctx.createBuffer(1, long, rate), d = b.getChannelData(0), line = new Float32Array(whole), raw = new Float32Array(whole), keep = 0.001 ** (1 / (f * ring)), pick = Math.max(2, Math.floor(whole * 0.13));
    let smooth = 0;
    for (let i = 0; i < whole; i++) { smooth += (Math.random() * 2 - 1 - smooth) * (0.05 + 0.85 * bright * bright); raw[i] = smooth; }
    // Picked near the bridge: what the pick's place cannot sound is missing.
    for (let i = 0; i < whole; i++) line[i] = raw[i] - 0.85 * raw[(i - pick + whole) % whole];
    let at = 0, one = 0, x1 = 0, y1 = 0, top = 0;
    for (let i = 0; i < long; i++) {
      const v = line[at], low = keep * ((1 - blur) * v + blur * one), y = all * low + x1 - all * y1;
      one = v; x1 = low; y1 = y; line[at] = y; at = (at + 1) % whole;
      d[i] = v; top = Math.max(top, Math.abs(v));
    }
    for (let i = 0; i < long; i++) d[i] *= (0.8 / top) * Math.min(1, i / 40, (long - i) / 900);
    this.strings.set(key, b);
    return b;
  }

  drums() {
    const { sampleRate: rate } = this.ctx, make = (secs, f) => { const b = this.ctx.createBuffer(1, Math.floor(rate * secs), rate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(i / rate, i) * Math.min(1, (d.length - i) / 200); const top = d.reduce((m, v) => Math.max(m, Math.abs(v)), 0); for (let i = 0; i < d.length; i++) d[i] /= top; return b; };
    const noise = () => Math.random() * 2 - 1, fall = (from, to, k) => { let p = 0; return (t) => { p += (2 * Math.PI * (to + (from - to) * Math.exp(-t * k))) / rate; return Math.sin(p); }; };
    const high = () => { let a = 0, b = 0; return (x) => { b += (x - b) * 0.5; const y = b - a; a += (b - a) * 0.35; return x - a - y * 0.2; }; };
    const boom = fall(150, 52, 34); this.kit.kick = make(0.34, (t) => Math.tanh(1.7 * boom(t) * Math.exp(-t * 11)) + noise() * 0.18 * Math.exp(-t * 260));
    const shell = fall(330, 188, 60), wires = high(); this.kit.snare = make(0.26, (t) => 0.55 * shell(t) * Math.exp(-t * 24) + 0.8 * wires(noise()) * Math.exp(-t * 19));
    for (const [name, f, secs] of [['tom1', 168, 0.4], ['tom2', 126, 0.45], ['tom3', 88, 0.55]]) { const skin = fall(f * 1.6, f, 26); this.kit[name] = make(secs, (t) => Math.tanh(1.5 * skin(t) * Math.exp((-t * 4.2) / secs)) * 0.9 + noise() * 0.1 * Math.exp(-t * 90)); }
    const metal = (freqs) => { const p = freqs.map(() => Math.random()); return () => freqs.reduce((s, f, i) => { p[i] = (p[i] + f / rate) % 1; return s + (p[i] < 0.5 ? 1 : -1); }, 0) / freqs.length; };
    const ring = [2050, 3070, 3690, 4110, 5430, 6170].map((f) => f * 1.31), bell = metal(ring), hiss = high(), tick = high(), plate = metal(ring.map((f) => f * 0.77));
    this.kit.hat = make(0.07, (t) => tick(noise() * 0.6 + bell() * 0.6) * Math.exp(-t * 70));
    this.kit.ride = make(0.6, (t) => hiss(noise() * 0.22 + bell() * 0.5) * (0.6 * Math.exp(-t * 28) + 0.3 * Math.exp(-t * 6)));
    const wash = high(); this.kit.crash = make(1.9, (t) => wash(noise() * 0.8 + plate() * 0.35) * Math.exp(-t * 2.4) * Math.min(1, t * 300));
    for (const [name, f] of [['bongo1', 420], ['bongo2', 300]]) { const skin = fall(f * 1.25, f, 60); this.kit[name] = make(0.2, (t) => skin(t) * Math.exp(-t * 24) + noise() * 0.12 * Math.exp(-t * 300)); }
    const seeds = high(); this.kit.shaker = make(0.08, (t) => seeds(noise()) * Math.sin(Math.PI * Math.min(1, t / 0.08)) ** 2);
    const teeth = high(); this.kit.guiro = make(0.24, (t) => teeth(noise()) * (((t * (70 + 90 * t)) % 1) < 0.3 ? 1 : 0.05) * 0.9);
  }
  hit(name, t, loud, pan = 0) {
    const s = new AudioBufferSourceNode(this.ctx, { buffer: this.kit[name], playbackRate: 0.985 + 0.03 * this.r() }), g = this.node(GainNode, { gain: loud * (LOUD[name] ?? 1) * (0.92 + 0.16 * this.r()) }, pan ? this.node(StereoPannerNode, { pan }, this.skins) : this.skins);
    s.connect(g);
    s.start(Math.max(t, this.ctx.currentTime));
  }

  /** One pick of a string through an amplifier. `slide` half tones it comes from, `bend` it ends on, `wave` of the arm. */
  pick(amp, midi, t, long, loud, { bright = 0.8, ring = 1.6, slide = 0, bend = 0, wave = 0 } = {}) {
    const start = Math.max(t, this.ctx.currentTime), s = new AudioBufferSourceNode(this.ctx, { buffer: this.string(midi, bright, ring) }), g = this.node(GainNode, { gain: loud }, amp);
    s.connect(g);
    if (slide) { s.playbackRate.setValueAtTime(2 ** (-slide / 12), start); s.playbackRate.exponentialRampToValueAtTime(1, start + Math.min(0.09, long * 0.5)); }
    if (bend) { s.playbackRate.setValueAtTime(1, start + long * 0.25); s.playbackRate.exponentialRampToValueAtTime(2 ** (bend / 12), start + long); }
    if (wave) { const arm = new OscillatorNode(this.ctx, { frequency: 5.4 }), depth = this.node(GainNode, { gain: 0 }, s.playbackRate); arm.connect(depth); depth.gain.setValueAtTime(0, start + 0.12); depth.gain.linearRampToValueAtTime(wave, start + 0.4); arm.start(start); arm.stop(start + long + 0.1); }
    g.gain.setValueAtTime(loud, start + Math.max(0.01, long - 0.02));
    g.gain.exponentialRampToValueAtTime(0.0005, start + long + 0.03);
    s.start(start);
    s.stop(start + long + 0.05);
  }
  organ(midis, t, long, loud) {
    const g = this.node(GainNode, { gain: 0 }, this.keys), f = this.node(BiquadFilterNode, { type: 'lowpass', frequency: 2600 }, g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.012); g.gain.setValueAtTime(loud, t + long); g.gain.linearRampToValueAtTime(0, t + long + 0.05);
    for (const n of midis) for (const [k, v] of [[1, 0.5], [2.003, 0.25]]) { const o = new OscillatorNode(this.ctx, { type: 'square', frequency: hz(n) * k }); o.connect(this.node(GainNode, { gain: v / midis.length }, f)); o.start(t); o.stop(t + long + 0.06); }
  }
  vibe(midi, t, loud) {
    for (const [k, v, d] of [[1, 1, 1.4], [3.98, 0.22, 0.35], [9.9, 0.06, 0.1]]) { const o = new OscillatorNode(this.ctx, { frequency: hz(midi) * k }), g = this.node(GainNode, { gain: loud * v }, this.keys); g.gain.setValueAtTime(loud * v, t); g.gain.exponentialRampToValueAtTime(0.0003, t + d); o.connect(g); o.start(t); o.stop(t + d); }
  }

  /** A new song in the way of an hour. */
  song(mood, up = null) {
    const { r } = this, style = STYLES[mood % STYLES.length];
    this.mood = mood;
    this.style = style;
    this.tonic = up === null ? r.pick(style.keys) : this.tonic + up > 60 ? this.tonic + up - 12 : this.tonic + up;
    this.spb = 60 / (style.bpm * (0.97 + 0.06 * r()));
    const a = r.pick(style.a), b = r.pick(style.b), theme = this.melody(a, 0, CELLS), other = this.melody(b, 7, LONG);
    this.form = [
      ...(up === null ? [{ name: 'intro', chords: a.slice(0, 4), notes: null }] : []),
      { name: 'A', chords: a, notes: theme }, { name: 'A', chords: a, notes: this.varied(theme), high: true },
      { name: 'B', chords: b, notes: other }, { name: 'A', chords: a, notes: theme, high: r() < 0.5 },
      { name: 'break', chords: a.slice(0, 4), notes: null },
    ];
    this.part = 0; this.partBar = 0; this.step = 0;
    // The band's own habits for this song.
    this.beatOf = r.pick(['surf', 'surf', 'stomp']); this.walk = r.pick(['eighths', 'fifths', 'walk']); this.chug = r.pick(['off', 'gallop', 'off']);
  }
  /** Eight bars over chords: a two-bar motif, moved to the next chords, varied, and a close. */
  melody(chords, rise, cells) {
    const { r } = this, { scale } = this.style, cell = r.pick(cells), other = r.pick(cells), first = r.pick([0, 2, 4]), notes = [];
    const steps = Array.from({ length: 12 }, (_, i) => (i === 0 ? 0 : r.pick([1, 1, -1, -1, 2, -2, 0, 3, -3]))), turns = Array.from({ length: 12 }, () => r.pick([1, -1, -1, 2, -2, 1]));
    for (let half = 0; half < 4; half++) {
      const close = half === 3, timing = half === 2 ? other : close ? (cells === LONG ? [8, 8] : [1, 1, 2, 2, 2, 8]) : cell, moves = half === 2 ? turns : steps;
      let at = half * 16, degree = first + rise + [0, half === 1 ? r.pick([0, -1, 1]) : 0, r.pick([2, 1, 3]), 1][half];
      timing.forEach((long, i) => {
        const chord = chords[Math.floor(at / 8) % chords.length], strong = at % 4 === 0 || long >= 3;
        degree += i ? moves[i % 12] : 0;
        if (degree > rise + 9) degree -= 4; if (degree < rise - 3) degree += 4;
        const last = close && i === timing.length - 1;
        notes.push({ at, long, midi: last ? this.nearest(rise ? 12 : 0, [chord[0], (chord[0] + 7) % 12]) : this.fit(12 * Math.floor(degree / 7) + scale[((degree % 7) + 7) % 7], chord, strong), last });
        at += long;
      });
    }
    return notes;
  }
  /** Half tones over the tonic, moved to the chord's own on a strong place, and out of its way elsewhere. */
  fit(n, [root, kind], strong) {
    if (strong) return this.nearest(n, kind.map((k) => (root + k) % 12));
    const pc = ((n % 12) + 12) % 12, third = (root + kind[1]) % 12;
    return pc !== third && (pc === (third + 1) % 12 || pc === (third + 11) % 12) && !kind.some((k) => (root + k) % 12 === pc) ? n + (third - pc === 1 || third - pc === -11 ? 1 : -1) : n;
  }
  nearest(n, pcs) { for (let d = 0; d < 7; d++) for (const k of [n - d, n + d]) if (pcs.includes(((k % 12) + 12) % 12)) return k; return n; }
  varied(notes) { return notes.map((n) => (!n.last && n.long === 2 && this.r() < 0.35 ? [{ ...n, long: 1 }, { ...n, at: n.at + 1, long: 1 }] : [n])).flat(); }

  /** Once a frame: how the ride goes. */
  play(how) {
    Object.assign(this.how, how);
    const { ctx, how: { inside } } = this, now = ctx.currentTime;
    if (inside && !this.was) { this.climb = 0; this.lead = this.tonic; }
    if (!inside !== !this.was) this.door.frequency.setTargetAtTime(inside ? 1500 : 18000, now, inside ? 0.5 : 0.06);
    this.was = inside;
    // Late, after a pause: go on from here and not after all that was missed.
    if (this.at < now - 0.05) this.at = now + 0.06;
    this.schedule(now + 0.16);
    while (this.marks.length > 1 && this.marks[1].t <= now) this.marks.shift();
    const k = this.marks[0];
    if (k) this.beat = { bar: k.bar, beat: k.beat, phase: clamp((now - k.t) / this.spb) };
  }
  /** Everything up to a time, sixteenth by sixteenth. */
  schedule(until) { while (this.at < until) { this.sixteenth(this.at); this.at += this.spb / 4; this.step++; if (this.step === 16) { this.step = 0; this.bar++; this.next(); } } }
  next() {
    this.partBar++;
    if (this.how.mood % STYLES.length !== this.mood % STYLES.length && !this.how.inside) { this.song(this.how.mood); this.crash = true; return; }
    if (this.partBar < this.form[this.part].chords.length) return;
    this.partBar = 0;
    this.part++;
    if (this.part === this.form.length) this.song(this.mood);
    this.crash = true;
  }

  sixteenth(t) {
    const { step, r, how, tonic, spb } = this, part = this.form[this.part], [root, kind] = part.chords[this.partBar], eighth = step / 2, whole = step % 2 === 0, power = clamp((how.speed - 900) / 1500), end = this.partBar === part.chords.length - 1;
    if (step % 4 === 0) this.marks.push({ t, bar: this.bar, beat: step / 4 });
    const loose = t + (r() - 0.5) * 0.006;
    if (how.inside) { this.within(t, step); return; }
    if (this.crash && step === 0) { this.crash = false; this.hit('crash', t, 0.5, 0.3); this.hit('kick', t, 0.9); }
    const missed = t < this.quiet;

    // Drums.
    const fill = end && step >= 8 && part.name !== 'intro', bare = part.name === 'intro' && this.partBar < 2;
    if (missed) { if (step % 4 === 0) this.hit('kick', loose, 0.6); if (step % 4 === 2) this.hit('hat', loose, 0.3, 0.2); }
    else if (how.air || fill || part.name === 'break' || bare) {
      const drum = ['tom1', 'tom2', 'tom3'][Math.min(2, Math.floor((step % 16) / 5.4))], accent = step % 4 === 0 || step === 6 || step === 14;
      if (fill && step >= 12) this.hit('snare', loose, 0.55 + step * 0.02); else this.hit(part.name === 'break' && step % 16 < 8 ? 'tom3' : drum, loose, accent ? 0.8 : 0.36, step % 3 ? 0.2 : -0.2);
      if (step % 4 === 0) this.hit('kick', t, 0.6);
    } else {
      const surf = this.beatOf === 'surf';
      if (step === 0 || step === 8 || (surf ? step === 10 && power > 0.3 : step === 4 || step === 12)) this.hit('kick', loose, 0.92);
      if (step === 4 || step === 6 || step === 12) this.hit('snare', loose, step === 6 ? 0.6 : 0.85);
      if (power > 0.75 && r() < 0.12 && !whole) this.hit('snare', loose, 0.16);
      if (whole) this.hit(power > 0.45 ? 'ride' : 'hat', loose, step % 4 === 0 ? 0.42 : 0.27, 0.35);
    }
    if (this.mood % 4 === 3 || this.mood % 4 === 1) { if ([0, 3, 6, 8, 11, 12, 14].includes(step)) this.hit(step % 8 === 0 || step === 11 ? 'bongo2' : 'bongo1', loose, step % 4 ? 0.26 : 0.4, -0.5); if (this.mood % 4 === 3) { if (step === 4) this.hit('guiro', t, 0.3, 0.55); this.hit('shaker', loose, step % 4 === 2 ? 0.26 : 0.12, 0.6); } }

    // Bass, in eighths.
    if (whole && !bare) {
      const base = tonic - 12 + root - (tonic - 12 + root > 47 ? 12 : 0), line = { eighths: [0, 0, 0, 0, 0, 0, 7, 7], fifths: [0, 0, 7, 7, 12, 12, 7, 7], walk: [0, 0, kind[1], kind[1], 7, 7, 9, 7] }[this.walk], up = eighth === 7 && r() < 0.4 ? 1 : 0;
      this.pick(this.low, base + line[eighth] - (line[eighth] === 12 && base > 38 ? 12 : 0) + up, loose, spb * 0.46, eighth % 2 ? 0.6 : 0.8, { bright: 0.25, ring: 1.1 });
    }
    // The second guitar: chopped chords, off the beat or galloping.
    if (!missed && !bare && part.name !== 'break') {
      const gallop = this.chug === 'gallop', on = gallop ? step % 4 !== 1 : step % 4 === 2;
      if (on) for (const [i, k] of kind.entries()) this.pick(this.chop, tonic + ((root + k) % 12) + (i ? 12 : 0), loose + i * 0.004, gallop ? spb * 0.17 : spb * 0.3, 0.42, { bright: 0.62, ring: 0.5 });
    }
    // The organ holds B together, the vibes the night.
    if (part.name === 'B' && this.mood % 4 !== 3 && step === 0 && power > 0.2) this.organ(kind.map((k) => tonic + 12 + ((root + k) % 12)), t, spb * 3.6, 0.3);
    if (this.mood % 4 === 3 && whole && part.name !== 'break' && r() < (part.name === 'B' ? 0.55 : 0.28)) this.vibe(tonic + 24 + ((root + r.pick(kind)) % 12), loose, 0.18);

    // The lead.
    if (part.name === 'intro' && !missed) { if (this.partBar === 0 && step === 0) this.pick(this.twang, tonic + 12, t, spb * 4, 0.85, { slide: -11, ring: 2.2 }); if (this.partBar >= 2) this.pick(this.twang, tonic + root - 12 * (root > 7) + (step % 8 === 6 ? 1 : 0), loose, spb * 0.22, step % 4 === 0 ? 0.8 : 0.5, { ring: 0.9 }); }
    if (part.name === 'break' && this.partBar === 3 && step === 0 && !missed) this.pick(this.twang, tonic + 19, t, spb * 3.4, 0.8, { bend: -19, ring: 2.2 });
    if (!part.notes || missed) return;
    const at = this.partBar * 8 + eighth, up = part.high ? 12 : 0;
    const n = part.notes.find((k) => at >= k.at && at < k.at + k.long);
    if (!n) return;
    const starts = at === n.at, midi = tonic + n.midi + up, long = n.long * spb * 0.5;
    if (n.last || n.long === 3 || (n.long >= 6 && part.name === 'B' && this.mood % 4 !== 2)) { if (starts) this.pick(this.twang, midi, t, long * 0.96, 0.86, { ring: 2.2, slide: r() < 0.5 ? 2 : 0, wave: 0.011, bend: n.last && r() < 0.3 ? -2 : 0 }); }
    // Held notes are picked over and over, down and up.
    else if (n.long >= 4 || this.mood % 4 === 2) this.pick(this.twang, midi, loose, spb * 0.235, step % 4 === 0 || starts ? 0.82 : 0.56, { ring: 1.2, bright: step % 2 ? 0.72 : 0.84 });
    else if (starts) this.pick(this.twang, midi, loose, long * 0.93, 0.84, { ring: 1.7, slide: r() < 0.14 ? 1 : 0 });
    if (power > 0.85 && starts && !n.last && part.high) this.pick(this.chop, midi - 12, loose, long * 0.8, 0.5, { ring: 1 });
  }

  /** In the barrel: toms, one low note, and a tremolo that climbs. */
  within(t, step) {
    const { tonic, spb, style: { scale }, r } = this, rise = this.climb / 16;
    this.hit(step % 8 < 4 ? 'tom3' : step % 8 < 6 ? 'tom2' : 'tom3', t, step % 4 === 0 || step === 6 || step === 11 ? 1 : 0.5);
    if (step % 4 === 0) this.hit('kick', t, 0.8);
    if (rise > 3 && step % 2 === 0) this.hit('snare', t, clamp(0.1 + rise * 0.05, 0, 0.6));
    if (step % 2 === 0) this.pick(this.low, tonic - 12 - (tonic > 54 ? 12 : 0), t, spb * 0.45, 0.85, { bright: 0.25, ring: 1.1 });
    // Three steps every two beats; at the top it shakes between two notes.
    const top = 15, k = Math.floor(this.climb / 6), d = k > top ? top + (step % 4 > 1 ? 1 : 0) : k, midi = tonic + 12 * Math.floor(d / 7) + scale[d % 7];
    this.pick(this.twang, midi, t + (r() - 0.5) * 0.004, spb * 0.235, 0.55 + 0.25 * clamp(rise / 5), { ring: 1, bright: 0.86 });
    this.climb++;
  }

  land() { const t = this.soon(); this.hit('crash', t, 0.34, -0.3); this.hit('kick', t, 0.8); }
  /** Everything slides away, and the band begins again under one. */
  miss() { const t = this.ctx.currentTime; if (t < this.quiet) return; this.quiet = t + this.spb * 4; this.pick(this.twang, this.tonic + 19, t, 0.7, 0.8, { bend: -24, ring: 1.6 }); this.hit('tom3', t, 0.8); }
  /** Out of the barrel: the same band, a tone higher and all of it. */
  out() {
    const t = this.soon();
    this.door.frequency.cancelScheduledValues(0);
    this.door.frequency.setTargetAtTime(18000, t, 0.02);
    this.how.inside = 0; this.was = 0; this.quiet = 0;
    this.song(this.how.mood, 2);
    this.at = t;
    this.crash = true;
    this.pick(this.twang, this.tonic + 24, t, this.spb * 1.8, 0.8, { bend: -17, ring: 2 });
  }
  /** The next sixteenth, so that what one does falls in with the band. */
  soon() { const now = this.ctx.currentTime, k = this.spb / 4; return this.at - Math.floor(Math.max(0, this.at - now) / k) * k; }
}
