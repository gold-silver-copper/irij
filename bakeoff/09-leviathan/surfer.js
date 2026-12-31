// The one who surfs: Counter-Strike: Source's body in ticks of 0.01 s, the
// mouse as Source has it, and where the eye is between two ticks.

import { Body, PRESETS } from '../shared/body.js';
import { lerp } from '../shared/vec.js';

const COUNT = (0.022 * Math.PI) / 180;
/** The picture runs this far behind (s): a step of the page and a tick, so that it always stands between two ticks that are known. */
const BEHIND = 1 / 120 + PRESETS.surf.tick;

export class Surfer {
  constructor(store) {
    this.store = store;
    this.look = { yaw: 0, pitch: -0.12 };
    this.put([0, 0, 0], [0, 0, 0]);
  }

  /** Somewhere else at once, with a speed. */
  put(pos, vel, yaw = this.look.yaw) {
    this.body = Object.assign(new Body(pos), { vel });
    this.look.yaw = yaw;
    this.now = this.shown = this.owed = 0;
    this.past = [{ t: 0, pos, eye: this.body.eye }];
  }

  /** The mouse, and - and = for how fast it turns. Gives the new sensitivity if it changed. */
  turn(hands, flip = 1) {
    const s = this.store.sensitivity ?? 4, more = hands.hit.has('Equal') || hands.hit.has('NumpadAdd'), less = hands.hit.has('Minus') || hands.hit.has('NumpadSubtract');
    this.look.yaw += hands.dx * COUNT * s * flip;
    this.look.pitch = Math.max(-1.55, Math.min(1.55, this.look.pitch - hands.dy * COUNT * s));
    if (more === less) return null;
    return (this.store.sensitivity = Math.round(Math.max(0.2, Math.min(20, s * (more ? 1.1 : 1 / 1.1))) * 100) / 100);
  }

  /** On by `dt`. `each(did)` is told of every tick, and says false to stop. */
  run(dt, world, hands, cv, each, flip = 1) {
    const { tick } = cv;
    this.owed += dt;
    while (this.owed >= tick - 1e-9) {
      this.owed -= tick;
      const { body } = this, did = body.step(world, { yaw: this.look.yaw, fwd: hands.axis('KeyW', 'KeyS'), side: hands.axis('KeyD', 'KeyA') * flip, jump: hands.down.has('Space'), duck: hands.down.has('KeyC') }, cv);
      this.now += tick;
      this.past.push({ t: this.now, pos: body.pos, eye: body.eye });
      if (this.past.length > 6) this.past.shift();
      if (each(did) === false || this.body !== body) return;
    }
  }

  /** Where the feet and the eye over them are in a picture `dt` after the last. */
  seen(dt) {
    this.shown = Math.max(this.shown + dt, this.now - 0.03);
    const t = Math.min(this.now, this.shown - BEHIND), { past } = this;
    let k = past.length - 1;
    while (k > 0 && past[k - 1].t >= t) k--;
    if (k === 0) return past[0];
    const a = past[k - 1], b = past[k], s = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
    return { pos: lerp(a.pos, b.pos, s), eye: a.eye + (b.eye - a.eye) * s };
  }
}
