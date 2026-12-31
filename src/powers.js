// What is won between the worlds, and kept for the rest of a run. None of it
// changes how one falls or slides, so that every flight still lands where it
// was laid out to; all of it helps who is about to miss.

import { PRESETS } from './body.js';
import { along, basis, length } from './vec.js';

export const POWERS = [
  { id: 'jump', name: 'Second jump', what: 'Space again in the air', most: 2 },
  { id: 'dash', name: 'Dash', what: 'right mouse: thrown the way you look', most: 2 },
  { id: 'slow', name: 'Slow time', what: 'hold Shift', most: 2 },
  { id: 'wings', name: 'Strong strafe', what: 'you turn tighter in the air', most: 2 },
];
/** What a dash adds the way one looks (u/s), and lifts; and how long time can be held at a time (s), a level each. */
const DASH = 420, LIFT = 170, HOLD = 1.4;

export class Powers {
  constructor(has = {}) { this.has = { ...has }; this.fill(); }
  fill() { this.jumps = this.has.jump ?? 0; this.dashes = this.has.dash ?? 0; this.left = this.full; }
  get full() { return HOLD * (this.has.slow ?? 0); }
  /** Two that can still be won, or fewer. */
  offer(roll = Math.random) { const open = POWERS.filter((p) => (this.has[p.id] ?? 0) < p.most).sort(() => roll() - 0.5); return open.slice(0, 2); }
  win(id) { this.has[id] = (this.has[id] ?? 0) + 1; this.fill(); }
  /** How fast time goes this step. */
  pace(dt, held) { if (held && this.left > 0) { this.left -= dt; return 0.4; } return 1; }
  /** A body's tick, with all of it. */
  move(body, field, ask, hands) {
    const wings = this.has.wings ?? 0, cv = wings ? (this.cv ??= [0, 1, 2].map((k) => ({ ...PRESETS.surf, airCap: 30 + 8 * k })))[wings] : PRESETS.surf;
    let did = null;
    if (!body.ground && !body.surf) {
      this.air = (this.air ?? 0) + cv.tick;
      // Not for one who only wants to hop on: the ground has to be some way off.
      if (this.jumps && this.air > 0.15 && hands.hit.has('Space') && field.trace(body.pos, [0, -50, 0], [-16, 0, -16], body.maxs).fraction === 1) { this.jumps--; hands.hit.delete('Space'); body.vel = [body.vel[0], Math.max(body.vel[1], 0) + 330, body.vel[2]]; did = 'jump'; }
      if (this.dashes && hands.hit.has('Mouse2')) { this.dashes--; hands.hit.delete('Mouse2'); const fast = length(body.vel); body.vel = along([body.vel[0], Math.max(body.vel[1], -200) + LIFT, body.vel[2]], basis(ask.yaw)[0], DASH + fast * 0.05); did = 'dash'; }
    }
    const told = body.step(field, ask, cv);
    if (body.ground || body.surf) { this.air = 0; this.jumps = this.has.jump ?? 0; this.dashes = this.has.dash ?? 0; this.left = Math.min(this.full, this.left + cv.tick * 0.8); }
    this.did = did ?? this.did;
    return told;
  }
}
