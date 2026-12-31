// The way: ridges in a row that no floor holds, laid close round one giant world
// after another. On the way round, down turns about the line one travels: a world
// lies below, then stands beside one as a wall, then hangs overhead. The next
// world is always on the far side, so one leaves between the two.
// The gaps are thrown like a stone would fly at the speed one has there.

import { along, cross, dot, length, mul, sub, unit } from '../shared/vec.js';

export const STEEP = 1.35, STEP = 5;
/** The way bends about a line this far under the ridge, where one rides. It rolls about the middle of the face that turns away, this far out: rolled about the ridge, that face would drop from under who is low on it. */
const DEEP = 8, HOLD = 6, ROLL = 0.0038;
/** How much of a curve's pull the bank takes up; the rest carries who is low on the inner face up it. */
const BANK = 0.6;
const G = 20.32, RAD = Math.PI / 180, { sin, cos, tan, PI, min, max } = Math;
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, clamp = (x, a, b) => min(b, max(a, x));
export function random(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** `v` turned about `axis` by `a`. */
const about = (v, axis, a) => { const c = cos(a), s = sin(a), k = cross(axis, v), d = dot(axis, v) * (1 - c); return v.map((x, i) => x * c + k[i] * s + axis[i] * d); };

/** How far round from "below" its world stands at the end of each ridge, in degrees. The first ridge of all is laid straight. */
const FIRST = [42, 74, 98, 128, 158, 180], TURNS = [[36, 72, 108, 144, 180], [40, 80, 95, 130, 170], [30, 62, 90, 90, 90], [38, 76, 114, 150, 180]];
/** How far from its world's ground a ridge keeps. */
const OVER = 42;

export class Route {
  constructor(seed, land) {
    this.r = random(seed); this.land = land; this.ramps = []; this.worlds = []; this.all = []; this.here = 0; this.count = 0; this.gone = [];
    this.end = { p: [0, 0, 0], f: [0, 0, -1], u: [0, 1, 0], v: 14, fall: 0.3 };
    this.circle();
    this.circle();
  }
  /** Of which world's circle there is one, then its sun's: that is a system, with colours of its own. */
  get level() { return this.count >> 1; }

  /** One giant more, the ridges round it, and what stands about them. */
  circle() {
    const { r } = this, first = !this.count, sun = this.count % 2 === 1, level = this.level, { p, f, u } = this.end, old = this.giant;
    const R = sun ? 330 + r() * 30 : 400 + r() * 50, far = R + OVER, hand = r() < 0.5 ? -1 : 1;
    // Over against the last one, so that at the change there is a world on either side.
    const out = first ? about(u, f, -FIRST[0] * RAD) : about(unit(along(sub(old.c, p), f, -dot(sub(old.c, p), f))), f, (r() - 0.5) * 0.5);
    const c = along(along(p, out, -far - (first ? 14 : 34)), f, first ? 60 : 120 + r() * 40), side = first ? -1 : Math.sign(dot(cross(f, out), u)) * (Math.abs(dot(out, u)) > 0.95 ? hand : 1) || hand;
    const o = { kind: sun ? 'sun' : 'moon', giant: true, c, R, level, tone: this.count, seed: this.count + 3, id: this.count };
    this.giant = o; this.worlds.push(o);
    const from = first ? 0 : Math.atan2(dot(cross(f, out), u) * side, dot(out, u)) / RAD, turns = first ? FIRST : TURNS[Math.floor(r() * TURNS.length)].map((t) => from + t * (first ? 1 : (180 - from) / 180 + from / 180 * 0.4));
    let last = first ? FIRST[0] : from;
    const start = this.ramps.length;
    turns.forEach((to, i) => { this.lay(o, side, last, to, first && i === 0, i); last = to; });
    this.count++;
    this.furnish(o, this.ramps.slice(start));
  }

  /** A ridge and the flight to it. `phi` tells how the world stands to one: 0 below, 90 beside, 180 above. */
  lay(o, side, phi0, phi1, start, nth) {
    let best = null;
    for (let n = 0; n < 14 && !(best?.room > 0); n++) { const t = this.draft(o, side, phi0, phi1, start); if (!best || t.room > best.room) best = t; }
    const from = this.all.length;
    Object.assign(best, { id: this.ramps.length ? this.ramps.at(-1).id + 1 : 0, from: from + best.gap.length, level: o.level, world: o, nth });
    best.to = best.from + best.line.length - 1; best.tone = best.id;
    this.all.push(...best.gap, ...best.line); this.end = best.end; this.ramps.push(best); this.solid(best);
    // What was put here for looks makes way.
    this.worlds = this.worlds.filter((w) => { if (w.giant || !w.dress || !best.line.some((s) => length(sub(s.p, w.c)) < w.R + 17)) return true; this.gone.push(w); return false; });
  }

  draft(o, side, phi0, phi1, start) {
    const { r } = this, gap = [], line = [];
    let { p, f, u, v, fall } = this.end;
    if (!start) {
      v *= 0.94;
      const t = 0.74 + r() * 0.3, far = Math.round(v * t * cos(fall) / STEP) * STEP, jog = (r() - 0.5) * 4, base = p, s = cross(f, u);
      for (let x = STEP; x <= far; x += STEP) { const y = -(x * tan(fall) + G * x * x / (2 * (v * cos(fall)) ** 2)); p = along(along(along(base, f, x), u, y - 7 * x / far), s, jog * smooth(0, far, x)); gap.push({ p: along(p, u, DEEP), f, u, w: 0 }); }
      const down = tan(fall) + G * far / (v * cos(fall)) ** 2; v = Math.hypot(v * cos(fall), v * cos(fall) * down) * 0.95; fall = min(0.44, Math.atan(down) * 0.72);
    }
    const n = Math.round((start ? 215 : 255 + r() * 45) / STEP), long = n * STEP, first = fall, wide = start ? 14 : 13.5;
    let flat = u, lay = start ? 0.32 : 0;
    // The first bends are wide: they are where one learns to look along a ridge.
    const turns = [0, 1 / 400, 1 / 260][this.ramps.length] ?? 1 / 200;
    for (let i = 0; i <= n; i++) {
      const x = i * STEP, soft = smooth(0, 26, x) * smooth(0, 26, long - x), away = sub(p, o.c), d = length(away), up0 = mul(away, 1 / d), s = cross(f, flat);
      // Round the world: a circle about it, and back to it from too far or too near.
      const near = clamp(1 - (d - o.R - OVER) / 170, 0, 1), miss = clamp((d - o.R - OVER) / 150, -0.4, 0.5), level = cos((phi0 + (phi1 - phi0) * x / long) * RAD);
      let k = along(mul(up0, -near / d - (dot(f, up0) + miss * (miss < 0 ? 1 : 1 - Math.abs(level))) / 130), f, 0); k = along(k, f, -dot(k, f));
      // Over a hill no tighter than one's weight holds one down; into a hollow and to the side, tighter.
      const yaw = start ? 0 : clamp(dot(k, s), -turns, turns) * soft, bend = start ? 0 : clamp(dot(k, flat), -1 / 310, 1 / 190) * soft;
      // Falling is what makes speed; near a world's ground, or far off it, a little less or more.
      if (!start) lay = clamp(0.045 + (53 - v) * 0.013 - clamp(level * (o.R + OVER + 4 - d) * 0.004, -0.07, 0.07), -0.17, 0.26);
      const dip = first + (lay - first) * smooth(0, 60, x), lean = Math.atan(BANK * v * v * yaw / G), up = unit(along(mul(flat, cos(lean)), s, sin(lean)));
      line.push({ p: along(p, up, DEEP), f, u: up, w: wide * min(1, (x + 9) / 14, (long - x + 4) / 12) * (start ? 1 : 1.12 - 0.12 * smooth(20, 90, x)), v });
      p = along(p, unit(along(mul(f, cos(dip)), up, -sin(dip))), STEP);
      v = Math.sqrt(max(400, v * v + 2 * G * sin(dip) * STEP * 0.8)); fall = dip;
      f = unit(along(along(f, flat, bend * STEP), s, yaw * STEP)); flat = unit(along(flat, f, -dot(flat, f)));
      if (start) continue;
      // Down turns toward where it should be by now, never faster than one can follow.
      const phi = (phi0 + (phi1 - phi0) * smooth(0, long - 20, x + STEP)) * RAD, flatout = unit(along(up0, f, -dot(up0, f))), want = about(flatout, f, -phi * side), off = Math.atan2(dot(cross(flat, want), f), dot(flat, want));
      const roll = clamp(off * 0.12, -ROLL * STEP, ROLL * STEP) * smooth(0, 45, x) * smooth(0, 45, long - x), axis = along(along(p, flat, DEEP - STEEP * HOLD), cross(f, flat), Math.sign(roll) * HOLD);
      flat = unit(about(flat, f, roll)); p = along(axis, about(sub(p, axis), f, roll), 1);
    }
    const s = line.at(-1), out = { gap, line, long, end: { p: along(s.p, s.u, -DEEP), f: s.f, u: s.u, v: min(v, 68), fall } };
    out.room = this.clearance([...gap, ...line]);
    return out;
  }

  /** How much room a line has from the way so far, but for its very end, and from the giants. */
  clearance(path) {
    let room = 1e9;
    for (let k = 0; k < path.length; k += 4) {
      const { p } = path[k];
      for (let i = max(0, this.all.length - 420); i < this.all.length - 22; i += 4) room = min(room, length(sub(p, this.all[i].p)) - 60);
      for (const o of this.worlds) if (o.giant) room = min(room, length(sub(p, o.c)) - o.R - 24);
    }
    return room;
  }
  free(c, R) { let d = 1e9; for (const s of this.all.slice(-520)) d = min(d, length(sub(s.p, c)) - R); return d; }

  /** Moons near the way and right ahead of it, with moons of their own, and a ring about the giant. */
  furnish(o, ramps) {
    const { r } = this, clear = (c, R, by) => this.free(c, R) - by > 0 && this.worlds.every((w) => (w.ring ? w.line.every((s) => length(sub(s.p, c)) > R + w.r + 8) : length(sub(w.c, c)) > w.R + R + 5));
    const put = (c, R, by, moons) => { if (!clear(c, R, by)) return false; const w = { kind: 'moon', dress: true, c, R, level: o.level, tone: Math.floor(r() * 3), seed: Math.floor(r() * 1e6), id: o.id }; this.worlds.push(w); if (moons) this.sow(w, moons); return w; };
    for (const ramp of ramps) {
      ramp.friends = [];
      // Where one looks from the ridge's middle and its end, past where the way turns off.
      for (const [at, tries] of [[0.35, 26], [0.95, 26]]) for (let n = 0; n < tries; n++) {
        const s = ramp.line[Math.floor((ramp.line.length - 1) * at)], ahead = 230 + r() * 420, right = cross(s.f, s.u), R = 34 + r() * 78, c = along(along(along(s.p, s.f, ahead), right, (r() - 0.5) * ahead * 0.9), s.u, (r() * 0.62 - 0.1) * ahead), w = put(c, R, 26, 2);
        if (w) { ramp.friends.push(w); break; }
      }
      // And one close by, to be passed at arm's length.
      for (let n = 0; n < 30; n++) { const s = ramp.line[Math.floor(ramp.line.length * (0.2 + r() * 0.7))], a = r() * 2 * PI, R = 13 + r() * 22, right = cross(s.f, s.u), w = put(along(along(s.p, right, cos(a) * (R + 30)), s.u, sin(a) * (R + 30)), R, 19, 1); if (w) { ramp.friends.push(w); break; } }
    }
    for (let n = 0; n < 60; n++) {
      // A ring stands clear of the way on all its round.
      const z = r() * 2 - 1, a = r() * 2 * PI, k = Math.sqrt(1 - z * z), axis = [k * cos(a), z, k * sin(a)], x = unit(cross(axis, [0.3, 1, 0.2])), y = cross(axis, x), far = o.R * (1.16 + r() * 0.3), thick = 9 + r() * 5;
      const line = Array.from({ length: 181 }, (_, i) => { const t = i / 90 * PI, u = x.map((v, m) => v * cos(t) + y[m] * sin(t)); return { p: along(o.c, u, far), u, f: x.map((v, m) => -v * sin(t) + y[m] * cos(t)) }; });
      if (line.some((s, i) => i % 2 === 0 && (this.free(s.p, thick) < 22 || this.worlds.some((w) => w !== o && !w.ring && length(sub(w.c, s.p)) < w.R + thick + 5)))) continue;
      this.worlds.push({ kind: 'moon', ring: true, dress: true, c: line[0].p, R: thick, r: thick, line, level: o.level, tone: o.tone + 1, id: o.id, of: o });
      break;
    }
  }
  /** Moons for a moon, a third its size, and theirs again. */
  sow(of, n, deep = 0) {
    const { r } = this;
    for (let i = 0, tries = 0; i < n && tries < 20; tries++) {
      const z = r() * 2 - 1, a = r() * 2 * PI, k = Math.sqrt(1 - z * z), R = of.R / 3 * (0.8 + r() * 0.4), c = along(of.c, [k * cos(a), z, k * sin(a)], of.R + R * (1.5 + r()));
      if (this.free(c, R) < 18 || this.worlds.some((w) => !w.ring && w !== of && length(sub(w.c, c)) < w.R + R + 3)) continue;
      const moon = { kind: 'moon', dress: true, c, R, level: of.level, tone: of.tone + 1 + i, seed: of.seed + 7 * i + 1, of, id: of.id };
      this.worlds.push(moon); i++;
      if (deep < 1 && R > 9) this.sow(moon, 2, deep + 1);
    }
  }

  /** The corners round a ridge at one of its stations: the ridge, an edge, the keel, the other edge. */
  ring({ p, f, u, w }) { const s = cross(f, u), low = along(p, u, -STEEP * w); return [p, along(low, s, w), along(p, u, -STEEP * w * 0.6 - 1), along(low, s, -w)]; }
  solid(ramp) {
    for (let i = 0; i + 1 < ramp.line.length; i++) {
      const a = this.ring(ramp.line[i]), b = this.ring(ramp.line[i + 1]), mid = a[0].map((v, k) => (v + b[2][k]) / 2);
      for (let n = 0; n < 4; n++) { const m = (n + 1) % 4; for (const [p, q, s] of [[a[n], a[m], b[m]], [a[n], b[m], b[n]]]) this.land.add(dot(cross(sub(q, p), sub(s, p)), sub(p, mid)) < 0 ? [p, s, q] : [p, q, s], ramp.id, n === 0 ? 1 : n === 3 ? -1 : 0); }
    }
  }

  /** The station nearest a place, found from where one last was. */
  follow(p) {
    let best = 1e18, at = this.here;
    for (let i = max(0, this.here - 8); i < min(this.all.length, this.here + 16); i++) { const d = sub(p, this.all[i].p), q = dot(d, d); if (q < best) { best = q; at = i; } }
    this.here = at;
    return at;
  }
  /** Up at a place, between the stations it lies between. */
  up(p) {
    const i = this.follow(p), s = this.all[i], t = dot(sub(p, s.p), s.f) / STEP, o = this.all[max(0, min(this.all.length - 1, i + Math.sign(t)))];
    return unit(along(s.u, sub(o.u, s.u), min(1, Math.abs(t))));
  }
  rampAt(i) { return this.ramps.find((m) => i <= m.to); }
}
