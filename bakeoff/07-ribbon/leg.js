// A leg of the way: standing ramps, gaps too wide for any flight, and a great
// dead plant at the end. For every gap a ramp was laid and ridden, and then
// taken away again: something like it is what one has to draw.

import { add, along, length, mul, sub } from '../shared/vec.js';
import { goal, random, SMALL } from './growth.js';
import { FALL, find, flight, right, STEEP, way } from './surf.js';

/** Where one comes down in the first leg, and what a leg falls through (m). */
const HIGH = 235, LOW = 118;
const PLANS = [['first', 'ramp', 'gap', 'ramp', 'gap', 'ramp', 'gap'], ['first', 'gap', 'ramp', 'ramp', 'gap', 'gap', 'ramp', 'gap'], ['first', 'ramp', 'gap', 'gap', 'ramp', 'gap', 'ramp', 'gap']];
const tilted = (r) => { const q = [(r() - 0.5) * 0.7, r() * 2 - 1, (r() - 0.5) * 0.7, r() * 2 - 1], l = Math.hypot(...q) || 1; return q.map((x) => x / l); };

/** What throws one from a plant that is lit: so that one comes down at `to` after `t` seconds. */
export const thrown = (from, to, t) => mul(sub(to, flight(from, [0, 0, 0], t).p), 1 / t);
export const THROW = 4.6;

/** Lays leg `n`, a little at each step. `from`: { p, v } of who comes; without it one drops in from the air. */
export function* leg(field, n, from, yaw) {
  const r = random(n * 101 + 7), ramps = [], gaps = [], line = [], plan = PLANS[n % PLANS.length], turn = n ? (r() - 0.5) * 0.5 : 0;
  let at = from, side = -1, before = null;
  if (!at) at = { p: [0, HIGH, 0], v: [0, -3, -27] };
  else { // The way there is a throw, and the place it ends is chosen first.
    const far = along(at.p, way(yaw + turn, 0), 205), to = [far[0], HIGH - 6, far[2]]; at = { p: at.p, v: thrown(at.p, to, THROW) };
  }
  const start = at;
  for (const [i, kind] of plan.entries()) {
    side = i % 4 === 3 ? side : -side;
    const first = kind === 'first', gap = kind === 'gap', was = at;
    // As fast as falling to where it should be by now would make one: so a leg goes down, and one goes faster.
    const aim = HIGH - (HIGH - LOW) * (i + 1) / plan.length, u = length(at.v), y = at.p[1];
    const fast = first ? 47 : Math.max(43, Math.min(66, Math.sqrt(Math.max(0, u * u + 2 * FALL * (y - aim)))));
    const ramp = yield* find(field, at, (k) => {
      const calm = 1 - k / 20;
      return { air: first ? (from ? THROW : 0.8) : gap ? 0.75 + r() * 0.25 : 0.85 + r() * 0.35, long: first ? 150 : gap ? 80 + r() * 35 : 95 + r() * 40, turn: first ? 0 : side * (0.1 + r() * (gap ? 0.3 : 0.5)) * calm, side, fast: fast * (0.97 + r() * 0.06), wide: first ? 26 : gap ? 15 : 18, down: first ? 0.38 : 0.5, rise: 0.2 };
    }, before);
    const flown = Math.min(ramp.air, 3), start2 = ramp.at(ramp.lead);
    if (gap) {
      const marks = []; for (let s = ramp.lead - 8; s < ramp.long; s += 15) { const q = ramp.at(s); marks.push(add(along(q.p, right(q.yaw), side * ramp.run * 0.45), [0, -ramp.run * 0.45 * STEEP + 2.2, 0])); }
      gaps.push({ marks, after: ramps.length - 1, side }); ramp.clear(); before = null;
    } else { ramps.push(Object.assign(ramp, { gap: ramps.length > 0 && !before })); before = ramp; }
    for (let t = 0; t < flown; t += 0.35) line.push(flight(was.p, was.v, t).p);
    for (let s = ramp.lead; s < ramp.long; s += 14) line.push(ramp.at(s).p);
    at = ramp.leave;
    yield;
  }
  const heart = flight(at.p, at.v, 0.85).p, shape = goal(n), size = Math.max(0.5, Math.min(1.5, heart[1] / (shape.high * 0.6))), foot = [heart[0], 0, heart[2]], head = Math.atan2(at.v[0], -at.v[2]);
  yield;
  return { n, start, ramps, gaps, line, heart, shape, size, foot, yaw: head, ...garden(n, line, foot, shape.wide * size, r), lit: 0, glow: 0, clock: 0 };
}
/** What hangs along the way and stands in the sea, waiting. */
function garden(n, line, foot, wide, r) {
  const kinds = [SMALL[n % 4], SMALL[(n * 3 + 1) % 4]], seeds = [], reeds = [], flowers = [];
  for (let i = 0; i < 190; i++) {
    const c = line[Math.floor((i / 190) * line.length)], a = r() * 6.28, close = i % 3 === 0, away = close ? 17 + r() * 12 : 32 + r() * 95, p = add(c, [Math.cos(a) * away, close ? 2 + Math.sin(a) * 9 : Math.sin(a) * away * 0.6, Math.sin(a * 1.7) * away]), size = close ? 0.7 + r() * 0.7 : 0.9 + r() * r() * 4;
    // Nothing hangs where one flies.
    if (p[1] > 6 && line.every((q) => length(sub(q, p)) > 11 + size * 7) && Math.hypot(p[0] - foot[0], p[2] - foot[2]) > wide * 0.7) seeds.push({ p, size, q: tilted(r), kind: kinds[r() < 0.62 ? 0 : 1], grown: 0.34 + r() * 0.16, lit: 0, on: false, seed: r() });
  }
  for (let i = 0; i < 36; i++) { const c = line[Math.floor(r() * line.length)], a = r() * 6.28, away = 90 + r() * 420, size = 0.8 + r() * 1.7; reeds.push({ p: [c[0] + Math.cos(a) * away, 0, c[2] + Math.sin(a) * away], size, q: [0, Math.sin(a), 0, Math.cos(a)], lit: 0, on: false, seed: r() }); }
  return { seeds, reeds, flowers };
}

/**
 * How sharply a stroke may turn and tip, a metre; how much of that a radian of looking
 * past its tip asks; how often it has a joint; and how far ahead of one it is drawn (s).
 */
const BEND = 1 / 125, TIP = 1 / 95, PULL = 0.055, JOINT = 4, AHEAD = 0.95;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), turnTo = (a, b) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
export const OWN = 14;
/**
 * The pen: from the press of the button a ramp grows under the flight, begun where one
 * will come down, for as long as it is held and light is left. Its tip follows the
 * eye: looked at it goes straight on, looked past it bends that way. So one draws and
 * still looks along the ramp, as one must to surf it.
 */
export class Pen {
  constructor(ramp, p, v, yaw, key) {
    const soon = 0.42, land = flight(p, v, soon), flat = Math.max(8, Math.hypot(land.v[0], land.v[2])), head = Math.atan2(land.v[0], -land.v[2]), off = turnTo(head, yaw), lead = Math.min(10, flat * soon * 0.6);
    // Looking to a side one wants to be borne round: on the face that leans that way. Looking ahead, the key one holds says it.
    this.side = Math.abs(off) > 0.07 ? Math.sign(off) : key ? -key : 1;
    this.ramp = ramp; this.yaw = head; this.pitch = clamp(Math.atan(land.v[1] / flat + 0.24), -0.8, 0.45);
    const d = ramp.run * 0.45, ridge = add(along(land.p, right(head), -this.side * d), [0, d * STEEP - 0.6, 0]);
    this.p = along(ridge, way(head, this.pitch), -lead); this.lead = lead; this.owed = 0; ramp.side = this.side; ramp.put(this.p, this.yaw, this.pitch); this.on();
  }
  on() { this.p = along(this.p, way(this.yaw, this.pitch), JOINT); this.ramp.put(this.p, this.yaw, this.pitch); }
  /** Draws on to be ahead of whose eye is at `p`; gives the metres that took. */
  draw(p, speed, yaw, pitch) {
    const w = this.ramp.where(p), want = Math.max(this.lead + speed * 0.5, w.s + speed * AHEAD + 6); let drawn = 0;
    while (this.ramp.long < want && drawn < 24) {
      const to = sub(this.p, p), far = Math.hypot(to[0], to[2]);
      if (far > 12) {
        const past = turnTo(Math.atan2(to[0], -to[2]), yaw), over = pitch - Math.atan2(to[1], far);
        this.yaw += clamp(past * PULL, -BEND, BEND) * JOINT; this.pitch = clamp(this.pitch + clamp(over * PULL, -TIP, TIP) * JOINT, -0.62, 0.26);
      }
      this.on(); drawn += JOINT;
    }
    return drawn;
  }
}
