// The Tiki Sea: a sunset of 1962. Drums, turtle shells and boards of tapa on
// turquoise water, heads as tall as towers, and in the middle the greatest of
// them with the great wave curling round it, in at its back and out of its mouth.

import { depth, middle, region } from '../map.js';
import { build } from './wave-build.js';
import { paint } from './wave-paint.js';
import { voice } from './wave-voice.js';

let barrel = null;

export default {
  start: [60, 46, 540, 0.0, 0.16],
  id: 'wave', name: 'Tiki Sea',
  haze: [0.97, 0.62, 0.36], dawn: [0.92, 0.42, 0.28], sun: [-0.34, 0.20, -1],
  inks: [[1, 0.66, 0.24], [0.02, 0.26, 0.31], [0.05, 0.56, 0.54], [1, 0.945, 0.82], [0.13, 0.055, 0.05], [0.58, 0.24, 0.11], [0.9, 0.25, 0.16], [1, 0.98, 0.9]],
  sides: [10, 8, 10], clear: 122,
  ...paint,
  async build() { const built = await build(); barrel = built.barrel; return built; },
  strew(r, x, z, side) {
    const out = [], put = (mesh, px, pz, y, scale, yaw = r() * 6.28) => out.push({ mesh, x: px, y: depth(px, pz) + y, z: pz, yaw, scale, seed: r() });
    const from = (px, pz) => { const g = region(px, pz), [a, b] = middle(g.i, g.j); return [px - a, pz - b, Math.hypot(px - a, pz - b)]; };
    // Heads keep clear of the great one's rides, and of the lines the lowest ways run along.
    for (let n = 0; n < 2; n++) { const px = x + r() * side, pz = z + r() * side, [a, b, d] = from(px, pz); if (d > 425 && Math.max(Math.abs(a), Math.abs(b)) < 625 && r() < 0.62) put(r() < 0.5 ? 'head0' : 'head1', px, pz, -0.4, 0.9 + 1.5 * r() * r() + (d < 520 ? 0.3 : 0), Math.atan2(a, -b) + (r() - 0.5) * 0.7); }
    for (let n = 0; n < 4; n++) { const px = x + r() * side, pz = z + r() * side; if (from(px, pz)[2] > 135) put('palm', px, pz, 0, 0.8 + 0.7 * r()); }
    // Torches in a row, as if they marked a way.
    const a = r() * 6.28, px = x + r() * side, pz = z + r() * side; for (let n = 0; n < 6; n++) put('torch', px + Math.cos(a) * n * 13, pz + Math.sin(a) * n * 13, 0, 0.62);
    if (r() < 0.5) { const cx = x + r() * side, cz = z + r() * side; if (from(cx, cz)[2] > 135) put('canoe', cx, cz, 0.1, 1); }
    return out;
  },
  voice: voice(() => barrel),
};
