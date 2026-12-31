// The hook. A claw is thrown from the eye and falls a little; it bites the
// first thing it meets, and the rope reels in to a rest. The rope changes only
// the speed, never the place, and letting go keeps all of it.

import { METRE } from './body.js';
import { met } from './solid.js';
import { along, dot, length, mul, sub, unit } from './vec.js';

/** 110 m/s, falling at 7 m/s², for 2.5 s: about 275 m. */
export const THROW = 110 * METRE;
const FALL = 7 * METRE, LIFE = 2.5, CLAW = 0.18 * METRE;
/** The reel: 70 m/s² toward the bite, up to 40 m/s, a ceiling and never a brake. */
const PULL = 70 * METRE, REEL = 40 * METRE;
export const REST = 3 * METRE;
const SETTLE = 0.125;
/** Past its length the rope draws back at this much speed a unit. */
const TAKE_UP = 8;
const TIE = 0.9 * METRE;
const LIFTS = 0.5, LIFT = 141;

export const tie = (body) => [body.pos[0], body.pos[1] + body.maxs[1] / 2 + TIE, body.pos[2]];
const arc = (from, vel, t) => { const p = along(from, vel, t); p[1] -= 0.5 * FALL * t * t; return p; };

/** When and where a throw bites between two times, or nothing. */
function flight(w, from, vel, t0, t1) {
  const steps = Math.max(1, Math.ceil((t1 - t0) / 0.01 - 1e-9)), r = [CLAW, CLAW, CLAW];
  for (let k = 0; k < steps; k++) {
    const a = t0 + ((t1 - t0) * k) / steps, b = t0 + ((t1 - t0) * (k + 1)) / steps;
    const p = arc(from, vel, a), t = w.trace(p, sub(arc(from, vel, b), p), mul(r, -1), r);
    if (met(t)) return { t: a + (b - a) * t.fraction, at: t.end };
  }
  return null;
}
/** How far off a throw would bite, for the ring in the zoom, or nothing. */
export const reaches = (w, eye, dir) => { const hit = flight(w, eye, mul(dir, THROW), 0, LIFE); return hit && hit.t * THROW; };

/** A tick of the rope: the speed after it, and its length. */
export function rope(vel, toBite, was, dt) {
  const far = length(toBite);
  if (far < 1e-3) return [vel, was];
  const dir = mul(toBite, 1 / far), long = Math.max(REST, Math.min(was ?? far, far));
  let v = vel;
  const before = dot(v, dir), ceiling = Math.min(REEL, Math.max(0, far - REST) / SETTLE);
  if (far > REST) v = along(v, dir, Math.max(0, Math.min(before + PULL * dt, ceiling) - before));
  if (before > ceiling && far < REST + SETTLE * REEL) v = along(v, dir, ceiling - before);
  // Taut: round the bite and closer, never away.
  const now = dot(v, dir), taut = Math.max(0, far - long) * TAKE_UP;
  if (far >= long && now < taut) v = along(v, dir, taut - now);
  return [v, long];
}

export class Hook {
  constructor() { this.letGo(); }
  letGo() { this.state = 'stowed'; this.claw = null; this.long = null; }
  throw(from, dir) { Object.assign(this, { state: 'flying', from: [...from], vel: mul(dir, THROW), t: 0, claw: [...from], long: null }); }

  /** Before the body's tick. Whether it bit on this one. */
  tick(w, body, dt) {
    if (this.state === 'flying') {
      const t = Math.min(this.t + dt, LIFE), hit = flight(w, this.from, this.vel, this.t, t);
      if (hit) { this.state = 'bitten'; this.claw = hit.at; return true; }
      if (t >= LIFE) this.letGo();
      else { this.t = t; this.claw = arc(this.from, this.vel, t); }
    } else if (this.state === 'bitten') {
      const to = sub(this.claw, tie(body));
      [body.vel, this.long] = rope(body.vel, to, this.long, dt);
      if (body.ground && (unit(to)?.[1] ?? 0) > LIFTS && length(to) > REST) {
        body.ground = null;
        body.vel = [body.vel[0], Math.max(body.vel[1], LIFT), body.vel[2]];
      }
    }
    return false;
  }
}
