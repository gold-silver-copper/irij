// A ramp to try riders on: one ramp wound down round a column. Every turn hangs under
// the last, so who falls off comes down on it again, faster.

import { add, along, cross, mul, sub, unit } from '../src/vec.js';

const TURNS = 9, RADIUS = 6200, PITCH = 2700, FIRST_DROP = 1500;
const HIGH = 720, STEP = 0.028;
const TURN = Math.PI * 2;

const out = (a) => [Math.cos(a), 0, Math.sin(a)];
/** The radius is the same on every turn, or they would not hang one under another. */
const radius = (a) => RADIUS + 420 * Math.sin(2 * a) + 260 * Math.sin(3 * a + 1);
/** The ridge at an angle, `drops` gaps on. */
const ridge = (a, drops) => { const p = mul(out(a), radius(a)); p[1] = -(PITCH * a) / TURN - FIRST_DROP * (1 - Math.exp(-a / 0.4)) - 90 * drops; return p; };

const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
const fan = (ring) => ring.slice(2).map((p, i) => [ring[0], ring[i + 1], p]);
/** A closed outline carried from ring to ring, its ends shut. */
function loft(rings) {
  const sides = rings.slice(1).flatMap((r, i) => r.flatMap((p, k) => { const n = (k + 1) % r.length; return quad(rings[i][k], rings[i][n], r[n], p); }));
  return [...sides, ...fan(rings[0]), ...fan([...rings.at(-1)].reverse())];
}
const block = (from, to, wide, high) => {
  const side = mul(unit(cross(sub(to, from), [0, 1, 0])), wide / 2);
  const ring = (p) => [add(p, side), sub(p, side), sub(sub(p, side), [0, high, 0]), sub(add(p, side), [0, high, 0])];
  return loft([ring(from), ring(to)]);
};

/** The triangles, and where one starts and which way one looks. */
export function screw() {
  const triangles = [], end = TURNS * TURN;
  let at = 0, n = 0;
  while (at < end) {
    // Lengths that never come round again, so no gap hangs under a gap.
    const long = 1.25 + 0.75 * ((n * 0.618034) % 1), lean = Math.tan(((52 + 7 * ((n * 0.754878) % 1)) * Math.PI) / 180);
    const rings = [];
    for (let k = 0; k <= Math.ceil(long / STEP); k++) {
      const a = at + (long * k) / Math.ceil(long / STEP), top = ridge(a, n), side = mul(out(a), HIGH / lean);
      rings.push([top, add(sub(top, [0, HIGH, 0]), side), sub(sub(top, [0, HIGH, 0]), side)]);
    }
    triangles.push(...loft(rings));
    at += long;
    // A spar over the gap, to throw at.
    const mid = at + 0.08, spar = ridge(mid, n)[1] + 1150;
    triangles.push(...block(along([0, spar, 0], out(mid), 600), along([0, spar, 0], out(mid), RADIUS + 2600), 150, 150));
    at += 0.16;
    n++;
  }
  const low = ridge(end, n)[1] - 3000, column = (y) => Array.from({ length: 12 }, (_, k) => along([0, y, 0], out((k * TURN) / 12), 700));
  triangles.push(...loft([column(3000), column(low)]));

  const top = ridge(0, 0), on = sub(ridge(0.02, 0), top), ahead = unit([on[0], 0, on[2]]), deck = add(top, [0, 60, 0]);
  triangles.push(...block(along(deck, ahead, -620), along(deck, ahead, -40), 560, 40));
  return { triangles, start: { pos: add(along(deck, ahead, -330), [0, 1, 0]), yaw: Math.atan2(ahead[0], -ahead[2]) } };
}
