// The sea as one surfs it: swells with two steep faces, one after another, and
// at the end of each set the great wave, a wall that goes over into a barrel.
// What is ridden stands still; only the painting of it flows.

import { add, along, cross, dot, sub, unit } from '../shared/vec.js';

export const STEEP = 1.35, STEP = 5;
const G = 20.32, RAD = Math.PI / 180, { sin, cos, tan, min, max } = Math, UP = [0, 1, 0];
/** The way is reckoned for one who rides this far under a crest. */
const DEEP = 6;
/** The sea falls a little toward where one goes, and a crest stands this high over it. */
export const TILT = 0.07, HIGH = 58;
export const seaAt = (z) => TILT * z - HIGH;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function random(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** What comes before each great wave. The first is soon there, and straight ahead. */
const SETS = [
  ['swell', 'barrel'],
  ['bend', 'swell', 'barrel'],
  ['roller', 'bend', 'swell', 'barrel'],
  ['bend', 'roller', 'swell', 'barrel'],
  ['swell', 'bend', 'roller', 'bend', 'barrel'],
];

// The great wave's cut across, one side of it. Closed it is a swell like any
// other. As it opens its crest becomes a blade, rises, and goes over to both
// sides, so that on whichever face one is, the lip comes down over one.
export const FACE = 18, ROOF = 26, BACK = 16;
const APRON = 6;
const steepness = (s) => 50 + 38 * smooth(5, 21, s) + 176 * max(0, (s - 21) / 27);
/** `open`: how far the lip has gone over; `bow`: how hollow the face is. Its rows from the edge up to the lip and back over it: [out from the middle, up from the crest line, slope, metres from the lip]. */
export function hollow(open, w, bow) {
  // The more hollow, the more of a straight apron below, or the foot would draw in from under one who is low.
  const apron = APRON * bow, long = w * 1.68 + apron + (48 - w * 1.68) * open, m = bow, rows = [[0, 0, 0, 0]], plain = Math.atan(STEEP) / RAD;
  let x = 0, y = 0, inner = 0, s = 0;
  for (let i = 1; i < FACE + ROOF; i++) {
    const face = min(long, 21 + apron), to = i < FACE ? face * i / (FACE - 1) : face + (long - face) * (i - FACE + 1) / ROOF, d = to - s, t = (plain + (steepness(max(0, (s + to) / 2 - apron)) - plain) * m) * RAD;
    x -= cos(t) * d; y += sin(t) * d; s = to; inner = min(inner, x); rows.push([x, y, t, 0]);
  }
  rows[0][2] = rows[1][2];
  const top = rows.length - 1, turn = max(1, rows.findIndex((q) => q[2] > 95 * RAD)), at = turn > 1 ? turn : top;
  for (let i = 0; i < BACK; i++) { const n = top + (at - top) * i / (BACK - 2), a = Math.floor(min(top, max(at, n))), q = rows[a], thick = 2.0 * open * (1 - Math.exp(-(top - a) / 6)); rows.push(i === BACK - 1 ? [inner - 0.2 * open, rows[at][1] - 1.5 * open, 0, 0] : [q[0] - sin(q[2]) * thick, q[1] - cos(q[2]) * thick, q[2], 0]); }
  for (let i = top - 1; i >= 0; i--) rows[i][3] = rows[i + 1][3] + Math.hypot(rows[i][0] - rows[i + 1][0], rows[i][1] - rows[i + 1][1]);
  for (let i = top + 1; i < rows.length; i++) rows[i][3] = -(i - top) * 1.4;
  for (const q of rows) { q[0] += 0.2 * open - inner; q[1] -= STEEP * w + apron * 0.77; }
  // Its back keeps to its own side of the blade.
  for (let i = top + 1; i < rows.length; i++) rows[i][0] = max(0, rows[i][0]);
  return rows;
}

export class Route {
  constructor(seed, land) {
    this.r = random(seed); this.land = land; this.ramps = []; this.all = []; this.set = 0; this.queue = []; this.here = 0;
    // The first swell is a hill of water: it comes down to where the others are.
    this.end = { p: [0, 80 - DEEP, 0], f: [0, 0, -1], v: 14, fall: 0.3 };
    this.lay('start');
    while (this.ramps.length < 7) this.more();
  }
  more() { if (!this.queue.length) this.queue = SETS[this.set++ % SETS.length].slice(); this.lay(this.queue.shift()); }

  lay(kind) {
    const { r } = this, last = this.end, start = kind === 'start', barrel = kind === 'barrel', gap = [], line = [];
    let { p, f, v, fall } = last;
    if (!start) {
      v *= 0.93;
      const t = 0.78 + r() * 0.4, far = Math.round(v * t * cos(fall) / STEP) * STEP, s = cross(f, UP), base = p, jog = this.set < 2 ? 0 : (r() - 0.5) * (barrel ? 4 : 9);
      for (let x = STEP; x <= far; x += STEP) { const y = -(x * tan(fall) + G * x * x / (2 * (v * cos(fall)) ** 2)); p = along(along(along(base, f, x), UP, y - (barrel ? 12 : 8.5) * x / far), s, jog * smooth(0, far, x)); gap.push({ p: along(p, UP, DEEP), f, u: UP, w: 0, v }); }
      const down = tan(fall) + G * far / (v * cos(fall)) ** 2; v = Math.hypot(v * cos(fall), v * cos(fall) * down) * 0.95; fall = min(0.46, Math.atan(down) * 0.72);
    }
    const long = STEP * Math.round(({ start: 240, swell: 190, bend: 210, roller: 260, barrel: 690 }[kind] + r() * 40) / STEP), n = long / STEP, first = fall, wide = start ? 14 : barrel ? 13 : 9 + r() * 2.5, heading = Math.atan2(f[0], -f[2]);
    // It bends back when it has strayed from the way the sea goes.
    const hand = heading > 0.25 ? -1 : heading < -0.25 ? 1 : r() < 0.5 ? -1 : 1, yaw = barrel ? (this.set < 2 ? 0 : hand / 1100) : kind === 'bend' ? hand / (max(310, 620 - 60 * this.set) + r() * 120) : 0;
    // As steep as brings the crest back to its height over the sea by the end.
    const need = p[1] + DEEP - (seaAt(p[2] - long * cos(heading)) + HIGH), lay = start ? 0.3 : max(-0.13, min(0.3, (need - 60 * (first * 0.5)) / (long - 60) * 0.95));
    for (let i = 0; i <= n; i++) {
      const x = i * STEP, dip = first + (lay - first) * smooth(0, 70, x) + (kind === 'roller' ? 0.17 * sin(2 * Math.PI * smooth(60, long - 10, x)) : 0) - (start || barrel ? 0 : 0.05 * smooth(long - 70, long, x))
        // Out of the great wave: down, faster and faster, and then thrown up into the light.
        + (barrel ? 0.13 * smooth(long - 300, long - 190, x) * (1 - smooth(long - 130, long - 60, x)) - 0.17 * smooth(long - 110, long - 20, x) : 0);
      line.push({ p: along(p, UP, DEEP), f, u: UP, v, w: wide * min(1, (x + 9) / 14, barrel ? 1 : (long - x + 4) / 12) * (start ? 1 : 1.45 - 0.45 * smooth(20, 90, x)) });
      const on = [f[0] * cos(dip), -sin(dip), f[2] * cos(dip)];
      p = along(p, on, STEP); v = Math.sqrt(max(900, v * v + 2 * G * sin(dip) * STEP * 0.8)); fall = dip;
      f = unit(along(f, cross(f, UP), yaw * STEP * smooth(0, 50, x) * smooth(0, 50, long - x)));
    }
    const ramp = { id: this.ramps.length ? this.ramps.at(-1).id + 1 : 0, kind, gap, line, long, barrel, set: this.set, from: this.all.length + gap.length };
    ramp.to = ramp.from + n;
    if (barrel) for (const [i, s] of line.entries()) { const x = i * STEP; s.open = smooth(95, 225, x) * (1 - smooth(long - 85, long - 15, x)); const bow = smooth(50, 210, x); s.rows = hollow(s.open, s.w, bow); s.w += APRON * bow * 0.57; }
    this.all.push(...gap, ...line); this.ramps.push(ramp); this.end = { p, f, v: min(v, 72), fall };
    this.solid(ramp);
  }

  /** A row of the great wave at one of its stations, on one hand, as a place. */
  spot(s, k, hand) { const [x, y] = s.rows[k], side = cross(s.f, UP); return [s.p[0] + side[0] * x * hand, s.p[1] + y, s.p[2] + side[2] * x * hand]; }
  ring({ p, f, w }) { const s = cross(f, UP), y = p[1] - STEEP * w; return [p, [p[0] + s[0] * w, y, p[2] + s[2] * w], [p[0] - s[0] * w, y, p[2] - s[2] * w]]; }
  solid(ramp) {
    const put = (a, b, c, to, hand) => { const n = cross(sub(b, a), sub(c, a)); this.land.add(dot(n, sub(to, a)) < 0 ? [a, c, b] : [a, b, c], ramp.id, hand); };
    for (let i = 0; i + 1 < ramp.line.length; i++) {
      const s = ramp.line[i], t = ramp.line[i + 1];
      if (ramp.barrel) {
        for (const hand of [1, -1]) {
          const to = along(add(s.p, [0, 4, 0]), cross(s.f, UP), hand * 9);
          for (let k = 0; k < FACE + ROOF - 1; k++) { if (s.rows[k + 1][2] > 104 * RAD) break; const [a, b, c, d] = [this.spot(s, k, hand), this.spot(s, k + 1, hand), this.spot(t, k + 1, hand), this.spot(t, k, hand)]; put(a, b, c, to, hand); put(a, c, d, to, hand); }
        }
      } else { const a = this.ring(s), b = this.ring(t), high = add(s.p, [0, 50, 0]); for (const [m, hand] of [[1, 1], [2, -1]]) { put(a[0], a[m], b[m], high, hand); put(a[0], b[m], b[0], high, hand); } }
    }
  }
  drop() { const old = this.ramps.shift(); this.land.drop(old.id); return old; }

  /** The station nearest a place, found from where one last was. */
  follow(p) {
    let best = 1e18, at = this.here;
    for (let i = max(0, this.here - 8); i < min(this.all.length, this.here + 16); i++) { const d = sub(p, this.all[i].p), q = dot(d, d); if (q < best) { best = q; at = i; } }
    return (this.here = at);
  }
  up(p) { this.follow(p); return UP; }
  rampAt(i) { return this.ramps.find((m) => i <= m.to); }
}
