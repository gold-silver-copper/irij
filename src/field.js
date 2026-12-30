// The world, as one function of a place: how far the nearest surface is, and
// its paint. It is GLSL and nothing else, so the ground that is ridden and the
// horizon that is seen are made by the same lines.
//
// Metres. A place is a cell of the orbits' lattice, in whole numbers, and an
// offset from its corner, so far out is as fine as near.

/** The distance between two bodies of the lattice (m). Whole chunks fit in it. */
export const PITCH = 3584;

export const FIELD = `
const float PITCH = ${PITCH}.0, TAU = 6.28318530718, INSIDE = 1e-5;
// This visit: the opening's own numbers, and the seed of all that lies past it.
const float TILT = 0.27, FLARE = 90.0, SWELL = 22.0, REACH = 3390.0, DROP = 1400.0, PHASE = 0.6;
const uint SEED = 43u, ORBIT = SEED % 3u;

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
/** With the last fold's outer cube, which gives an edge to ride. */
vec3 sierpinski(vec3 z, int folds) {
  float scale = 1.0, trap = 0.0, nearest = 1e30;
  for (int k = 0; k < folds; k++) {
    if (z.x + z.y < 0.0) z.xy = -z.yx;
    if (z.x + z.z < 0.0) z.xz = -z.zx;
    if (z.y + z.z < 0.0) z.yz = -z.zy;
    z = z * 2.0 - 1.0; scale *= 2.0;
    float r2 = dot(z, z);
    if (r2 < nearest) { nearest = r2; trap = float(k) / float(folds); }
  }
  float d = max(max(z.x + z.y - z.z, z.x - z.y + z.z), max(-z.x + z.y + z.z, -z.x - z.y - z.z));
  return vec3((d - 1.0) * 0.57735 / scale, trap, max3(abs(z)) / scale);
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
vec2 vicsek(vec3 p) {
  float d = -1e30, tone = 0.0, s = 1.0;
  for (int k = 0; k < 4; k++) {
    vec3 u = wrapped(p * s);
    float kept = (min(max(u.y, u.z), min(max(u.z, u.x), max(u.x, u.y))) - 1.0 / 3.0) / s;
    if (kept > d) { d = kept; tone = float(k) / 4.0; }
    s *= 3.0;
  }
  return vec2(d, tone);
}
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

// The opening. A single bent Mandelbrot plane: high on the period-three bulb,
// down its flank, through the neck, and up the great wall of the cardioid. One
// unit of Re(c) is 2 km, and the whole of it runs for four.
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

// Seven halvings of a tetrahedron 7.24 km along an edge, met end on.
Skin ember(vec3 p) {
  vec3 q = vec3((p.z + p.x) * 0.70710678, p.y, (p.z - p.x) * 0.70710678), leaf = sierpinski(q / 2560.0, 7);
  float face = leaf.x * 2560.0 - 6.0, top = leaf.z * 2560.0 - 24.5;
  float joint = abs(fract(p.z * (0.70710678 / 80.0) + 0.5) - 0.5);
  float seam = smoothstep(-6.0, 0.0, top - face), trim = smoothstep(0.10, 0.46, joint);
  float tone = 0.385 + 0.14 * leaf.y + 0.07 * smoothstep(-2560.0, 2560.0, p.y);
  float ridge = 0.409 + 0.129 * trim + 0.103 * smoothstep(2.5, 5.3, abs(p.x));
  return Skin(max(face, top), mix(tone, ridge, seam), 0.074 * seam * trim);
}
Skin menger(vec3 p, float tilt) {
  vec3 q = vec3(p.x * cos(tilt) - p.y * sin(tilt), p.x * sin(tilt) + p.y * cos(tilt), p.z), o = foldCube(q);
  float d = max(o.x - 1296.0, (o.x + o.y - 2480.0) * 0.7071), h = 432.0, tone = 0.90, edge = 0.0;
  for (int i = 0; i < 4; i++) {
    vec3 a = foldCube(mod(q + 3.0 * h, 6.0 * h) - 3.0 * h);
    float bevel = (2.19 * h - 1.4 * a.y - a.z) * 0.581, cut = min(h - a.y, bevel);
    if (cut > d) { tone = 0.71 + 0.036 * float(i); edge = smoothstep(-8.0, 0.0, h - a.y - bevel); d = cut; }
    h /= 3.0;
  }
  return Skin(d, mix(tone, 1.0, edge), 0.22 * edge);
}
/** The ribbon to the east: a run that curls up at both sides into lips. */
Skin ribbon(float across, float vertical, float width, float ends) {
  float u = abs(across), lift = smax(0.0, 1.32 * (u - width * 0.50), 12.0), edge = (u - width) * 0.96;
  float slab = (abs(vertical + 13.0 - lift) - 13.0) * 0.48, rim = smoothstep(-9.0, -1.0, edge);
  float line = 1.0 - smoothstep(0.0, 4.0, abs(u - width * 0.42));
  return Skin(max(max(slab, edge), ends), 0.77 + 0.12 * smoothstep(0.0, width, u) + 0.10 * max(line, rim), 0.28 * rim + 0.1 * line);
}
/**
 * The chute under the neck: a gutter that takes the fall at its own slope and
 * turns it along the spine below, then leaps along it, a kicker and a landing
 * to each gap, from side to side, and off the end toward the next world.
 */
Skin chute(vec3 p) {
  float run = -p.z - 1270.0, u = clamp(run, 0.0, 507.0), leap = clamp(floor((run - 2150.0) / 1100.0), 0.0, 4.0), from = run - 2700.0 - 1100.0 * leap, off = abs(from);
  // A landing stands well under its kicker, so that the slow come down on it too.
  float lip = clamp(1.0 - (off - 55.0) / 220.0, 0.0, 1.0), high = (from < 0.0 ? 45.0 : 5.0) * lip * lip;
  float way = (mod(leap, 2.0) < 1.0 ? 60.0 : -60.0) * smoothstep(4500.0, 5200.0, run) * cos(3.14159 * clamp((off - 250.0) / 600.0, 0.0, 1.0));
  float across = abs(p.x - way), width = 45.0 + 50.0 * smoothstep(0.0, 260.0, run) - 60.0 * smoothstep(1300.0, 2000.0, run) + 30.0 * smoothstep(4300.0, 4900.0, run);
  float over = p.y + 800.0 + 1.05 * u - 0.000942 * u * u + 0.095 * max(run - 507.0, 0.0) - high - 1.5 * across;
  float edge = (across - width) * 0.96, ends = max(55.0 - off, max(-run, run - 7045.0));
  float rim = smoothstep(-9.0, -1.0, max(edge, ends)), rib = 1.0 - smoothstep(0.0, 3.0, abs(fract(run / 80.0) - 0.5) * 80.0);
  return Skin(max(smax((abs(over + 20.0) - 20.0) * 0.47, edge, 14.0), ends), 0.42 + 0.12 * smoothstep(0.0, width, across) + 0.1 * max(rim, rib), 0.28 * rim + 0.1 * rib);
}
/** What the ribbon lands on, a way bored through it. */
Skin satellite(vec3 p, Skin best) {
  if (ORBIT == 1u) {
    vec3 cube = p + vec3(-864.0 * sin(TILT), -864.0 * cos(TILT), 1296.0);
    if (abs(cube.z) - 1296.0 >= best.d) return best;
    return nearer(best, menger(cube, TILT));
  }
  vec3 q = p + vec3(0.0, ORBIT == 0u ? -490.0 : -780.0, 1340.0);
  float radius = length(q), envelope = radius - 1810.0;
  if (envelope >= best.d) return best;
  if (envelope > 220.0) return Skin(envelope, 0.87, 0.0);
  vec2 b = ORBIT == 0u ? julia(q.yzx / 1296.0, 0.09 + TILT * 0.33, 0.08) * vec2(740.0, 1.0) - vec2(9.0, 0.0) : mandelbulb(q / 1500.0) * vec2(1110.0, 1.0) - vec2(7.0, 0.0);
  float angle = p.z * 0.013 + TILT * TAU, lip = 151.0 + 16.0 * sin(angle) + 9.0 * sin(angle * 3.0);
  vec2 axis = p.xy - vec2(0.0, 28.0);
  float shell = length(axis), channel = (lip - shell) * 0.84;
  if (ORBIT == 0u) channel = (lip - shell + 0.15 * min(shell, 145.0) * cos(3.0 * atan(axis.y, shell == 0.0 ? 1.0 : axis.x) + p.z * 0.003)) * 0.68;
  float rim = smoothstep(-14.0, 0.0, channel - b.x), tide = 0.5 + 0.5 * cos(angle * 2.0);
  float tone = 0.70 + 0.17 * b.y + 0.09 * smoothstep(885.0, 1630.0, radius);
  float edge = 0.725 + 0.075 * tide + 0.13 * (1.0 - smoothstep(0.0, 0.23, abs(sin(angle))));
  return nearer(best, Skin(max(max(b.x, envelope), channel), mix(tone, edge, rim), 0.13 * (1.0 - b.y) + 0.056 * rim));
}
Skin opening(vec3 p) {
  float hull = max3(abs(p - vec3(1400.0, -2200.0, -3900.0)) - vec3(6000.0, 5700.0, 4800.0));
  if (hull > 256.0) return Skin(hull, 0.5, 0.0);
  float s = -p.z;
  Skin scene = wave(p, SWELL, PHASE);
  float east = 0.70710678 * (s + p.x), side = 0.70710678 * (p.x - s), path = max(0.0, east - 12.0);
  float plunge = smin(path * 1.1, 238.0 + min(path / REACH, 1.0) * 582.0, 104.0);
  float roll_ = smoothstep(360.0, 720.0, path) * smoothstep(0.0, 680.0, REACH - path);
  float height = 1.0 - plunge - SWELL * sin(path * 0.005) * roll_, span = 40.0 + FLARE * smoothstep(160.0, 900.0, east);
  scene = nearer(scene, ribbon(side, p.y - height, span, max(105.0 - east, east - REACH - (ORBIT == 1u ? 315.0 : 685.0))));
  scene = nearer(scene, chute(p));
  // The tetrahedron under the neck, folded up about its long edge like a book.
  float root = smoothstep(1850.0, 2660.0, s), curl = root * (1.0 - smoothstep(4460.0, 5700.0, s));
  float across = smin(166.0, max(0.0, abs(p.x) - 18.0), 38.0), swell = 0.009 * s + PHASE;
  float spine = -0.055 * max(0.0, s - 1830.0) + root * (21.0 * sin(swell) + 4.0 * cos(3.0 * swell));
  vec3 tetra = p - vec3(0.0, -2560.0 - DROP + 2.74 * across * curl + spine, -4600.0);
  if ((abs(tetra.y) - 2565.0) * 0.29 < scene.d) {
    Skin below = ember(tetra);
    below.d *= 0.29;
    scene = nearer(scene, below);
  }
  return satellite(vec3(side, p.y + 820.0, REACH - east), scene);
}

// Everywhere else: one body to a cell, sixteen kinds, turned and sized by its hash.
Skin octaflake(vec3 q) {
  float size = 2048.0;
  for (int i = 0; i < 6; i++) { size *= 0.5; q = foldCube(q) - vec3(size, 0.0, 0.0); }
  return Skin((dot(abs(q), vec3(1.0)) - size) * 0.57735 - 12.0, 0.25 + 0.65 * abs(q.z) / size, 0.13);
}
Skin body(int kind, vec3 q, float habit) {
  vec2 b;
  if (kind == 0) { b = julia(q / 1470.0, 0.08 + 0.2 * habit, 0.08); return Skin(b.x * 860.0 - 12.0, b.y, 0.12 * (1.0 - b.y)); }
  if (kind == 1) return menger(q, habit);
  if (kind == 2) { b = mandelbulb(q / 1670.0); return Skin(b.x * 1180.0 - 10.0, b.y, 0.12 * (1.0 - b.y)); }
  if (kind == 3) { Skin w = wave(q * 1.65 + vec3(-1100.0, 90.0, -2460.0), 38.0 * habit, TAU * habit); w.d /= 1.65; return w; }
  if (kind == 4) { b = sierpinski(q / 1180.0, 5).xy; return Skin(b.x * 1180.0 - 22.0, b.y, 0.16 * b.y); }
  if (kind == 5) { b = gyroid(q, 1280.0 + 800.0 * habit, 74.0); return Skin(b.x, b.y, 0.1); }
  if (kind == 6) { b = mandelbox(q / 790.0, 2.85 + 0.39 * habit, 9); return Skin(b.x * 790.0 - 9.0, b.y, 0.2 * (1.0 - b.y)); }
  if (kind == 7) { b = apollonian(q / 1960.0, 1.72 + habit * 0.25, 5); return Skin(b.x * 1960.0 - 6.0, b.y, 0.2 * (1.0 - b.y)); }
  if (kind == 8) { b = hybrid(q / 5900.0, 2.0 + 0.28 * habit); return Skin(b.x * 5900.0 - 10.0, b.y, 0.12); }
  if (kind == 9) { b = vicsek(q / 1930.0); return Skin(b.x * 1930.0 - 24.0, b.y, 0.17 * b.y); }
  if (kind == 10) { b = vaults(q / 1560.0, 4, 0.46 + 0.09 * habit); return Skin(b.x * 1560.0, b.y, 0.15 * b.y); }
  if (kind == 11) { b = diamond(q, 890.0, 155.0); return Skin(max(diamond(q, 2670.0, 420.0).x, -b.x), b.y, 0.14); }
  if (kind == 12) { vec3 f = foam(q / 2080.0); return Skin(max(f.x * 2080.0, vaults(q / 1740.0, 2, 0.39).x * 1740.0), 0.45 + 0.45 * f.z, f.y * 0.22); }
  if (kind == 13) { b = apollonian(q / 860.0, 1.85, 4); return Skin(max(torus(q, 1390.0, 680.0), b.x * 860.0 - 6.0), b.y, 0.18); }
  if (kind == 14) return octaflake(q);
  float scale = 1400.0;
  Skin bloom = Skin(1e30, 0.5, 0.0);
  for (int i = 0; i < 4; i++) {
    bloom = nearer(bloom, Skin(torus(q, scale, scale * (0.11 + 0.05 * habit)), 0.22 * float(i), 0.05 * float(i)));
    float sector = TAU / 8.0, a = atan(q.z, q.x), to = abs(a - round(a / sector) * sector), r = length(q.xz);
    q = vec3(r * sin(to), r * cos(to) - scale, q.y);
    scale *= 0.37;
  }
  return bloom;
}

const float JOIN = 216.0, INSET = 432.0;
/** The world at 'at' metres from the corner of lattice cell 'home'. */
Skin world(ivec3 home, vec3 at) {
  Skin best = opening(vec3(home) * PITCH + at), second = Skin(1e30, 0.5, 0.0);
  vec3 near = floor(at / PITCH + 0.5), local = at - near * PITCH, a = abs(local);
  ivec3 cell = home + ivec3(near);
  // The two nearest centres are this cell's and the one across its nearest
  // face: no third body reaches here.
  vec3 side = a.x >= max(a.y, a.z) ? vec3(1.0, 0.0, 0.0) : a.y >= a.z ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 dir = side * mix(vec3(-1.0), vec3(1.0), greaterThanEqual(local, vec3(0.0)));
  float limit = (INSET + max3(a) - max3(a * (1.0 - side))) * 0.70710678 - JOIN * 0.25;
  for (int i = 0; i < 2; i++) {
    vec3 by = dir * float(i), here = local - by * PITCH, u = abs(here);
    ivec3 id = cell + ivec3(by);
    // The opening's own room.
    if (id.x == 0 && id.y == 1 && id.z == -1) continue;
    if (id.y == 0 || id.y == -1) {
      if (id.x == 0 && (id.z == -1 || id.z == -2)) continue;
      if (id.x == 1 && id.z == -1) continue;
      if (id == ivec3(0)) continue;
    }
    uint bits = bitsOf(id, SEED);
    float habit = float(bits & 255u) / 255.0, size = 1.30 + 0.18 * habit;
    vec3 p = here - (vec3((uvec3(bits) >> uvec3(8u, 16u, 24u)) & 255u) / 127.5 - 1.0) * 112.0;
    float cage = (max3(u + u.yzx) - (PITCH - INSET)) * 0.70710678;
    float bound = smax(length(p) - 2112.0 * size, cage, 390.0);
    if (bound >= min(second.d, best.d + JOIN)) continue;
    if (bound > 384.0) { limit = min(limit, bound - JOIN); continue; }
    uint salt = bitsOf(id, SEED ^ 0x5B71u);
    vec3 q = spin(turnOf(id, SEED ^ 0x9C83u), p) / size;
    Skin rock = body(int((salt >> 8u) % 16u), q, habit);
    rock.d = max(bound, rock.d * size);
    rock.tone = float(salt % 3u) * 0.335 + 0.08 + 0.18 * clamp(rock.tone, 0.0, 1.0) + 0.06 * (0.5 + 0.5 * sin(0.017 * length(q) + 7.0 * rock.tone));
    if (rock.d < best.d) { second = best; best = rock; } else if (rock.d < second.d) second = rock;
  }
  // Where two bodies come near they grow together, a throat lit at its seam.
  if (second.d < best.d + JOIN) {
    vec3 phase = local * (TAU * 2.0 / PITCH);
    float width = 144.0 + 48.0 * dot(sin(phase), cos(phase.yzx)), weight = 0.5 * max(0.0, 1.0 - (second.d - best.d) / width);
    best = Skin(smin(best.d, second.d, width), mix(best.tone, second.tone, weight), min(1.0, mix(best.glow, second.glow, weight) + 1.12 * weight * (1.0 - weight)));
  }
  if (best.d > limit) return Skin(limit, 0.5, 0.0);
  best.d *= 0.93;
  return best;
}

// The paint: fourteen stops in three ramps, a ramp to a family of bodies.
const float STOPS[14] = float[14](0.00, 0.10, 0.19, 0.27, 0.32, 0.34, 0.44, 0.55, 0.65, 0.67, 0.76, 0.86, 0.95, 1.00);
const vec3 DYES[14] = vec3[14](
  vec3(0.09, 0.07, 0.24), vec3(0.14, 0.23, 0.49), vec3(0.13, 0.64, 0.77), vec3(0.22, 0.97, 0.80), vec3(0.96, 1.00, 0.83),
  vec3(0.21, 0.07, 0.26), vec3(0.72, 0.19, 0.37), vec3(1.00, 0.49, 0.24), vec3(1.00, 0.92, 0.52),
  vec3(0.14, 0.10, 0.31), vec3(0.36, 0.19, 0.62), vec3(0.81, 0.49, 0.94), vec3(1.00, 0.79, 0.89), vec3(1.00, 0.98, 0.88));
/** Linear, and darker where it is shut in. */
vec3 paint(float tone, float open) {
  vec3 c = DYES[13];
  for (int i = 1; i < 14; i++) if (tone <= STOPS[i]) { c = mix(DYES[i - 1], DYES[i], clamp((tone - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1]), 0.0, 1.0)); break; }
  return pow((c * 0.7 + 0.055) / 1.055, vec3(2.4)) * (0.35 + 0.65 * open);
}
/** How open a surface is, 0.25 to 1, from the field at it and at 0.6 and 1.2 cells out. */
float openness(float here, vec2 taps, float cell) {
  float near = cell * 0.6;
  return clamp(1.0 - 0.55 * (max(near + here - taps.x, 0.0) / near + 0.6 * max(2.0 * near + here - taps.y, 0.0) / (2.0 * near)), 0.25, 1.0);
}
const vec3 TETRA[4] = vec3[4](vec3(1.0, -1.0, -1.0), vec3(-1.0, -1.0, 1.0), vec3(-1.0, 1.0, -1.0), vec3(1.0));
const vec3 SUN = normalize(vec3(0.55, 0.60, 0.58));
`;
