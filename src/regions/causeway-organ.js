// The Causeway's landmark: an organ of basalt columns 300 m high. A stair of
// hexagons winds up it, each a hop from the last; light carries one up a ramp
// beside it; a flume and a slide lead down. Metres about the region's middle.

import { Track, STEEP, gutter } from '../ramps.js';
import { solids } from './tools.js';

const { sin, cos, PI, hypot, atan2, min, max, floor, round, abs, sqrt } = Math, TURN = 2 * PI, DEG = PI / 180;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const breath = () => new Promise((on) => { setTimeout(on); });
/** A number from 0 to 1 for two. */
export const roll = (a, b = 0) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s); };

/** What a column's paint says it is. */
export const KIND = { plain: 0, stair: 1, rest: 2, gull: 3, crystal: 4, first: 5 };

/**
 * Columns, as ten numbers a corner. Paint on a side: -1 to 1 across the face, metres
 * under the top, kind and a seed, the radius; on a top 2, metres in from the edge.
 */
export class Columns {
  constructor() { this.v = []; }
  put(x, z, R, top, low, { kind = 0, turn = 0, seed = roll(x, z), under = false, beside = null } = {}) {
    const { v } = this, tag = kind + 0.01 + 0.9 * seed, c = [];
    for (let i = 0; i < 6; i++) { const a = turn + ((i + 0.5) * PI) / 3; c.push([x + cos(a) * R, z + sin(a) * R]); }
    for (let i = 0; i < 6; i++) {
      const p = c[i], q = c[(i + 1) % 6], a = turn + ((i + 1) * PI) / 3, nx = cos(a), nz = sin(a), foot = beside ? max(low, min(top, beside[i]) - 0.4) : low, deep = top - foot;
      const side = (o, y, u, d) => v.push(o[0], y, o[1], nx, 0, nz, u, d, tag, R);
      // Of a side only what the column next to it leaves to be seen.
      if (!beside || beside[i] < top) { side(p, top, -1, 0); side(q, top, 1, 0); side(q, foot, 1, deep); side(p, top, -1, 0); side(q, foot, 1, deep); side(p, foot, -1, deep); }
      const cap = (o, y, up, rim) => v.push(o[0], y, o[1], 0, up, 0, up > 0 ? 2 : 3, rim, tag, R);
      cap([x, z], top, 1, R * 0.866); cap(q, top, 1, 0); cap(p, top, 1, 0);
      if (under) { cap([x, z], low, -1, R * 0.866); cap(p, low, -1, 0); cap(q, low, -1, 0); }
    }
  }
  /** A patch of the honeycomb: `top(x, z, d)` how high at a place, `d` 0 in the middle and 1 at the edge, or nothing. */
  patch(size, R, top, low = -18) {
    const cells = new Comb(R), n = Math.ceil(size / (R * 1.5)) + 1;
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const [x, z] = cells.at(i, j), d = max(abs(x) * 0.866 + abs(z) * 0.5, abs(z)) / size, y = d > 1 ? null : top(x, z, d);
      if (y !== null) cells.set(i, j, y, low, roll(x, z));
    }
    for (const row of cells.rows()) row(this);
    return this;
  }
  get mesh() { return new Float32Array(this.v); }
}
/** Columns side by side, held until all of them are known, so that each knows how high those about it are. */
class Comb {
  constructor(R) { Object.assign(this, { R, held: new Map() }); }
  at(i, j) { return [(i + (j & 1) / 2) * this.R * sqrt(3), j * this.R * 1.5]; }
  set(i, j, y, low, seed) { this.held.set(i * 4096 + j, { i, j, y, low, seed }); }
  /** The rows, one after another, each to be put into a mesh. */
  *rows() {
    const by = new Map();
    for (const c of this.held.values()) by.set(c.j, [...(by.get(c.j) ?? []), c]);
    const high = (i, j) => this.held.get(i * 4096 + j)?.y ?? -1e9;
    for (const row of by.values()) yield (into) => { for (const { i, j, y, low, seed } of row) { const [x, z] = this.at(i, j), e = j & 1; into.put(x, z, this.R * 0.985, y, low, { seed, beside: [high(i + e, j + 1), high(i + e - 1, j + 1), high(i - 1, j), high(i + e - 1, j - 1), high(i + e, j - 1), high(i + 1, j)] }); } };
  }
}
/** The honeycomb's cells taken together by sevens: a number for the group a place is in. */
const group = (x, z, size) => roll(round(x / size + 0.5 * round(z / (size * 0.866))), round(z / (size * 0.866)));
/** An organ in small: high in the middle, in steps, and steps on the steps. */
const organ = (H) => (x, z, d) => H * (0.05 + 0.95 * (1 - d) ** 1.4) * (0.62 + 0.38 * group(x, z, 13)) * (0.86 + 0.14 * roll(x, z)) * (roll(z, x) < 0.06 ? 0.4 : 1);

// The stair. Step 0 stands at the height of the shallows in the middle; those before it are there for where the sea lies lower.
const FROM = -20, STEPS = 330, RISE = 0.9, WIDE = 128.6, SLIM = 25, SUMMIT = 19;
/** Where the stair comes out of the sea, seen from the middle; one begins the game looking that way. How many steps light in turn. */
export const FOOT = -0.2, FIRST = 44;
const radius = (k) => WIDE - ((WIDE - SLIM) * k) / STEPS + 20 * max(0, 1 - (k - FROM) / 34) ** 2;
const large = (k) => k > 0 && k < STEPS && k % 24 === 0;
export const stair = (() => {
  const out = [];
  let a = 0, before = null;
  for (let k = FROM; k <= STEPS; k++) {
    const R = large(k) ? 5 : 3.3 + (0.35 * k) / STEPS, r = radius(k) - (large(k) ? 0.6 : 0);
    if (before) a += (0.866 * (R + before.R) + 0.35 + (0.5 * k) / STEPS) / ((r + before.rad) / 2);
    out.push((before = { k, a, rad: r, R, x: cos(a) * r, y: 0.5 + RISE * k, z: sin(a) * r }));
  }
  const by = FOOT - out[-FROM].a;
  return out.map((p) => ({ ...p, a: p.a + by, x: cos(p.a + by) * p.rad, z: sin(p.a + by) * p.rad }));
})();
export const TOP = stair.at(-1).y + RISE;
/** The spire on the summit, by the top of it: what hangs there is for who hooks up to it. */
export const NEEDLE = [-12.5, TOP + 34, 12.5];
/** The stair at an angle, on every turn of it: how far out, how high. */
const turns = (a) => {
  const out = [];
  let i = 0;
  for (let b = a + TURN * Math.ceil((stair[0].a - a) / TURN); b <= stair.at(-1).a; b += TURN) { while (stair[i + 1].a < b) i++; const p = stair[i], q = stair[i + 1], t = (b - p.a) / (q.a - p.a); out.push({ r: p.rad + (q.rad - p.rad) * t, y: p.y + (q.y - p.y) * t }); }
  return out;
};

/** A line laid down by how steep it falls: `slope(s)` in degrees, from `s` 0 to `long`. Gives how far on and how high at each. */
function fallen(long, y, slope) {
  const n = 2400, on = [0], up = [y], h = long / n;
  for (let i = 0; i < n; i++) { const f = slope((i + 0.5) * h) * DEG; on.push(on[i] + cos(f) * h); up.push(up[i] - sin(f) * h); }
  return (t) => { const x = clamp(t) * n, i = min(n - 1, floor(x)), u = x - i; return [on[i] + (on[i + 1] - on[i]) * u, up[i] + (up[i + 1] - up[i]) * u]; };
}
/** Between values at places, without a kink. */
const through = (nodes) => (s) => { let i = 0; while (i < nodes.length - 2 && s > nodes[i + 1][0]) i++; const [a, p] = nodes[i], [b, q] = nodes[i + 1]; return p + (q - p) * smooth(a, b, s); };

export async function rides() {
  // Up: steeper and steeper, and off its end over the summit.
  const LONG = 404, climb = fallen(LONG, -29, (s) => -(22 + 40 * (s / LONG))), [far, high] = climb(1);
  const lift = new Track({ rises: true, kind: 1, path: (t) => { const [x, y] = climb(t); return { at: [LIFTED + far - x, y, BEACON[2]], out: [0, 0, -1] }; }, profile: (s) => gutter(9 + 5 * (1 - smooth(0, 90, s))) });
  await breath();
  // Down between the columns, the outer bank steeper the faster one is there, so that it holds.
  const A = 2.45 * TURN, flume = new Track({
    kind: 2,
    path: (t) => { const a = 0.9 - t * A, r = 60 + 128 * t ** 0.92, y = 239 - 212 * (t + 0.1 * sin(PI * t) ** 2 * (1 - t)) - 3 * smooth(0, 0.05, t); return { at: [cos(a) * r, y, sin(a) * r], out: [cos(a), 0, sin(a)] }; },
    profile: (s, left) => { const t = min(1, s / 1900), k = 0.6 + 0.4 * smooth(0, 60, left), m = max(STEEP, (345 * t) / (60 + 128 * t ** 0.92)), i = 8 * k, o = 14 * k; return [[-i, STEEP * i], [0, 0], [o, m * o]]; },
  });
  await breath();
  // Half a ring out over the air before the summit, and then straight down.
  const R = 66, HALF = PI * R, SLIDE = 652, run = fallen(SLIDE, TOP - 12, through([[0, 9], [70, 9], [190, 11], [300, 50], [468, 50], [590, 8], [SLIDE, -5]]));
  const slide = new Track({
    kind: 3,
    path: (t) => { const [l, y] = run(t), a = -PI / 2 + l / R; return l < HALF ? { at: [cos(a) * R, y, EDGE + R + sin(a) * R], out: [cos(a), 0, sin(a)] } : { at: [-(l - HALF), y, EDGE + 2 * R], out: [0, 0, 1] }; },
    profile: (s, left) => { const bend = smooth(150, 260, s), k = 0.6 + 0.4 * smooth(0, 50, left); return gutter((7 + 7 * bend) * k, 14 * k); },
  });
  return { lift, flume, slide, high };
}
/** Where the lift lets go: as far before the summit as one flies from there; and how far out the slide begins. */
const LIFTED = 117, EDGE = 41;

/** Where the lift's throw comes down and the stair ends. */
const BEACON = [0, TOP + 3, -5];

/** All of it. */
export async function organs() {
  const { lift, flume, slide } = await rides(), tracks = [lift, flume, slide], tops = [], wall = [], big = new Columns();
  await breath();
  const quad = (a, b, c, d) => wall.push([a, b, c], [a, c, d]);
  /** A piece of what winds up with the stair: its foot from one step to the next, and its head back. */
  const strip = (a, b, c, d) => quad(a, d, c, b);
  /** A prism of what can be bumped into, seen from outside. */
  const block = (x, z, R, top, low, turn = 0) => { const c = Array.from({ length: 6 }, (_, i) => { const a = turn + ((i + 0.5) * PI) / 3; return [x + cos(a) * R, z + sin(a) * R]; }); for (let i = 0; i < 6; i++) { const [p, q] = [c[i], c[(i + 1) % 6]]; quad([q[0], low, q[1]], [p[0], low, p[1]], [p[0], top, p[1]], [q[0], top, q[1]]); if (i > 1) wall.push([[c[0][0], top, c[0][1]], [c[i][0], top, c[i][1]], [c[i - 1][0], top, c[i - 1][1]]]); } };
  /** Whether a column could stand here without reaching into a ride. */
  const open = (x, z, top, gap) => tracks.every((t) => t.rings.every((r) => r.at[1] - 9 > top || hypot(r.at[0] - x, r.at[2] - z) > gap + r.w));

  // The steps: their tops are met from above alone, as the ground's are.
  for (const p of stair) {
    const i = stair.indexOf(p), n = i + 1 < stair.length ? stair[i + 1] : null, c = Array.from({ length: 6 }, (_, j) => { const b = p.a + ((j + 0.5) * PI) / 3; return [p.x + cos(b) * p.R, p.y, p.z + sin(b) * p.R]; });
    big.put(p.x, p.z, p.R, p.y, (turns(p.a).filter((t) => t.r > p.rad + 6).at(-1)?.y ?? -16) - 8, p.k >= 0 && p.k < FIRST ? { kind: KIND.first, turn: p.a, seed: p.k / FIRST } : { kind: large(p.k) ? KIND.rest : KIND.stair, turn: p.a, seed: ((p.k + 1000) % 12) / 12 });
    for (let j = 2; j < 6; j++) tops.push([c[0], c[j], c[j - 1]]);
    if (!n) continue;
    // Behind the stair the cliff, and on it a ledge under the stair's next turn: who falls comes to the stair again.
    const mid = (q, dr, y) => [cos(q.a) * (q.rad + dr), y, sin(q.a) * (q.rad + dr)], up = [p, n].map((q) => turns(q.a).find((t) => t.r < q.rad - 6) ?? { r: SUMMIT - 6, y: TOP });
    const back = (q, r, y) => [cos(q.a) * r, y, sin(q.a) * r], brow = (q, u) => [q.rad - 6 > u.r + 4 ? q.rad - 6 : u.r + 3.6, u.y - 3.2];
    const [b0, y0] = brow(p, up[0]), [b1, y1] = brow(n, up[1]);
    strip(mid(p, -3.7, p.y - 1), mid(n, -3.7, n.y - 1), back(n, b1, y1), back(p, b0, y0));
    strip(back(p, b0, y0), back(n, b1, y1), back(n, up[1].r + 3.2, up[1].y - 1.5), back(p, up[0].r + 3.2, up[0].y - 1.5));
    // Under the steps a floor, a little below their tops: none of them is an edge to be caught by.
    strip(mid(p, 3.2, p.y - 1.1), mid(n, 3.2, n.y - 1.1), mid(n, -3.7, n.y - 1), mid(p, -3.7, p.y - 1));
    if (!turns(p.a).some((t) => t.r > p.rad + 6)) strip(mid(p, 3.2, -30), mid(n, 3.2, -30), mid(n, 3.2, n.y - 1.1), mid(p, 3.2, p.y - 1.1));
  }
  // A floor all round the summit's edge, that nobody falls in where the stair comes to its end.
  for (let i = 0; i < 24; i++) { const at = (k, r) => [cos((k / 24) * TURN) * r, TOP - 1.7, sin((k / 24) * TURN) * r]; strip(at(i, 22.6), at(i + 1, 22.6), at(i + 1, 13), at(i, 13)); }
  // Where the stair begins, the end of its first turn is shut too.
  {
    const p = stair[0], u = turns(p.a).find((t) => t.r < p.rad - 6), at = (r, y) => [cos(p.a) * r, y, sin(p.a) * r], line = [at(u.r + 2, -30), at(p.rad + 3.2, -30), at(p.rad + 3.2, p.y - 1.1), at(p.rad - 3.7, p.y - 1), at(max(p.rad - 6, u.r + 4), u.y - 3.2), at(u.r + 2, u.y - 1.5)];
    for (let i = 2; i < line.length; i++) wall.push([line[0], line[i], line[i - 1]]);
  }
  await breath();
  // The pipes between one turn and the next, in runs that rise and fall as an organ's do.
  const R = 3, pipes = new Comb(R), rows = Math.ceil(176 / (R * 1.5));
  for (let j = -rows; j <= rows; j++) {
    for (let i = -rows; i <= rows; i++) {
      const [x, z] = pipes.at(i, j), far = hypot(x, z);
      if (far > 176 || far < SUMMIT - 1) continue;
      const all = turns(atan2(z, x)), inner = all.find((t) => t.r < far) ?? { r: SUMMIT - 3, y: TOP }, outer = all.filter((t) => t.r >= far).at(-1);
      if (far - inner.r < 4.2 || (outer && outer.r - far < 4.2)) continue;
      const seed = roll(x, z), step = group(x, z, 8);
      if (!outer) {
        // The foot, which goes out into the sea in tongues.
        const d = (far - inner.r) / 34, y = (inner.y - 1.5) * (1 - d) ** 1.6 * (0.5 + 0.5 * step) - 13 * d + 3 * seed;
        if (inner.y > 14 && d < 0.4 + 0.6 * step && open(x, z, y, 6)) pipes.set(i, j, y, -24, seed);
        continue;
      }
      // The foremost stand as an organ's do, in runs of falling height; those behind go up to the ledge.
      const back = outer.r - far - 4.2, tall = inner.y - 2.2 - outer.y, run = abs((((atan2(z, x) + PI) * round(outer.r / 11)) / TURN) % 1 - 0.5) * 2, front = back < 4 ? 0.42 + 0.5 * run : back < 8 ? 0.72 + 0.28 * run : 1;
      pipes.set(i, j, outer.y + tall * front - 0.7 * seed - (front < 1 ? 1.6 * step : 0.4 * step), outer.y - 5, seed);
    }
    if (j % 4 === 0) await breath();
  }
  let row = 0;
  for (const put of pipes.rows()) { put(big); if (++row % 8 === 0) await breath(); }
  // The summit, and a crown of pipes about it, open where one comes and goes.
  big.put(0, 0, SUMMIT, TOP, TOP - 60, { kind: KIND.rest, seed: 0.5 });
  tops.push(...Array.from({ length: 4 }, (_, i) => { const c = [0, i + 2, i + 1].map((k) => { const a = ((k + 0.5) * PI) / 3; return [cos(a) * SUMMIT, TOP, sin(a) * SUMMIT]; }); return c; }));
  const last = stair.at(-1).a;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TURN, off = (b) => abs(atan2(sin(a - b), cos(a - b)));
    if (off(0) < 1.2 || off(PI) < 0.45 || off(PI * 0.75) < 0.3 || off(PI / 2) < 0.75 || off(last) < 0.55 || off(last - 0.35) < 0.5) continue;
    const y = TOP + 8 + 34 * abs(sin(i * 1.9)) ** 2, r = 17.4 + 1.2 * (i % 2);
    big.put(cos(a) * r, sin(a) * r, 1.9, y, TOP - 30, { turn: a }); block(cos(a) * r, sin(a) * r, 1.9, y, TOP - 4, a);
  }
  // One stands over all the others, too high to hop to, with a crystal on it.
  big.put(NEEDLE[0], NEEDLE[2], 2.4, NEEDLE[1], TOP - 40); block(NEEDLE[0], NEEDLE[2], 2.4, NEEDLE[1], TOP - 4);
  for (let k = 0; k < 6; k++) big.put(NEEDLE[0] + cos((k * PI) / 3) * 3.6, NEEDLE[2] + sin((k * PI) / 3) * 3.6, 1.6, NEEDLE[1] - 7 - 3.4 * k, TOP - 40);
  await breath();
  // Lone pipes for the rides to pass between.
  const stand = (x, z, r, top, low = -24, turn = 0) => { big.put(x, z, r, top, low, { turn }); block(x, z, r, top, max(low, top - 90), turn); for (let k = 0; k < 6; k++) if (roll(x + k, z) < 0.75) { const a = turn + (k * PI) / 3; big.put(x + cos(a) * r * 1.42, z + sin(a) * r * 1.42, r * 0.62, top - 6 - (0.12 + 0.3 * roll(k, x)) * (top + 24), low, { turn }); } };
  for (let i = 0; i < 90; i++) {
    const f = flume.rings[floor(((i + 0.5) / 90) * flume.count)], a = atan2(f.at[2], f.at[0]), far = hypot(f.at[0], f.at[2]) + 24 + 5 * roll(i, 3), x = cos(a) * far, z = sin(a) * far, r = 2.6 + 1.6 * roll(i, 5), top = f.at[1] + 12 + 34 * roll(i, 7), all = turns(a);
    if (all.some((t) => abs(t.r - far) < 11) || !open(x, z, top, 8 + r * 2) || far > 215) continue;
    stand(x, z, r, top, far < WIDE ? all.find((t) => t.r < far).y - 45 : -24, a);
  }
  // Gates over the slide: two pillars, and columns that hang between them.
  for (const s of [330, 415, 500]) {
    const p = slide.rings.find((q) => q.s > s).at, wide = 23;
    for (const side of [-1, 1]) stand(p[0], p[2] + side * (wide + 5), 4.2, p[1] + 46 + 6 * roll(s, side), -24, 0);
    for (let k = -5; k <= 5; k++) for (const d of [-2.2, 2.2]) { const u = k / 5.6, y = p[1] + 29 + 13 * sqrt(1 - u * u); big.put(p[0] + d + (k & 1) * 0.1, p[2] + k * 4.5, 2.55, p[1] + 48 + 9 * (1 - abs(u)) + 3 * roll(k, s), y + 3 * roll(d, k), { under: true, turn: 0 }); }
  }
  await breath();

  // Smaller organs about the great one, each with its own about it.
  const small = new Columns().patch(44, 3, organ(104));
  await breath();
  const landmark = [{ mesh: 'organ', x: 0, y: 0, z: 0 }], marks = [];
  for (const [deg, far, k] of [[28, 262, 1], [62, 300, 0.7], [100, 268, 0.95], [196, 250, 1.1], [232, 290, 0.75], [262, 258, 1.05], [296, 300, 0.7], [326, 262, 1]]) marks.push([cos(deg * DEG) * far, sin(deg * DEG) * far, k]);
  for (const [x, z, k] of marks) {
    landmark.push({ mesh: 'small', x, y: 0, z, scale: k, yaw: x });
    // In that turned frame a hexagon's corners are elsewhere; a circle's worth of it is enough.
    for (const [d, y] of [[34, 13], [22, 38], [11, 70]]) block(x, z, d * k, y * k, -24, x);
  }
  landmark.push({ mesh: 'crystal', x: NEEDLE[0], y: NEEDLE[1] + 3.4, z: NEEDLE[2] });
  // Gates that grew by themselves, the first of them on the way from where one begins to the stair's foot.
  for (const [x, z, yaw, k] of [[300, -76, 1.35, 0.95], [-352, -20, 1.5, 1.1], [70, 372, 0.2, 1], [96, -376, 0.25, 1.1]]) {
    landmark.push({ mesh: 'gate', x, y: 0, z, yaw, scale: k });
    for (const side of [-1, 1]) block(x + cos(yaw) * side * 23.6 * k, z + sin(yaw) * side * 23.6 * k, 6 * k, 12 * k, -26, yaw);
  }
  for (let i = 0; i < 34; i++) landmark.push({ mesh: 'gull', x: 0, y: 60 + 250 * roll(i, 2), z: 0, yaw: i * 2.4, scale: 1.5, seed: (i + 0.5) / 34 });
  await breath();
  const mesh = big.mesh;
  await breath();
  // The tops first: who touches one and the cliff behind it at once stands.
  const held = [];
  for (const list of [tops, wall]) for (let i = 0; i < list.length; i += 160) { held.push(solids(list.slice(i, i + 160))); await breath(); }
  const near = (lo, hi, out) => { for (const f of held) f(lo, hi, out); };
  /** The step under a place, both in the world's metres. */
  const under = ([x, y, z], [mx, my, mz]) => {
    const px = x - mx, py = y - my, pz = z - mz;
    if (py > TOP - 2 && hypot(px, pz) < SUMMIT) return abs(py - TOP) < 0.7 ? { x: mx, y: my + TOP, z: mz, r: SUMMIT, size: 2, kind: 0, seed: 0.5 } : null;
    const k = (py - 0.5) / RISE;
    for (let i = max(FROM, floor(k) - 1); i <= min(STEPS, Math.ceil(k) + 2); i++) { const p = stair[i - FROM], up = p.y - py; if (up > -0.2 && up < 1.5 && hypot(px - p.x, pz - p.z) < p.R + 0.4) return { x: mx + p.x, y: my + p.y, z: mz + p.z, r: p.R, size: large(i) ? 2 : 1, kind: 0, seed: roll(i) }; }
    return null;
  };
  return { meshes: { organ: mesh, small: small.mesh }, landmark, tracks, near, under, reach: 418, beacon: BEACON, touch: 21 };
}

/** What stands and flies about: columns no higher than a step is, a gate, a gull, and the crystal. */
export async function strewn() {
  const low = new Columns().patch(5.4, 1.35, (x, z) => (roll(x, z + 4) < 0.25 ? null : 0.15 + 0.7 * roll(z, x)), -4);
  await breath();
  const gate = new Columns();
  for (let i = -9; i <= 9; i++) for (let j = -2; j <= 2; j++) {
    const x = (i + (j & 1) / 2) * 3.1, z = j * 2.7, u = x / 19, top = 27 - 17 * u * u + 3.5 * roll(i, j) - 1.5 * abs(j), hole = abs(x) < 18 ? 19 * sqrt(1 - (x / 18) ** 2) + 1.6 * roll(j, i) : -26;
    if (top - hole > 1.5) gate.put(x, z, 1.76, abs(x) < 18 ? top : top * (0.35 + 0.5 * roll(i, j + 9)), hole, { under: hole > 0 });
  }
  await breath();
  const gull = [], tag = KIND.gull + 0.5, tri = (...p) => p.forEach(([x, y, z, tip]) => gull.push(x, y, z, 0, 1, 0, tip, 0, tag, 1));
  // Flying along -z: a body, and wings in two parts whose tips are told by the paint.
  tri([0, 0, -0.75, 0], [-0.13, 0, 0, 0], [0.13, 0, 0, 0]); tri([-0.13, 0, 0, 0], [0, 0, 0.7, 0], [0.13, 0, 0, 0]);
  for (const s of [-1, 1]) { tri([0.08 * s, 0, -0.3, 0], [0.95 * s, 0, -0.42, 0.5], [0.08 * s, 0, 0.15, 0]); tri([0.95 * s, 0, -0.42, 0.5], [0.9 * s, 0, 0, 0.5], [0.08 * s, 0, 0.15, 0]); tri([0.95 * s, 0, -0.42, 0.5], [2 * s, 0, 0.12, 1], [0.9 * s, 0, 0, 0.5]); }
  const crystal = [], put = (a, b, c, tone) => { const u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n); for (const p of [a, b, c]) crystal.push(...p, ...n.map((q) => q / l), 0, tone, KIND.crystal + 0.5, 1); };
  for (let i = 0; i < 6; i++) { const [p, q] = [i, i + 1].map((k) => [cos((k * PI) / 3) * 0.95, 0.3, sin((k * PI) / 3) * 0.95]); put([0, 2.5, 0], q, p, i / 6); put([0, -1.7, 0], p, q, (i + 0.5) / 6); }
  return { low: low.mesh, gate: gate.mesh, gull: new Float32Array(gull), crystal: new Float32Array(crystal) };
}
