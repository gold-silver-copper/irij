// Moons: toys hung in a sky of blue that is nearly black. The ground is little
// moons with their tops cut flat, over a dark mirror; in the middle hangs the
// giant one, with a ring to ride round on and a hole right through its heart.

import { depth, middle, region } from '../map.js';
import { build } from './gravity-build.js';
import { SUN, paint } from './gravity-paint.js';
import { voice } from './gravity-voice.js';

export default {
  id: 'gravity', name: 'Moons',
  start: [70, 14, 540, -0.12, 0.2],
  haze: [0.125, 0.115, 0.335], dawn: [0.27, 0.155, 0.46], sun: SUN,
  inks: [[1, 0.86, 0.45], [0.016, 0.014, 0.062], [0.20, 0.36, 1], [1, 0.93, 0.80], [0.085, 0.055, 0.22], [1, 0.26, 0.15], [1, 0.72, 0.05], [0.02, 0.78, 0.68]],
  sides: [10, 12, 14], clear: 0,
  ...paint, build, voice,
  /** Small moons in the air, clear of the giant one's rides and of the lines the lowest ways run along. */
  strew(r, x, z, side) {
    const out = [];
    for (let n = 0; n < 7; n++) {
      const px = x + r() * side, pz = z + r() * side, g = region(px, pz), [a, b] = middle(g.i, g.j), d = Math.hypot(px - a, pz - b), near = Math.max(Math.abs(px - a), Math.abs(pz - b)), big = 1.6 + 7 * r() ** 3;
      if (d < 440 || near > 640 || Math.abs(Math.abs(px - a) - Math.abs(pz - b)) < 60) continue;
      out.push({ mesh: r() < 0.3 ? 'ringed' : 'small', x: px, y: depth(px, pz) + big * 2 + 5 + 30 * r(), z: pz, yaw: r() * 6.28, scale: big, seed: 1 + r() });
    }
    return out;
  },
};
