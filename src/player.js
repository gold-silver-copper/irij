// The player: Counter-Strike: Source's body in ticks of 0.01 s, the hook, what
// the beacons have given, and what the ground does. Between two ticks the eye
// stands between the two places.

import { Body, METRE, PRESETS } from './body.js';
import { Hook, tie } from './hook.js';
import { depth } from './map.js';
import { Powers } from './powers.js';
import { aim, lerp } from './vec.js';

const COUNT = (0.022 * Math.PI) / 180, TICK = PRESETS.surf.tick;
/** Who holds Space with a key to go somewhere is let run up to this speed (u/s) before they hop on: in the air alone one would never get going. */
const RUN_UP = 225;
/** What is left of the speed at every step into the shallows. */
const WADE = 0.97;

export class Player {
  constructor(world, has) {
    this.world = world;
    this.powers = new Powers(has);
    this.hook = new Hook();
    this.look = { yaw: 0, pitch: -0.06 };
    this.put([0, 40, 0], [0, 0, 0], 0);
  }
  /** Somewhere at once: metres, and metres a second. */
  put(pos, vel, yaw = this.look.yaw) {
    this.body = Object.assign(new Body(pos.map((v) => v * METRE)), { vel: vel.map((v) => v * METRE) });
    this.look.yaw = yaw;
    this.hook.letGo();
    this.owed = 0; this.flown = 0; this.chain = 0;
    this.was = { pos: this.body.pos, eye: this.body.eye };
    this.mark = { pos, vel, yaw };
  }
  get speed() { return this.body.speed; }
  turn(dx, dy, sensitivity) {
    this.look.yaw += dx * COUNT * sensitivity;
    this.look.pitch = Math.max(-1.553, Math.min(1.553, this.look.pitch - dy * COUNT * sensitivity));
  }
  /**
   * On by `dt`. `told` is called with what happened in a tick: `{ hop: platform }`
   * a hop off one, `{ land }` how hard, `{ wade }`, `{ surf: s in the air before }`,
   * `{ bit: place }`, `{ power }`.
   */
  play(dt, hands, told) {
    this.owed += dt;
    const n = Math.floor(this.owed / TICK + 1e-9), from = this.yawWas ?? this.look.yaw;
    for (let k = 1; k <= n; k++) this.tick(from + (this.look.yaw - from) * (k / n), hands, told);
    if (n) this.yawWas = this.look.yaw;
    this.owed -= n * TICK;
  }
  tick(yaw, hands, told) {
    const { body, world, hook, powers } = this, { down, hit } = hands;
    this.was = { pos: body.pos, eye: body.eye };
    if (hit.has('Mouse0')) { hit.delete('Mouse0'); hook.throw([body.pos[0], body.pos[1] + body.eye, body.pos[2]], aim(this.look.yaw, this.look.pitch)); }
    if (hook.state !== 'stowed' && !down.has('Mouse0')) hook.letGo();
    if (hook.tick(world, body, TICK)) told({ bit: hook.claw });
    const flying = !body.surf && !body.ground, wasGround = body.ground;
    const runs = body.ground && this.speed < RUN_UP && !hit.has('Space') && (hands.axis('KeyW', 'KeyS') || hands.axis('KeyD', 'KeyA'));
    const before = body.vel, did = powers.move(body, world, { yaw, fwd: hands.axis('KeyW', 'KeyS'), side: hands.axis('KeyD', 'KeyA'), jump: down.has('Space') && !runs, duck: down.has('KeyC') || down.has('ControlLeft') }, hands);
    if (powers.did) { told({ power: powers.did }); powers.did = null; }
    if (!body.pos.every(Number.isFinite)) { this.again(); return; }
    // Where only the ground is there is nothing to be stopped by: not the creases of the shallows either.
    if (!world.mark(this.at) && this.at[1] - depth(this.at[0], this.at[2]) < 1 && Math.hypot(before[0], before[2]) > 200 && this.speed < 0.5 * Math.hypot(before[0], before[2])) body.vel = [before[0], Math.max(0, body.vel[1]), before[2]];
    world.climb(body, TICK);
    world.crease(body, yaw, TICK, hook.state === 'bitten');
    this.settle();
    const p = this.at, touches = body.ground || did?.jump;
    if (touches && (did?.jump || !wasGround)) {
      const pad = world.under(p), wet = !pad && p[1] - depth(p[0], p[2]) < 0.3;
      if (did?.land > 60) told({ land: did.land });
      if (did?.jump && pad) { this.chain++; told({ hop: pad }); }
      if (wet) { this.chain = 0; body.vel = [body.vel[0] * WADE, body.vel[1], body.vel[2] * WADE]; told({ wade: this.speed }); }
      if (pad && this.flown > 0.3) this.mark = { pos: [p[0], p[1] + 0.05, p[2]], vel: body.vel.map((v) => v / METRE), yaw };
    }
    // The skirts of the platforms are slopes too, and no ride.
    if (body.surf && flying && this.flown > 0.1 && p[1] - depth(p[0], p[2]) > 2.4) { told({ surf: this.flown }); this.mark = { pos: this.was.pos.map((v) => v / METRE), vel: body.vel.map((v) => v / METRE), yaw }; }
    this.flown = body.surf || body.ground ? 0 : this.flown + TICK;
  }
  /** Who came onto a platform from its side stands on it, and the eye comes after. */
  settle() {
    const { body } = this;
    this.sunk = (this.sunk ?? 0) * 0.86;
    if (!body.ground) return;
    const p = this.at, pad = this.world.under(p), up = pad ? pad.y - p[1] : 0;
    if (up > 0.01) { body.pos = [body.pos[0], (pad.y + 0.002) * METRE, body.pos[2]]; this.was = { ...this.was, pos: [this.was.pos[0], this.was.pos[1] + up * METRE, this.was.pos[2]] }; this.sunk += up; }
  }
  /** To where the last ramp or platform was met, as fast as then. */
  again() { const { pos, vel, yaw } = this.mark; this.put(pos, vel, yaw); this.yawWas = yaw; }
  /** The feet, in metres. */
  get at() { return this.body.pos.map((v) => v / METRE); }
  /** The eye in the picture, in metres. */
  eye() {
    const t = Math.min(1, this.owed / TICK), p = lerp(this.was.pos, this.body.pos, t);
    p[1] += this.was.eye + (this.body.eye - this.was.eye) * t;
    p[1] -= (this.sunk ?? 0) * METRE;
    return p.map((v) => v / METRE);
  }
  /** The rope from the hand to the claw, from the eye (m), or nothing. */
  rope() {
    const { hook, body, look } = this;
    if (!hook.claw) return null;
    const eye = this.eye(), hand = [Math.cos(look.yaw) * 0.28, (tie(body)[1] - body.pos[1] - body.eye) / METRE - 0.5, Math.sin(look.yaw) * 0.28], to = hook.claw.map((v, k) => v / METRE - eye[k]), bow = hook.state === 'flying' ? 0.5 : 0.08;
    return Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [0, 1, 2].map((k) => hand[k] + (to[k] - hand[k]) * t - (k === 1 ? bow * Math.sin(Math.PI * t) : 0)); });
  }
}
