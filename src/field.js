// The world as numbers: the way that is ridden, and the stone that stands
// round it, a distance to the nearest of it at any place. Twice, once for the
// graphics card and once for the body and the hook, from the same constants.
//
// Metres, y up. The way goes on along -z for ever; `s` is how far along it.

/** A stage of the way: a feather and the leap after it (m). */
export const PERIOD = 520;
/** Between two cathedrals, how far one stands off the middle of its cell, and the least room to the next cell's. */
const CELL = 900, STRAY = 70, ROOM = 100;
/** The halos over every third leap, and the great cathedrals on the way: where the first stands and how far on the next. */
const HALO = 104, HALOS = PERIOD * 3, GREAT = 2380, GREATS = PERIOD * 7;
/** Whether a stage goes through one of those. */
export const nave = (k) => k % 7 === 4;
const SEED = 43;

const { sin, cos, min, max, abs, floor, hypot } = Math;
const clamp = (x, lo = 0, hi = 1) => min(hi, max(lo, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const times = (a, b) => Math.imul(a, b) >>> 0;

/** A number from 0 to 1 for three whole ones, the same on the card. */
export function roll(x, y, z) {
  let h = (times(x, 0x8DA6B343) ^ times(y, 0xD8163841) ^ times(z, 0xCB1AB31F) ^ times(SEED, 0x27D4EB2F)) >>> 0;
  h = times((h ^ (h >>> 15)) >>> 0, 0x2C1B3C6D);
  h = times((h ^ (h >>> 12)) >>> 0, 0x297A2D39);
  return ((h ^ (h >>> 15)) >>> 8) / 16777216;
}
/** Where the way is, across and up. */
export const wayX = (s) => 190 * sin(s / 930) + 60 * sin(s / 410);
export const wayY = (s) => -0.018 * s - 78 * smooth(0, 330, s) + 14 * sin(s / 700);

/** Spires round a spire, each with its own round it, from the tip of the greatest: its size, how far off and how far down the next stand. */
function spires(x, y, z, k, turn, out, fall) {
  const c = cos(turn), n = sin(turn);
  let a = (x * c - z * n) / k, b = y / k, e = (x * n + z * c) / k, near = 1e9;
  for (let i = 0; i < 7; i++) {
    near = min(near, k * (b > 0 ? hypot(a, b, e) : max(abs(a), abs(e)) - min(-b * 0.17, 0.4)) * 0.97);
    a = abs(a); e = abs(e);
    if (a < e) [a, e] = [e, a];
    a -= out; b += fall;
    [a, e] = [(a + e) * 1.41421356, (e - a) * 1.41421356];
    b *= 2; k *= 0.5;
  }
  return near;
}
/** The nearest stone to a place. */
export function stone(x, y, z) {
  const s = -z, X = floor(x / CELL), Z = floor(z / CELL), across = x - wayX(s), over = y - wayY(s) - 12;
  let u = x - (X + 0.5) * CELL, v = z - (Z + 0.5) * CELL, d = CELL / 2 - max(abs(u), abs(v)) + ROOM;
  if (roll(X, Z, 1) > 0.2) {
    u -= (roll(X, Z, 4) - 0.5) * 2 * STRAY; v -= (roll(X, Z, 5) - 0.5) * 2 * STRAY;
    d = min(d, spires(u, y - wayY(-(Z + 0.5) * CELL) - 90 - 720 * roll(X, Z, 3) ** 2, v, 95 + 95 * roll(X, Z, 2), roll(X, Z, 6) * 6.2831853, 0.44 + 0.26 * roll(X, Z, 7), 1 + 0.7 * roll(X, Z, 8)));
  }
  const g = GREAT + max(0, floor((s - GREAT) / GREATS + 0.5)) * GREATS;
  d = min(d, spires(x - wayX(g), y - wayY(g) - 640, z + g, 250, 0.785398, 0.62, 1.35), GREATS - 400 - max(0, s < g ? 0 : s - g, s < GREAT ? 0 : g - s));
  const rib = s / 20 - floor(s / 20);
  d = max(d, (98 - 1.5 * smooth(0.80, 0.90, rib) - hypot(abs(across) + 34, over)) * 0.7);
  const to = abs(((s + 35 + HALOS / 2) % HALOS + HALOS) % HALOS - HALOS / 2);
  return min(d, (max(abs(hypot(across, over) - HALO) * 0.9, to) - 3.2) * 0.9);
}

export const FIELD = `
const float CELL = ${CELL}.0, HALOS = ${HALOS}.0, GREAT = ${GREAT}.0, GREATS = ${GREATS}.0;
float roll(ivec3 c) {
  uvec3 u = uvec3(c) * uvec3(0x8DA6B343u, 0xD8163841u, 0xCB1AB31Fu);
  uint h = u.x ^ u.y ^ u.z ^ (${SEED}u * 0x27D4EB2Fu);
  h ^= h >> 15u; h *= 0x2C1B3C6Du; h ^= h >> 12u; h *= 0x297A2D39u;
  return float((h ^ (h >> 15u)) >> 8u) / 16777216.0;
}
float wayX(float s) { return 190.0 * sin(s / 930.0) + 60.0 * sin(s / 410.0); }
float wayY(float s) { return -0.018 * s - 78.0 * smoothstep(0.0, 330.0, s) + 14.0 * sin(s / 700.0); }
/** The nearer of d and the spires, and which of the seven sizes it is. */
vec2 spires(vec2 d, vec3 q, float k, float turn, float out_, float fall) {
  q = vec3(q.x * cos(turn) - q.z * sin(turn), q.y, q.x * sin(turn) + q.z * cos(turn)) / k;
  for (int i = 0; i < 7; i++) {
    float e = k * 0.97 * (q.y > 0.0 ? length(q) : max(abs(q.x), abs(q.z)) - min(-q.y * 0.17, 0.4));
    if (e < d.x) d = vec2(e, float(i));
    q.xz = abs(q.xz);
    if (q.x < q.z) q.xz = q.zx;
    q.x -= out_; q.y += fall;
    q.xz = vec2(q.x + q.z, q.z - q.x) * 0.70710678;
    q *= 2.0; k *= 0.5;
  }
  return d;
}
/** How far, and what: 0 to 6 a cathedral's part, the greatest first, 7 where the way was cut through it, 8 a halo. */
vec2 stone(vec3 p) {
  float s = -p.z;
  ivec2 id = ivec2(floor(p.xz / CELL));
  vec2 l = p.xz - (vec2(id) + 0.5) * CELL, off = vec2(p.x - wayX(s), p.y - wayY(s) - 12.0);
  vec2 d = vec2(CELL * 0.5 - max(abs(l.x), abs(l.y)) + ${ROOM}.0, 0.0);
  if (roll(ivec3(id, 1)) > 0.2) {
    float high = 90.0 + 720.0 * pow(roll(ivec3(id, 3)), 2.0);
    l -= (vec2(roll(ivec3(id, 4)), roll(ivec3(id, 5))) - 0.5) * ${2 * STRAY}.0;
    d = spires(d, vec3(l.x, p.y - wayY(-(float(id.y) + 0.5) * CELL) - high, l.y), 95.0 + 95.0 * roll(ivec3(id, 2)), roll(ivec3(id, 6)) * 6.2831853, 0.44 + 0.26 * roll(ivec3(id, 7)), 1.0 + 0.7 * roll(ivec3(id, 8)));
  }
  // The great ones stand on the way itself, and it goes through.
  float g = GREAT + max(0.0, floor((s - GREAT) / GREATS + 0.5)) * GREATS;
  d = spires(d, vec3(p.x - wayX(g), p.y - wayY(g) - 640.0, p.z + g), 250.0, 0.785398, 0.62, 1.35);
  d.x = min(d.x, GREATS - 400.0 - (s < GREAT ? 0.0 : abs(s - g)));
  // A nave: two arcs that meet over the way and under it, and a rib every twenty metres.
  float cut = (98.0 - 1.5 * smoothstep(0.80, 0.90, fract(s / 20.0)) - length(vec2(abs(off.x) + 34.0, off.y))) * 0.7;
  if (cut > d.x) d = vec2(cut, 7.0);
  float to = abs(mod(s + 35.0 + HALOS * 0.5, HALOS) - HALOS * 0.5), halo = (max(abs(length(off) - ${HALO}.0) * 0.9, to) - 3.2) * 0.9;
  if (halo < d.x) d = vec2(halo, 8.0);
  return d;
}
`;
