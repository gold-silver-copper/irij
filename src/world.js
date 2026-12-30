// All that is met: the ground of the islands and the feathers.

import { METRE } from './body.js';
import { Feathers } from './feathers.js';
import { sweep } from './solid.js';
import { along, dot } from './vec.js';

/** What carries one up a climb (m/s²), as fast as this (m/s), unless one goes down it faster than that. */
const LIFT = 42, CARRY = 68, SINKS = 12;
/** At rest on a slope this long (s) one is thrown off it: up, and the way one looks (m/s). */
const REST = 0.3, OFF = [34, 20];

export class World {
  /** `ground` is left out where there is no graphics card to make it. */
  constructor(ground = null) { this.ground = ground; this.feathers = new Feathers(); }
  tend(pos, vel) { this.ground?.tend(pos, vel); }
  ready(pos, vel) { return this.ground?.ready(pos, vel) ?? true; }
  trace(a, delta, mins, maxs) {
    const near = [], lo = a.map((v, k) => Math.min(v, v + delta[k]) + mins[k] - 1), hi = a.map((v, k) => Math.max(v, v + delta[k]) + maxs[k] + 1);
    this.ground?.near(lo, hi, near);
    this.feathers.near(lo, hi, near);
    return sweep(near, a, delta, mins, maxs);
  }
  /** No crease holds a body. Whether it was thrown out of one this tick. */
  crease(body, yaw, dt) {
    body.idle = body.surf && !body.ground && Math.hypot(...body.vel) < 60 ? (body.idle ?? 0) + dt : 0;
    if (body.idle < REST) return false;
    body.idle = 0;
    body.vel = [Math.sin(yaw) * OFF[1], OFF[0], -Math.cos(yaw) * OFF[1]].map((v) => v * METRE);
    return true;
  }
  /** The light in a climb carries up who rides it, but for one who goes down it. */
  climb(body, dt) {
    const way = body.surf && this.feathers.current(body.pos);
    if (!way) return false;
    const fast = dot(body.vel, way) / METRE;
    if (fast > -SINKS && fast < CARRY) body.vel = along(body.vel, way, Math.min(LIFT * dt, CARRY - fast) * METRE);
    return fast > -SINKS;
  }
}
