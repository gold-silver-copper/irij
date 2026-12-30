// A run: the body, its hook and the clock. The world moves in ticks of one
// length whatever the screen does, and the picture stands between two of them.

import { Body, PRESETS } from './body.js';
import { Hook } from './hook.js';
import { aim, lerp } from './vec.js';

/** The most of a stall that is caught up with (s). */
const STALL = 0.25;

export class Run {
  constructor(world, start) {
    this.world = world;
    this.start = start;
    this.cv = PRESETS.surf;
    this.hook = new Hook();
    this.again();
  }

  /** Back to where it began. */
  again() {
    this.body = new Body(this.start.pos);
    this.hook.letGo();
    this.owed = 0;
    this.was = { pos: this.body.pos, eye: this.body.eye };
  }

  get eye() { const { pos, eye } = this.body; return [pos[0], pos[1] + eye, pos[2]]; }

  step(ask) {
    this.was = { pos: this.body.pos, eye: this.body.eye };
    if (ask.letGo) this.hook.letGo();
    if (ask.throw) this.hook.throw(this.eye, aim(ask.yaw, ask.pitch));
    const bit = this.hook.tick(this.world, this.body, this.cv.tick), did = this.body.step(this.world, ask, this.cv);
    return { bit, back: this.world.lost?.(this.body.pos) ? this.back() : null, ...did };
  }

  /** Given back by the cloud, over the feather last ridden and still going. The way it looks then. */
  back() {
    const { pos, vel, yaw } = this.world.back(this.body.pos, this.body.speed);
    this.hook.letGo();
    this.body = Object.assign(new Body(pos), { vel });
    this.was = { pos, eye: this.body.eye };
    return { yaw };
  }

  /** On by `dt` seconds. `hands(share)` says what is asked, `share` of the way through the frame. */
  play(dt, hands, told = () => {}) {
    this.owed = Math.min(this.owed + dt, STALL);
    const ticks = Math.floor(this.owed / this.cv.tick + 1e-9);
    for (let k = 1; k <= ticks; k++) told(this.step(hands(k / ticks)));
    this.owed = Math.max(0, this.owed - ticks * this.cv.tick);
  }

  /** Where the eye is in the picture. */
  look() {
    const t = this.owed / this.cv.tick, p = lerp(this.was.pos, this.body.pos, t);
    p[1] += this.was.eye + (this.body.eye - this.was.eye) * t;
    return p;
  }
}
