// The map, which is endless: how high the ground is, which region a place is
// in, and where the platforms stand that the ground is made of. Everything
// comes from whole numbers and a seed, so a place is the same whenever one
// comes back. Metres, y up.

export const SEED = 43;
/** The side of a region's cell. The lowest ways run along the lines between cells, and a landmark stands in the middle of each. */
export const CELL = 1400;
/** A chunk of platforms, and how far a landmark keeps the ground free for itself unless its region says otherwise. */
export const CHUNK = 60;
/** How far the platforms stand over the shallows at the least: less than a step, that nobody is stopped by one. */
export const RISE = 0.34;
/** How far a platform's foot stands out, a metre down. It is only seen: a platform is its top, met from above. */
export const SKIRT = 0.5;

const times = (a, b) => Math.imul(a, b) >>> 0;
/** 32 bits for three whole numbers. */
export function bits(x, y, z, salt = 0) {
  let h = (times(x, 0x8DA6B343) ^ times(y, 0xD8163841) ^ times(z, 0xCB1AB31F) ^ times(SEED + salt, 0x27D4EB2F)) >>> 0;
  h = times((h ^ (h >>> 15)) >>> 0, 0x2C1B3C6D);
  h = times((h ^ (h >>> 12)) >>> 0, 0x297A2D39);
  return (h ^ (h >>> 15)) >>> 0;
}
/** A number from 0 to 1 for three whole ones. */
export const roll = (x, y, z, salt = 0) => (bits(x, y, z, salt) >>> 8) / 16777216;
/** A die of its own for a place. */
export function dice(...of) { let s = bits(of[0] | 0, of[1] | 0, of[2] | 0, of[3] | 0); return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const { sin, floor, hypot, abs } = Math;
const swell = (x, z) => 9 * sin(x / 170 + 0.4) * sin(z / 190 + 1.1) + 5 * sin(x / 83 + z / 97);
/** How far round a region's middle the shallows are level, for what stands there, and from where on they are not (m). */
const LEVEL = 430, SWELLS = 620;
/** How high the shallows lie. The same in GLSL as `depths`. */
export function depth(x, z) {
  const a = floor(x / CELL + 0.5) * CELL, b = floor(z / CELL + 0.5) * CELL, d = hypot(x - a, z - b);
  return d >= SWELLS ? swell(x, z) : d <= LEVEL ? swell(a, b) : swell(a, b) + (swell(x, z) - swell(a, b)) * smooth(LEVEL, SWELLS, d);
}
export const DEPTHS = `float swell(vec2 p) { return 9.0 * sin(p.x / 170.0 + 0.4) * sin(p.y / 190.0 + 1.1) + 5.0 * sin(p.x / 83.0 + p.y / 97.0); }
float depths(vec2 p) { vec2 c = floor(p / ${CELL}.0 + 0.5) * ${CELL}.0; float d = distance(p, c); return d >= ${SWELLS}.0 ? swell(p) : mix(swell(c), swell(p), smoothstep(${LEVEL}.0, ${SWELLS}.0, d)); }`;

/** How many kinds of region there are. No two of one kind are neighbours, not even by a corner. */
export const KINDS = 11;
export const kindOf = (i, j) => (((i + 3 * j) % KINDS) + KINDS) % KINDS;
export const middle = (i, j) => [i * CELL, j * CELL];
/** The region of a place and the one it borders on, with how much of a place is the other's: 0, up to a half on the border. */
export function region(x, z) {
  // The borders wander.
  const u = x + 90 * sin(z / 210) + 50 * sin(z / 77 + x / 300), v = z + 90 * sin(x / 230 + 2) + 50 * sin(x / 81 - z / 310);
  const a = u / CELL + 0.5, b = v / CELL + 0.5, i = floor(a), j = floor(b), p = a - i - 0.5, q = b - j - 0.5, side = abs(p) > abs(q);
  const near = (0.5 - Math.max(abs(p), abs(q))) * CELL, i2 = side ? i + (p > 0 ? 1 : -1) : i, j2 = side ? j : j + (q > 0 ? 1 : -1);
  return { i, j, kind: kindOf(i, j), other: kindOf(i2, j2), share: 0.5 * (1 - smooth(0, 130, near)) };
}

/** What stands free of platforms: set by the regions, a radius round a landmark by its kind. */
export const CLEAR = new Array(KINDS).fill(60);
const chunks = new Map();
/**
 * The platforms of a chunk: each `{ x, y, z, r, turn, size, kind, seed }`, `y` the
 * height of its top, `size` 2 a plate, 1 a stone, 0 a step. The three sizes lie
 * in one another like the hexagons of a Gosper curve: a plate for a chunk, stones
 * fifteen metres apart about it, steps between them a slow hop apart, in some
 * places close together and in others for the sure of foot.
 */
export function platforms(cx, cz) {
  const key = `${cx} ${cz}`;
  let held = chunks.get(key);
  if (held) return held;
  if (chunks.size > 6000) chunks.clear();
  chunks.set(key, held = []);
  const r = dice(cx, cz, 0, 3), ox = cx * CHUNK, oz = cz * CHUNK;
  const free = (x, z) => { const g = region(x, z), [a, b] = middle(g.i, g.j); return hypot(x - a, z - b) > CLEAR[g.kind]; };
  const put = (x, z, rad, size, up) => {
    if (!free(x, z)) return;
    const g = region(x, z), y = depth(x, z) + RISE + up;
    held.push({ x, y, z, r: rad, turn: size === 2 ? r() * 6.283 : 0.5236, size, kind: r() < g.share ? g.other : g.kind, seed: r() });
  };
  const px = ox + 18 + 24 * r(), pz = oz + 18 + 24 * r(), pr = 8 + 5 * r(), plate = r() < 0.8;
  if (plate) put(px, pz, pr, 2, 0.1);
  const near = (x, z, gap) => plate && hypot(x - px, z - pz) < pr + gap;
  // Stones on a hexagonal lattice that goes on from chunk to chunk.
  const S = 15, T = S * 0.8660254, stones = [];
  for (let j = Math.ceil(oz / T); j * T < oz + CHUNK; j++) for (let i = Math.ceil(ox / S - (j & 1) / 2); (i + (j & 1) / 2) * S < ox + CHUNK; i++) {
    const x = (i + (j & 1) / 2) * S + (roll(i, j, 1) - 0.5) * 2.4, z = j * T + (roll(i, j, 2) - 0.5) * 2.4;
    if (near(x, z, 4.2) || roll(i, j, 3) < 0.12) continue;
    const rad = 3.3 + 1.3 * roll(i, j, 4);
    stones.push([x, z, rad]);
    put(x, z, rad, 1, 0.08 * roll(i, j, 5));
  }
  // Steps between them.
  const s = 6.1, t = s * 0.8660254;
  for (let j = Math.ceil(oz / t); j * t < oz + CHUNK; j++) for (let i = Math.ceil(ox / s - (j & 1) / 2); (i + (j & 1) / 2) * s < ox + CHUNK; i++) {
    const x = (i + (j & 1) / 2) * s, z = j * t, ease = 1 - 0.34 * smooth(0.25, 0.8, sin(x / 97 + 1.3 * sin(z / 131)) * sin(z / 109 + 0.7)), rad = (2.6 + 0.5 * roll(i, j, 6)) * ease;
    // Here and there nothing: channels that a fast one flies over.
    if (Math.abs(sin(x / 31 + 2 * sin(z / 47))) < 0.05 || near(x, z, rad * 0.9 + 0.3)) continue;
    if (stones.some(([a, b, c]) => hypot(x - a, z - b) < c + rad * 0.9 + 0.3)) continue;
    put(x, z, rad, 0, 0.08 * roll(i, j, 7));
  }
  return held;
}
