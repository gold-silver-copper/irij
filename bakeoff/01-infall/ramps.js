// Ramps: ridges with two steep faces along a line. Each is laid where a body
// thrown off the one before comes down, so the flights fit the movement by
// construction. Places are in metres here, and in Source's units for the body.

import { Body, METRE, PRESETS } from '../shared/body.js';
import { sweep, triangle } from '../shared/solid.js';
import { along, basis, cross, dot, sub, unit } from '../shared/vec.js';

/** The rise of a face to its run: a normal 0.6 up. */
export const STEEP = 1.35;
export const G = 800 / METRE;
/** How hard a bend may press (m/s²). */
const PRESS = 19;
/** How long a piece of a ramp is (m), and the side of the boxes the pieces are filed by (units). */
const PIECE = 5, BOX = 512;
const { sin, cos, tan, atan, atan2, hypot, max, min, abs, floor, PI } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const turned = (a) => atan2(sin(a), cos(a));

/** A piece no one can stand on the edge of: the plane that lies flat over it is left out, so on a ridge one goes down a side. */
const sharp = (p) => ({ ...p, planes: p.planes.filter((_, i) => p.planes[i - (i % 4) + 1] < 0.999) });

export class Ramp {
  /**
   * `stations`: { p, yaw, pitch, left, right, s } along the ridge, `left` and
   * `right` the level widths of the two faces. `side`: 1 if the right face is ridden.
   */
  constructor(stations, side) {
    Object.assign(this, { stations, side, long: stations.at(-1).s });
    this.rings = stations.map(({ p, yaw, left, right }) => {
      const [, r] = basis(yaw), w = max(left, right);
      return [p, along(along(p, r, right), [0, -STEEP, 0], right), along(p, [0, -1, 0], STEEP * w * 0.55 + 1), along(along(p, r, -left), [0, -STEEP, 0], left)];
    });
    const all = this.rings.flat();
    [this.lo, this.hi] = [min, max].map((f) => [0, 1, 2].map((k) => all.reduce((m, p) => f(m, p[k]), all[0][k])));
  }
  /** The nearest station to a place, by the level. */
  near(p) {
    let best = 0, d = Infinity;
    this.stations.forEach((q, i) => { const e = hypot(q.p[0] - p[0], q.p[2] - p[2]); if (e < d) { d = e; best = i; } });
    return this.stations[best];
  }
  /** How far along it and to the right of its ridge a place is, and how high over the ridge. */
  on(p) {
    const q = this.near(p), [f, r] = basis(q.yaw), d = sub(p, q.p), t = d[0] * f[0] + d[2] * f[2];
    return { s: q.s + t, c: d[0] * r[0] + d[2] * r[2], up: d[1] - t * tan(q.pitch), q };
  }
  pieces() {
    const out = [];
    for (let i = 1; i < this.rings.length; i++) {
      const a = this.rings[i - 1], b = this.rings[i], middle = a[0].map((v, k) => (v + b[2][k]) / 2);
      for (let n = 0; n < 4; n++) for (const t of [[a[n], a[(n + 1) % 4], b[(n + 1) % 4]], [a[n], b[(n + 1) % 4], b[n]]]) {
        const [p, q, r] = t, turn = dot(cross(sub(q, p), sub(r, p)), sub(p, middle)) < 0, made = triangle(...(turn ? [p, r, q] : t).map((v) => v.map((x) => x * METRE)), true);
        if (made) out.push(sharp(made));
      }
    }
    return out;
  }
  /** Corners to draw: place, normal, how far along, down from the ridge and up from the edge (m), and which face: 1 right, -1 left, 0 beneath. */
  corners() {
    const out = [], down = hypot(1, STEEP);
    for (let i = 1; i < this.rings.length; i++) for (const [n, m, hand] of [[0, 1, 1], [3, 0, -1], [1, 2, 0], [2, 3, 0]]) {
      const c = (j, k) => {
        const q = this.stations[j], ring = this.rings[j], [f, r] = basis(q.yaw), w = hand > 0 ? q.right : q.left, slope = tan(q.pitch);
        const normal = hand ? unit([r[0] * hand * STEEP - f[0] * slope, 1, r[2] * hand * STEEP - f[2] * slope]) : unit([r[0] * (n === 1 ? 0.5 : -0.5), -1, r[2] * (n === 1 ? 0.5 : -0.5)]);
        return [...ring[k], ...normal, q.s, k === 0 || k === 2 ? 0 : w * down, k === 0 || k === 2 ? w * down : 0, hand];
      };
      const [p, q, r, s] = [c(i - 1, n), c(i - 1, m), c(i, m), c(i, n)];
      out.push(...p, ...q, ...r, ...p, ...r, ...s);
    }
    return out;
  }
}

/** How far behind a facet a hull may be (units) and still be on its way over it. */
const SUNK = 14;
const sunk = ({ planes: p }, a, mins, maxs) => { const d = [0, 1, 2].reduce((sum, k) => sum + (a[k] + (p[k] < 0 ? maxs[k] : mins[k])) * p[k], -p[3]); return d < 0 && d > -SUNK; };

/** Everything that can be touched, filed by boxes. */
export class World {
  constructor() { this.boxes = new Map(); this.round = 0; }
  add(pieces) {
    for (const p of pieces) {
      p.seen = 0;
      this.reach(p.min, p.max, (key) => { const held = this.boxes.get(key); if (held) held.push(p); else this.boxes.set(key, [p]); });
    }
  }
  reach(lo, hi, f) {
    const [a, b] = [lo, hi].map((v) => v.map((x) => floor(x / BOX)));
    for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) f(((x & 0x3ff) << 20) | ((y & 0x3ff) << 10) | (z & 0x3ff));
  }
  trace(a, delta, mins, maxs) {
    const near = [], round = ++this.round;
    this.reach(a.map((v, k) => min(v, v + delta[k]) + mins[k] - 1), a.map((v, k) => max(v, v + delta[k]) + maxs[k] + 1), (key) => {
      for (const p of this.boxes.get(key) ?? []) if (p.seen !== round) { p.seen = round; near.push(p); }
    });
    let t = sweep(near, a, delta, mins, maxs);
    // Where a ramp's slope passes the level or an axis another corner of the hull comes to bear, and is then a
    // little behind the next facet: that one's edge would stop a body dead in the middle of a smooth face.
    for (let k = 0; k < 6 && t.fraction < 1 && !t.startSolid && !near.some(({ planes: p }) => t.normal[0] * p[0] + t.normal[1] * p[1] + t.normal[2] * p[2] > 0.99999); k++) {
      const i = near.findIndex((p) => sunk(p, a, mins, maxs) && sweep([p], a, delta, mins, maxs).fraction <= t.fraction);
      if (i < 0) break;
      near.splice(i, 1);
      t = sweep(near, a, delta, mins, maxs);
    }
    return t;
  }
}

/** The way of a ramp from where it is to be met: `at` its ridge there, `lead` metres after its beginning. */
function lay({ long, turn = 0, wide, thin = 0.7, side, both = true, dip, end, steep: flat, bow = 1.15 }, at, yaw, pitch, lead, { fast, level }) {
  const n = max(4, Math.ceil(long / PIECE)), d = long / n, out = [];
  // Its nose bows under the arc one comes in on. Met at the slope one falls with, it eases to its own, and its end may rise:
  // each bend as long as keeps a body at this speed pressed on by less than its grip.
  const bend = (by) => (1.5 * fast * fast * abs(by)) / PRESS + 8, ease = min(lead + bend(dip - pitch), long * 0.7), lift = min(bend(end - dip), long * 0.6);
  const slope = (t) => (t * long < lead && !flat ? atan(tan(pitch) + (G * (lead - t * long)) / (level * level) * bow) : mix(mix(pitch, dip, smooth(lead, ease, t * long)), end, smooth(long - lift, long, t * long)));
  const face = (s) => wide * (0.6 + 0.4 * smooth(0, 14, s)) * (0.7 + 0.3 * smooth(0, 12, long - s));
  let p = [0, 0, 0], a = yaw;
  for (let i = 0; i <= n; i++) {
    const s = i * d, t = i / n, w = face(s), q = slope(t);
    out.push({ p, yaw: a, pitch: q, right: side > 0 || both ? w : thin, left: side < 0 || both ? w : thin, s });
    // A bend begins and ends gently.
    a += (turn / n) * (t > 0.12 ? 1.12 : 0.18);
    p = [p[0] + sin(a) * cos(q) * d, p[1] + sin(q) * d, p[2] - cos(a) * cos(q) * d];
  }
  const met = out[Math.round(lead / d)], off = sub(at, met.p);
  for (const o of out) o.p = o.p.map((v, k) => v + off[k]);
  // The bend before the meeting must not turn it.
  return Object.assign(new Ramp(out, side), { met: lead });
}

/** How far a body is lifted off a seam that caught it (units). */
const HOP = 6;
/**
 * A tick of the movement, and what Source's own ramps lack: who glides on a face and is stopped in a single
 * tick was caught by a seam, on a ridge mostly, and goes on over it as fast as before. `on`: was it gliding.
 */
export function tick(body, world, ask, on) {
  const { pos, vel } = body, told = body.step(world, ask, PRESETS.surf), fast = Math.hypot(...vel);
  if (on && fast > 300 && !body.ground && Math.hypot(...body.vel) < 0.75 * fast) {
    body.pos = body.trace(world, pos, [0, HOP, 0]).end; body.vel = vel;
  }
  return told;
}
const TICK = PRESETS.surf.tick, still = { fwd: 0, side: 0, jump: false, duck: false };
/** The body from a place and a speed (m, m/s) along a ramp to its end: where it leaves, how fast, the time, and its `way`, a place each tick. */
export function ride(ramp, pos, vel, line, before) {
  const world = new World(); world.add(ramp.pieces()); if (before) world.add(before.pieces());
  const body = new Body(pos.map((v) => v * METRE)); body.vel = vel.map((v) => v * METRE);
  let touched = false, lowest = Infinity, time = 0; const way = [];
  for (; time < 14; time += TICK) {
    const p = body.pos.map((v) => v / METRE), { s, c, up, q } = ramp.on(p);
    if (s > ramp.long - 0.5) break;
    way.push(p);
    const deep = c * ramp.side;
    tick(body, world, { ...still, yaw: q.yaw, side: touched && deep > line * (ramp.side > 0 ? q.right : q.left) ? -ramp.side : 0 }, touched);
    if (body.surf && s > -1) touched = true;
    // A blow before the ramp is met is a fault of the ramp's.
    if (body.surf && s < ramp.met - 12) lowest = -3;
    if (touched) lowest = min(lowest, (ramp.side > 0 ? q.right : q.left) - deep);
    if ((s > 0 && up < -STEEP * (ramp.side > 0 ? q.right : q.left) - 1.5) || (touched && deep < -1)) { lowest = -2; break; }
  }
  const p = body.pos.map((v) => v / METRE);
  return { pos: p, vel: body.vel.map((v) => v / METRE), time, held: touched && lowest > 0 && ramp.on(p).s > ramp.long - 2, lowest, way };
}

/** Where a throw is after `t` seconds. */
export const thrown = ({ pos, vel }, t) => ({ pos: [pos[0] + vel[0] * t, pos[1] + vel[1] * t - 0.5 * G * t * t, pos[2] + vel[2] * t], vel: [vel[0], vel[1] - G * t, vel[2]] });

/**
 * Lays ramps one after another. Each spec: `air` seconds of flight to it, `long`,
 * `wide` (m), `side`, `turn` (radians), `dip` and `end` (slopes, radians), `both`
 * faces or one, `line` where on the face one rides, 0 the ridge and 1 the edge; `lead`
 * metres of ramp before it is met, which `bow` under the arc one comes in on, the
 * more the slower one may be; and for the first, no steeper than `steep`.
 */
export function course(from, specs) {
  let state = from; const made = [];
  for (const spec of specs) {
    const { air, side, wide, long, line = 0.48, steep = -0.90 } = spec, fall = thrown(state, air), yaw = atan2(fall.vel[0], -fall.vel[2]), level = hypot(fall.vel[0], fall.vel[2]);
    // A little less steep than the fall: an arc lies under its own tangent.
    const pitch = clamp(atan(fall.vel[1] / level) + 0.09, steep, 0.2);
    const [, r] = basis(yaw), lead = spec.lead ?? min(30, long * 0.3, 0.45 * air * level), c = line * wide;
    // A hull rests on its corner, so its foot is over the face.
    const f = basis(yaw)[0], over = (16.1 / METRE) * [0, 2].reduce((sum, k) => sum + abs(r[k] * side * STEEP - f[k] * tan(pitch)), 0);
    const at = [fall.pos[0] - r[0] * side * c, fall.pos[1] + STEEP * c - over, fall.pos[2] - r[2] * side * c];
    const ramp = lay(spec, at, yaw, pitch, lead, { fast: hypot(...fall.vel), level });
    const enter = thrown(state, 0.03), out = ride(ramp, enter.pos, enter.vel, line, made.at(-1));
    out.time -= air - 0.03;
    Object.assign(ramp, { spec, from: state, enter: { ...enter, yaw }, out, air });
    made.push(ramp);
    state = { pos: out.pos, vel: out.vel };
  }
  return made;
}
export { turned, PI };
