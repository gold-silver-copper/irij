// The one who surfs: Counter-Strike: Source's body in ticks of its own, the
// mouse as it is, and a picture that stands between two ticks.

import { Body, METRE, PRESETS } from './body.js';
import { length, lerp, mul } from '../shared/vec.js';

/** Source's: 0.022 degrees a count, times the sensitivity. */
const COUNT = (0.022 * Math.PI) / 180;

export class Rider {
  constructor(it, field) {
    this.store = it.store; this.field = field; this.yaw = 0; this.pitch = 0; this.put([0, 0, 0], [0, 0, 0], 0);
    addEventListener('keydown', (e) => { if (it.playing && (e.code === 'Minus' || e.code === 'Equal')) this.store.sensitivity = Math.min(20, Math.max(0.1, this.sensitivity * (e.code === 'Equal' ? 1.1 : 1 / 1.1))); });
  }
  get sensitivity() { return this.store.sensitivity ?? 4; }
  /** Somewhere else at once, `p` and `v` in metres. */
  put(p, v, yaw, pitch = -0.12) {
    this.body = new Body(mul(p, METRE)); this.body.vel = mul(v, METRE); this.was = this.body.pos; this.owed = 0; this.yaw = yaw; this.pitch = pitch;
    this.air = 0; this.idle = 0;
  }
  look(h) { const k = COUNT * this.sensitivity; this.yaw += h.dx * k; this.pitch = Math.max(-1.553, Math.min(1.553, this.pitch - h.dy * k)); }
  /**
   * On by `dt`. Gives nothing, or `{ landed, kept }` when a face was met after a flight:
   * its seconds, and the share of the speed that was kept.
   */
  step(dt, h) {
    this.look(h);
    this.owed += dt;
    let told = null;
    const tick = PRESETS.surf.tick;
    while (this.owed >= tick - 1e-9) {
      this.owed -= tick; this.was = this.body.pos;
      const b = this.body, before = length(b.vel);
      b.step(this.field, { yaw: this.yaw, fwd: h.axis('KeyW', 'KeyS'), side: h.axis('KeyD', 'KeyA'), jump: h.down.has('Space'), duck: h.down.has('KeyC') }, PRESETS.surf);
      if (b.surf || b.ground) { if (this.air > 0.25) told = { landed: this.air, kept: length(b.vel) / Math.max(1, before) }; this.air = 0; } else this.air += tick;
      this.idle = length(b.vel) < 60 ? this.idle + tick : 0;
    }
    return told;
  }
  get p() { return mul(this.body.pos, 1 / METRE); }
  get v() { return mul(this.body.vel, 1 / METRE); }
  /** Units a second, as the number at the bottom says it. */
  get speed() { return length(this.body.vel); }
  /** Where the eye is in the picture. */
  eye() { const p = lerp(this.was, this.body.pos, Math.max(0, Math.min(1, this.owed / PRESETS.surf.tick))); return [p[0] / METRE, (p[1] + this.body.eye) / METRE, p[2] / METRE]; }
}
/** The view of an eye at nothing, and the same turned back: a far point under each place of the picture. `fov` is upright. */
export function camera(yaw, pitch, fov, aspect, near = 0.12, far = 6000) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), R = [cy, 0, sy], F = [sy * cp, sp, -cy * cp], U = [-sy * sp, cp, cy * sp], y = 1 / Math.tan(fov / 2), x = y / aspect, a = -(far + near) / (far - near), c = (-2 * far * near) / (far - near);
  const view = new Float32Array([R[0] * x, U[0] * y, -F[0] * a, F[0], R[1] * x, U[1] * y, -F[1] * a, F[1], R[2] * x, U[2] * y, -F[2] * a, F[2], 0, 0, c, 0]);
  return { view, R, U, F, rays: new Float32Array([R[0] / x, R[1] / x, R[2] / x, U[0] / y, U[1] / y, U[2] / y, F[0], F[1], F[2]]) };
}
/** The key that works on a face: into the ridge, which is left of the right face. */
export const keyFor = (side) => (side > 0 ? 'A' : 'D');
/** The face on which the key that is held works, or 0 when none is. */
export const faceOf = (h) => h.axis('KeyA', 'KeyD');
