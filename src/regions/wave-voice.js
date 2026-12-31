// The Tiki Sea's band, which plays to how one rides; in the great wave it
// closes in, and bursts out of the mouth with one.

import { depth, middle, region } from '../map.js';
import { SurfRock } from './wave-surfrock.js';

/** The hours the band plays through, and for how long each (s): red sunset first, and once the volcano burns that before all. */
const HOURS = [1, 0, 3], LAST = 75, STEPS = [0, 2, 3, 5, 7, 9, 11];

/** `barrel()` gives the great wave's track once it is built. */
export function voice(barrel) {
  return (ctx, out) => {
    // The band is mixed for a stage of its own; among the others it plays softer.
    const soft = new GainNode(ctx, { gain: 0.56 }); soft.connect(out);
    const band = new SurfRock(ctx, soft);
    let inside = 0, was = 0, air = 0, on = 0, last = 0, chain = 0, mood = 1;
    const me = {
      beat: 0,
      play({ speed, air: flying, at, awake = 0, chain: hops = 0 }) {
        const now = ctx.currentTime, dt = Math.min(0.1, now - last); last = now; on += dt;
        const track = barrel(); let rush = 0, end = false;
        if (track && at) {
          const g = region(at[0], at[2]), [x, z] = middle(g.i, g.j), p = [at[0] - x, at[1] - depth(x, z), at[2] - z], r = track.nearest(p), left = r ? track.long - r.s : 0;
          const within = r && r.s > 215 && left > 262 && p[1] > r.at[1] - 2 && p[1] < r.at[1] + 30;
          if (r) { rush = Math.min(1, r.s / 215); end = left < 262; }
          inside = within ? inside + dt : 0;
        }
        if (was > 0.8 && !inside) { if (end) band.out(); else band.miss(); }
        was = inside;
        if (!flying && air > 0.6) band.land();
        air = flying ? air + dt : 0;
        if (chain > 5 && hops === 0 && speed < 300) band.miss();
        chain = hops;
        if (on > LAST) { on = 0; mood = HOURS[(HOURS.indexOf(mood) + 1) % HOURS.length]; }
        band.play({ speed, inside, air: flying, mood: awake > 0.5 && mood === 0 ? 2 : mood, rush });
        const { phase } = band.beat; me.beat = Math.min(1, phase * 9) * (1 - phase) ** 1.6;
      },
      /** A note of the guitar in the band's key, a step higher at every hop, and an octave at every seventh. */
      hop(n) { const k = (n - 1) % 14, scale = band.style?.scale ?? STEPS; band.pick(band.twang, band.tonic + 12 + scale[k % 7] + 12 * Math.floor(k / 7), band.soon(), 0.32, 0.5, { ring: 1.5, bright: 0.85 }); },
      hush() { inside = was = air = 0; },
    };
    return me;
  };
}
