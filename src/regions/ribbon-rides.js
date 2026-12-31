// The rides of the Night Garden: up beside the great tree and over its crown,
// down round its trunk, and out along its longest bough.

import { clamp } from '../map.js';
import { Track, gutter, ridge } from '../ramps.js';
import { ease, walk } from './ribbon-walk.js';

/** Wide where one comes in, and narrowing to its end. */
const flare = (s, left, more = 0.7) => (1 + more * (1 - ease(clamp(s / 90)))) * clamp((left + 3) / 45) ** 0.6;

/** Out of the water and round the trunk, and then straight over the edge of the crown. */
export const climb = walk([64, -7, 0], Math.PI, 0.16, [[90, 66, 0.28], [620, 88, 0.31], [120, 98, 0.34], [100, 0, 0.36]]);
/** The beacon hangs where who comes off it flies. */
const [ax, ay, az] = climb.end, [fx, fz] = [Math.sin(climb.yaw), -Math.cos(climb.yaw)];
export const BEACON = [ax + fx * 44, ay + 9, az + fz * 44];
/** Round the trunk, wider and wider: begun where that flight comes down. */
export const trunk = walk([ax + fx * 78, ay - 20, az + fz * 78], climb.yaw, -0.12, [[50, 0, -0.2], [380, 105, -0.24], [620, 135, -0.135], [230, 175, 0], [80, 0, 0.14]]);
/** From over the crown out along the longest bough, and round the far side of the trunk. */
export const bough = walk([15.5, 284, -9.1], 1.04, -0.04, [[120, 0, -0.3], [360, 150, -0.31], [450, 240, -0.17], [150, 0, -0.02], [80, 0, 0.16]]);

export const rides = [
  () => new Track({ path: climb, profile: (s, left) => { const k = flare(s, left, 0.3); return gutter(15 * k, 12 * k); }, rises: true, kind: 1 }),
  () => new Track({ path: trunk, profile: (s, left) => { const k = flare(s, left); return gutter(23 * k, 12 * k); }, kind: 2 }),
  () => new Track({ path: bough, profile: (s, left) => ridge(17 * flare(s, left, 0.5)), kind: 3 }),
];
