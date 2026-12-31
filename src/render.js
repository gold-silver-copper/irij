// The picture. The feathers and the ground near by are triangles; what is
// farther and the sea of cloud are marched a ray at a time through the same
// field, at a share of the window's size, each frame's rays between the last one's; then the light: what the sun puts
// into the air between, and what of the bright runs over. Metres throughout.

import { METRE } from './body.js';
import { tableShape } from './feathers.js';
import { DECK, DECKS, FIELD, PITCH, STOREY, SUNWARD, cellOf, isle } from './field.js';
import { COVER, bind, cover, picture, program, settled, target, upload } from './gl.js';
import { GRAIN, VIEW } from './ground.js';
import { cross, sub, unit } from './vec.js';

/** How far the world is seen (m), the nearest thing drawn, and how far off feathers are. */
const FAR = 8500, NEAR = 0.2, AHEAD = 2500;
/** Where the rays set out: a little short of where the ground's chunks end. */
const START = VIEW * 0.85;
/** The most dots that are drawn. */
const MOST = 3.2e6;
const DEEP = '0.0078125';

/**
 * The hours, which lie side by side over the world, each six colours of light: overhead,
 * half way up, the horizon, the sun, the shade, and the feathers' own. The
 * last number is how much of the stars is seen.
 */
const HOURS = [
  [[0.045, 0.085, 0.34], [0.40, 0.20, 0.42], [1.15, 0.44, 0.17], [7.4, 3.3, 1.1], [0.17, 0.13, 0.36], [1.0, 0.42, 0.10], 0.0],
  [[0.018, 0.035, 0.26], [0.25, 0.10, 0.44], [1.12, 0.36, 0.30], [6.2, 2.3, 1.2], [0.075, 0.075, 0.36], [1.0, 0.22, 0.34], 0.35],
  [[0.007, 0.014, 0.065], [0.022, 0.058, 0.19], [0.07, 0.24, 0.42], [1.6, 2.5, 3.4], [0.026, 0.052, 0.15], [0.12, 0.74, 1.0], 1.0],
  [[0.025, 0.14, 0.33], [0.15, 0.40, 0.54], [0.98, 0.70, 0.44], [6.0, 4.2, 2.3], [0.12, 0.24, 0.40], [0.20, 0.95, 0.64], 0.1],
];
/** Which hour it is at a place: another a few islands on, over or under. */
function hour(x, y, z) {
  const at = 400 + (0.8 * x - z) / 5200 + y / 4600 + 0.35 * Math.sin(x / 2900 + z / 4100), i = Math.floor(at), t = Math.min(1, Math.max(0, (at - i - 0.55) / 0.45)), u = t * t * (3 - 2 * t), [a, b] = [HOURS[i % 4], HOURS[(i + 1) % 4]];
  const mix = (p, q) => p + (q - p) * u;
  return { colours: a.slice(0, 6).flatMap((c, k) => c.map((v, n) => mix(v, b[k][n]))), stars: mix(a[6], b[6]) };
}

// The light and the air, shared by all so that no join shows.
const AIR = `
uniform vec3 hours[6]; uniform float stars, time; uniform sampler2D grain;
const float DECKS = ${DECKS}.0;
/** The middle of the cloud nearest a height. */
float deckAt(float y) { return ${DECK}.0 + DECKS * floor((y - ${DECK}.0) / DECKS + 0.5); }
/** The sky without its small things. */
vec3 dome(vec3 d) {
  float y = max(d.y, 0.0), s = max(dot(d, SUN), 0.0), to = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(SUN.xz));
  vec3 c = mix(mix(hours[1], hours[2], 0.30 + 0.70 * to * to), hours[1], smoothstep(0.0, 0.26, y));
  c = mix(c, hours[0], smoothstep(0.08, 0.70, y));
  // Under one it goes down into the dark of the hour.
  c = mix(c, hours[0] * 0.75 + hours[4] * 0.55 + hours[1] * 0.10, smoothstep(0.04, 0.75, -d.y));
  return c + hours[3] * (0.045 * pow(s, 7.0) + 0.10 * pow(s, 48.0) + 0.22 * pow(s, 420.0));
}
vec3 haze(vec3 d) { return dome(normalize(vec3(d.x, d.y > 0.0 ? d.y * 0.5 + 0.015 : d.y * 0.8 + 0.015, d.z))); }
float cloudy(vec2 p, float lod) {
  return textureLod(grain, p / 5200.0 + vec2(time * 0.0006, 0.0), max(lod - 1.5, 0.0)).r * 0.56 + textureLod(grain, p.yx / 1500.0 + 0.37, lod).r * 0.29 + textureLod(grain, p / 410.0 + vec2(0.0, time * 0.004), lod + 1.5).r * 0.15;
}
/** How high the cloud stands over its middle at a place. */
float heap(vec2 p, float lod) { float n = cloudy(p, lod); return -84.0 + 180.0 * smoothstep(0.34, 0.72, n) - 26.0 * (1.0 - n); }
/** What is seen of a place through the air and the cloud. */
vec3 aired(vec3 c, vec3 d, float t, vec3 p) {
  float f = 1.0 - exp(-pow(t / 5600.0, 1.5)), over = p.y - deckAt(p.y), low = 0.0;
  if (abs(over) < 130.0) low = smoothstep(12.0, -55.0, over - heap(p.xz, log2(max(1.0, t / 400.0)))) * smoothstep(-130.0, -80.0, over);
  // And from within one, all that is not close by.
  vec3 from = p - d * t;
  float in_ = from.y - deckAt(from.y);
  if (abs(in_) < 130.0) low = max(low, smoothstep(15.0, -30.0, in_ - heap(from.xz, 0.0)) * smoothstep(-110.0, -80.0, in_) * (1.0 - exp(-t / 70.0)));
  return mix(mix(c, haze(d) * 0.92, f), hours[2] * 0.42 + hours[4] * 0.45 + haze(d) * 0.12, low * (1.0 - 0.6 * f));
}
`;

/**
 * For what is drawn as triangles: whether a cloud between it and the eye hides
 * it at this dot, and the cloud itself is seen there; a finer sieve the thinner
 * the cloud is.
 */
const VEIL = `
bool veiled(vec3 d, float t, vec3 eye) {
  float to = eye.y + d.y * t, D = deckAt(eye.y) - 30.0;
  if ((eye.y - D) * (to - D) >= 0.0) D = deckAt(to) - 30.0;
  if ((eye.y - D) * (to - D) >= 0.0) return false;
  float u = (D - eye.y) / d.y, thick = max(heap(eye.xz + d.xz * u, log2(max(1.0, u / 400.0))) + 70.0, 0.0);
  float shut = (1.0 - exp(-thick * 0.035 / max(abs(d.y), 0.12))) * smoothstep(0.0, 25.0, abs(eye.y - D)) * smoothstep(0.0, 25.0, abs(to - D));
  return shut * 1.06 > 0.03 + fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
}
`;
const NEAR_V = `uniform mat4 view; uniform vec3 base;
in vec3 at, way; in vec4 where_;
out vec3 v, n; centroid out vec4 on;
void main() { v = base + at; n = way; on = where_; gl_Position = view * vec4(v, 1.0); }`;
const SHINE = `const vec3 SUN = normalize(vec3(${SUNWARD.map((v) => v.toFixed(2)).join(', ')}));`;
const NEAR_F = `${SHINE}${AIR}${VEIL}
uniform vec3 eye; uniform vec4 bite;
in vec3 v, n; centroid in vec4 on; out vec4 ink;
/** A line every 'gap' along 'x', as wide as 'wide', fading as it grows too fine to be drawn. */
float line(float x, float gap, float wide) {
  float f = max(fwidth(x), 1e-5), to = abs(fract(x / gap + 0.5) - 0.5) * gap;
  return (1.0 - smoothstep(wide * 0.5 - f * 0.5, wide * 0.5 + f, to)) * min(1.0, wide / f) * (1.0 - smoothstep(gap * 0.25, gap * 0.6, f));
}
void main() {
  float t = length(v), across = max(on.x, 0.0), s = abs(on.y), edge = max(on.z, 0.0);
  vec3 d = v / t, m = normalize(n);
  // Two sides so thin would show through one another from afar.
  if (dot(m, d) > 0.0) { if (on.w > 0.1) discard; m = -m; }
  float face = clamp(-dot(m, d), 0.0, 1.0), fresnel = 0.04 + 0.96 * pow(1.0 - face, 5.0);
  // Barbs that sweep back from the ridge, silk between them.
  float barb = s + across * 0.9, fine = line(barb, 2.0, 0.10) + 0.5 * line(barb, 0.5, 0.03), main_ = line(barb, 10.0, 0.30);
  float silk = 0.5 + 0.5 * sin(barb * 3.14159);
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.62) + face * 0.9 + across * 0.018));
  vec3 body = mix(hours[5] * 0.10 + hours[4] * 0.16, film * hours[5] * 0.32, 0.45) * (0.72 + 0.28 * silk * (1.0 - smoothstep(0.5, 2.0, fwidth(barb))));
  float sun = max(dot(m, SUN), 0.0);
  vec3 c = body * (hours[3] * sun * 0.62 + mix(hours[4], hours[0] + hours[1] * 0.6, 0.5 + 0.5 * m.y) * 1.1);
  vec3 r = reflect(d, m);
  c += dome(normalize(vec3(r.x, abs(r.y) + 0.02, r.z))) * fresnel * 0.62;
  // The sheen runs across the barbs, as it does on silk.
  vec3 h = normalize(SUN - d);
  c += hours[3] * (0.10 * pow(max(dot(m, h), 0.0), 60.0) + 0.02 * pow(max(dot(m, h), 0.0), 8.0));
  vec3 glow = hours[5] * 1.25;
  float quill = 1.0 - smoothstep(0.10, 0.10 + max(0.25, fwidth(across)), across), rim = exp(-edge * 1.7) * 0.8 + (1.0 - smoothstep(0.18, 0.18 + max(0.15, fwidth(edge)), edge)) * 1.4;
  c += glow * (fine * 0.22 + main_ * 0.55 + quill * 1.3 + rim) * (on.w > 0.5 ? 0.35 : 1.0);
  // In a climb bands of light go up, as fast as they carry one.
  if (on.y > 0.0) { float wave = fract((s - across * 1.6 - time * 60.0) / 70.0); c += glow * (0.10 + 1.5 * pow(wave, 7.0)) * (on.w > 0.5 ? 0.3 : 1.0); }
  if (bite.w > 0.0) {
    float q = distance(v, bite.xyz), front = 26.0 * (1.0 - bite.w), wide = 0.16 + 0.012 * front;
    c += glow * 2.0 * bite.w * (1.0 - smoothstep(0.0, wide, abs(q - front)));
  }
  if (veiled(d, t, eye)) discard;
  ink = vec4(min(aired(c, d, t, v + eye), 12.0), 1.0);
}`;

/** The light on stone, near and far alike. */
const STONE = `
vec3 stone(vec3 rgb, float glow, vec3 n, vec3 d, float sun, float open) {
  vec3 c = rgb * (hours[3] * max(dot(n, SUN), 0.0) * sun * 0.50 + mix(hours[4], hours[0] + hours[1] * 0.75, 0.5 + 0.5 * n.y) * open * 1.15 + hours[2] * 0.26 * open * max(0.0, 0.5 - n.y * 0.5));
  c += hours[3] * 0.05 * pow(1.0 - abs(dot(n, d)), 4.0) * max(dot(d, SUN), 0.0) * open;
  return c + hours[5] * glow * (0.35 + 1.1 * pow(1.0 - abs(dot(n, d)), 2.0));
}
/** What can be ridden shows it: a level thread of light every six metres. */
vec3 threads(float y, float up, float fine, float t) {
  float ride = smoothstep(0.32, 0.40, up) * (1.0 - smoothstep(0.66, 0.70, up)), to = abs(fract(y / 6.0) - 0.5) * 6.0;
  float strong = step(4.5, mod(y / 6.0, 5.0)) * 0.7 + 0.3;
  return hours[5] * ride * strong * 0.75 * (1.0 - smoothstep(0.06, 0.10 + fine * 1.3, to)) * min(1.0, 0.16 / max(fine, 1e-4)) * (1.0 - smoothstep(1.2, 3.0, fine));
}
`;
const GROUND_V = `uniform mat4 view; uniform vec3 corner; uniform float grainy;
in uvec4 at; in vec2 way; in vec4 dye;
out vec3 v, n; out vec4 colour; out float sun;
void main() {
  v = corner + vec3(at.xyz) * grainy;
  n = vec3(way.x, 1.0 - abs(way.x) - abs(way.y), way.y);
  if (n.y < 0.0) n.xz = (1.0 - abs(n.zx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.z >= 0.0 ? 1.0 : -1.0);
  colour = vec4(dye.rgb * dye.rgb, dye.a);
  sun = float(at.w >> 8u) / 255.0;
  gl_Position = view * vec4(v, 1.0);
}`;
const GROUND_F = `${SHINE}${AIR}${VEIL}${STONE}
uniform vec3 eye; uniform vec4 bite;
in vec3 v, n; in vec4 colour; in float sun; out vec4 ink;
void main() {
  vec3 across = cross(dFdx(v), dFdy(v)), p = v + eye;
  float t = length(v), fine = max(fwidth(p.y), 1e-4);
  vec3 d = v / t, m = normalize(n), face = across / max(length(across), 1e-20);
  if (dot(m, d) > 0.0) m = -m;
  if (dot(face, d) > 0.0) face = -face;
  // A grain in the stone, and beds in it.
  float wide = max(length(dFdx(v)), length(dFdy(v))), lod = log2(max(1.0, wide * 26.0));
  vec3 a = abs(m);
  vec2 q = a.y > max(a.x, a.z) ? p.xz : a.x > a.z ? p.zy : p.xy;
  float rough = textureLod(grain, q / 38.0, lod).r * 0.6 + textureLod(grain, q / 9.0, lod + 2.1).r * 0.4, near_ = textureLod(grain, q / 2.3, lod + 4.1).r, bed = textureLod(grain, vec2(p.y / 90.0, 0.3), lod * 0.6).r;
  vec3 rgb = colour.rgb * (0.42 + 0.72 * rough + 0.18 * bed + 0.34 * near_ * (1.0 - smoothstep(20.0, 90.0, t)) + 0.15 * smoothstep(20.0, 90.0, t));
  float open = 0.45 + 0.55 * smoothstep(0.0, 0.5, max(max(colour.r, colour.g), colour.b));
  vec3 c = stone(rgb, colour.a, m, d, sun, open) + threads(p.y, face.y, fine, t);
  if (bite.w > 0.0) {
    float r = distance(v, bite.xyz), front = 26.0 * (1.0 - bite.w);
    c += hours[5] * 2.5 * bite.w * (1.0 - smoothstep(0.0, 0.16 + 0.012 * front, abs(r - front)));
  }
  if (veiled(d, t, eye)) discard;
  ink = vec4(min(aired(c, d, t, p), 12.0), 1.0);
}`;

const FAR_F = `${FIELD}${AIR}${STONE}
uniform sampler2D depth;
uniform ivec3 home; uniform vec3 eye, local, right, up, ahead; uniform vec2 size, jitter; uniform float pixel, dice;
out vec4 ink;
float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 sky(vec3 d) {
  vec3 c = dome(d);
  float y = max(d.y, 0.0);
  if (y > 0.0) {
    // High thin cloud, lit from under.
    vec2 q = d.xz / (y + 0.10);
    float a = textureLod(grain, q * vec2(0.035, 0.10) + 0.2, 0.0).r, b = textureLod(grain, q * vec2(0.11, 0.35) + a * 0.12, 0.0).r;
    float wisp = smoothstep(0.50, 0.86, a * 0.62 + b * 0.42) * smoothstep(0.02, 0.20, y) * (1.0 - smoothstep(0.55, 0.95, y));
    c = mix(c, hours[2] * 0.95 + hours[3] * 0.05 * pow(max(dot(d, SUN), 0.0), 4.0), wisp * 0.62);
    // A great pale world, low on the left.
    vec3 w = normalize(vec3(-0.40, 0.37, -1.0));
    float k = dot(d, w), R = 0.135, dark = 1.0, off = sqrt(max(0.0, 1.0 - k * k));
    if (k > 0.0 && off < R * 2.1) {
      vec3 e = normalize(d - w * k), n = normalize(e * (off / R) - w * sqrt(max(0.0, 1.0 - off * off / (R * R))));
      float in_ = 1.0 - smoothstep(R - 0.0025, R, off), day = 0.30 + 0.70 * smoothstep(-0.25, 0.75, dot(n, normalize(vec3(0.85, 0.12, 0.35))));
      dark = 1.0 - in_;
      vec2 g = vec2(n.y * 1.3 + n.x * 0.25, n.x * 0.22);
      float band = textureLod(grain, g * vec2(0.55, 0.12) + 0.1, 0.0).r;
      c += (hours[2] * 0.55 + hours[1] * 0.25) * day * (0.55 + 0.75 * band) * in_ * smoothstep(0.02, 0.35, d.y);
      // Its ring.
      float u = dot(d - w * k, normalize(vec3(0.94, 0.30, 0.0))), v = dot(d - w * k, normalize(vec3(-0.30, 0.94, 0.0))) * 4.6, r = length(vec2(u, v)) / R;
      float ring = smoothstep(1.25, 1.30, r) * (1.0 - smoothstep(1.80, 1.86, r)) * (0.45 + 0.55 * step(0.06, abs(r - 1.58))) * (0.7 + 0.3 * sin(r * 90.0));
      c += (hours[2] + hours[1]) * 0.22 * ring * (v < 0.0 ? 1.0 : 1.0 - in_);
    }
    vec3 a3 = abs(d); vec2 uv = (a3.x > a3.y && a3.x > a3.z ? d.yz / d.x : a3.y > a3.z ? d.xz / d.y : d.xy / d.z) * 190.0;
    vec2 cell = floor(uv); float r = hash(cell + 7.0);
    if (r > 0.975) c += stars * dark * vec3(0.9, 0.95, 1.1) * (r - 0.972) * 60.0 * smoothstep(0.42, 0.0, length(fract(uv) - 0.5)) * smoothstep(0.03, 0.3, y);
  }
  return c;
}
void main() {
  ivec2 top = textureSize(depth, 0) - 1;
  bool hidden = true;
  for (int i = 0; i < 9 && hidden; i++) hidden = texelFetch(depth, clamp(ivec2((gl_FragCoord.xy + vec2(i % 3 - 1, i / 3 - 1)) / size * vec2(top + 1)), ivec2(0), top), 0).r < 1.0;
  ink = vec4(0.0);
  if (hidden) return;
  vec2 at = (gl_FragCoord.xy + jitter) / size * 2.0 - 1.0;
  vec3 d = normalize(ahead + right * at.x + up * at.y), c;
  float t = ${START}.0, reach = ${FAR}.0;
  vec3 p = local, n = vec3(0.0);
  float cell = 8.0, e = 1.0, sun = 1.0, u = 0.0;
  vec2 taps = vec2(0.0);
  Skin met;
  int phase = 0;
  // One loop, that the field stand here once: the ray, the slope's four taps, two for how open it is, and the way to the sun.
  for (int i = 0; i < 190; i++) {
    vec3 q = phase == 0 ? local + d * t : phase <= 4 ? p + TETRA[phase - 1] * e : phase <= 6 ? p + n * cell * 0.6 * float(phase - 4) : p + n * cell * 0.5 + SUN * u;
    if (phase == 0) cell = mix(8.0, max(8.0, t * pixel * 2.5), smoothstep(${VIEW}.0, ${VIEW + 600}.0, t));
    Skin s = world(home, q);
    if (phase == 0) {
      if (s.d < t * pixel * 0.7) { met = s; p = q; e = max(cell * 0.12, t * pixel); phase = 1; continue; }
      t += s.d;
      if (t >= reach || i > 150) break;
    } else if (phase <= 4) {
      n += TETRA[phase - 1] * s.d;
      if (phase == 4) { n = dot(n, n) > 0.0 ? normalize(n) : -d; if (dot(n, d) > 0.0) n = -n; }
      phase++;
    } else if (phase <= 6) {
      taps[phase - 5] = s.d;
      if (++phase > 6) { if (dot(n, SUN) <= 0.0) { sun = 0.0; break; } u = cell * 0.5; }
    } else {
      sun = min(sun, clamp(0.5 + 4.0 * s.d / u, 0.0, 1.0));
      u += max(s.d * 1.2, cell);
      if (sun <= 0.0 || u > 1100.0 || ++phase > (t < 2500.0 ? 22 : 13)) break;
    }
  }
  if (phase > 0) {
    float open = openness(met.d, taps, cell);
    c = stone(paint(met.tone, open), met.glow, n, d, sun, open) + threads(p.y + eye.y - local.y, n.y, t * pixel * 2.0, t);
    c = aired(c, d, t, eye + d * t);
  } else { t = ${FAR}.0; c = sky(d); }
  // The sea of cloud: through its depth in a few strides, each begun at another place.
  // The first cloud the ray comes to, down or up.
  float under = ${DECK}.0 + DECKS * floor((eye.y - ${DECK - 95}.0) / DECKS), deck = d.y >= 0.0 && eye.y > under + 100.0 ? under + DECKS : under;
  float steep = abs(d.y) < 1e-4 ? 1e-4 : d.y, t0 = (deck - 95.0 - eye.y) / steep, t1 = (deck + 100.0 - eye.y) / steep, from = max(min(t0, t1), 0.0), to = min(max(t0, t1), t);
  if (from < to) {
    const int STRIDES = 16;
    float left = 1.0, step_ = (to - from) / float(STRIDES), begin = fract(hash(gl_FragCoord.xy) + dice), seen = 0.0, weight = 0.0;
    vec3 sum = vec3(0.0);
    for (int i = 0; i < STRIDES && left > 0.02; i++) {
      float u = from + (float(i) + begin) * step_, lod = log2(max(1.0, u * pixel * 0.35));
      vec3 p = eye + d * u;
      float top_ = heap(p.xz, lod), in_ = top_ - (p.y - deck);
      if (in_ <= 0.0) continue;
      float thick = 1.0 - exp(-min(in_, 60.0) * step_ * 0.0011), light = clamp(0.55 + (top_ - heap(p.xz + SUN.xz * 90.0, lod)) / 70.0, 0.0, 1.0) * exp(-in_ * 0.012);
      // From under, it is the low sun on its belly that is seen.
      if (d.y > 0.0) light = mix(light, 0.25 + 0.6 * clamp((heap(p.xz + SUN.xz * 90.0, lod) - top_) / 70.0 + 0.5, 0.0, 1.0), smoothstep(0.0, 0.12, d.y));
      vec3 col = mix(hours[4] * 0.80 + hours[1] * 0.22, hours[2] * 0.72 + hours[3] * 0.085, light) + hours[3] * 0.035 * pow(max(dot(d, SUN), 0.0), 6.0);
      float f = 1.0 - exp(-pow(u / 5600.0, 1.5));
      sum += mix(col, haze(d) * 0.92, f) * thick * left; seen += u * thick * left; weight += thick * left;
      left *= 1.0 - thick;
    }
    c = c * left + sum;
    if (weight > 0.5) t = min(t, seen / weight);
  }
  ink = vec4(c, max(t, 1.0) * ${DEEP});
}`;

// This frame's rays joined to the last ones', wherever the same thing was seen.
const JOIN_F = `uniform sampler2D low, was, wasDeep;
uniform vec2 size, grid, jitter; uniform vec3 right, up, ahead, wasRight, wasUp, wasAhead, moved; uniform vec2 wasLens; uniform bool held;
layout(location = 0) out vec4 ink; layout(location = 1) out float deep;
void main() {
  vec2 uv = gl_FragCoord.xy / size, at = uv * grid - jitter, radius = max(0.55 * grid / size, vec2(0.22));
  ivec2 base = ivec2(floor(at)), top = ivec2(grid) - 1;
  vec4 soft = vec4(0.0), sharp = vec4(0.0), m1 = vec4(0.0), m2 = vec4(0.0);
  float weight = 0.0, sure = 0.0, n = 0.0, nearest = 1e30, depth = 0.0;
  for (int i = 0; i < 9; i++) {
    ivec2 q = base + ivec2(i % 3 - 1, i / 3 - 1);
    if (any(lessThan(q, ivec2(0))) || any(greaterThan(q, top))) continue;
    vec4 c = texelFetch(low, q, 0);
    if (c.a == 0.0) continue;
    vec4 s = vec4(c.rgb, 1.0);
    vec2 d = vec2(q) + 0.5 - at;
    float d2 = dot(d, d), w = exp(-2.5 * d2), f = exp(-0.5 * dot(d / radius, d / radius));
    soft += s * w; weight += w; sharp += s * f; sure += f; m1 += s; m2 += s * s; n++;
    if (d2 < nearest) { nearest = d2; depth = c.a; }
  }
  ink = vec4(0.0); deep = 0.0;
  if (n == 0.0) return;
  ink = soft / weight; deep = depth;
  if (!held) return;
  vec2 lens = uv * 2.0 - 1.0;
  vec3 v = moved + normalize(ahead + right * lens.x + up * lens.y) * (depth / ${DEEP});
  float z = dot(v, wasAhead);
  if (z <= 0.025) return;
  vec2 from = 0.5 + 0.5 * vec2(dot(v, wasRight), dot(v, wasUp)) / (z * wasLens);
  if (any(lessThan(from, vec2(0.0))) || any(greaterThanEqual(from, vec2(1.0)))) return;
  float old = texelFetch(wasDeep, ivec2(from * size), 0).r, gone = length((from - uv) * size);
  if (old <= 0.0) return;
  vec4 kept = textureLod(was, from, 0.0), mean = m1 / n, sd = sqrt(max(m2 / n - mean * mean, 0.0));
  kept = clamp(kept, mean - sd * 1.8, mean + sd * 1.8);
  ink = mix(kept, sure > 0.02 ? sharp / max(sure, 1e-5) : ink, clamp(0.30 * sure, gone >= 0.5 ? 0.07 : 0.03, 0.5));
}`;

// Near over far, and the sun itself; beside the colour, how much of the bright sky is there.
const WHOLE = `uniform sampler2D near, far, deep; uniform vec3 right, up, ahead;
vec4 whole(vec2 uv, vec3 d) {
  vec4 f = textureLod(far, uv, 0.0), n = textureLod(near, uv, 0.0);
  float open = step(${FAR - 100}.0 * ${DEEP}, textureLod(deep, uv, 0.0).r) * (1.0 - clamp(n.a, 0.0, 1.0)), s = dot(d, SUN);
  vec3 c = f.rgb + open * hours[3] * 2.4 * smoothstep(0.99962, 0.99978, s);
  return vec4(c * (1.0 - clamp(n.a, 0.0, 1.0)) + n.rgb, open * smoothstep(0.72, 0.995, s));
}
vec3 look(vec2 uv) { return normalize(ahead + right * (uv.x * 2.0 - 1.0) + up * (uv.y * 2.0 - 1.0)); }
`;
const GATHER_F = `${SHINE}${AIR}${WHOLE} uniform vec2 size; out vec4 ink;
void main() { vec2 uv = gl_FragCoord.xy / size; ink = min(whole(uv, look(uv)), vec4(24.0)); }`;
const FINISH_F = `${SHINE}${AIR}${WHOLE}
uniform sampler2D soft; uniform vec2 size; uniform vec3 sunAt; out vec4 ink;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
/** A blurred picture without the squares of its small sizes. */
vec4 blurred(vec2 uv, float lod) {
  vec2 s = vec2(textureSize(soft, int(lod))), p = uv * s - 0.5, f = fract(p), w0 = f * f * (3.0 - 2.0 * f);
  return textureLod(soft, (floor(p) + w0 + 0.5) / s, lod);
}
void main() {
  vec2 uv = gl_FragCoord.xy / size;
  float a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453), b = fract(sin(dot(gl_FragCoord.xy, vec2(39.3467, 11.135))) * 24634.6345);
  vec3 hdr = whole(uv, look(uv)).rgb;
  vec3 over = blurred(uv, 2.0).rgb * 0.30 + blurred(uv, 3.0).rgb * 0.26 + blurred(uv, 4.0).rgb * 0.22 + blurred(uv, 5.0).rgb * 0.22;
  hdr = mix(hdr, over, 0.07) + max(over - 1.0, 0.0) * 0.10;
  // Shafts: how much of the way to the sun, across the picture, is open sky.
  if (sunAt.z > 0.0) {
    vec2 to = (sunAt.xy - uv) / 28.0, p = uv + to * a;
    float light = 0.0, w = 1.0, all = 0.0;
    for (int i = 0; i < 28; i++) { light += textureLod(soft, clamp(p, 0.001, 0.999), 2.0).a * w; all += w; w *= 0.965; p += to; }
    hdr += hours[3] * 0.055 * light / all * sunAt.z * exp(-1.1 * length((sunAt.xy - uv) * vec2(size.x / size.y, 1.0)));
  }
  vec2 c = uv - 0.5;
  float r2 = dot(c, c) * 2.0;
  vec3 col = aces(hdr * 0.70 * (1.0 - 0.34 * r2 * r2));
  // A little more colour, and deeper shade.
  col = clamp(mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, 1.18), 0.0, 1.0);
  col = pow(mix(col, col * col * (3.0 - 2.0 * col), 0.28), vec3(1.0 / 2.2));
  ink = vec4(col + (a + b - 1.0) / 255.0, 1.0);
}`;
const LINE_V = 'uniform mat4 view; in vec3 at; in vec4 dye; out vec4 c; void main() { c = dye; gl_Position = view * vec4(at, 1.0); }';
const LINE_F = 'in vec4 c; out vec4 ink; void main() { ink = c; }';
/** Noise that comes round, for the cloud: five octaves of it. */
const GRAIN_F = `out vec4 ink;
float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p, float n) { vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); vec4 c = mod(vec4(i, i + 1.0), n); return mix(mix(hash(c.xy), hash(c.zy), u.x), mix(hash(c.xw), hash(c.zw), u.x), u.y); }
void main() {
  vec2 p = gl_FragCoord.xy / 1024.0;
  float sum = 0.0, w = 0.5, n = 5.0;
  for (int i = 0; i < 7; i++) { float x = noise(p * n + float(i) * 13.0, n); sum += w * (i < 1 ? x : 1.0 - abs(2.0 * x - 1.0)); w *= 0.52; n *= 2.0; }
  ink = vec4(clamp(sum * 1.12 - 0.08, 0.0, 1.0));
}`;

const halton = (i, b) => { let f = 1, r = 0; for (; i; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const JITTERS = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);
const SUN = unit(SUNWARD);
/** Motes in the air: enough of them that speed is seen. */
const MOTES = Array.from({ length: 420 }, (_, i) => [2, 3, 5].map((b) => halton(i + 1, b))), ROOM = 90;

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL2.');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card cannot draw in half floats.');
    Object.assign(this, { canvas, gl, frame: 0, was: null, share: 0.5, slow: 0, quick: 0, sizes: '', time: 0 });
    this.near = program(gl, NEAR_V, NEAR_F, ['at', 'way', 'where_']);
    this.far = program(gl, COVER, FAR_F);
    this.join = program(gl, COVER, JOIN_F);
    this.gather = program(gl, COVER, GATHER_F);
    this.finish = program(gl, COVER, FINISH_F);
    this.stone = program(gl, GROUND_V, GROUND_F, ['at', 'way', 'dye']);
    this.line = program(gl, LINE_V, LINE_F, ['at', 'dye']);
    this.cloth = program(gl, COVER, GRAIN_F);
    this.strand = { vao: gl.createVertexArray(), b: gl.createBuffer() };
    gl.bindVertexArray(this.strand.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.strand.b);
    for (const i of [0, 1]) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null);
    this.meshes = new Map([['table', [Object.assign(upload(gl, tableShape()), { mid: [0, 170, 0], round: 12 })]]]);
  }

  /** Waits for every program, these and the ground's, and makes the cloud's noise. */
  async ready(programs) {
    const { gl } = this;
    await settled(gl, [this.near, this.far, this.join, this.gather, this.finish, this.stone, this.line, this.cloth, ...programs]);
    this.grain = picture(gl, gl.R8, 1024, 1024, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT);
    const f = target(gl, [this.grain]);
    gl.viewport(0, 0, 1024, 1024);
    gl.useProgram(this.cloth.p);
    cover(gl);
    gl.deleteFramebuffer(f);
    gl.bindTexture(gl.TEXTURE_2D, this.grain);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  fit(w, h) {
    const { gl } = this;
    if (this.sizes === `${w} ${h}`) return;
    this.sizes = `${w} ${h}`;
    Object.assign(this.canvas, { width: w, height: h });
    const t = this.t;
    if (t) { for (const x of [t.colour, t.depth, t.low, t.soft, ...t.kept.flatMap((k) => [k.colour, k.deep])]) gl.deleteTexture(x); for (const x of [t.many, t.one, t.rays, t.half, ...t.kept.map((k) => k.f)]) gl.deleteFramebuffer(x); for (const x of t.buffers) gl.deleteRenderbuffer(x); }
    const many = gl.createFramebuffer(), buffers = [[gl.COLOR_ATTACHMENT0, gl.RGBA16F], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]].map(([where, kind]) => {
      const b = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, many);
      gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, kind, gl.SAMPLES)[0] ?? 0), kind, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, where, gl.RENDERBUFFER, b);
      return b;
    });
    const colour = picture(gl, gl.RGBA16F, w, h, gl.LINEAR), depth = picture(gl, gl.DEPTH_COMPONENT24, w, h), low = picture(gl, gl.RGBA16F, w, h);
    const kept = [0, 1].map(() => { const c = picture(gl, gl.RGBA16F, w, h, gl.LINEAR), d = picture(gl, gl.R16F, w, h); return { colour: c, deep: d, f: target(gl, [c, d]) }; });
    const halved = [w, h].map((v) => Math.max(1, v >> 1)), soft = picture(gl, gl.RGBA16F, ...halved, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.t = { many, buffers, colour, depth, one: target(gl, [colour], depth), low, rays: target(gl, [low]), kept, soft, half: target(gl, [soft]), halved };
    this.was = null;
  }

  /** Fewer rays when frames come late; more, a little at a time, when they long have not. */
  pace(dt) {
    this.time += dt;
    if (dt > 0.2) return;
    this.slow = this.slow * 0.9 + (dt > 0.0215 ? 0.1 : 0);
    this.quick = dt < 0.0185 ? this.quick + dt : 0;
    if (this.slow > 0.28 && this.share > 0.2) { this.share = Math.max(0.2, this.share * 0.88); this.slow = 0; this.quick = -8; }
    if (this.quick > 4 && this.share < 0.8) { this.share = Math.min(0.8, this.share * 1.08); this.quick = 0; }
  }

  /** The feathers round about, a few made at a time as they come and let go as they pass. */
  feathers(eye, all) {
    const { gl, meshes } = this, ways = Math.ceil(AHEAD / PITCH) + 1, storeys = Math.ceil(AHEAD / STOREY);
    // Looked for anew only when one has gone some way, or some are still to be made.
    if (!this.looked || Math.hypot(...sub(eye, this.looked)) > 60) {
      this.looked = eye;
      this.wanted = [];
      const k0 = Math.floor(eye[1] / STOREY), reach = Array.from({ length: 2 * ways + 1 }, (_, i) => i - ways);
      for (let k = k0 - storeys; k <= k0 + storeys; k++) for (const axis of [0, 1, 2]) for (const i of reach) for (const j of reach) {
        const off = k & 1 ? PITCH / 2 : 0, [across, along] = axis === 1 ? [eye[2] - off, eye[0] - off] : [eye[0] - off, eye[2] - off], line = Math.round(across / PITCH) + i, n = (axis === 2 ? Math.round : Math.floor)(along / PITCH) + j;
        const over = k * STOREY + (axis === 2 ? STOREY / 2 : 112) - eye[1], aside = line * PITCH - across, on = axis === 2 ? n * PITCH - along : Math.max(n * PITCH - along, along - (n + 1) * PITCH, 0);
        const far = Math.hypot(over * 1.15, aside, on);
        if (far < AHEAD) this.wanted.push({ key: `${axis} ${line} ${n} ${k}`, at: [axis, line, n, k], far });
      }
      // The rides of the islands about.
      const near = Math.ceil(AHEAD / PITCH);
      for (const i of [0, 1]) {
        const home = cellOf(i, eye);
        for (let x = -near; x <= near; x++) for (let y = -near; y <= near; y++) for (let z = -near; z <= near; z++) {
          const id = [home[0] + x, home[1] + y, home[2] + z], far = Math.hypot(...id.map((v, k) => (v + 0.5 + i / 2) * PITCH - (k === 1 ? PITCH / 2 : 0) - eye[k])) - 300;
          if (far < AHEAD && isle(i, id)) this.wanted.push({ key: `ride ${i} ${id}`, ride: [i, id], far });
        }
      }
      this.wanted.sort((a, b) => a.far - b.far);
      const keep = new Set(this.wanted.map((w) => w.key));
      for (const [key, held] of meshes) if (key !== 'table' && !keep.has(key)) { for (const m of held) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.b); } meshes.delete(key); }
    }
    let made = 0;
    for (const w of this.wanted) {
      if (meshes.has(w.key)) continue;
      if (w.ride) {
        const f = all.ride(...w.ride);
        meshes.set(w.key, [Object.assign(upload(gl, f.shape()), { mid: f.mid, round: f.round })]);
        break;
      }
      meshes.set(w.key, all.way(...w.at).map((f) => {
        const from = f.at(0), to = f.at(f.long), mid = [(from.x + to.x) / 2, (f.low + f.high) / 2, (from.z + to.z) / 2];
        return Object.assign(upload(gl, f.shape()), { mid, round: Math.hypot(f.long / 2, (f.high - f.low) / 2, f.wide + 45) });
      }));
      if (++made === 2) break;
    }
    return [...meshes.values()].flat();
  }

  /** `eye` in units; `lines` are strips of points from it, in units too, each with a width and a colour; `vel` is the body's. */
  draw({ eye: units, yaw, pitch, fov, lines, bite, vel, world }) {
    const { gl, canvas } = this, k = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(MOST / (canvas.clientWidth * canvas.clientHeight || 1)));
    const w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
    if (!w || !h) return;
    this.fit(w, h);
    const { t } = this, eye = units.map((v) => v / METRE), [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
    const r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp], f = [sy * cp, sp, -cy * cp], tall = Math.tan(fov / 2), wide = (tall * w) / h;
    const reach = 6000, z = (reach + NEAR) / (reach - NEAR), q = (-2 * reach * NEAR) / (reach - NEAR);
    const view = [0, 1, 2].flatMap((i) => [r[i] / wide, u[i] / tall, f[i] * z, f[i]]).concat([0, 0, q, 0]), now = hour(...eye), home = eye.map((v) => Math.floor(v / PITCH));
    const use = (it) => {
      gl.useProgram(it.p);
      if (it.at.hours) gl.uniform3fv(it.at.hours, now.colours);
      if (it.at.stars) gl.uniform1f(it.at.stars, now.stars);
      if (it.at.right) { gl.uniform3fv(it.at.right, r.map((v) => v * wide)); gl.uniform3fv(it.at.up, u.map((v) => v * tall)); gl.uniform3fv(it.at.ahead, f); }
      if (it.at.view) gl.uniformMatrix4fv(it.at.view, false, view);
      if (it.at.eye) gl.uniform3fv(it.at.eye, eye);
      if (it.at.time) gl.uniform1f(it.at.time, this.time);
    };

    // Near.
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.many);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    use(this.near);
    gl.uniform4fv(this.near.at.bite, bite ? [...bite.at.map((v, i) => v / METRE - eye[i]), bite.left] : [0, 0, 0, 0]);
    bind(gl, this.near.at, { grain: this.grain });
    // The sides of what is seen, each a plane through the eye.
    const sides = [[r, wide, 1], [r, wide, -1], [u, tall, 1], [u, tall, -1]].map(([a, k, way]) => unit(f.map((v, i) => v * k + a[i] * way)));
    for (const m of this.feathers(eye, world.feathers)) {
      const to = sub(m.mid, eye);
      if (sides.some((a) => a[0] * to[0] + a[1] * to[1] + a[2] * to[2] < -m.round)) continue;
      gl.uniform3fv(this.near.at.base, sub(m.base, eye));
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    use(this.stone);
    gl.uniform4fv(this.stone.at.bite, bite ? [...bite.at.map((v, i) => v / METRE - eye[i]), bite.left] : [0, 0, 0, 0]);
    bind(gl, this.stone.at, { grain: this.grain });
    for (const c of world.ground.shown) {
      const low = c.corner.map((v, i) => v - eye[i]), half = c.side / 2 + c.cell, mid = low.map((v) => v + c.side / 2);
      if (sides.some((a) => a[0] * mid[0] + a[1] * mid[1] + a[2] * mid[2] < -half * (Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2])))) continue;
      gl.uniform3fv(this.stone.at.corner, low.map((v) => v - c.cell));
      gl.uniform1f(this.stone.at.grainy, c.cell / GRAIN);
      gl.bindVertexArray(c.mesh.vao);
      gl.drawElements(gl.TRIANGLES, c.mesh.n, gl.UNSIGNED_SHORT, 0);
    }
    this.strips(lines, r, (tall * 1.4) / h, view, use);
    this.motes(eye, vel, (tall * 1.2) / h, now.colours);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.many);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.one);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);

    // Far.
    const grid = [Math.max(1, Math.round(w * this.share)), Math.max(1, Math.round(h * this.share))], jitter = JITTERS[this.frame++ % 16];
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.rays);
    gl.viewport(0, 0, ...grid);
    use(this.far);
    gl.uniform2fv(this.far.at.size, grid);
    gl.uniform2fv(this.far.at.jitter, jitter);
    gl.uniform1f(this.far.at.pixel, (2 * tall) / h);
    gl.uniform3iv(this.far.at.home, home);
    gl.uniform3fv(this.far.at.local, eye.map((v, i) => v - home[i] * PITCH));
    gl.uniform1f(this.far.at.dice, (this.frame * 0.61803399) % 1);
    bind(gl, this.far.at, { depth: t.depth, grain: this.grain });
    cover(gl);
    const [old, fresh] = [t.kept[this.frame & 1], t.kept[1 - (this.frame & 1)]], was = this.was ?? { eye, r, u, f, wide, tall };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fresh.f);
    gl.viewport(0, 0, w, h);
    use(this.join);
    gl.uniform2f(this.join.at.size, w, h);
    gl.uniform2fv(this.join.at.grid, grid);
    gl.uniform2fv(this.join.at.jitter, jitter);
    gl.uniform3fv(this.join.at.wasRight, was.r);
    gl.uniform3fv(this.join.at.wasUp, was.u);
    gl.uniform3fv(this.join.at.wasAhead, was.f);
    gl.uniform2f(this.join.at.wasLens, was.wide, was.tall);
    gl.uniform3fv(this.join.at.moved, sub(eye, was.eye));
    gl.uniform1i(this.join.at.held, this.was ? 1 : 0);
    bind(gl, this.join.at, { low: t.low, was: old.colour, wasDeep: old.deep });
    cover(gl);
    this.was = { eye, r, u, f, wide, tall };

    // The light.
    const parts = { near: t.colour, far: fresh.colour, deep: fresh.deep }, toward = f[0] * SUN[0] + f[1] * SUN[1] + f[2] * SUN[2];
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.half);
    gl.viewport(0, 0, ...t.halved);
    use(this.gather);
    gl.uniform2fv(this.gather.at.size, t.halved);
    bind(gl, this.gather.at, parts);
    cover(gl);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.soft);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    use(this.finish);
    gl.uniform2f(this.finish.at.size, w, h);
    const across = (a, size) => 0.5 + 0.5 * (a[0] * SUN[0] + a[1] * SUN[1] + a[2] * SUN[2]) / (Math.max(toward, 0.05) * size);
    gl.uniform3f(this.finish.at.sunAt, across(r, wide), across(u, tall), Math.min(1, Math.max(0, (toward - 0.15) / 0.4)));
    bind(gl, this.finish.at, { ...parts, soft: t.soft });
    cover(gl);
  }

  /** Bands of light between points, never thinner than a pixel or so. */
  strips(lines, r, thin, view, use) {
    const { gl } = this;
    use(this.line);
    gl.bindVertexArray(this.strand.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.strand.b);
    for (const { points, wide, colour } of lines) {
      const m = points.map((p) => p.map((v) => v / METRE)), strip = m.flatMap((p, i) => {
        const side = unit(cross(sub(m[Math.min(i + 1, m.length - 1)], m[Math.max(i - 1, 0)]), p)) ?? r, half = Math.max(wide / METRE / 2, Math.hypot(...p) * thin);
        return [...p.map((v, j) => v + side[j] * half), ...colour, 1, ...p.map((v, j) => v - side[j] * half), ...colour, 1];
      });
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, m.length * 2);
    }
  }
  /** What drifts in the air, drawn out by the speed it goes past at. */
  motes(eye, vel, thin, hours) {
    const { gl } = this, v = vel.map((x) => (x / METRE) * 0.016), out = [], dye = hours.slice(9, 12).map((c, i) => c * 0.16 + hours[15 + i] * 0.3);
    MOTES.forEach((m, i) => {
      const p = m.map((x, a) => { const w = (x * ROOM - eye[a] + this.time * [0.7, 0.3, 0.4][a]) % ROOM; return (w < 0 ? w + ROOM : w) - ROOM / 2; });
      const far = Math.hypot(...p), a = Math.min(1, (far - 2.5) / 6) * Math.min(1, (ROOM / 2 - far) / 14) * (0.35 + 0.65 * ((i * 0.618) % 1));
      if (a <= 0) return;
      const long = Math.hypot(...v), to = long > 0.04 ? v : [0.04, 0, 0], side = unit(cross(to, p));
      if (!side) return;
      const half = Math.max(0.006, far * thin * 0.7), c = [...dye.map((x) => x * a), 0];
      const [A, B, C, D] = [[-1, 1], [-1, -1], [1, -1], [1, 1]].map(([e, g]) => [...p.map((x, n) => x + to[n] * e * 0.5 + side[n] * half * g), ...c]);
      out.push(...A, ...B, ...C, ...A, ...C, ...D);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, out.length / 7);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
