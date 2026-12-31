// The body: Counter-Strike: Source's movement, the same steps in the same
// order every tick, each named after the step of Source's that it is. In
// Source units (0.0254 m) and seconds, y up. A tick depends on the body, what
// is asked, the settings and the world, and on nothing else.

import { SKIN, met } from './solid.js';
import { add, along, basis, cross, dot, length, mul, unit } from '../shared/vec.js';

export const METRE = 1 / 0.0254;
/** A face is ground when its normal's up part is at least this (45.573 degrees). */
export const STANDABLE = 0.7;
export const MINS = [-16, 0, -16];
const STANDING = [16, 62, 16], DUCKED = [16, 45, 16];
export const EYE = 64;
const DUCK_EYE = 47;
/** Rising faster than this is never on the ground. */
const NON_JUMP = 140;
const UNGROUND = 250;
const STEP = 18, AIR_STEP = 24;
const KEY_SPEED = 450;
const DUCK_SPEED = 0.34, AIR_DUCK_SHIFT = (62 - 45) / 2;
const DUCK_MS = 1000, TO_DUCK = 0.4, TO_UNDUCK = 0.2;
const STAMINA = 100, JUMP_COST = 25, RECOVER = 19;
/** Without bunnyhopping a jump keeps at most this speed. */
const HOP_CAP = 1.1 * 260;

const SURF = {
  gravity: 800, accelerate: 5, airaccelerate: 150, airCap: 30, friction: 4, stopspeed: 75, maxspeed: 320, run: 250, maxvelocity: 3500,
  jump: 301.99338, stamina: false, autohop: true, hopping: true, tick: 0.01,
  // Not Source: Momentum Mod's slope fix, and Quake III's step in the air.
  everything: true,
};
export const PRESETS = {
  'surf': SURF,
  'surf aa100': { ...SURF, airaccelerate: 100 },
  'css stock': { ...SURF, accelerate: 10, airaccelerate: 10, stopspeed: 100, stamina: true, autohop: false, hopping: false, tick: 0.015, everything: false },
  'bhop': { ...SURF, airaccelerate: 1000 },
  'kz': { ...SURF, accelerate: 6.5, airaccelerate: 100, friction: 5, stamina: true },
};

export const still = { yaw: 0, fwd: 0, side: 0, jump: false, duck: false };
const DOWN = [0, -1, 0], UP = [0, 1, 0];
const spline = (x) => 3 * x * x - 2 * x * x * x;
const flat = (v) => Math.hypot(v[0], v[2]);

/** The part of `v` into a face taken out, once more if rounding left any. */
export function slide(v, n) {
  const out = along(v, n, -dot(v, n)), left = dot(out, n);
  return left < 0 ? along(out, n, -left) : out;
}

/** Faces leaning this little from one another are facets of one bank. */
const BANK = 0.98;
/** The way along a bank of several facets met at once: into none of them, and off them by a hair. */
function skim(v, faces) {
  const n = unit(faces.reduce(add)), level = slide(v, n);
  const out = along(level, n, Math.max(0, ...faces.map((f) => -dot(level, f) / dot(n, f))) + 0.002 * length(level));
  return mul(out, Math.min(1, length(v) / length(out)));
}

/** The way along the crease of faces that belong to two banks, off them by a hair; nothing if they are not two. */
function thread(v, faces) {
  const sides = [];
  for (const f of faces) { const i = sides.findIndex((s) => dot(unit(s), f) > BANK); if (i < 0) sides.push(f); else sides[i] = add(sides[i], f); }
  if (sides.length !== 2) return null;
  const [a, b] = sides.map(unit), way = unit(cross(a, b)), up = unit(add(a, b));
  if (!way || !up) return null;
  const level = mul(way, dot(way, v));
  return along(level, up, Math.max(0, ...faces.map((f) => -dot(level, f) / Math.max(dot(up, f), 0.05))) + 0.002 * length(level));
}

export class Body {
  constructor(pos) {
    /** The middle of the hull's foot. */
    this.pos = [...pos];
    this.vel = [0, 0, 0];
    /** The normal of what it stands on, and of the last steep face it met this tick. */
    this.ground = null;
    this.surf = null;
    this.ducked = this.ducking = false;
    this.duckMs = 0;
    this.eye = EYE;
    this.grip = 1;
    this.staminaMs = 0;
    this.fall = 0;
    this.oldJump = this.oldDuck = false;
  }

  get maxs() { return this.ducked ? DUCKED : STANDING; }
  get speed() { return flat(this.vel); }
  trace(w, a, delta) { return w.trace(a, delta, MINS, this.maxs); }

  /** PlayerMove. Gives `{ jump: true }`, `{ land: speed down }` or nothing. */
  step(w, ask, cv) {
    const dt = cv.tick, top = Math.min(cv.run, cv.maxspeed);
    this.surf = null;
    let f = ask.fwd * KEY_SPEED, s = ask.side * KEY_SPEED;
    const asked = Math.hypot(f, s);
    if (asked > top) { f *= top / asked; s *= top / asked; }
    this.duckMs = Math.max(0, this.duckMs - 1000 * dt);
    this.staminaMs = cv.stamina ? Math.max(0, this.staminaMs - 1000 * dt) : 0;
    if (this.vel[1] > UNGROUND) this.ground = null;
    const airborne = !this.ground;
    if (airborne) this.fall = -this.vel[1];
    if (ask.duck || this.ducking || this.ducked) { f *= DUCK_SPEED; s *= DUCK_SPEED; }
    this.duck(w, ask.duck, cv);
    const jumped = this.fullWalkMove(w, ask, f, s, top, cv);
    this.oldJump = ask.jump;
    this.oldDuck = ask.duck;
    if (jumped) return { jump: true };
    if (airborne && this.ground) { const land = this.fall; this.fall = 0; return { land }; }
    return null;
  }

  fullWalkMove(w, ask, f, s, top, cv) {
    this.halfGravity(cv);
    const jumped = ask.jump && this.checkJumpButton(cv);
    if (this.ground) { this.vel[1] = 0; this.friction(cv); }
    this.checkVelocity(cv);
    const [fore, right] = basis(ask.yaw), wish = along(mul(fore, f), right, s), speed = length(wish);
    const dir = speed > 0 ? mul(wish, 1 / speed) : [0, 0, 0];
    if (this.ground) this.walkMove(w, dir, Math.min(speed, top), cv);
    else this.airMove(w, dir, Math.min(speed, top), cv);
    this.categorizePosition(w, cv);
    this.checkVelocity(cv);
    this.halfGravity(cv);
    if (this.ground) this.vel[1] = 0;
    return jumped;
  }

  halfGravity(cv) { this.vel[1] -= cv.gravity * 0.5 * cv.tick; this.checkVelocity(cv); }
  checkVelocity(cv) { this.vel = this.vel.map((c) => (Number.isNaN(c) ? 0 : Math.max(-cv.maxvelocity, Math.min(cv.maxvelocity, c)))); }
  /** What is left of a jump or a step by one who is tired. */
  get fresh() { return Math.max(0, (STAMINA - (this.staminaMs / 1000) * RECOVER) / STAMINA); }

  checkJumpButton(cv) {
    if (!this.ground || (this.oldJump && !cv.autohop) || (this.ducking && this.ducked)) return false;
    if (!cv.hopping) { const v = length(this.vel); if (v > HOP_CAP) this.vel = mul(this.vel, HOP_CAP / v); }
    this.ground = null;
    // Ducked, the jump is the speed upward; standing, it is added to it.
    this.vel[1] = this.ducking || this.ducked ? cv.jump : this.vel[1] + cv.jump;
    if (cv.stamina) { this.vel[1] *= this.fresh; this.staminaMs = (JUMP_COST / RECOVER) * 1000; }
    this.halfGravity(cv);
    return true;
  }

  friction(cv) {
    const v = length(this.vel);
    if (v < 0.1) return;
    this.vel = mul(this.vel, Math.max(0, v - Math.max(v, cv.stopspeed) * cv.friction * this.grip * cv.tick) / v);
  }

  /** Accelerate and AirAccelerate: in the air what is aimed for is capped and what is added is not, which is air strafing. */
  accelerate(dir, speed, accel, cap, cv) {
    const missing = Math.min(speed, cap) - dot(this.vel, dir);
    if (missing > 0) this.vel = along(this.vel, dir, Math.min(accel * cv.tick * speed * this.grip, missing));
  }

  walkMove(w, dir, speed, cv) {
    if (cv.stamina && this.staminaMs > 0) {
      const kept = this.fresh ** (cv.tick * 70);
      this.vel[0] *= kept; this.vel[2] *= kept;
    }
    this.vel[1] = 0;
    this.accelerate(dir, speed, cv.accelerate, Infinity, cv);
    if (length(this.vel) < 1) { this.vel = [0, 0, 0]; return; }
    const t = this.trace(w, this.pos, mul(this.vel, cv.tick));
    if (t.fraction === 1) this.pos = t.end;
    else this.stepMove(w, cv.tick);
    this.stayOnGround(w);
  }

  /** The move as it is and the move a step up and down again: the one that got further wins. */
  stepMove(w, dt) {
    const { pos, vel } = this, across = (p) => Math.hypot(p[0] - pos[0], p[2] - pos[2]);
    this.tryPlayerMove(w, dt);
    const low = { pos: this.pos, vel: this.vel };
    Object.assign(this, { pos, vel });
    const up = this.trace(w, pos, [0, STEP + SKIN, 0]);
    if (!up.startSolid) this.pos = up.end;
    this.tryPlayerMove(w, dt);
    const down = this.trace(w, this.pos, [0, -STEP - SKIN, 0]);
    if (down.normal[1] < STANDABLE) { Object.assign(this, low); return; }
    if (!down.startSolid) this.pos = down.end;
    if (across(low.pos) > across(this.pos)) Object.assign(this, low);
    else this.vel = [this.vel[0], low.vel[1], this.vel[2]];
  }

  stayOnGround(w) {
    const start = this.trace(w, this.pos, [0, 2, 0]).end;
    const t = this.trace(w, start, [0, this.pos[1] - start[1] - STEP, 0]);
    if (t.fraction > 0 && t.fraction < 1 && !t.startSolid && t.normal[1] >= STANDABLE && Math.abs(this.pos[1] - t.end[1]) > SKIN / 2) this.pos = t.end;
  }

  airMove(w, dir, speed, cv) {
    this.accelerate(dir, speed, cv.airaccelerate, cv.airCap, cv);
    const start = this.pos, vel = this.vel, first = this.tryPlayerMove(w, cv.tick);
    if (cv.everything && first && first[1] < STANDABLE && first[1] > -0.1) this.airStep(w, start, vel, cv.tick);
  }

  /** A low wall met in the air is tried again from above, and taken if that got further onto ground. */
  airStep(w, start, vel, dt) {
    const slid = { pos: this.pos, vel: this.vel, surf: this.surf }, high = AIR_STEP + SKIN;
    const across = (p) => Math.hypot(p[0] - start[0], p[2] - start[2]);
    if (vel[1] > 0) { const under = this.trace(w, start, [0, -high, 0]); if (!met(under) || under.normal[1] < STANDABLE) return; }
    const up = this.trace(w, start, [0, high, 0]);
    if (up.startSolid) return;
    Object.assign(this, { pos: up.end, vel });
    this.tryPlayerMove(w, dt);
    const down = this.trace(w, this.pos, [0, start[1] - up.end[1], 0]);
    if (down.startSolid || down.fraction >= 1 || down.normal[1] < STANDABLE || across(down.end) <= across(slid.pos) + 1e-4) { Object.assign(this, slid); return; }
    this.pos = down.end;
    this.vel = [this.vel[0], slid.vel[1], this.vel[2]];
  }

  inSolid(w, p) { return met(this.trace(w, p, [0, 0, 0])); }

  /** Up to four bumps, the speed slid along every face met so far. Gives the first of them. */
  tryPlayerMove(w, dt) {
    const primal = this.vel;
    let original = this.vel, faces = [], left = dt, moved = 0, first = null, bank = false;
    for (let bump = 0; bump < 4 && length(this.vel) > 0; bump++) {
      const t = this.trace(w, this.pos, mul(this.vel, left));
      moved += t.fraction;
      if (t.allSolid) { this.vel = [0, 0, 0]; return first; }
      if (t.fraction > 0) {
        if (t.fraction === 1 && this.inSolid(w, t.end)) { this.vel = [0, 0, 0]; break; }
        this.pos = t.end;
        original = this.vel;
        faces = [];
      }
      if (t.fraction === 1) break;
      first ??= t.normal;
      if (t.normal[1] > 0 && t.normal[1] < STANDABLE) this.surf = t.normal;
      left -= left * t.fraction;
      if (faces.length === 5) { this.vel = [0, 0, 0]; break; }
      faces.push(t.normal);
      if (faces.length === 1 && !this.ground) { this.vel = original = slide(original, t.normal); continue; }
      // Not Source, whose ramps are flat: a curved bank can touch the hull with
      // more facets than there are bumps, which would stop it dead.
      bank = !this.ground && faces.every((n) => dot(n, t.normal) > BANK);
      if (bank) { this.vel = skim(original, faces); if (length(this.vel) > 0) continue; }
      // Nor both sides of a ridge, or of a gutter, at once: one goes on along it.
      const threaded = !this.ground && faces.every((n) => n[1] > 0) && thread(original, faces);
      if (threaded && dot(threaded, primal) > 0) { this.vel = threaded; bank = true; continue; }
      const free = faces.map((n) => slide(original, n)).find((v, i) => faces.every((n, j) => j === i || dot(v, n) >= 0));
      if (free) this.vel = free;
      else {
        // Along the crease of two faces, or stopped by three.
        const crease = faces.length === 2 && unit(cross(faces[0], faces[1]));
        if (!crease) { this.vel = [0, 0, 0]; break; }
        this.vel = mul(crease, dot(crease, this.vel));
      }
      if (dot(this.vel, primal) <= 0) { this.vel = [0, 0, 0]; break; }
    }
    if (moved === 0 && !bank) this.vel = [0, 0, 0];
    return first;
  }

  categorizePosition(w, cv) {
    this.grip = 1;
    if (this.vel[1] > NON_JUMP) { this.ground = null; return; }
    const probe = mul(DOWN, 2);
    let t = this.trace(w, this.pos, probe);
    if (!met(t) || t.normal[1] < STANDABLE) t = this.quarters(w, probe);
    if (!met(t) || t.normal[1] < STANDABLE) {
      this.ground = null;
      if (met(t) && t.normal[1] > 0) this.surf = t.normal;
      if (this.vel[1] > 0) this.grip = 0.25;
      return;
    }
    if (cv.everything && !this.ground) {
      // Landing on a slope: if sliding on along it is faster, the speed is
      // that; if it would still climb faster than a jump, it is left, not landed on.
      const next = slide(along(this.vel, UP, -cv.gravity * 0.5 * cv.tick), t.normal);
      if (next[1] > NON_JUMP) return;
      if (flat(next) > flat(this.vel)) this.vel = next;
    }
    this.ground = t.normal;
    this.vel = [this.vel[0], 0, this.vel[2]];
  }

  /** The probe again with each quarter of the hull. */
  quarters(w, probe) {
    const top = this.maxs[1];
    let t;
    for (const [x, z] of [[-16, -16], [0, 0], [-16, 0], [0, -16]]) {
      t = w.trace(this.pos, probe, [x, 0, z], [x + 16, top, z + 16]);
      if (met(t) && t.normal[1] >= STANDABLE) return t;
    }
    return t;
  }

  /** On the ground the hull shrinks over 0.4 s and grows back over 0.2; in the air at once, which is the crouch jump. */
  duck(w, held, cv) {
    if (!held && !this.ducking && !this.ducked) return;
    const gone = () => Math.max(0, DUCK_MS - this.duckMs) / 1000;
    const eye = (share) => { this.eye = DUCK_EYE * share + EYE * (1 - share); };
    if (held) {
      if (!this.oldDuck && !this.ducked) { this.duckMs = DUCK_MS; this.ducking = true; }
      if (!this.ducking) return;
      if (gone() > TO_DUCK || this.ducked || !this.ground) this.finishDuck(w, cv);
      else eye(spline(gone() / TO_DUCK));
      return;
    }
    if (this.oldDuck) {
      if (this.ducked) this.duckMs = DUCK_MS;
      else if (this.ducking) this.duckMs = DUCK_MS - 1000 * TO_UNDUCK * (1 - gone() / TO_DUCK);
    }
    const room = w.trace(this.pos, [0, this.ground ? 0 : -AIR_DUCK_SHIFT, 0], MINS, STANDING);
    if (!met(room)) {
      if (gone() > TO_UNDUCK || !this.ground) this.finishUnduck(w, cv);
      else { eye(spline(1 - gone() / TO_UNDUCK)); this.ducking = true; }
    } else if (this.duckMs !== DUCK_MS) { eye(1); this.duckMs = DUCK_MS; this.ducked = true; this.ducking = false; }
  }

  finishDuck(w, cv) {
    if (!this.ducked && !this.ground) this.pos = along(this.pos, UP, AIR_DUCK_SHIFT);
    this.ducked = true;
    this.ducking = false;
    this.eye = DUCK_EYE;
    // Out of whatever the hull is in now, a unit at a time.
    const stuck = (p) => this.trace(w, p, [0, 0, 0]).startSolid;
    for (let k = 0; k <= 36; k++) { const p = add(this.pos, [0, k, 0]); if (!stuck(p)) { this.pos = p; break; } }
    this.categorizePosition(w, cv);
  }

  finishUnduck(w, cv) {
    if (!this.ground) this.pos = along(this.pos, UP, -AIR_DUCK_SHIFT);
    this.ducked = this.ducking = false;
    this.eye = EYE;
    this.duckMs = 0;
    this.categorizePosition(w, cv);
  }
}
