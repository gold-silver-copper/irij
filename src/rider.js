// One who rides by itself: behind the menu, and to try the world with. It has
// a player's keys and nothing more.

import { METRE, still } from './body.js';
import { stageOf } from './feathers.js';

export class Rider {
  constructor(world, side = 1) { this.world = world; this.side = side; this.yaw = 0; }
  hands(body) {
    const [x, , z] = body.pos.map((v) => v / METRE), s = -z, [vx, , vz] = body.vel, flat = Math.hypot(vx, vz);
    if (body.ground && s < 4) return { ...still, yaw: this.yaw = 0, fwd: 1, side: s > -4 ? this.side * 0.12 : 0 };
    // The feather it is over, or the next once it has left this one.
    let k = stageOf(s), f = this.world.stage(k)[0];
    if (s > f.from + f.long - 12) f = this.world.stage(++k)[0];
    const ahead = Math.min(f.long, Math.max(18, s + 0.45 * flat / METRE - f.from)), line = f.at(ahead), left = Math.max(0.35, (f.from + ahead - s) * METRE / Math.max(flat, 300));
    if (Math.abs(x - f.at(Math.min(f.long, Math.max(0, s - f.from))).x) > 3) this.side = Math.sign(x - f.at(Math.min(f.long, Math.max(0, s - f.from))).x);
    const want = (line.x + this.side * line.w * (body.surf ? 0.4 : 0.24) - x) * METRE / left - vx;
    this.yaw = flat > 100 ? Math.atan2(vx, -vz) : 0;
    return { ...still, yaw: this.yaw, side: Math.abs(want) < 25 ? 0 : Math.sign(want), jump: true };
  }
}
