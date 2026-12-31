// One who surfs: Source's body on the ramps, in ticks of one length whatever the
// screen does, and the eye between two of them.

import { Body, METRE, PRESETS } from '../shared/body.js';
import { sweep } from '../shared/solid.js';
import { lerp } from '../shared/vec.js';

const CV = PRESETS.surf, COUNT = (0.022 * Math.PI) / 180, STALL = 0.1;
export const metres = (p) => p.map((v) => v / METRE);
export const units = (p) => p.map((v) => v * METRE);

export class Surfer {
  /** `near(lo, hi, out, a)` gathers the pieces a sweep from `a` through a box could meet. */
  constructor(near) {
    this.world = { trace(a, delta, mins, maxs) { const out = [], lo = a.map((v, k) => Math.min(v, v + delta[k]) + mins[k] - 1), hi = a.map((v, k) => Math.max(v, v + delta[k]) + maxs[k] + 1); near(lo, hi, out, a); return sweep(out, a, delta, mins, maxs); } };
    this.put([0, 0, 0], [0, 0, 0], 0);
  }
  /** Set down at a place (m) with a speed (m/s), looking along `yaw`. */
  put(pos, vel, yaw, pitch = -0.12) { this.body = new Body(units(pos)); this.body.vel = units(vel); this.was = { pos: this.body.pos, eye: this.body.eye }; this.yaw = this.yawWas = yaw; this.pitch = pitch; this.owed = 0; this.flown = 0; }
  /** The mouse, in counts: exactly as in Source. */
  turn(dx, dy, sensitivity) { this.yaw += dx * COUNT * sensitivity; this.pitch = Math.max(-1.553, Math.min(1.553, this.pitch - dy * COUNT * sensitivity)); }

  /** On by `dt` seconds, with a call before and after every tick. */
  play(dt, hands, { before = () => {}, after = () => {} } = {}) {
    this.owed = Math.min(this.owed + dt, STALL);
    const n = Math.floor(this.owed / CV.tick + 1e-9), from = this.yawWas, to = this.yaw, ask = { fwd: hands.axis('KeyW', 'KeyS'), side: hands.axis('KeyD', 'KeyA'), jump: hands.down.has('Space'), duck: hands.down.has('KeyC') || hands.down.has('ControlLeft') };
    for (let k = 1; k <= n; k++) {
      const body = this.body;
      before(CV.tick);
      this.was = { pos: body.pos, eye: body.eye };
      const flew = !body.surf && !body.ground, speed = body.vel; body.step(this.world, { ...ask, yaw: from + (to - from) * (k / n) }, CV);
      const air = this.flown; this.flown = body.surf || body.ground ? 0 : this.flown + CV.tick;
      after(CV.tick, { landed: flew && (body.surf || body.ground) ? air : 0, was: speed });
      if (this.body !== body) break;
    }
    if (n) { this.yawWas = this.yaw; this.owed = Math.max(0, this.owed - n * CV.tick); }
  }
  get speed() { return Math.hypot(...this.body.vel); }
  get pos() { return metres(this.body.pos); }
  /** The eye (m), between the last tick and the one before. */
  get eye() { const t = this.owed / CV.tick, p = lerp(this.was.pos, this.body.pos, t); p[1] += this.was.eye + (this.body.eye - this.was.eye) * t; return metres(p); }
}
