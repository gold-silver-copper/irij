// The surfer: Counter-Strike's body, untouched, but stepped in a room of its
// own whose floor may lean. Every tick what is near is turned into that room,
// the body takes its step there with the y axis as its up, and is turned back.
// So the ride is the one of old, wherever down is.

import { Body, METRE, MINS, PRESETS } from '../shared/body.js';
import { SKIN, sweep, triangle } from '../shared/solid.js';
import { add, along, cross, dot, lerp, mul, sub, unit } from '../shared/vec.js';

export { METRE };
const TICK = PRESETS.surf.tick, CELL = 40;
/** How fast up may turn (radians a second). */
const TURN = 1.1;

/** Triangles in metres, filed by the cells they reach. */
export class Land {
  constructor() { this.cells = new Map(); }
  /** `hand`: which face of a ridge it is of, 1 or -1, or 0 for what is no ridge. */
  add(t, tag, hand = 0) {
    const min = [0, 1, 2].map((k) => Math.min(t[0][k], t[1][k], t[2][k])), max = [0, 1, 2].map((k) => Math.max(t[0][k], t[1][k], t[2][k])), held = { t, tag, hand, min, max }, lo = min.map((v) => Math.floor(v / CELL)), hi = max.map((v) => Math.floor(v / CELL));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const key = `${x},${y},${z}`; const c = this.cells.get(key); if (c) c.push(held); else this.cells.set(key, [held]); }
  }
  drop(tag) { for (const [key, c] of this.cells) { const left = c.filter((h) => h.tag !== tag); if (!left.length) this.cells.delete(key); else if (left.length < c.length) this.cells.set(key, left); } }
  near(p, r) {
    const out = new Set(), a = p.map((v) => Math.floor((v - r) / CELL)), b = p.map((v) => Math.floor((v + r) / CELL));
    for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) for (const h of this.cells.get(`${x},${y},${z}`) ?? []) if (h.min[0] < p[0] + r && h.max[0] > p[0] - r && h.min[1] < p[1] + r && h.max[1] > p[1] - r && h.min[2] < p[2] + r && h.max[2] > p[2] - r) out.add(h);
    return out;
  }
}

/** A sweep that only faces stop. The seams between facets are no walls, and no nose or hem catches one. */
function faces(pieces, a, delta, mins, maxs) {
  let best = sweep([], a, delta, mins, maxs);
  for (const p of pieces) { const t = sweep([p], a, delta, mins, maxs), n = t.normal, q = p.planes; if (t.fraction < best.fraction && Math.abs(n[0] * q[0] + n[1] * q[1] + n[2] * q[2]) > 0.999) best = t; }
  return best;
}

/** `v` turned the shortest way that takes `a` to `b`, or `share` of it. */
function turn(v, a, b, share = 1) {
  const axis = unit(cross(a, b));
  if (!axis) return v;
  const t = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * share, c = Math.cos(t), s = Math.sin(t), k = cross(axis, v), d = dot(axis, v) * (1 - c);
  return v.map((x, i) => x * c + k[i] * s + axis[i] * d);
}

export class Rider {
  /** `up(at)` gives the up there, in metres. */
  constructor(land, up) { this.land = land; this.up = up; this.look = { yaw: 0, pitch: 0 }; }

  /** Set down at a place (m) with a speed (m/s), a room to stand in, [right, up, back], and the way it looks there. */
  set(pos, vel, room, pitch = -0.08) {
    this.pos = [...pos]; this.vel = [...vel]; this.room = room.map((v) => [...v]);
    this.body = new Body([0, 0, 0]); this.owed = 0; this.surf = null; this.flown = 0; this.stuck = 0;
    Object.assign(this.look, { yaw: 0, pitch });
    this.was = { pos: this.pos, room: this.room, eye: this.body.eye };
  }

  into(v) { return this.room.map((axis) => dot(axis, v)); }
  outof(v) { return [0, 1, 2].map((k) => this.room[0][k] * v[0] + this.room[1][k] * v[1] + this.room[2][k] * v[2]); }

  tick(ask) {
    this.was = { pos: this.pos, room: this.room, eye: this.body.eye };
    const up = this.up(this.pos), now = this.room[1], lean = Math.acos(Math.max(-1, Math.min(1, dot(up, now))));
    if (lean > 1e-6) {
      const share = Math.min(1, TURN * TICK / lean), y = unit(turn(now, now, up, share)), x = turn(this.room[0], now, up, share), r = unit(along(x, y, -dot(x, y)));
      this.room = [r, y, cross(r, y)];
    }
    // What is within reach of this tick, in the room, the body's foot the middle of it.
    const { body } = this;
    let pieces = [];
    for (const { t, hand } of this.land.near(this.pos, 3.2)) {
      const p = triangle(...t.map((c) => mul(this.into(sub(c, this.pos)), METRE)), true);
      // A ridge is sharp: no edge of it is anything to stand on.
      if (p) { if (p.planes[1] < 0.7) p.planes = p.planes.filter((_, i) => i < 8 || p.planes[i - (i % 4) + 1] < 0.7); p.hand = hand; pieces.push(p); }
    }
    // Astride a ridge one is on the face one is over, and only that: caught
    // between the two, the body would stop dead.
    const beside = (p) => { let d = 0; for (let i = 8; i < p.planes.length; i += 4) d = Math.max(d, -p.planes[i + 3]); return d; };
    const off = (hand) => { let best = Infinity, d = -Infinity; for (const p of pieces) if (p.hand === hand) { const q = beside(p); if (q < best) { best = q; d = -p.planes[3]; } } return d; }, right = off(1), left = off(-1);
    if (right > -Infinity && left > -Infinity) pieces = pieces.filter((p) => p.hand !== (right > left ? -1 : 1));
    body.pos = this.clear(pieces, body.maxs);
    body.vel = mul(this.into(this.vel), METRE);
    const did = body.step({ trace: (a, d, lo, hi) => faces(pieces, a, d, lo, hi) }, ask, PRESETS.surf);
    this.pos = add(this.pos, mul(this.outof(body.pos), 1 / METRE));
    this.vel = mul(this.outof(body.vel), 1 / METRE);
    this.surf = body.surf && this.outof(body.surf);
    const flown = this.flown;
    this.flown = this.surf || body.ground ? 0 : this.flown + TICK;
    return { ...did, flown: this.flown ? 0 : flown };
  }

  /** As the room leans, a corner of the body may dip under a face: out again, straight off it. */
  clear(pieces, maxs) {
    let at = [0, 0, 0];
    for (const { planes } of pieces) {
      let face = 0, inside = true;
      for (let i = 0; i < planes.length && inside; i += 4) {
        const x = planes[i], y = planes[i + 1], z = planes[i + 2], d = (at[0] + (x < 0 ? maxs[0] : MINS[0])) * x + (at[1] + (y < 0 ? maxs[1] : MINS[1])) * y + (at[2] + (z < 0 ? maxs[2] : MINS[2])) * z - planes[i + 3];
        if (i === 0) { face = d; inside = d < 0 && d > -24; } else if (i > 4) inside = d < 0;
      }
      if (inside) at = along(at, [planes[0], planes[1], planes[2]], SKIN - face);
    }
    return at;
  }

  /** On by `dt` seconds of the picture; `told` hears of every tick. */
  play(dt, ask, told) {
    this.owed = Math.min(this.owed + dt, 0.25);
    while (this.owed >= TICK) { this.owed -= TICK; told(this.tick({ ...ask, yaw: this.look.yaw })); }
  }

  /** The eye between the last two ticks: where it is, and which ways it looks. */
  eye() {
    const t = this.owed / TICK, room = this.room.map((v, i) => unit(lerp(this.was.room[i], v, t))), pos = along(lerp(this.was.pos, this.pos, t), room[1], (this.was.eye + (this.body.eye - this.was.eye) * t) / METRE);
    const { yaw, pitch } = this.look, level = room[0].map((x, k) => x * Math.sin(yaw) - room[2][k] * Math.cos(yaw)), f = level.map((x, k) => x * Math.cos(pitch) + room[1][k] * Math.sin(pitch)), s = room[0].map((x, k) => x * Math.cos(yaw) + room[2][k] * Math.sin(yaw));
    return { eye: pos, f, u: cross(s, f), s };
  }
  get speed() { return this.body.speed; }
}

/** Source's: 0.022 degrees a count, times the sensitivity, which - and = change. */
export function hand(it, rider) {
  it.store.sensitivity ??= 4;
  return (hands) => {
    const k = 0.022 * Math.PI / 180 * it.store.sensitivity, { look } = rider;
    look.yaw += hands.dx * k; look.pitch = Math.max(-1.553, Math.min(1.553, look.pitch - hands.dy * k));
    const more = hands.hit.has('Equal') - hands.hit.has('Minus');
    if (more) it.store.sensitivity = Math.min(20, Math.max(0.2, it.store.sensitivity * 1.1 ** more));
    return more !== 0;
  };
}
export const asked = (hands) => ({ fwd: hands.axis('KeyW', 'KeyS'), side: hands.axis('KeyD', 'KeyA'), jump: hands.down.has('Space'), duck: hands.down.has('KeyC') || hands.down.has('ControlLeft') });
/** The small number at the foot of the picture. */
export function gauge(colour, shade) {
  const e = document.createElement('div'); let last = '';
  Object.assign(e.style, { position: 'fixed', left: 0, right: 0, bottom: '4.5vmin', textAlign: 'center', font: '600 18px ui-monospace, monospace', color: colour, textShadow: shade, pointerEvents: 'none', whiteSpace: 'pre' });
  document.body.append(e);
  return (text) => { if (text !== last) e.textContent = last = text; };
}
