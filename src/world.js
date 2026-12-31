// All that is met: the shallows, the platforms, the net of ramps, and what
// stands in the middle of the regions.

import { METRE, MINS } from './body.js';
import { CHUNK, SKIRT, depth, middle, platforms, region } from './map.js';
import { Net } from './ramps.js';
import { sweep, triangle } from './solid.js';
import { along, dot } from './vec.js';

/** What carries one up a climb (m/s²), as fast as this (m/s), unless one goes down it faster than that. */
const LIFT = 46, CARRY = 62, SINKS = 12;
/** Within so little (m) for this long (s) one is thrown on: up, and the way one looks (m/s). */
const NOWHERE = 0.05, REST = 0.3, OFF = [20, 14];
/** The squares the shallows are made of. */
const SQUARE = 6;
const { floor, hypot, abs } = Math;

const NONE = [];
/** How many sides the platforms of each kind of region have, by their size; the regions set it. */
export const SIDES = Array.from({ length: 11 }, () => [6, 6, 6]);
/** A platform's corners: round its top, and round its foot. */
export function corners(p) {
  const n = SIDES[p.kind][p.size], ring = (r, y) => Array.from({ length: n }, (_, i) => { const a = p.turn + ((i + 0.5) / n) * 2 * Math.PI; return [p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r]; });
  return [ring(p.r, p.y), ring(p.r + SKIRT * 1.6, p.y - 1.6)];
}
/** A platform's top, that who comes down on it is held by; from beside or beneath there is nothing to it. */
function solid(p) {
  const [top] = corners(p), all = [];
  for (let i = 1; i < top.length - 1; i++) all.push(triangle(...[top[0], top[i + 1], top[i]].map((q) => q.map((v) => v * METRE)), true));
  return all.filter(Boolean);
}

export class World {
  constructor() {
    this.net = new Net();
    /** By kind of region: what it built about its middle, `{ tracks, near(lo, hi, out), height }`, all from there; or nothing yet. */
    this.marks = [];
    this.squares = new Map();
  }
  /** The mark whose region a place (m) is in, with where its middle is. */
  mark(p) { const g = region(p[0], p[2]), m = this.marks[g.kind], [x, z] = middle(g.i, g.j); return m && hypot(p[0] - x, p[2] - z) < m.reach + 60 ? { m, x, z, y: depth(x, z) } : null; }

  ground(a, b, out) {
    if (a[1] < 26) for (let x = floor(a[0] / SQUARE); x <= floor(b[0] / SQUARE); x++) for (let z = floor(a[2] / SQUARE); z <= floor(b[2] / SQUARE); z++) {
      const key = x * 131072 + z;
      let held = this.squares.get(key);
      if (!held) {
        if (this.squares.size > 4000) this.squares.clear();
        const q = (i, j) => [(x + i) * SQUARE, depth((x + i) * SQUARE, (z + j) * SQUARE), (z + j) * SQUARE].map((v) => v * METRE);
        held = [triangle(q(0, 0), q(0, 1), q(1, 1), true), triangle(q(0, 0), q(1, 1), q(1, 0), true)];
        this.squares.set(key, held);
      }
      out.push(...held);
    }
    if (a[1] < 30) for (let x = floor((a[0] - 17) / CHUNK); x <= floor((b[0] + 17) / CHUNK); x++) for (let z = floor((a[2] - 17) / CHUNK); z <= floor((b[2] + 17) / CHUNK); z++) for (const p of platforms(x, z)) {
      const { r } = p;
      if (b[1] < p.y - 0.1 || a[1] > p.y + 0.1 || b[0] < p.x - r || a[0] > p.x + r || b[2] < p.z - r || a[2] > p.z + r) continue;
      out.push(...(p.solid ??= solid(p)));
    }
  }
  trace(a, delta, mins, maxs) {
    const near = [], lo = a.map((v, k) => (Math.min(v, v + delta[k]) + mins[k] - 1) / METRE), hi = a.map((v, k) => (Math.max(v, v + delta[k]) + maxs[k] + 1) / METRE);
    this.ground(lo, hi, near);
    this.net.near(lo, hi, near);
    let t = sweep(near, a, delta, mins, maxs);
    const at = this.mark(lo);
    if (at) {
      const off = [at.x, at.y, at.z], local = [], p = lo.map((v, k) => v - off[k]), q = hi.map((v, k) => v - off[k]);
      for (const k of at.m.tracks) k.near(p, q, local);
      at.m.near?.(p, q, local);
      if (local.length) { const s = sweep(local, a.map((v, k) => v - off[k] * METRE), delta, mins, maxs); if (s.fraction < t.fraction || s.startSolid) t = { ...s, end: along(a, delta, s.fraction) }; }
    }
    return t;
  }

  /** The platform under a place (m), or nothing. */
  under([x, y, z]) {
    for (let i = floor((x - 14) / CHUNK); i <= floor((x + 14) / CHUNK); i++) for (let j = floor((z - 14) / CHUNK); j <= floor((z + 14) / CHUNK); j++) for (const p of platforms(i, j)) if (y - p.y < 0.2 && p.y - y < 0.6 && hypot(x - p.x, z - p.z) < p.r + 0.5) return p;
    // Or a step of a landmark's.
    const at = this.mark([x, y, z]);
    return at?.m.under?.([x, y, z], [at.x, at.y, at.z]) ?? null;
  }
  /** The light in a climb carries up who rides it, but for one who goes down it. */
  climb(body, dt) {
    if (!body.surf) return false;
    const p = body.pos.map((v) => v / METRE), at = this.mark(p);
    let way = this.net.carrier(p);
    if (!way && at) for (const t of at.m.tracks) if (t.rises) { const r = t.nearest([p[0] - at.x, p[1] - at.y, p[2] - at.z]); if (r) { way = r.on; break; } }
    if (!way) return false;
    const fast = dot(body.vel, way) / METRE;
    if (fast > -SINKS && fast < CARRY) body.vel = along(body.vel, way, Math.min(LIFT * dt, CARRY - fast) * METRE);
    return fast > -SINKS;
  }
  /** No crease holds a body: one that gets nowhere, whatever its speed is said to be, and neither stands nor hangs on a rope. Whether it was thrown out of one this tick. */
  crease(body, yaw, dt, hangs = false) {
    if (body.ground || hangs || !body.rest || hypot(body.pos[0] - body.rest[0], body.pos[1] - body.rest[1], body.pos[2] - body.rest[2]) > NOWHERE * METRE) { body.rest = body.pos; body.idle = 0; return false; }
    body.idle += dt;
    if (body.idle < REST) return false;
    body.idle = 0;
    body.vel = [Math.sin(yaw) * OFF[1], OFF[0], -Math.cos(yaw) * OFF[1]].map((v) => v * METRE);
    return true;
  }
  /** Whether a body would be within something at a place (units). */
  full(pos) { return this.trace(pos, [0, 0.01, 0], MINS, [16, 62, 16]).startSolid; }
}
export { NONE };
