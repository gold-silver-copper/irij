// A line for a ride, walked like a turtle's: so far, bending so much, tipping so much.

import { clamp } from '../map.js';

export const ease = (t) => t * t * (3 - 2 * t);
/**
 * A path for a Track: from `at`, looking along `yaw` and `pitch`, by `legs` of
 * `[metres, radius of the bend (right is positive, 0 is straight), pitch at its end]`.
 * Bends and pitches go over into one another without a corner.
 */
export function walk(at, yaw, pitch, legs) {
  const points = [at], D = 1.5; let [x, y, z] = at, k = 0, p = pitch;
  for (const [long, r, to] of legs) {
    const k0 = k, p0 = p, k1 = r ? 1 / r : 0, n = Math.round(long / D), soft = Math.min(0.5, 70 / long);
    for (let i = 1; i <= n; i++) { const t = i / n; k = k0 + (k1 - k0) * ease(clamp(t / soft)); p = p0 + (to - p0) * ease(t); yaw += k * D; x += Math.sin(yaw) * Math.cos(p) * D; y += Math.sin(p) * D; z -= Math.cos(yaw) * Math.cos(p) * D; points.push([x, y, z]); }
  }
  return Object.assign(walk.through(points), { end: points[points.length - 1], yaw, pitch: p, points });
}
/** The path through points close together. */
walk.through = (points) => {
  const last = points.length - 1, at_ = (t) => { const u = clamp(t) * last, i = Math.min(last - 1, Math.floor(u)), f = u - i, q = [i - 1, i, i + 1, i + 2].map((n) => points[clamp(n, 0, last)]); return [0, 1, 2].map((c) => { const [a, b, d, e] = q.map((v) => v[c]); return b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); }); };
  return (t) => ({ at: at_(t) });
};
