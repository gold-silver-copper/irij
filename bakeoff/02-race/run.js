// One who surfs: the body in ticks of a hundredth whatever the screen does,
// the picture between two of them, and the way back.

import { Body, METRE, PRESETS } from '../shared/body.js';
import { lerp } from '../shared/vec.js';
import { tick } from './ramps.js';

const cv = PRESETS.surf, STALL = 0.2;

export class Run {
  constructor(world) { this.world = world; this.put([0, 0, 0], [0, 0, 0]); }
  /** To a place with a speed (m, m/s). */
  put(pos, vel) {
    this.body = new Body(pos.map((v) => v * METRE));
    this.body.vel = vel.map((v) => v * METRE);
    this.was = { pos: this.body.pos, eye: this.body.eye };
    this.owed = 0; this.time = 0; this.aloft = 0;
  }
  get pos() { return this.body.pos.map((v) => v / METRE); }
  get vel() { return this.body.vel.map((v) => v / METRE); }
  /**
   * On by `dt` seconds. `ask(share)` says what the hands want `share` of the way
   * through; `told` hears of each tick: { landed: seconds in the air, lost: m/s into the face }.
   */
  play(dt, ask, told) {
    this.owed = Math.min(this.owed + dt, STALL);
    const n = Math.floor(this.owed / cv.tick + 1e-9), { body } = this;
    this.owed -= n * cv.tick;
    for (let k = 1; k <= n; k++) {
      this.was = { pos: body.pos, eye: body.eye };
      const before = body.vel, flew = this.aloft;
      tick(body, this.world, ask(k / n), flew < 0.3);
      this.time += cv.tick;
      const on = body.surf || body.ground;
      this.aloft = on ? 0 : this.aloft + cv.tick;
      const landed = on && flew > 0.2 ? flew : 0, lost = landed && body.surf ? -before.reduce((s, v, i) => s + v * body.surf[i], 0) / METRE : 0;
      if (told({ landed, lost }) === false) return;
    }
  }
  /** Where the eye is in the picture (m). */
  look() {
    const t = Math.max(0, this.owed) / cv.tick, p = lerp(this.was.pos, this.body.pos, t);
    return [p[0], p[1] + this.was.eye + (this.body.eye - this.was.eye) * t, p[2]].map((v) => v / METRE);
  }
}

/** 0.022 degrees a count and Source's sensitivity. */
export const COUNT = (0.022 * Math.PI) / 180;
/** A camera: `view` columns right, up, ahead; `see` from places about the eye to the picture. */
export function camera(yaw, pitch, up, aspect, near = 0.15, far = 5000) {
  const { sin, cos, tan } = Math, f = [sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)], r = [cos(yaw), 0, sin(yaw)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const h = tan(up / 2), x = 1 / (h * aspect), y = 1 / h, a = (far + near) / (far - near), b = (-2 * far * near) / (far - near);
  return { view: [...r, ...u, ...f], lens: [h * aspect, h], see: [0, 1, 2].flatMap((i) => [r[i] * x, u[i] * y, f[i] * a, f[i]]).concat([0, 0, b, 0]), f, r, u };
}
