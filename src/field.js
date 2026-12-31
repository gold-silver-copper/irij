// The world, as one function of a place: how far the nearest surface is, and
// its paint. It is GLSL and nothing else, so the ground that is ridden and the
// horizon that is seen are made by the same lines.
//
// Metres, y up. Islands of fractal hang in the air, of seventeen kinds, in
// storeys that go on every way, up and down too, with a sea of cloud under
// every fourth. Those with flat
// faces stand on a corner, which puts every face of them at 54.7 degrees: a
// surf. A place is a cell, in whole numbers, and an offset from its corner, so
// far out is as fine as near.

/** The side of a cell (m). Whole chunks fit in it. */
export const PITCH = 1792;
/** From one storey to the next, and how far over a storey's foot its islands' middles are. */
export const STOREY = PITCH / 2, MIDDLE = 170;
/** A cloud's middle, and how far up the next one is. */
export const DECK = -20, DECKS = STOREY * 4;
const SEED = 29312, REACH = 610, STRAYS = 55, HALO = { wide: 170, high: 260 - MIDDLE, thick: 4 }, times = (a, b) => Math.imul(a, b) >>> 0;
/** 32 bits for three whole numbers, as the card has them. */
function bitsOf(x, y, z, salt) {
  let h = (times(x, 0x8DA6B343) ^ times(y, 0xD8163841) ^ times(z, 0xCB1AB31F) ^ times(SEED + salt, 0x27D4EB2F)) >>> 0;
  h = times((h ^ (h >>> 15)) >>> 0, 0x2C1B3C6D);
  h = times((h ^ (h >>> 12)) >>> 0, 0x297A2D39);
  return (h ^ (h >>> 15)) >>> 0;
}
/** A number from 0 to 1 for three whole ones. */
export const roll = (x, y, z, salt = 0) => (bitsOf(x, y, z, salt) >>> 8) / 16777216;
/** The island of one of the two lattices whose cell a place is in: its middle, how far it reaches, and what its numbers say; or nothing. */
export function isle(i, id) {
  const b = bitsOf(...id, i * 2), m = bitsOf(...id, 1 + i * 2);
  if (!(m & 3)) return null;
  const r = REACH * (0.62 + (0.38 * ((b >>> 8) & 255)) / 255);
  return { at: id.map((v, k) => (v + 0.5 + i / 2) * PITCH + (k === 1 ? MIDDLE - PITCH / 2 : 0) + (((m >>> [8, 16, 12][k]) & 255) / 127.5 - 1) * STRAYS), r, bits: b, ride: RIDES[((m >>> 2) % 22) % 17], turn: ((b >>> 24) / 255) * 2 * Math.PI };
}
export const cellOf = (i, p) => p.map((v, k) => Math.floor((v - (k === 1 ? MIDDLE - PITCH / 2 : 0)) / PITCH - i / 2));

// The great ride of an island, by its kind. A corkscrew goes round it from over
// its top to its foot, a tube does so within it, closer and more often; a pipe
// is the lower half of a ring that stands upright; a drop is one plunge over the
// whole of it and a leap. All in shares of how far the island reaches.
const SPIN = { a: 0.35, top: 0.98, foot: -0.80, over: 1.12 }, falls = SPIN.top - SPIN.foot;
const ROUND = { corkscrew: { wide: 0.86, rounds: 1.5, more: 0.75, clear: 43, up: 15 }, tube: { wide: 0.52, rounds: 2.75, more: 1, clear: 31, up: 13 } };
const PIPE = { clear: 44, up: 14 }, FALL = { from: -0.62, top: 0.95, low: -0.42, long: 1.25, end: 0.97, clear: 78, up: 34 }, steep = (FALL.top - FALL.low) / FALL.long ** 2;
/** A pipe's half width: just within the ring, whose two kinds are not alike. */
const pipes = (r, ride) => r * (ride === 'pipe' ? 0.345 : 0.56);
/** What each of the seventeen kinds has, in the order of the card's own list below. */
const RIDES = ['corkscrew', 'corkscrew', 'corkscrew', 'corkscrew', 'drop', 'drop', 'tube', 'tube', 'tube', 'tube', 'tube', 'tube', 'tube', 'pipe', 'great pipe', 'drop', 'corkscrew'];
/** A place on an island's ride at a share of it, which way is out to a side of it, and which way is up from it. */
export function rideAt({ at, r, bits, ride, turn }, t) {
  if (ROUND[ride]) {
    const { wide, rounds, more } = ROUND[ride], d = Math.sqrt(t * (1 + 2 * SPIN.a) + SPIN.a ** 2) - SPIN.a, y = SPIN.top - falls * d, far = wide * r * Math.sqrt(Math.max(0.2, 1 - (y / SPIN.over) ** 2));
    const a = 2 * Math.PI * (((bits >>> 16) & 255) / 255 + ((bits >>> 8) & 1 ? 1 : -1) * (rounds + (more * (bits & 255)) / 255) * t);
    return { at: [at[0] + far * Math.cos(a), at[1] + y * r, at[2] + far * Math.sin(a)], out: [Math.cos(a), 0, Math.sin(a)], up: [0, 1, 0] };
  }
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  if (ride === 'drop') {
    const h = FALL.from + (FALL.end - FALL.from) * t, low = FALL.from + FALL.long, y = FALL.low + steep * (h - low) ** 2, lean = 2 * steep * (h - low), l = Math.hypot(1, lean);
    return { at: [at[0] - n * h * r, at[1] + y * r, at[2] - c * h * r], out: [c, 0, -n], up: [(n * lean) / l, 1 / l, (c * lean) / l] };
  }
  const a = Math.PI * t, R = pipes(r, ride);
  return { at: [at[0] - c * Math.cos(a) * R, at[1] - Math.sin(a) * R, at[2] + n * Math.cos(a) * R], out: [n, 0, c], up: [c * Math.cos(a), Math.sin(a), -n * Math.cos(a)] };
}
/** Whether there is nothing but air within `r` metres of a place; `r` is less than the least room between two cells' islands. */
export function empty(x, y, z, r) {
  for (const i of [0, 1]) {
    const id = cellOf(i, [x, y, z]), it = isle(i, id), l = [x, y - MIDDLE + PITCH / 2, z].map((v, k) => v - (id[k] + 0.5 + i / 2) * PITCH);
    if (it && Math.hypot(x - it.at[0], y - it.at[1], z - it.at[2]) < it.r + r) return false;
    const [a, c] = [0, 2].map((k) => l[k] - (l[k] > 0 ? 0.5 : -0.5) * PITCH);
    if ((bitsOf(id[0] + (l[0] > 0), id[1], id[2] + (l[2] > 0), 7 + i) & 7) === 0 && Math.abs(Math.hypot(a, c) - HALO.wide) < r + 6 && Math.abs(l[1] - HALO.high) < r + 6) return false;
  }
  return true;
}
/** Where the sun stands. */
export const SUNWARD = [0.30, 0.17, -1];

export const FIELD = `
const uint SEED = ${SEED}u;
const float PITCH = ${PITCH}.0, TAU = 6.28318530718, INSIDE = 1e-5, REACH = ${REACH}.0;
const vec3 SUN = normalize(vec3(${SUNWARD.map((v) => v.toFixed(2)).join(', ')}));
struct Skin { float d, tone, glow; };

float max3(vec3 v) { return max(v.x, max(v.y, v.z)); }
float min3(vec3 v) { return min(v.x, min(v.y, v.z)); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
Skin nearer(Skin a, Skin b) { if (b.d < a.d) return b; return a; }
vec3 spin(vec4 q, vec3 v) { return v * (q.w * q.w - dot(q.xyz, q.xyz)) + q.xyz * (dot(v, q.xyz) * 2.0) + cross(q.xyz, v) * (q.w * 2.0); }
/** Into x >= y >= z >= 0. */
vec3 foldCube(vec3 p) {
  p = abs(p);
  if (p.x < p.y) p = p.yxz;
  if (p.y < p.z) p = p.xzy;
  if (p.x < p.y) p = p.yxz;
  return p;
}
uint bitsOf(ivec3 c, uint salt) {
  uvec3 u = uvec3(c) * uvec3(0x8DA6B343u, 0xD8163841u, 0xCB1AB31Fu);
  uint h = u.x ^ u.y ^ u.z ^ (salt * 0x27D4EB2Fu);
  h ^= h >> 15u; h *= 0x2C1B3C6Du; h ^= h >> 12u; h *= 0x297A2D39u;
  return h ^ (h >> 15u);
}
float roll(ivec3 c, uint salt) { return float(bitsOf(c, salt) >> 8u) / 16777216.0; }
vec4 turnOf(ivec3 c, uint salt) {
  vec3 axis = vec3(roll(c, salt), roll(c, salt ^ 0x51u), roll(c, salt ^ 0xA2u)) - 0.5;
  float half_ = roll(c, salt ^ 0xF3u) * TAU * 0.5;
  return vec4(normalize(axis + vec3(0.0, 1e-6, 0.0)) * sin(half_), cos(half_));
}

// Shapes and fractals: a distance never longer than the true one, and an orbit trap.
float torus(vec3 p, float big, float small) { return length(vec2(length(p.xz) - big, p.y)) - small; }
vec2 apollonian(vec3 z, float inversion, int folds) {
  float scale = 1.0, trap = 1e30;
  for (int i = 0; i < folds; i++) {
    z = fract(z * 0.5 + 0.5) * 2.0 - 1.0;
    float r2 = max(dot(z, z), 1e-6), k = inversion / r2;
    trap = min(trap, r2); z *= k; scale *= k;
  }
  return vec2(0.25 * abs(z.y) / scale, clamp(sqrt(trap), 0.0, 1.0));
}
vec2 gyroid(vec3 p, float period, float wall) {
  float k = TAU / period;
  vec3 s = sin(p * k), c = cos(p * k);
  float g = dot(s, c.yzx);
  return vec2((abs(g) - wall * k * 0.5) / (1.75 * k), clamp(g * 0.5 + 0.5, 0.0, 1.0));
}
vec2 diamond(vec3 p, float period, float wall) {
  float k = TAU / period;
  vec3 s = sin(p * k), c = cos(p * k);
  float g = s.x * s.y * s.z + s.x * c.y * c.z + c.x * s.y * c.z + c.x * c.y * s.z;
  return vec2((abs(g) - wall * k * 0.5) / (2.45 * k), clamp(g / 2.84 + 0.5, 0.0, 1.0));
}
vec2 mandelbox(vec3 p, float s, int folds) {
  vec3 z = p;
  float dr = 1.0, trap = 1e30;
  for (int i = 0; i < folds; i++) {
    z = clamp(z, -1.0, 1.0) * 2.0 - z;
    float r2 = dot(z, z), f = r2 < 0.25 ? 4.0 : r2 < 1.0 ? 1.0 / r2 : 1.0;
    trap = min(trap, r2);
    z = z * f * s + p; dr = dr * f * s + 1.0;
    if (dot(z, z) > 1e4) return vec2(length(z) / dr * 0.5, min(sqrt(trap) * 0.5, 1.0));
  }
  return vec2(-INSIDE, min(sqrt(trap) * 0.5, 1.0));
}
vec2 julia(vec3 p, float w, float tilt) {
  const vec4 C = vec4(-0.2, 0.75, 0.0, 0.1);
  vec4 z = vec4(p, w + tilt * p.y);
  float dz2 = 1.0, m2 = dot(z, z), trap = 1e30;
  for (int i = 0; i < 9; i++) {
    dz2 *= 4.0 * m2;
    z = vec4(z.x * z.x - dot(z.yzw, z.yzw), 2.0 * z.x * z.yzw) + C;
    m2 = dot(z, z); trap = min(trap, m2);
    if (m2 > 1024.0) break;
  }
  return vec2(m2 > 4.0 ? 0.25 * sqrt(m2) * log(m2) / sqrt(dz2) / (1.0 + tilt) : -INSIDE, min(sqrt(trap), 1.0));
}
vec3 bulbStep(vec3 z, float r, float power, vec3 p) {
  float a = acos(clamp(z.z / max(r, 1e-6), -1.0, 1.0)) * power, b = atan(z.y, z.x) * power;
  return vec3(sin(a) * cos(b), sin(b) * sin(a), cos(a)) * pow(r, power) + p;
}
vec2 mandelbulb(vec3 p) {
  vec3 z = p;
  float dr = 1.0, trap = 1e30;
  for (int i = 0; i < 8; i++) {
    float r = length(z);
    trap = min(trap, r);
    if (r > 2.0) return vec2(0.5 * log(r) * r / dr, min(trap, 1.0));
    dr = pow(r, 7.0) * 8.0 * dr + 1.0;
    z = bulbStep(z, r, 8.0, p);
  }
  return vec2(-INSIDE, min(trap, 1.0));
}
vec3 wrapped(vec3 p) { return abs(mod(p + 1.0, 2.0) - 1.0); }
vec2 vaults(vec3 p, int levels, float radius) {
  float d = -1e30, tone = 0.0, s = 1.0;
  for (int k = 0; k < levels; k++) {
    vec3 u = wrapped(p * s);
    float solid = (radius - min(length(u.yz), min(length(u.zx), length(u.xy)))) / s;
    if (solid > d) { d = solid; tone = float(k) / float(levels); }
    s *= 3.0;
  }
  return vec2(d, tone);
}
vec4 bubble(int i) {
  const float BIG = 0.4494903, GAP = 0.289898;
  if (i == 8) return vec4(0.0, 0.0, 0.0, 1.0 - 2.0 * BIG);
  int k = i & 3;
  vec3 way = vec3(k < 2 ? 1.0 : -1.0, (k & 1) == 0 ? 1.0 : -1.0, k == 0 || k == 3 ? 1.0 : -1.0) * 0.5773503;
  return i < 4 ? vec4(way * (1.0 - BIG), BIG) : vec4(-way * (1.0 - GAP), GAP);
}
vec3 foam(vec3 q) {
  const float FILM = 0.054, LEAST = 0.006;
  float size = 1.0, d = 1e30;
  vec2 near = vec2(0.0);
  for (int level = 0; level <= 4; level++) {
    float r = length(q), t = max(FILM * size, LEAST), shell = max(r - size, size - t - r);
    if (shell < d) { d = shell; near = vec2(float(level) / 4.0, clamp(q.y / max(r, 1e-6), -1.0, 1.0)); }
    if (level == 4 || r > size) break;
    bool inside = false;
    vec4 held = vec4(0.0);
    float others = 1e30;
    for (int i = 0; i < 9; i++) {
      vec4 b = bubble(i) * size;
      if (b.w < LEAST * 4.0) continue;
      float to = length(q - b.xyz) - b.w;
      if (to < 0.0 && !inside) { inside = true; held = b; } else others = min(others, max(to, 0.0));
    }
    d = min(d, others);
    if (!inside) break;
    q = (q - held.xyz).zyx * vec3(-1.0, 1.0, 1.0);
    size = held.w;
  }
  return vec3(d, near);
}
vec2 hybrid(vec3 p, float boxScale) {
  vec3 z = p;
  float dr = 1.0, box = 1e30, bulb = 1e30, r = 0.0;
  for (int k = 0; k < 10; k++) {
    r = length(z);
    if (r > 16.0) break;
    if ((k & 1) == 0) {
      z = clamp(z, -1.0, 1.0) * 2.0 - z;
      float r2 = dot(z, z), f = r2 < 0.25 ? 4.0 : r2 < 1.0 ? 1.0 / r2 : 1.0;
      box = min(box, r2);
      z = z * f * boxScale + p; dr = dr * f * boxScale + 1.0;
    } else {
      bulb = min(bulb, r * r);
      dr = pow(r, 4.0) * 5.0 * dr + 1.0;
      z = bulbStep(z, r, 5.0, p);
    }
  }
  float tone = box < bulb ? 0.45 * min(sqrt(box), 1.0) : 0.55 + 0.45 * min(sqrt(bulb), 1.0);
  return vec2(r > 16.0 ? 0.25 * log(r) * r / dr : -INSIDE, tone);
}

// A bent Mandelbrot plane: the period-three bulb, its flank, the neck and the great wall of the cardioid.
Skin wave(vec3 p, float swell, float tide) {
  float s = -p.z;
  float rise = smax(0.0, s - 2240.0, 540.0);
  float v = -0.813 + 0.000133 * s + 0.00076 * rise;
  float bend = smoothstep(1390.0, 2200.0, s);
  float scale = mix(2000.0, 0.495 * s, bend);
  float fall = smin(1.45 * max(0.0, s - 5.0), 300.0 + 0.18 * s, 100.0);
  float y = mix(1.0 - fall + 1.48 * rise, s * (0.189 + 0.50 * v), smoothstep(1670.0, 2590.0, s));
  float angle = (p.y / max(s, 1430.0) - 0.189) * 2.0;
  vec2 c = vec2(p.x / scale + mix(-0.122561, 0.04, bend), mix(v, angle, bend));
  float over = p.y - y;
  float bound = max(max(abs(over + 130.0) - 468.0, 0.9 * (abs(p.x + 1360.0) - 2840.0)), abs(s - 1970.0) - 2390.0);
  if (bound > 80.0) return Skin(0.28 * bound, 0.14, 0.0);

  // |lambda| of the main cardioid, and the period-two disc.
  vec2 w = vec2(1.0, 0.0) - 4.0 * c;
  float rho = length(w), mu = sqrt(max(0.0, 1.0 + rho - sqrt(max(0.0, 2.0 * (rho + w.x)))));
  float disc = 4.0 * length(c + vec2(1.0, 0.0)), level = min(mu, disc), coast = 0.0, band = 0.0;
  if (level < 1.0) {
    coast = (level - 1.0) * (mu < disc ? 550.0 * sqrt(rho) : 500.0);
    band = 0.5 + 0.34 * cos(23.0 * level) + 0.16 * cos(49.0 * level);
  } else {
    vec2 z = vec2(0.0), dz = z;
    for (int i = 0; i < 32; i++) {
      dz = 2.0 * vec2(z.x * dz.x - z.y * dz.y, z.x * dz.y + z.y * dz.x) + vec2(1.0, 0.0);
      z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
      float m = dot(z, z);
      if (m > 64.0) {
        coast = 0.20 * scale * sqrt(m) * log(m) / max(length(dz), 1.0);
        band = 0.5 + 0.5 * cos(1.4 * float(i) - log(log(m)) * 2.0);
        break;
      }
    }
  }
  float basin = max(0.0, -coast), carousel = basin * 0.047 + 1.7 * sin(c.y * 14.0 + tide);
  float terraces = 31.0 * sin(carousel) + 8.0 * sin(3.0 * carousel);
  float relief = min(320.0, basin * 0.55 + smoothstep(0.0, 32.0, basin) * terraces);
  float lip = smoothstep(-18.0, -1.0, coast - 4.0);
  float tone = mix(0.088 + 0.111 * band + 0.035 * cos(carousel) + 0.036 * smoothstep(-270.0, 0.0, coast), 0.235 + 0.08 * band, lip);
  float glow = 0.095 * lip, lift = relief;
  if (s < 2060.0) {
    // A hollow in the bulb: banks either side that narrow, then let go. A spine
    // rises between them, so that there is no floor, only faces, and the whole of it
    // winds, so that who goes straight on from the start comes down on a face.
    float estuary = smoothstep(80.0, 530.0, s), spine = smoothstep(60.0, 270.0, s);
    float radial = abs(p.x - 34.0 * smoothstep(50.0, 230.0, s) * cos(0.0075 * (s - 230.0)) * (1.0 - smoothstep(800.0, 1100.0, s)));
    float edge = 18.0 + spine * (30.0 + 16.0 * sin(s * 0.009 + tide)), crest = (radial > edge ? radial - edge : (edge - radial) * spine) * 1.48;
    float width = 202.0 - 0.00012 * (s - 475.0) * (s - 475.0) - 92.0 * estuary;
    float bank = max(0.0, smin(crest, width + swell * sin(0.003 * s), 32.0));
    float shelf = length((c - vec2(-0.122561, -0.744862)) * 2000.0) * 0.069 + tide;
    float cut = 1.0 - smoothstep(0.1, 1.2, abs(sin(shelf))), swash = estuary * (1.0 - smoothstep(980.0, 1290.0, s));
    float reefs = (14.0 * sin(shelf) + 8.0 * sin(shelf * 2.0)) * swash, channel = 1.0 - smoothstep(1250.0, 2060.0, s);
    lift = mix(relief, bank + reefs, channel);
    float rim = smoothstep(-22.0, -3.0, crest - width), seam = 1.0 - smoothstep(0.0, 7.0, abs(crest - 17.0));
    float tip = 1.0 - smoothstep(0.0, 4.0, abs(s - 5.0)), tint = 0.095 + 0.10 * smoothstep(8.0, 165.0, radial) + 0.06 * swash * cut;
    tone = mix(tone, min(0.315, tint + 0.115 * max(rim, max(tip, seam))), channel);
    glow = mix(glow, 0.17 * rim + 0.05 * seam, channel);
  }
  vec2 local = vec2(p.x + s, p.x - s) * 0.70710678;
  // The way east leaves over a plane of its own, with banks to ride on either side.
  float above = p.y - 1.0 + 1.1 * max(0.0, local.x - 12.0), level2 = above * 0.67;
  float gate = min((38.0 + 0.7 * max(above, 0.0) - abs(local.y)) * 0.68, local.x - 24.0), fork_ = min(gate, max(level2, local.x - 212.0));
  tone = mix(tone, 0.212, smoothstep(-6.0, 2.0, fork_));
  float shore = (coast - 3.0) * 0.5;
  // The air over the launch, cut out by name so that no step strides past its banks.
  float headroom = min(p.y - 1.0, min(18.0 - abs(p.x), 80.0 - s));
  float top = max((over - lift) * 0.34, headroom);
  float depth = (-over - 102.0 - relief * 0.56 + min(lift, 0.0)) * 0.31;
  // The neck, punched right through.
  float flume = 66.0 - length(vec2(p.x, (s - 1200.0) * 0.27));
  float island = max(max(shore, top), max(depth, max(flume, fork_)));
  float spur = max(max(level2, -p.y - 68.0), max((46.0 - p.x) * 0.9 + above * 0.5, abs(local.y) - 14.0));
  return Skin(min(island, spur), tone, glow);
}

// The four with flat faces, about 640 m from the middle to a corner. Their
// great holes are cut; the small ones would stop who rides there, and are paint.
Skin menger(vec3 q) {
  vec3 o = foldCube(q);
  float d = o.x - 370.0, h = 123.3333, tone = 0.86;
  for (int i = 0; i < 5; i++) {
    vec3 a = foldCube(mod(q + 3.0 * h, 6.0 * h) - 3.0 * h);
    float cut = h - a.y;
    if (i < 2) { if (cut > d) { d = cut; tone = 0.12 + 0.12 * float(i); } }
    else if (cut > 0.0 && d < h && tone > 0.8) tone = 0.24 + 0.11 * float(i);
    h /= 3.0;
  }
  return Skin(d, tone, 0.0);
}
Skin tetra(vec3 z) {
  float scale = 1.0 / 370.0, d = 0.0, tone = 0.92;
  z *= scale;
  for (int k = 0; k < 7; k++) {
    if (z.x + z.y < 0.0) z.xy = -z.yx;
    if (z.x + z.z < 0.0) z.xz = -z.zx;
    if (z.y + z.z < 0.0) z.yz = -z.zy;
    z = z * 2.0 - 1.0; scale *= 2.0;
    float e = (max(max(z.x + z.y - z.z, z.x - z.y + z.z), max(-z.x + z.y + z.z, -z.x - z.y - z.z)) - 1.0) * 0.57735 / scale;
    if (k < 2) d = e; else if (e > d + 0.6 && tone > 0.9) tone = 0.10 + 0.11 * float(k);
  }
  return Skin(d, tone, 0.0);
}
Skin cross_(vec3 p) {
  float d = max3(abs(p)) - 370.0, h = 370.0, tone = 0.90;
  for (int k = 0; k < 5; k++) {
    vec3 u = abs(mod(p + h, 2.0 * h) - h);
    float kept = min(max(u.y, u.z), min(max(u.z, u.x), max(u.x, u.y))) - h / 3.0;
    if (k < 2) { if (kept > d) { d = kept; tone = 0.62 - 0.2 * float(k); } }
    else if (kept > 0.0 && tone > 0.4) tone = min(tone, 0.10 + 0.10 * float(k));
    h /= 3.0;
  }
  return Skin(d, tone, 0.0);
}
Skin octaflake(vec3 q) {
  float size = 640.0, d = 0.0, tone = 0.90;
  for (int i = 0; i < 7; i++) {
    size *= 0.5; q = foldCube(q) - vec3(size, 0.0, 0.0);
    float e = (dot(abs(q), vec3(1.0)) - size) * 0.57735;
    if (i < 1) d = e; else if (e > d + 0.6 && tone > 0.89) tone = 0.08 + 0.11 * float(i);
  }
  return Skin(d, tone, 0.0);
}
/** With one corner of a cube straight up. */
vec3 cornered(vec3 p) { return p.x * vec3(0.70710678, -0.70710678, 0.0) + p.y * vec3(0.57735027) + p.z * vec3(0.40824829, 0.40824829, -0.81649658); }
Skin spires(vec3 q) {
  Skin s = Skin(1e30, 0.0, 0.0);
  float k = 250.0;
  q = vec3(q.x, q.y - 600.0, q.z) / k;
  for (int i = 0; i < 7; i++) {
    float e = k * 0.97 * (q.y > 0.0 ? length(q) : max(abs(q.x), abs(q.z)) - min(-q.y * 0.17, 0.4));
    if (e < s.d) s = Skin(e, float(i) / 7.0, 0.0);
    q.xz = abs(q.xz);
    if (q.x < q.z) q.xz = q.zx;
    q.x -= 0.62; q.y += 1.35;
    q.xz = vec2(q.x + q.z, q.z - q.x) * 0.70710678;
    q *= 2.0; k *= 0.5;
  }
  return s;
}
/** One island about its middle, some 640 m out at most. */
Skin island(int kind, vec3 q, float habit) {
  vec2 b;
  Skin s;
  // The first five, which are ridden best, come twice as often.
  if (kind == 0) return menger(cornered(q));
  if (kind == 1) return octaflake(q);
  if (kind == 2) return tetra(q);
  if (kind == 3) return cross_(cornered(q));
  if (kind == 4) { b = julia(q / 420.0, 0.08 + 0.2 * habit, 0.08); return Skin(b.x * 246.0 - 3.0, b.y, 0.0); }
  if (kind == 5) { b = mandelbulb(q.xzy / 520.0); return Skin(b.x * 367.0 - 3.0, b.y, 0.0); }
  if (kind == 6) { b = mandelbox(cornered(q) / 88.0, 2.85 + 0.39 * habit, 8); return Skin(b.x * 88.0 - 1.5, b.y, 0.0); }
  if (kind == 7) { b = apollonian(q / 560.0, 1.72 + habit * 0.25, 5); return Skin(b.x * 560.0 - 2.0, b.y, 0.0); }
  if (kind == 8) { b = hybrid(q / 1800.0, 2.0 + 0.28 * habit); return Skin(b.x * 1800.0 - 3.0, b.y, 0.0); }
  if (kind == 9) { b = gyroid(q, 420.0 + 240.0 * habit, 26.0); return Skin(b.x, b.y, 0.0); }
  if (kind == 10) { b = diamond(q, 300.0, 50.0); return Skin(max(diamond(q, 900.0, 140.0).x, -b.x), b.y, 0.0); }
  if (kind == 11) { vec3 f = foam(q / 620.0); return Skin(max(f.x * 620.0, vaults(q / 520.0, 2, 0.39).x * 520.0), 0.5 + 0.5 * f.z, 0.0); }
  if (kind == 12) { vec3 c = cornered(q); b = vaults(c / 370.0, 4, 0.46 + 0.09 * habit); return Skin(max(b.x * 370.0, max3(abs(c)) - 370.0), b.y, 0.0); }
  if (kind == 13) { b = apollonian(q / 260.0, 1.85, 4); return Skin(max(torus(q.xzy, 430.0, 200.0), b.x * 260.0 - 2.0), b.y, 0.0); }
  if (kind == 14) {
    float scale = 430.0;
    q = q.xzy;
    s = Skin(1e30, 0.5, 0.0);
    for (int i = 0; i < 4; i++) {
      s = nearer(s, Skin(torus(q, scale, scale * (0.11 + 0.05 * habit)), 0.25 * float(i), 0.0));
      float sector = TAU / 8.0, a = atan(q.z, q.x), to = abs(a - round(a / sector) * sector), r = length(q.xz);
      q = vec3(r * sin(to), r * cos(to) - scale, q.y);
      scale *= 0.37;
    }
    return s;
  }
  if (kind == 15) { s = wave(q * 3.3 + vec3(-1100.0, 90.0, -2460.0), 38.0 * habit, TAU * habit); s.d /= 3.3; s.tone = s.tone * 3.0; return s; }
  return spires(q);
}

/** How far inside the way of an island's ride a place is: p about its middle, q that turned as the island is; rideAt draws the same lines. */
float ride(int kind, vec3 p, vec3 q, float r, uint bits) {
  if (kind == 13 || kind == 14) {
    float R = r * (kind == 13 ? ${pipes(1, 'pipe')} : ${pipes(1, 'great pipe')}), off = length(vec2(length(q.xy) - R + ${PIPE.up}.0, q.z));
    return (${PIPE.clear}.0 - (q.y > 0.0 ? length(vec3(abs(q.x) - R + ${PIPE.up}.0, q.y, q.z)) : off)) * 0.9;
  }
  if (kind == 4 || kind == 5 || kind == 15) {
    float h = -q.z / r - (${(FALL.from + FALL.long).toFixed(3)}), lean = ${(2 * steep).toFixed(4)} * h, over = q.y / r - (${FALL.low.toFixed(3)}) - ${steep.toFixed(4)} * h * h, l = sqrt(1.0 + lean * lean);
    float past = max(max(${(-FALL.long).toFixed(3)} - h, h - ${(FALL.end - FALL.from - FALL.long).toFixed(3)}), 0.0) * r;
    return (${FALL.clear}.0 - length(vec3(q.x, over * r / l - ${FALL.up}.0, past))) * 0.45;
  }
  bool tube = kind >= 6 && kind <= 12;
  p.y -= tube ? ${ROUND.tube.up}.0 : ${ROUND.corkscrew.up}.0;
  float y = p.y / r, down = (${SPIN.top.toFixed(2)} - y) / ${falls.toFixed(2)}, d = clamp(down, 0.0, 1.0);
  float wide = (tube ? ${ROUND.tube.wide} : ${ROUND.corkscrew.wide}) * r * sqrt(max(0.2, 1.0 - y * y / ${(SPIN.over ** 2).toFixed(4)}));
  float round_ = ((tube ? ${ROUND.tube.rounds} : ${ROUND.corkscrew.rounds.toFixed(2)}) + (tube ? ${ROUND.tube.more.toFixed(2)} : ${ROUND.corkscrew.more}) * float(bits & 255u) / 255.0) * TAU, way = ((bits >> 8u) & 1u) == 1u ? 1.0 : -1.0;
  float off = atan(p.z, p.x) - float((bits >> 16u) & 255u) / 255.0 * TAU - way * round_ * d * (d + ${(2 * SPIN.a).toFixed(2)}) / ${(1 + 2 * SPIN.a).toFixed(2)};
  off -= TAU * floor(off / TAU + 0.5);
  float fall = ${(falls * (1 + 2 * SPIN.a)).toFixed(4)} * r / (round_ * (2.0 * d + ${(2 * SPIN.a).toFixed(2)})), lean = fall / wide;
  return ((tube ? ${ROUND.tube.clear}.0 : ${ROUND.corkscrew.clear}.0) - length(vec3(length(p.xz) - wide, off * fall / sqrt(1.0 + lean * lean), max(abs(down - 0.5) - 0.5, 0.0) * ${falls.toFixed(2)} * r))) * 0.62;
}
/** The world at 'at' metres from the corner of cell 'home'. */
Skin world(ivec3 home, vec3 at) {
  // Two lattices of cubes, each island of one in the middle of eight of the other's: the storeys go
  // on up and down, every other one half a cell aside. No two islands' spheres touch.
  Skin best = Skin(1e30, 0.0, 0.0);
  float bound = 1e30, next = 1e30;
  vec3 p = vec3(0.0);
  uint bits = 0u, more = 0u;
  for (int i = 0; i < 2; i++) {
    vec3 q = at - vec3(0.0, ${MIDDLE}.0 - PITCH * 0.5, 0.0) - float(i) * PITCH * 0.5, cell = floor(q / PITCH), l = q - (cell + 0.5) * PITCH, a = abs(l);
    ivec3 id = home + ivec3(cell);
    uint b = bitsOf(id, SEED + uint(i) * 2u), m = bitsOf(id, SEED + 1u + uint(i) * 2u);
    vec3 o = l - (vec3((uvec3(m) >> uvec3(8u, 16u, 12u)) & 255u) / 127.5 - 1.0) * ${STRAYS}.0;
    float size = 0.62 + 0.38 * float((b >> 8u) & 255u) / 255.0, to = length(o) - REACH * size;
    // One cell in four is left to the sky.
    if ((m & 3u) == 0u) to = 1e30;
    // No island of this lattice but the cell's own comes nearer than this.
    next = min(next, PITCH * 0.5 - max3(a) + 190.0);
    if (to < bound) { next = min(next, bound); bound = to; p = o; bits = b; more = m; } else next = min(next, to);
    // Some crossings have a halo over them.
    vec2 c = l.xz - mix(vec2(-0.5), vec2(0.5), greaterThan(l.xz, vec2(0.0))) * PITCH;
    ivec3 corner = ivec3(id.x + (l.x > 0.0 ? 1 : 0), id.y, id.z + (l.z > 0.0 ? 1 : 0));
    if ((bitsOf(corner, SEED + 7u + uint(i)) & 7u) == 0u) {
      float halo = (max(abs(length(c) - ${HALO.wide}.0), abs(l.y - ${HALO.high}.0)) - ${HALO.thick}.0) * 0.9;
      if (halo < best.d) best = Skin(halo, 0.9, 1.0);
    }
  }
  if (next < best.d) best = Skin(next, 0.0, 0.0);
  if (bound < best.d) {
    if (bound > 60.0) return Skin(bound, 0.0, 0.0);
    float habit = float(bits & 255u) / 255.0, size = 0.62 + 0.38 * float((bits >> 8u) & 255u) / 255.0, turn = float(bits >> 24u) / 255.0 * TAU;
    vec3 whole = p;
    p.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xz;
    int kind = int(((more >> 2u) % 22u) % 17u);
    float cut = ride(kind, whole, p, REACH * size, bits);
    Skin rock = island(kind, p / size, habit);
    rock.d = max(rock.d * size * 0.94, bound);
    // Its paint: one of six, and a slow change over the whole of it.
    rock.tone = float((more >> 24u) % 6u) + clamp(0.10 + 0.62 * clamp(rock.tone, 0.0, 1.0) + 0.20 * clamp(0.5 + p.y / (REACH * size * 2.0), 0.0, 1.0), 0.0, 0.96);
    // Cut out where the ride goes, and lit there, that it is seen from afar.
    if (cut > rock.d) { rock.d = cut; rock.glow = 0.16; }
    if (rock.d < best.d) best = rock;
  }
  return best;
}

// The paint: six stones, five shades of each from the deep to the bright.
const vec3 DYES[30] = vec3[30](
  vec3(0.36, 0.22, 0.20), vec3(0.62, 0.40, 0.28), vec3(0.84, 0.64, 0.42), vec3(0.95, 0.83, 0.62), vec3(1.00, 0.95, 0.84),
  vec3(0.26, 0.10, 0.24), vec3(0.55, 0.18, 0.30), vec3(0.85, 0.36, 0.32), vec3(0.97, 0.62, 0.46), vec3(1.00, 0.86, 0.72),
  vec3(0.05, 0.22, 0.26), vec3(0.08, 0.42, 0.42), vec3(0.24, 0.66, 0.56), vec3(0.58, 0.86, 0.70), vec3(0.90, 0.98, 0.86),
  vec3(0.09, 0.12, 0.34), vec3(0.16, 0.28, 0.60), vec3(0.32, 0.54, 0.84), vec3(0.62, 0.82, 0.96), vec3(0.93, 0.98, 1.00),
  vec3(0.30, 0.16, 0.38), vec3(0.54, 0.30, 0.58), vec3(0.80, 0.52, 0.74), vec3(0.95, 0.76, 0.84), vec3(1.00, 0.94, 0.94),
  vec3(0.12, 0.11, 0.15), vec3(0.28, 0.24, 0.28), vec3(0.58, 0.40, 0.30), vec3(0.94, 0.62, 0.28), vec3(1.00, 0.88, 0.58));
/** Linear, and darker where it is shut in. */
vec3 paint(float tone, float open) {
  int k = clamp(int(tone), 0, 5) * 5;
  float t = fract(tone) * 4.0;
  int i = min(int(t), 3);
  return pow(mix(DYES[k + i], DYES[k + i + 1], t - float(i)), vec3(2.2)) * (0.30 + 0.70 * open);
}
/** How open a surface is, 0.25 to 1, from the field at it and at 0.6 and 1.2 cells out. */
float openness(float here, vec2 taps, float cell) {
  float near = cell * 0.6;
  return clamp(1.0 - 0.55 * (max(near + here - taps.x, 0.0) / near + 0.6 * max(2.0 * near + here - taps.y, 0.0) / (2.0 * near)), 0.25, 1.0);
}
const vec3 TETRA[4] = vec3[4](vec3(1.0, -1.0, -1.0), vec3(-1.0, -1.0, 1.0), vec3(-1.0, 1.0, -1.0), vec3(1.0));
`;
