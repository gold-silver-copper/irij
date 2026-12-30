// All that is met: the ground of the islands, the feathers, and the cloud.

import { METRE } from './body.js';
import { DECK, DECKS } from './field.js';
import { Feathers } from './feathers.js';
import { sweep } from './solid.js';
import { along, dot } from './vec.js';

/** The cloud throws back what falls into it: it stops who falls at this much a second, and sends them up at this speed (m/s), to some 150 m over it. */
const THROW = 230, UP = 82, THICK = 60;
/** What carries one up a climb (m/s²), as fast as this (m/s), unless one goes down it faster than that. */
const LIFT = 42, CARRY = 68, SINKS = 12;
/** Longer in the cloud than this (s) one is under something. */
const HELD = 2.5;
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
  /** What a cloud does to a body in a tick: whether it has it, and whether for too long. Who ducks goes through. */
  cloud(body, ducks, dt) {
    const over = ((body.pos[1] / METRE - DECK + DECKS / 2) % DECKS + DECKS) % DECKS - DECKS / 2;
    if (over > 0 || over < -THICK || ducks) { body.sunk = 0; return null; }
    const first = !body.sunk;
    body.sunk = (body.sunk ?? 0) + dt;
    const up = body.vel[1] / METRE;
    body.vel = [body.vel[0], (up < 0 ? up + THROW * dt : Math.max(up, UP)) * METRE, body.vel[2]];
    body.ground = null;
    return body.sunk > HELD ? 'held' : first ? 'in' : null;
  }
}
