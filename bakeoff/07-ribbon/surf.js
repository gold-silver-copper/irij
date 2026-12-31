// Surf ramps: Λ ridges laid where one's flight comes down. Lengths here are
// metres; the solid that the body is swept through is in Source's units.

import { Body, METRE, PRESETS } from './body.js';
import { sweep, triangle } from './solid.js';
import { add, along, cross, dot, length, mul, sub, unit } from '../shared/vec.js';

/** Metres a second squared. */
export const FALL = PRESETS.surf.gravity / METRE;
/** Rise to run of a face: its normal's up part is 0.61, too steep to stand on. */
export const STEEP = 1.3;
const LEAN = Math.hypot(1, STEEP), CELL = 512, STEP = 7, NOSE = 0.2;
/** The way of a yaw and a pitch, and the level right of a yaw. */
export const way = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
export const right = (yaw) => [Math.cos(yaw), 0, Math.sin(yaw)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/** What can be swept through, a triangle at a time, and taken away again. */
export class Field {
  constructor() { this.cells = new Map(); this.round = 0; }
  reach(lo, hi, f) {
    const at = (v) => Math.floor(v / CELL);
    for (let x = at(lo[0]); x <= at(hi[0]); x++) for (let y = at(lo[1]); y <= at(hi[1]); y++) for (let z = at(lo[2]); z <= at(hi[2]); z++) f(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791));
  }
  /** Three corners in metres, seen from their front. Gives the piece, for `remove`. */
  add(a, b, c) {
    const piece = triangle(mul(a, METRE), mul(b, METRE), mul(c, METRE), true);
    if (piece) { piece.round = 0; this.reach(piece.min, piece.max, (k) => { const held = this.cells.get(k); if (held) held.push(piece); else this.cells.set(k, [piece]); }); }
    return piece;
  }
  remove(piece) { if (piece) this.reach(piece.min, piece.max, (k) => { const held = this.cells.get(k), i = held?.indexOf(piece) ?? -1; if (i >= 0) held.splice(i, 1); if (held && !held.length) this.cells.delete(k); }); }
  trace(a, delta, mins, maxs) {
    const near = [], round = ++this.round;
    this.reach(a.map((v, k) => Math.min(v, v + delta[k]) + mins[k] - 1), a.map((v, k) => Math.max(v, v + delta[k]) + maxs[k] + 1), (k) => { for (const p of this.cells.get(k) ?? []) if (p.round !== round) { p.round = round; near.push(p); } });
    return sweep(near, a, delta, mins, maxs);
  }
}

/**
 * A ramp. `knots`: { p: ridge, yaw, pitch, s: metres from the start }. `wide`: a
 * face along its slope. `face`: 0 for both, 1 for the right one alone, -1 for the left.
 */
export class Ramp {
  constructor(field, wide, face = 0) { this.field = field; this.wide = wide; this.face = face; this.knots = []; this.pieces = []; this.long = 0; }
  get run() { return this.wide / LEAN; }
  foot(k, side) { return add(along(k.p, right(k.yaw), side * this.run), [0, -this.run * STEEP, 0]); }
  put(p, yaw, pitch) {
    const was = this.knots[this.knots.length - 1], k = { p, yaw, pitch, s: this.long };
    if (was) { k.s = this.long += length(sub(p, was.p)); this.join(was, k); }
    this.knots.push(k);
  }
  /** The faces from one knot to the next. */
  join(was, k) {
    for (const side of this.face ? [this.face] : [1, -1]) {
      const f0 = this.foot(was, side), f1 = this.foot(k, side), t = side > 0 ? [[was.p, k.p, f1], [was.p, f1, f0]] : [[was.p, f1, k.p], [was.p, f0, f1]];
      for (const [a, b, c] of t) this.pieces.push(cross(sub(b, a), sub(c, a))[1] < 0 ? this.field.add(a, c, b) : this.field.add(a, b, c));
    }
  }
  /** Out of the world, and back into it. */
  clear() { this.pieces.forEach((p) => this.field.remove(p)); this.pieces.length = 0; }
  restore() { if (!this.pieces.length) this.knots.forEach((k, i, all) => { if (i) this.join(all[i - 1], k); }); return this; }
  /** The knot, not whole, that is nearest `s` along. */
  at(s) {
    const n = this.knots; let i = clamp(this.hint ?? 0, 0, n.length - 2);
    while (i > 0 && n[i].s > s) i--; while (i < n.length - 2 && n[i + 1].s < s) i++;
    this.hint = i;
    const a = n[i], b = n[i + 1], k = clamp((s - a.s) / (b.s - a.s || 1), 0, 1);
    return { p: add(mul(a.p, 1 - k), mul(b.p, k)), yaw: a.yaw + (b.yaw - a.yaw) * k, pitch: a.pitch + (b.pitch - a.pitch) * k };
  }
  /** Too low at `p` ever to come down on it: under the foot of its faces there, or of its beginning. */
  under(p) { const w = this.where(p), k = this.at(clamp(w.s, 0, this.long)); return w.s < this.long && p[1] < k.p[1] - this.run * STEEP - 1.5; }
  /** How far along a place is, how far right of the ridge, and how high over the face there. */
  where(p) {
    const n = this.knots; let best = Infinity, i = 0;
    for (let j = 0; j < n.length; j++) { const d = (n[j].p[0] - p[0]) ** 2 + (n[j].p[2] - p[2]) ** 2; if (d < best) { best = d; i = j; } }
    const k = n[i], t = way(k.yaw, k.pitch), flat = Math.cos(k.pitch), d = sub(p, k.p), s = (d[0] * Math.sin(k.yaw) - d[2] * Math.cos(k.yaw)) / flat, x = dot(d, right(k.yaw));
    return { s: k.s + s, x, over: d[1] - t[1] * s + Math.abs(x) * STEEP };
  }
}

/** The normal of a ramp's right (1) or left (-1) face where it goes by `yaw` and `pitch`. */
export function normal(yaw, pitch, side) { const n = unit(cross(add(mul(right(yaw), side), [0, -STEEP, 0]), way(yaw, pitch))); return n[1] < 0 ? mul(n, -1) : n; }

/**
 * Where and how fast one is who leaves at `p` with speed `v` and falls for
 * `t` seconds: what the next ramp is laid under.
 */
export const flight = (p, v, t) => ({ p: add(along(p, v, t), [0, -0.5 * FALL * t * t, 0]), v: add(v, [0, -FALL * t, 0]) });

/**
 * Lays a ramp under a flight. `from`: { p, v } of leaving the last one. `air`: seconds
 * until it is met. `long`: metres after that. `turn`: radians to the right in all.
 * `side`: the face one comes down on. `fast`: the speed to leave it with. `after`: a ramp whose
 * ridge this one goes on with in one straight line, so that both its faces are met alike.
 * `held`: the key was not let go in the air.
 * Gives the ramp, with `land` and `leave` as { p, v } and the time between, `ride`.
 */
export function lay(field, from, { air, long, turn = 0, side, fast, wide = 16, lead = 24, down = 0.5, face = 0, rise = 0.24, after = null, held = false }) {
  const land = flight(from.p, from.v, air), flat = Math.hypot(land.v[0], land.v[2]), yaw = after ? after.end : Math.atan2(land.v[0], -land.v[2]);
  lead = Math.min(lead, flat * air * 0.55); // Never back to where one comes from.
  const ramp = new Ramp(field, wide, face), d = after ? Math.abs(dot(sub(land.p, after.knots[after.knots.length - 1].p), right(yaw))) : ramp.run * down;
  // A fall bends under its own tangent: the ramp begins so much flatter that one comes in over its lip, and little is lost. It ends as the wanted speed asks.
  const p0 = clamp(Math.atan(land.v[1] / flat + (0.5 * FALL * lead) / flat ** 2 + 2.5 / lead), -0.95, 0.1), n = normal(yaw, p0, side), slid = along(land.v, n, -dot(land.v, n)), u = Math.max(8, dot(slid, way(yaw, p0)));
  const drop = (fast * fast - u * u) / (2 * FALL), mean = Math.asin(clamp(drop / long, -0.95, 0.5)), p1 = clamp(-2 * mean - p0, -0.8, rise), total = long + lead;
  const ridge = add(along(land.p, right(yaw), -side * d), [0, d * STEEP - 0.55, 0]), count = Math.ceil(total / STEP), each = total / count, nose = (s) => p0 + NOSE * Math.max(0, -s / lead);
  // The nose bows under the flight, so that who comes short still comes down on it.
  let p = ridge; for (let s = 0; s > -lead + 1e-6; s -= 1) p = along(p, way(yaw, nose(s - 0.5)), -Math.min(1, lead + s));
  let y = yaw, a = nose(-lead); ramp.put(p, y, a);
  for (let i = 1; i <= count; i++) {
    const s = i * each - lead, k = smooth(s / long), bend = clamp(s / long, 0, 1);
    p = along(p, way(y, a), each); a = s < 0 ? nose(s) : p0 + (p1 - p0) * k; y = yaw + turn * (bend * bend * (3 - 2 * bend)); ramp.put(p, y, a);
  }
  Object.assign(ramp, { side, lead, yaw, end: y, landing: land, held }); Object.assign(ramp, tried(field, ramp, from));
  // Where one is put back, on the face where the key one holds works: clear of it, at the speed it is meant for.
  ramp.again = (on = side) => { const k = ramp.at(lead + 2), p = along(k.p, right(k.yaw), on * d); return { p: add(p, [0, 0.95 - ramp.where(p).over, 0]), v: mul(way(k.yaw, p0), ramp.u || u), yaw: k.yaw, side: on }; };
  return ramp;
}

/**
 * Whether a ramp can be ridden is not reckoned but tried when it is laid: by the body
 * itself, the strafe key held into the face and the eyes along it. Gives where and how
 * fast that one `leave`s it, the seconds of the `ride` and of the way to it, and whether
 * it was `good`: met, ridden to the end, no speed lost on it, and never up on the ridge.
 */
function tried(field, ramp, from) {
  const body = new Body(mul(from.p, METRE)), dt = PRESETS.surf.tick; body.vel = mul(from.v, METRE);
  let met = 0, t = 0, was = body.vel, u = 0, clean = true, side = ramp.side;
  for (; t < 16; t += dt) {
    const p = mul(body.pos, 1 / METRE), w = ramp.where(p), k = ramp.at(w.s), fast = length(body.vel);
    if (body.surf && !met && w.over < 2 && w.s > -2) { met = t; u = fast / METRE; side = Math.sign(w.x) || side; if (fast < 0.8 * length(was)) clean = false; }
    if (met && (fast < 0.95 * length(was) || w.x * side < 0.9) && t > met) clean = false;
    if (met && t > met + 0.5 && w.over > 2.5) clean = false; // Over it is not on it.
    if (w.s >= ramp.long - 0.2 || (w.s > 2 && w.over < -4) || !clean) break;
    was = body.vel;
    body.step(field, { yaw: k.yaw, fwd: 0, side: ramp.held || (Math.abs(w.over) < 2 && w.s > -ramp.lead) ? -side : 0, jump: false, duck: false }, PRESETS.surf);
  }
  const p = mul(body.pos, 1 / METRE), w = ramp.where(p);
  return { leave: { p, v: mul(was, 1 / METRE) }, out: length(was) / METRE, u, ride: t - met, air: met, good: clean && met > 0 && w.s >= ramp.long - 0.3 && w.over > -2 };
}
/** Whether also those get along it who come slower, faster, or off to a side, and the ramp before is as it was. */
function sure(field, ramp, from, before) {
  if (!ramp.good || ramp.air < 0.5) return false;
  if (before) { const again = tried(field, before, before.from); if (!again.good || length(sub(again.leave.p, from.p)) > 0.5) return false; }
  const across = right(Math.atan2(from.v[0], -from.v[2]));
  return [[from.p, mul(from.v, 0.93)], [from.p, mul(from.v, 1.07)], [along(from.p, across, 2), from.v], [along(from.p, across, -2), from.v]].every(([p, v]) => tried(field, ramp, { p, v }).good);
}
/**
 * Lays ramps as `choose(i)` asks until one can be ridden by all of those; if none, the
 * last that could be ridden at all. `before`: the ramp that `from` leaves, if any. `fits`: what
 * else is asked of one, for as long as there is a choice. It
 * gives way after each trial, so that a frame need not wait for all of it: run it with `atOnce`, or a step a frame.
 */
export function* find(field, from, choose, before = null, fits = () => true, tries = 24) {
  // One that will do is kept in mind, not in the world, where the others would run into it.
  let kept = null;
  for (let i = 0; i < tries; i++) {
    const ramp = lay(field, from, choose(i)); ramp.from = from;
    yield;
    const safe = sure(field, ramp, from, before);
    if (safe && fits(ramp)) return ramp;
    yield;
    ramp.clear();
    if (!kept || (safe && !kept.safe) || (ramp.good && !kept.good)) { kept = ramp; kept.safe = safe; }
    if (kept.safe && i > 13) break;
  }
  return kept.restore();
}
export function atOnce(work) { for (;;) { const { done, value } = work.next(); if (done) return value; } }
