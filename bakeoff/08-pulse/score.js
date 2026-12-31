// The score: bar after bar, made from one seed. Nothing here knows of sound or
// of ramps; both are read from it. Times are in beats, already swung. Two bars
// are a phrase, and a phrase is a ramp and the flight from it. A song is four
// movements, each with its climb and its drop, and a finale: about three minutes.

export function random(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
/** What a movement goes through: sections and their bars, and what the last one does. */
const MOVEMENT = [['groove', 4], ['build', 4], ['drop', 8], ['break', 4]], FINALE = [['build', 4], ['drop', 12]];
export const MOVEMENTS = 5;
/** The beats a minute of each section, and how much each movement is faster than the one before. */
const TEMPO = { groove: 123, build: 125, drop: 129, break: 121 }, FASTER = 1;
/** Roots of the harmony by degree, two bars each: all of them come home. */
const ROUNDS = [[0, 5, 2, 6], [0, 3, 5, 4], [0, 5, 3, 6], [0, 2, 5, 3], [5, 6, 0, 2]];
const AWAY = [[5, 6, 0, 2], [3, 5, 0, 4], [5, 2, 3, 4]];
/** Rhythms of a bar in sixteenths: calls, and the shorter answers. */
const CALLS = [[0, 3, 6, 10, 12], [0, 3, 6, 8, 11, 14], [2, 5, 8, 11, 14], [0, 4, 7, 10, 14], [0, 3, 8, 11]], ANSWERS = [[0, 3, 6, 12], [0, 6, 10], [2, 6, 8], [0, 4, 6]];
const BASS = {
  groove: ['..x...x...x..xx.', '..xx..x...xx..x.'],
  drop: ['..x.x.x...x.x.xx', '.xx..xx..xx..xx.', '..xx..xx..xx.xx.', 'x..x..x.x..x..xx'],
};
const ROOTS = [45, 43, 47, 42, 40];
const pick = (r, list) => list[Math.floor(r() * list.length)];
export const SPAN = 4;

export class Score {
  constructor(seed) { this.seed = seed; this.bars = []; this.voicing = null; this.sections = []; this.movements = 0; this.end = 0; while (this.movements < MOVEMENTS) this.extend(); this.phrases = this.end / 2; }
  /** One more movement. */
  extend() {
    const m = this.movements++, r = random(this.seed + m * 7717), root = ROOTS[(m + (this.seed % 5)) % 5], round = pick(r, ROUNDS.slice(0, 4)), away = pick(r, AWAY);
    const bass = [pick(r, BASS.groove), pick(r, BASS.drop), pick(r, BASS.drop)], swing = 0.10 + r() * 0.16;
    const tunes = [0, 1, 2].map(() => this.tune(r));
    let drops = 0;
    for (const [kind, long] of m === MOVEMENTS - 1 ? FINALE : MOVEMENT) {
      this.sections.push({ kind, from: this.end, long, m, bpm: TEMPO[kind] + m * FASTER, root, swing, round: kind === 'break' ? away : round, bass: kind === 'drop' ? bass[1 + m % 2] : bass[0], tune: tunes[kind === 'break' ? 2 : kind === 'drop' ? 1 : 0], seed: this.seed + this.end * 131, drops, n: this.sections.length, fold: [6, 4, 3, 5, 8, 6, 5][this.sections.length % 7] });
      if (kind === 'drop') drops++;
      this.end += long;
    }
  }
  section(bar) { let i = this.sections.length - 1; while (this.sections[i].from > bar) i--; return this.sections[i]; }

  /** Eight bars of melody as scale degrees: a call and an answer, twice, a turn of them, and something else. */
  tune(r) {
    const phrase = (low, high) => {
      let d = low + Math.floor(r() * (high - low)), way = r() < 0.5 ? 1 : -1;
      return [pick(r, CALLS), pick(r, ANSWERS)].map((rhythm) => rhythm.map((s, i) => {
        if (i) { if (r() < 0.3 || d + way > high || d + way < low) way = -way; d += way * (r() < 0.72 ? 1 : 2); d = Math.max(low, Math.min(high, d)); }
        return [s, d];
      }));
    };
    const a = phrase(7, 13), b = phrase(9, 15), turn = a[1].map(([s, d], i, all) => [s, i > all.length - 3 ? d + 2 : d]);
    return [a[0], a[1], a[0], turn, a[0], a[1], b[0], b[1]];
  }

  bar(n) {
    for (let i = this.bars.length; i <= n; i++) this.bars.push(this.write(i));
    return this.bars[n];
  }
  write(n) {
    const s = this.section(n), i = n - s.from, left = s.long - i, r = random(s.seed + i * 977), at = n * SPAN, { kind, root } = s;
    const swung = (k) => at + (k + (k % 2 ? s.swing : 0)) / 4, deg = (d) => root + MINOR[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const b = { n, at, s, i, left, kicks: [], notes: [], bass: [], hats: [], claps: [], toms: [], stabs: [], arp: [], rolls: [], pad: null };
    const chord = kind === 'build' ? (i < 2 ? 5 : 6) : s.round[Math.floor(i / 2) % 4];
    const next = kind === 'build' ? (left === 1 ? 0 : i < 1 ? 5 : 6) : s.round[Math.floor((i + 1) / 2) % 4];
    b.chord = chord;

    // Chords: third, fifth, seventh and ninth, each voice going to the nearest place.
    const tones = [2, 4, 6, 8].map((k) => deg(chord + k));
    {
      this.voicing = this.voicing && this.voicing.length === 4 ? tones.map((t, k) => { let v = t; while (v - this.voicing[k] > 6) v -= 12; while (this.voicing[k] - v > 6) v += 12; while (v < 52) v += 12; while (v > 76) v -= 12; return v; }) : tones.map((t) => { let v = t; while (v > 70) v -= 12; while (v < 55) v += 12; return v; });
      if (i % 2 === 0 || kind === 'build') b.pad = { b: at, long: kind === 'build' ? 4 : 8, notes: [...this.voicing] };
    }

    const kick = (k, loud = 1) => b.kicks.push({ b: at + k, loud }), phrase = i % 4 === 3;
    if (kind === 'break') kick(0, 0.6);
    else if (kind === 'drop' && phrase) [0, 0.75, 1.5, 2.5, 3].forEach((k) => kick(k));
    else { [0, 1, 2, 3].forEach((k) => kick(k)); if (kind === 'build' && left < 3) (left === 2 ? [2.5, 3.5] : [0.5, 1.5, 2.5, 3.5]).forEach((k) => kick(k, 0.7)); }

    // The melody. Long and strong notes are drawn to the chord, the others pass.
    {
      const line = kind === 'build' ? [0, 2, 4, 6, 8, 10, 12, 14].map((k) => [k, 7 + i * 2 + (k / 2) % 4]) : s.tune[i % 8];
      line.forEach(([k, d], j) => {
        let e = d;
        const long = (line[j + 1]?.[0] ?? 16) - k;
        if (k % 8 === 0 || long > 3) { const near = [0, 1, -1, 2].find((o) => [0, 2, 4].includes((((d + o - chord) % 7) + 7) % 7)); e = d + (near ?? 0); }
        b.notes.push({ b: swung(k), m: deg(e) + 12, long: Math.min(4, long) / 4 });
      });
    }

    // Bass: mostly the root, up an octave to breathe, and a step toward what comes.
    if (kind === 'groove' || kind === 'drop') [...s.bass].forEach((c, k) => {
      if (c !== 'x') return;
      let m = deg(chord) - 12; while (m > 43) m -= 12; while (m < 31) m += 12;
      if (k % 8 === 6 && r() < 0.4) m += 12; else if (k > 13 && next !== chord) m += deg(next) > deg(chord) ? 2 : -2; else if (r() < 0.1) m += 7;
      b.bass.push({ b: swung(k), m, long: s.bass[k + 1] === 'x' ? 0.22 : 0.36 });
    });
    else if (kind === 'break' && i % 2 === 0) { let m = deg(chord) - 12; while (m > 43) m -= 12; b.bass.push({ b: at, m, long: 5 }); }
    else if (kind === 'build') for (let k = 0; k < 16; k += 2) b.bass.push({ b: at + k / 4 + (k % 4 ? 0 : 0.02), m: deg(4) - 12 > 43 ? deg(4) - 24 : deg(4) - 12, long: 0.2 });

    // Hats, claps, and the drum fill that says a phrase is over.
    for (let k = 0; k < 16; k++) {
      const w = swung(k), open = k % 4 === 2;
      if (kind === 'drop' || (kind === 'groove' && (open || k % 2 || s.m > 0))) b.hats.push({ b: w, open, loud: open ? 0.9 : [0.45, 0.22, 0.6, 0.3][k % 4] * (0.8 + r() * 0.4) });
      else if (kind === 'build' && k % 2 === 0) b.hats.push({ b: w, open: k % 4 === 2, loud: 0.4 + 0.12 * i });
      else if (kind === 'break' && i > 3 && k % 4 === 2) b.hats.push({ b: w, open: false, loud: 0.35 });
    }
    if (kind === 'groove' || kind === 'drop') for (const k of [1, 3]) b.claps.push({ b: at + k });
    if (kind === 'break' && i > 3) b.claps.push({ b: at + 2 });
    if (kind === 'build') { const every = left > 2 ? 1 : left === 2 ? 0.5 : 0.25; for (let k = 0; k < 4; k += every) b.rolls.push({ b: at + k, k: (i * 4 + k) / 16 }); }
    if (kind === 'drop' || kind === 'groove') {
      for (const k of [3, 6, 11, 14]) if (r() < 0.55) b.toms.push({ b: swung(k), m: deg(chord) - (k % 2 ? 0 : 5) });
      if (i % 4 === 2 || left === 1) for (const k of [12, 13, 14, 15]) if (r() < 0.8) b.toms.push({ b: swung(k), m: deg(chord) + 7 - (k - 12) * 3 });
    }
    // Chords struck off the beat, and the fast figure that runs through them.
    if (kind === 'drop' || (kind === 'groove' && s.m > 0)) for (const k of i % 2 ? [3, 6, 11] : [3, 10]) b.stabs.push({ b: swung(k), notes: [...this.voicing] });
    for (let k = 0; k < 16; k++) if (kind !== 'break' || k % 2 === 0) { const v = this.voicing, j = [0, 1, 2, 3, 2, 1, 3, 2][(k + i) % 8]; b.arp.push({ b: swung(k), m: v[j] + 12, loud: k % 3 ? 0.55 : 1, i: k }); }

    return b;
  }
  /**
   * Phrase `k` as a sheet to be printed on its ramp: sixteen cells a beat along, sixteen lines
   * up: the kicks on the first, the claps on the next, then the bass, and over it the melody.
   */
  roll(k) {
    const W = 128, out = new Uint8Array(W * 16), from = k * 8, bars = [0, 1].map((i) => this.bar(Math.min(this.end - 1, k * 2 + i))), all = (f) => bars.flatMap(f), put = (b, long, y) => { const a = Math.round((b - from) * 16); for (let x = a; x < Math.min(W, a + Math.max(2, Math.round(long * 16))); x++) if (x >= 0) out[Math.max(0, Math.min(15, y)) * W + x] = 255; };
    for (const e of all((b) => b.kicks)) put(e.b, 0.1, 0);
    for (const e of all((b) => b.claps)) put(e.b, 0.1, 1);
    const lines = (list, low, high) => { const m = list.map((e) => e.m), a = Math.min(...m), z = Math.max(...m, a + 1); for (const e of list) put(e.b, Math.max(0.2, e.long * 0.85), low + Math.round((e.m - a) / (z - a) * (high - low))); };
    lines(all((b) => b.bass), 3, 6); lines(all((b) => b.notes), 8, 15);
    return out;
  }
}
