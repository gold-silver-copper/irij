// The sleeper: where its spine runs and what is ridden on it. It lies coiled
// once and a little more about the middle, its brow high and bowed to the ground
// before it, its tail in the cloud.

import { Track, gutter } from '../ramps.js';
import { bank, curve, knots, line } from './descent-line.js';
import { along, unit } from '../vec.js';

const { PI, sin, cos, max, min, hypot, abs, sqrt } = Math;

/** The coil: from the brow, `BROW` where it begins going round (radians, 0 is east, on through south), over this much of a turn. */
const BROW = -2.2, TURN = 7.0, R = [150, 262];
/** How high the back is along it, and the way it goes. */
const high = knots([[0, 196], [0.08, 184], [0.3, 128], [0.45, 112], [0.62, 66], [0.8, 26], [0.92, 13], [1, 20]]);
const round = (t) => { const a = BROW + TURN * t, r = R[0] + (R[1] - R[0]) * t ** 0.8; return [cos(a) * r, high(t), sin(a) * r]; };

export function ways() {
  const spine = curve(round, 60), on = spine.at(0).on, from = spine.at(0).at, flat = unit([on[0], 0, on[2]]), side = [-flat[2], 0, flat[0]];
  // The light that leads up its bowed nose comes in along the line the coil leaves the brow by.
  const D = 372, nose = curve((t) => { const l = D * (1 - t), drop = l < 118 ? (l * l) / 380 : (118 * 118) / 380 + (l - 118) * 0.668, bow = 46 * (l / D) ** 2; return [from[0] - flat[0] * (l + 9) - side[0] * bow, max(5, from[1] + 4 - drop + 0.10 * l * (l < 118 ? 1 : 118 / l)), from[2] - flat[2] * (l + 9) - side[2] * bow]; }, 62);
  // Who does not turn with the coil flies off its brow, and comes down on the first fin, which leads out; the others follow it round.
  const first = line({ at: along(along(from, flat, 112), side, 0).map((v, k) => (k === 1 ? 160 : v)), yaw: Math.atan2(flat[0], -flat[2]), pitch: -0.34, speed: 70, parts: [{ long: 50, turn: 0.10, to: -0.16 }, { long: 250, turn: 1.52, to: 0.02 }] });
  const fins = [first];
  for (const [long, drop] of [[300, 34], [300, 28], [300, 22]]) {
    const e = fins.at(-1).end, r0 = hypot(e.at[0], e.at[2]), a0 = Math.atan2(e.at[2], e.at[0]), gap = 46, r1 = 338, y0 = e.at[1] - 8;
    fins.push(curve((t) => { const l = gap + long * t, r = r1 + (r0 - r1) * (1 - t) ** 2 * (fins.length === 1 ? 1 : 0.6), a = a0 + l / ((r + r0) / 2); return [cos(a) * r, y0 - drop * (0.75 * t + 0.35 * t * t - 0.25 * t ** 4) + 0, sin(a) * r]; }, e.speed));
  }
  return { spine, nose, fins, flat, side, from };
}

/** How far the coil's outer wall has grown `s` metres from the brow: at first there is none, so that one can leave it. */
export const wall = (s) => 0.12 + 0.88 * max(0, min(1, (s - 70) / 90));
const INNER = 5.5, OUTER = 9.5;
export const spineProfile = (s, left) => bank(-1, INNER * (1 + 0.35 * max(0, 1 - s / 40)), OUTER * (1 + 0.35 * max(0, 1 - s / 40)), wall(s) * (0.5 + 0.5 * min(1, left / 120)));

/** The paint's third number: what a thing is made of. The first two are metres along and about, the fourth how far it breathes. */
export const SKIN = 0, BONE = 1, EYE = 2, WEB = 3, BARB = 4, SWIMMER = 5;
/** Half the width and the depth of the body, by how far along it: before the brow below 0. */
const WIDE = knots([[-128, 10], [-118, 20], [-90, 30], [-45, 39], [0, 36], [60, 33], [240, 42], [560, 46], [900, 38], [1250, 24], [1505, 11]]), DEEP = knots([[-128, 9], [-110, 20], [-60, 36], [0, 40], [70, 36], [260, 52], [600, 58], [950, 46], [1300, 24], [1505, 8]]);

/** Points on a smooth curve through others, ends and all. */
function round_(ps, n) {
  const out = [], at = (i) => ps[max(0, min(ps.length - 1, i))];
  for (let i = 0; i < n; i++) { const f = (i / (n - 1)) * (ps.length - 1), k = min(ps.length - 2, Math.floor(f)), t = f - k, [a, b, c, d] = [-1, 0, 1, 2].map((q) => at(k + q)); out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); }
  return out;
}
/** The body's outline at `s`, from the outer lip down round the belly to the inner one: outward and up from the gutter's bottom. */
function outline(s, n) {
  const w = WIDE(s), h = DEEP(s), line = s < 0 ? gutter(NOSE) : spineProfile(s, 1505 - s), top = s < 0 ? 0 : 1, lip = (q) => [abs(q[0]), q[1]], [ox, oy] = lip(line[top]), [ix, iy] = lip(line.at(-1 - top)), W = max(w, ox + 5), V = max(w * 0.96, ix + 4);
  return round_([[ox + 0.7, oy - 0.6], [min(W, ox + 0.45 * (W - ox) + 2), oy * 0.62], [W, -0.16 * h], [W * 0.70, -0.76 * h], [0, -h], [-V * 0.70, -0.76 * h], [-V, -0.16 * h], [-min(V, ix + 0.45 * (V - ix) + 2), iy * 0.62], [-ix - 0.7, iy - 0.6]], n);
}
const NOSE = 8;

export function body(w) {
  const { spine, nose, from } = w, L = spine.long, put = (f, [u, v]) => [f.at[0] - f.out[0] * u, f.at[1] + v, f.at[2] - f.out[2] * u];
  // Before the brow the body lies under the light that leads up to it.
  const frame = (s) => { if (s >= 0) return spine.at(s); const f = nose.at(nose.long + s + 6); return f; };
  return { L, put, frame, from };
}
export { outline, WIDE, DEEP };
