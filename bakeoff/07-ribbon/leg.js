// A leg of the way: standing ramps, gaps too wide for any flight, and a great
// dead plant at the end. For every gap a ramp was laid and ridden, and then
// taken out of the world again: its ghost is what one has to draw.

import { add, along, length, mul, sub } from '../shared/vec.js';
import { goal, random, SMALL } from './growth.js';
import { FALL, find, flight, right, STEEP, way } from './surf.js';

/** Where one comes down in the first leg, and what a leg falls through (m). */
const HIGH = 235, LOW = 118;
/** The first goes straight on, so that one key and the button are enough. Later every other gap is one's own to bridge. */
const FIRST = ['first', 'same', 'same', 'gap', 'ramp', 'gap'], LATER = ['first', 'ramp', 'gap', 'ramp', 'turn', 'gap', 'ramp', 'gap'];
const tilted = (r) => { const q = [(r() - 0.5) * 0.7, r() * 2 - 1, (r() - 0.5) * 0.7, r() * 2 - 1], l = Math.hypot(...q) || 1; return q.map((x) => x / l); };

/** What throws one from a plant that is lit: so that one comes down at `to` after `t` seconds. */
export const thrown = (from, to, t) => mul(sub(to, flight(from, [0, 0, 0], t).p), 1 / t);
export const THROW = 4.6;

/** Lays leg `n`, a little at each step. `from`: { p, v } of who comes; without it one drops in from the air. */
export function* leg(field, n, from, yaw) {
  const r = random(n * 101 + 7), ramps = [], gaps = [], line = [], wayside = [], plan = n ? LATER : FIRST, turn = n ? (r() - 0.5) * 0.5 : 0;
  let at = from, side = from?.side ?? 1, before = null;
  if (!at) at = { p: [0, HIGH, 0], v: [0, -3, -27] };
  else { // The way there is a throw, and the place it ends is chosen first.
    const far = along(at.p, way(yaw + turn, 0), 205), to = [far[0], HIGH - 6, far[2]]; at = { p: at.p, v: thrown(at.p, to, THROW) };
  }
  const start = at;
  for (const [i, kind] of plan.entries()) {
    const first = kind === 'first', gap = kind === 'gap', same = kind === 'same' || !n, was = at;
    if (kind === 'turn') side = -side; // Once a leg the other face, from ramp to ramp, where it is seen coming.
    // As fast as falling to where it should be by now would make one: so a leg goes down, and one goes faster.
    const aim = HIGH - (HIGH - LOW) * (i + 1) / plan.length, u = length(at.v), y = at.p[1];
    const fast = first ? 47 : Math.max(43, Math.min(66, Math.sqrt(Math.max(0, u * u + 2 * FALL * (y - aim)))));
    const ramp = yield* find(field, at, (k) => {
      const calm = Math.max(0, 1 - k / 15), bend = n ? 0.12 + r() * (gap ? 0.28 : 0.45) : 0;
      return {
        air: first ? (from ? THROW : 0.8) : gap ? 0.75 + r() * 0.25 : 0.85 + r() * 0.3 + k * 0.012, long: first ? 150 : gap ? 80 + r() * 30 : 92 + r() * 34 + k * 2, turn: first || same ? 0 : side * bend * calm, side, held: kind !== 'turn' && !first,
        fast: fast * (0.97 + r() * 0.06 - k * 0.004), wide: first ? 26 : kind === 'same' ? 25 - i : gap ? OWN : 18, down: first ? 0.6 : 0.52, rise: 0.2, after: kind === 'same' ? before : null,
      };
    }, before);
    if (gap) {
      const marks = []; for (let s = ramp.lead - 8; s < ramp.long; s += 15) { const q = ramp.at(s); marks.push(add(along(q.p, right(q.yaw), side * ramp.run * 0.45), [0, -ramp.run * 0.45 * STEEP + 2.2, 0])); }
      gaps.push({ marks, after: ramps.length - 1, side, ghost: ramp }); ramp.clear(); before = null;
    } else { ramps.push(ramp); before = ramp; }
    for (let t = 0; t < Math.min(ramp.air, 3); t += 0.35) line.push(flight(was.p, was.v, t).p);
    for (let s = ramp.lead; s < ramp.long; s += 14) line.push(ramp.at(s).p);
    // Beside every ramp, on both hands, stands what will open as one comes.
    for (let s = 6, hand = side; s < ramp.long; s += 8, hand = -hand) { const q = ramp.at(s), size = 0.7 + r() * 0.75; wayside.push({ p: add(along(q.p, right(q.yaw), hand * (ramp.run + 5 + size * 6 + r() * 6)), [0, -ramp.run * STEEP * (0.25 + r() * 0.6), 0]), size }); }
    at = ramp.leave;
    yield;
  }
  const heart = flight(at.p, at.v, 0.85).p, shape = goal(n), size = Math.max(0.5, Math.min(1.5, heart[1] / (shape.high * 0.6))), foot = [heart[0], 0, heart[2]], head = Math.atan2(at.v[0], -at.v[2]);
  yield;
  return { n, start, ramps, gaps, line, heart, shape, size, foot, yaw: head, side, ...garden(n, line, wayside, foot, shape.wide * size, r), lit: 0, glow: 0, clock: 0 };
}
/** What hangs along the way and stands in the sea, waiting. */
function garden(n, line, wayside, foot, wide, r) {
  const kinds = [SMALL[n % 4], SMALL[(n * 3 + 1) % 4]], seeds = [], reeds = [], flowers = [], kind = () => kinds[r() < 0.62 ? 0 : 1];
  for (const { p, size } of wayside) if (p[1] > 6 && line.every((q) => length(sub(q, p)) > 9 + size * 5)) seeds.push({ p, size, q: tilted(r), kind: kind(), grown: 0.3 + r() * 0.12, lit: 0, on: false, seed: r() });
  for (let i = 0; i < 95; i++) {
    const c = line[Math.floor((i / 95) * line.length)], a = r() * 6.28, away = 32 + r() * 95, p = add(c, [Math.cos(a) * away, Math.sin(a) * away * 0.6, Math.sin(a * 1.7) * away]), size = 0.9 + r() * r() * 4;
    // Nothing hangs where one flies.
    if (p[1] > 6 && line.every((q) => length(sub(q, p)) > 11 + size * 7) && Math.hypot(p[0] - foot[0], p[2] - foot[2]) > wide * 0.7) seeds.push({ p, size, q: tilted(r), kind: kind(), grown: 0.34 + r() * 0.16, lit: 0, on: false, seed: r() });
  }
  for (let i = 0; i < 36; i++) { const c = line[Math.floor(r() * line.length)], a = r() * 6.28, away = 90 + r() * 420, size = 0.8 + r() * 1.7; reeds.push({ p: [c[0] + Math.cos(a) * away, 0, c[2] + Math.sin(a) * away], size, q: [0, Math.sin(a), 0, Math.cos(a)], lit: 0, on: false, seed: r() }); }
  return { seeds, reeds, flowers };
}

/**
 * How sharply a stroke may turn toward the side its face leans to, a metre, and how little
 * away from it, for that would throw one off; how sharply it may tip; how much of that a
 * radian of looking past its tip asks; how often it has a joint; and how far ahead of one it is drawn (s).
 */
const BEND = 1 / 125, AWAY = 1 / 600, TIP = 1 / 95, PULL = 0.055, JOINT = 4, AHEAD = 0.95;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), turnTo = (a, b) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
export const OWN = 15;
/**
 * The pen: from the press of the button a ramp grows under the flight, begun where one
 * is about to come down, with the face there on which the key one holds works. Its tip
 * follows the eye: looked at it goes straight on, looked past it bends that way. So one
 * draws and still looks along the ramp, as one must to surf it. With a `ghost` it
 * follows that instead, to its end: so the first stroke is drawn.
 */
export class Pen {
  constructor(ramp, p, v, side, ghost = null) {
    const soon = 0.42, land = flight(p, v, soon), flat = Math.max(8, Math.hypot(land.v[0], land.v[2])), head = Math.atan2(land.v[0], -land.v[2]), lead = Math.min(10, flat * soon * 0.6);
    this.ramp = ramp; this.side = ramp.side = side; this.ghost = ghost; this.yaw = head; this.pitch = clamp(Math.atan(land.v[1] / flat + 0.24), -0.8, 0.45);
    const d = ramp.run * 0.5, ridge = add(along(land.p, right(head), -side * d), [0, d * STEEP - 0.6, 0]);
    this.p = along(ridge, way(head, this.pitch), -lead); this.lead = lead; ramp.put(this.p, this.yaw, this.pitch); this.on();
  }
  on() { this.p = along(this.p, way(this.yaw, this.pitch), JOINT); this.ramp.put(this.p, this.yaw, this.pitch); }
  /** Whether the ghost has been followed to its end. */
  get whole() { return !!this.ghost && this.ghost.where(this.p).s > this.ghost.long - 2; }
  /** Draws on to be ahead of whose eye is at `p`; gives the metres that took. */
  draw(p, speed, yaw, pitch) {
    const w = this.ramp.where(p), want = Math.max(this.lead + speed * 0.5, w.s + speed * AHEAD + 6), [left, rightward] = this.side > 0 ? [AWAY, BEND] : [BEND, AWAY]; let drawn = 0;
    while (this.ramp.long < want && drawn < 24 && !this.whole) {
      if (this.ghost) {
        // Beside it, not onto it: the stroke lies under whoever draws it, and only its height is the ghost's.
        const s = this.ghost.where(this.p).s, k = this.ghost.at(s + 26), to = sub(k.p, this.p), far = Math.max(6, Math.hypot(to[0], to[2])), end = s + 26 > this.ghost.long;
        this.yaw += clamp(turnTo(this.yaw, k.yaw) * 0.3, -BEND * JOINT, BEND * JOINT); this.pitch += clamp(((end ? k.pitch : Math.atan2(to[1], far)) - this.pitch) * 0.3, -TIP * JOINT, TIP * JOINT);
      } else {
        const to = sub(this.p, p), far = Math.hypot(to[0], to[2]);
        if (far > 12) {
          const past = turnTo(Math.atan2(to[0], -to[2]), yaw), over = pitch - Math.atan2(to[1], far);
          this.yaw += clamp(past * PULL, -left, rightward) * JOINT; this.pitch = clamp(this.pitch + clamp(over * PULL, -TIP, TIP) * JOINT, -0.62, 0.26);
        }
      }
      this.on(); drawn += JOINT;
    }
    return drawn;
  }
}
