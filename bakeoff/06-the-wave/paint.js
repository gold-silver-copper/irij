// A screen print that moves: a few flat inks, laid a little beside one another,
// a brush line round every shape, card under it all. The picture is drawn once
// with its depth, then printed.
import { program, settled, picture, target, COVER, cover } from '../shared/gl.js';
import { HIGH, TILT } from './route.js';
import { about, scrolls, water } from './shapes.js';
import { atlas } from './cutouts.js';
import { LAYERS, MOUTH, SIZE, heads } from './tiki.js';

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const hour = (name, o) => ({ name, ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? hex(v) : v])) });
/** The hours, in the order they come. `disc` is how big the sun or moon is, `tall` how high it stands. */
export const HOURS = [
  hour('golden hour', { top: '#ee6a3a', low: '#ffd078', ink: '#2a120c', deep: '#07505c', mid: '#0f8f8d', light: '#56d3bd', foam: '#fff1d2', sun: '#fff0b4', hill: '#8a3f27', wood: '#5b2716', bark: '#bd6a30', hot: '#e2452b', rain: 0, night: 0, chop: 0, stripe: 0.4, rays: 1, disc: 0.26, tall: 0.20, lava: 0 }),
  hour('red sunset', { top: '#7d1238', low: '#ff7a2e', ink: '#1c0716', deep: '#2c1149', mid: '#7a1f5c', light: '#f5653f', foam: '#ffe6b6', sun: '#ffd24f', hill: '#3a0d2c', wood: '#33101f', bark: '#a5382f', hot: '#ff4b2e', rain: 0, night: 0.12, chop: 0.3, stripe: 1, rays: 0.35, disc: 0.52, tall: 0.17, lava: 0.15 }),
  hour('the volcano wakes', { top: '#140d33', low: '#4a2a78', ink: '#07051a', deep: '#10143f', mid: '#2f3486', light: '#8a78e0', foam: '#ffe2bd', sun: '#ff7a1f', hill: '#1b1140', wood: '#241337', bark: '#6d3a5e', hot: '#ff5a1c', rain: 1, night: 0.35, chop: 1, stripe: 0, rays: 0, disc: 0, tall: 0.1, lava: 1 }),
  hour('night luau', { top: '#020f11', low: '#0c4644', ink: '#010708', deep: '#03211f', mid: '#0a4f49', light: '#1fae93', foam: '#e2f7d6', sun: '#ffe7a0', hill: '#04191a', wood: '#24140d', bark: '#74401f', hot: '#ff8a2c', rain: 0, night: 1, chop: 0.15, stripe: 0, rays: 0.12, disc: 0.17, tall: 0.38, lava: 0.25 }),
];
const COLOURS = ['top', 'low', 'ink', 'deep', 'mid', 'light', 'foam', 'sun', 'hill', 'wood', 'bark', 'hot'], AMOUNTS = ['rain', 'night', 'chop', 'stripe', 'rays', 'disc', 'tall', 'lava'];
export function between(a, b, t) {
  const o = {};
  for (const k of COLOURS) o[k] = a[k].map((x, i) => x + (b[k][i] - x) * t);
  for (const k of AMOUNTS) o[k] = a[k] + (b[k] - a[k]) * t;
  return o;
}

const SHARED = `
uniform mat4 view; uniform vec3 eye, ${COLOURS.join(', ')}; uniform float time, beat, ${AMOUNTS.join(', ')};
float deepness(float w) { return log2(max(w, 0.1) + 1.0) / 10.0; }
float over(float x) { float f = fwidth(x) + 1e-5; return smoothstep(-f, f, x); }
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }`;
const COMMON_V = SHARED.replace(/float over.*\n/, '\n');
const PATTERN = `
float tri(float x) { return abs(fract(x) - 0.5) * 2.0; }
float cusp(float x) { return 1.0 - abs(sin(x)); }
float stroke(float x, float w) { float f = fwidth(x); return (1.0 - smoothstep(w * 0.6, w * 0.6 + 1.3 * f, abs(x))) * (1.0 - smoothstep(w * 2.0, w * 6.0 + 0.2, f)); }
float hooks(float x, float t) { return 0.62 * cusp(x * 1.1 + sin(t) * 0.2) + 0.28 * cusp(x * 3.3 + 1.0 - t * 0.4) + 0.10 * cusp(x * 9.9); }
// The carver's stock of figures, each in a cell one wide and one high, more than nothing where it is cut.
float figure(vec2 p, float k) {
  vec2 f = fract(p), q = f - 0.5; float t = tri(p.x);
  if (k < 1.0) return 0.23 - abs(fract(p.y - 0.5 * t) - 0.5);
  if (k < 2.0) return (0.90 - 0.86 * (1.0 - t)) - f.y - 0.05;
  if (k < 3.0) return 0.15 - abs(q.y - 0.42 * (tri(p.x * 2.0) - 0.5));
  if (k < 4.0) { float m = abs(q.x) + abs(q.y); return m < 0.14 ? 0.12 - m : 0.09 - abs(m - 0.36); }
  // A fish hook: shank, bend and barb.
  float r = length(q - vec2(0.0, -0.08)), bend = q.y < -0.08 ? 0.085 - abs(r - 0.25) : -1.0, shank = min(0.085 - abs(q.x - 0.25), min(q.y + 0.09, 0.42 - q.y)), barb = min(0.17 - (q.y + 0.08) * 0.9 - abs(q.x + 0.25) * 1.9, q.y + 0.09);
  return max(bend, max(shank, barb));
}
/** Edges as sharp as the picture allows, and only their mean where they are finer. */
float cut(vec2 p, float k, float foot) { return mix(smoothstep(-foot, foot, figure(p, k)), 0.42, smoothstep(0.16, 0.5, foot)); }
float footing(vec2 p) { return length(fwidth(p)) * 0.6 + 1e-4; }
vec3 haze(vec3 c, float far) { return mix(c, mix(low, hill, 0.42), floor(smoothstep(240.0, 1250.0, far) * 6.0 + 0.35) / 6.0 * 0.80); }`;

// What is ridden: water still, but its stripes are cloth and carving. A seam every
// sixteen metres and a figure every eight, so that one sees how fast one goes.
const WATER_V = `${COMMON_V}
in vec3 a_p; in vec4 a_e; uniform vec3 c; out vec3 at; out vec4 e; out float far;
void main() { at = c + a_p; e = a_e; gl_Position = view * vec4(at, 1.0); far = gl_Position.w; }`;
const WATER_F = `${SHARED}${PATTERN}
in vec3 at; in vec4 e; in float far; out vec4 o; uniform float next, close, long_;
void main() {
  float X = e.x, s = e.y, left = e.z, roof = e.w < 0.95 ? e.w : 0.0, h = clamp(s / max(s + left, 1.0), 0.0, 1.0); bool skirt = e.w > 0.95 && e.w < 1.5, back = e.w > 1.5;
  vec3 n = normalize(cross(dFdx(at), dFdy(at))), v = normalize(eye - at); if (dot(n, v) < 0.0) n = -n;
  // Drawn by hand and wet: it creeps up the face and wavers.
  float up = s - time * 2.4, sway = 0.16 * sin(up * 0.35 + X * 0.06) + 0.08 * sin(up * 0.9 - X * 0.13); vec2 p = vec2(X / 8.0 + sway, up / 6.4);
  float w0 = footing(vec2(X / 8.0, s / 6.4)), panel = floor(X / 32.0 + sway * 0.25), k0 = floor(hash(panel + 3.0) * 4.99), k1 = mod(k0 + 1.0 + floor(hash(panel + 9.0) * 3.0), 5.0), k2 = mod(k1 + 2.0, 5.0);
  float a = cut(p, k0, w0), in_ = mix(smoothstep(-w0, w0, figure(p, k0) - 0.085), 0.2, smoothstep(0.16, 0.5, w0)), rim_ = (1.0 - smoothstep(w0, w0 * 2.4 + 0.012, abs(figure(p, k0)))) * (1.0 - smoothstep(0.10, 0.30, w0));
  vec3 c = mix(deep, mid, a); c = mix(c, light, in_ * (0.55 + 0.45 * h));
  if (!back) {
    // The same figures in the ground between, a third the size, and a third of that, and again at one's feet.
    float n1 = 1.0 - smoothstep(60.0, 190.0, far), n2 = 1.0 - smoothstep(20.0, 62.0, far), n3 = 1.0 - smoothstep(8.0, 26.0, far);
    float b1 = cut(p * 3.0, k1, w0 * 3.0), b2 = cut(p * 9.0 + 0.3, k2, w0 * 9.0), b3 = cut(p * 27.0, k0, w0 * 27.0);
    c = mix(c, mix(c, mix(mid, light, 0.35), 0.80), b1 * (1.0 - a) * n1); c = mix(c, mix(c, deep, 0.62), b1 * in_ * n1);
    c = mix(c, mix(c, mix(light, foam, 0.25), 0.46), b2 * (1.0 - in_) * n2); c = mix(c, mix(c, mix(deep, ink, 0.4), 0.55), b2 * in_ * n2);
    c = mix(c, mix(c, mix(deep, ink, 0.5), 0.58), b3 * n3);
  }
  c = mix(c, ink, rim_ * 0.9);
  // Seams: a strip of cream with teeth on both its sides, and a thin line halfway.
  float m = abs(fract(X / 16.0 + sway * 0.5) - 0.5) * 16.0, seam = 8.0 - m, wx = fwidth(X) * 0.7 + 1e-3, tooth = 0.55 * tri(up * 0.55), strip = 1.0 - smoothstep(0.42 + tooth - wx, 0.42 + tooth + wx, seam), thin = 1.0 - smoothstep(0.10, 0.10 + 2.0 * wx, abs(m)), keep = 1.0 - smoothstep(0.7, 3.2, wx);
  c = mix(c, ink, (1.0 - smoothstep(0.62 + tooth - wx, 0.62 + tooth + wx, seam)) * keep * float(!skirt)); c = mix(c, mix(foam, light, 0.25), strip * mix(keep, 0.25, smoothstep(0.7, 3.2, wx)) * float(!skirt)); c = mix(c, hot, (1.0 - smoothstep(0.14, 0.14 + 2.0 * wx, seam)) * keep * float(!skirt)); c = mix(c, ink, thin * keep * 0.8);
  // One face in the light and one not, so that a crest is a crest from afar.
  float lit = smoothstep(-0.12, 0.12, dot(n, normalize(vec3(-0.75, 0.55, 0.2)))); lit = mix(lit, 0.85, smoothstep(0.0, 0.3, roof)); c = mix(mix(c, deep, 0.45), c, lit);
  c = mix(c, c * (0.62 + 0.2 * night), roof);
  // The lip's own border: cloth in brown and cream, teeth and lozenges.
  if (!back && !skirt && roof > 0.25) { float bw = footing(vec2(X / 1.7, left / 1.7)), u = left / 1.7; vec3 b = mix(wood, foam, cut(vec2(X / 1.7, u), 1.0, bw)); b = mix(b, mix(hot, bark, cut(vec2(X / 2.4, u + 0.5), 3.0, bw)), step(1.0, u) * step(u, 2.0)); b = mix(b, mix(wood, foam, cut(vec2(X / 1.7, -u), 1.0, bw)), step(2.0, u)); b = mix(b, ink, smoothstep(0.10 + bw, 0.10, abs(u - 1.0)) + smoothstep(0.10 + bw, 0.10, abs(u - 2.0)) + smoothstep(0.10 + bw, 0.10, abs(u - 3.0))); c = mix(c, b * (0.80 + 0.2 * lit), smoothstep(3.1, 3.05, u) * smoothstep(0.25, 0.4, roof)); }
  // Within the great wave it closes in, and at its end is the light.
  if (long_ > 0.0 && !skirt && !back) { float gone = smoothstep(long_ - 330.0, long_ - 60.0, X); c = mix(c, c * mix(vec3(0.56, 0.54, 0.62), vec3(1.0), night * 0.5), close * smoothstep(120.0, 240.0, X) * (1.0 - gone)); c = mix(c, mix(low, sun, 0.4), close * gone * (0.08 + 0.36 * roof)); }
  if (skirt) c = mix(c, deep, 0.55);
  if (back) c = mix(wood, bark, cut(vec2(X / 3.0, left / 3.0), 0.0, footing(vec2(X / 3.0, left / 3.0))) * 0.8);
  // The crest, cut in scallops, the hem where the ridden face ends, the white water under it.
  float rim = back ? 2.0 : 0.55 + 0.55 * roof, white = rim * (0.35 + 1.3 * hooks(X * 0.8, time * 1.4)) - abs(left);
  if (skirt) white = max(1.1 * (0.5 + 1.3 * hooks(X * 0.5, time * 1.2)) - (-s), 4.5 * hooks(X * 0.16, time * 0.5) - 1.6 - max(0.0, 27.0 + s));
  else if (!back) white = max(white, 0.30 * (0.6 + hooks(X * 1.3, time * 1.4)) - s);
  if (white > -1.0) { vec3 w = mix(foam, mix(foam, light, 0.55), over(0.32 - white) * 0.9); w = mix(w, mix(foam, bark, 0.45), cut(vec2(X * 0.7, white * 0.9), 0.0, footing(vec2(X, s) * 0.8)) * smoothstep(0.8, 1.6, white) * 0.5); c = mix(c, w, over(white)); c = mix(c, ink, stroke(white + 0.06, 0.10) * (1.0 - smoothstep(110.0, 340.0, far))); }
  // The way on is told by its crest and hem.
  c = mix(c, mix(sun, hot, 0.25), next * (1.0 - smoothstep(0.40, 0.65, min(abs(left), skirt || back ? 9.0 : s))) * (0.45 + 0.55 * max(beat, sin(time * 5.0 - X * 0.1))));
  float near_ = length((at - eye) * vec3(1.0, 1.0, 0.6)); c = mix(c, vec3(0.20, 1.0, 0.78), min(1.0, smoothstep(0.5, 1.0, night) * 1.15 * exp(-near_ * 0.20)) * (0.08 + 0.92 * max(in_, a * 0.6)));
  o = vec4(haze(c, far), deepness(far));
}`;

const SEA_V = `${COMMON_V}
in vec2 a; out vec3 at; out float far, heave;
float cusp(float x) { return 1.0 - abs(sin(x)); }
void main() {
  // A swell on a swell on a swell, each a third as long.
  vec2 p = eye.xz + a; float w = 2.3 * cusp(p.y * 0.021 + p.x * 0.055 + time * 0.25) + 0.8 * cusp(p.y * 0.07 - p.x * 0.15 + 1.0 + time * 0.5) + 0.27 * cusp(p.y * 0.23 + p.x * 0.41 + time * 0.9); heave = w - 1.2;
  at = vec3(p.x, ${TILT.toFixed(3)} * p.y - ${HIGH.toFixed(1)} + heave * (0.8 + 0.7 * chop) * (0.6 + smoothstep(60.0, 260.0, abs(a.x)) * 2.0), p.y); gl_Position = view * vec4(at, 1.0); far = gl_Position.w;
}`;
const SEA_F = `${SHARED}${PATTERN}
in vec3 at; in float far, heave; out vec4 o;
void main() {
  float w = heave * 0.55 + 0.5; vec2 p = vec2(at.x / 22.0 + 0.25 * sin(at.z * 0.03), at.z / 13.0 + time * 0.10); float f = footing(vec2(at.x / 22.0, at.z / 13.0));
  vec3 e = mix(deep, mid, over(w - 0.25)); e = mix(e, mix(mid, light, 0.45), over(w - 1.0)); e = mix(e, foam, over(w - 1.62));
  float z = cut(p, 2.0, f) * step(hash(floor(p.y) + 7.0 * floor(p.x / 3.0)), 0.55) * (1.0 - smoothstep(0.10, 0.4, f)); e = mix(e, mix(mid, light, 0.75), z * 0.75);
  e = mix(e, ink, stroke(w - 1.58, 0.035) * (1.0 - smoothstep(80.0, 320.0, far)));
  // The sun's road over the water: lozenges, wider the nearer they lie.
  vec2 q = at.xz - eye.xz; float road = abs(q.x + 0.06 * q.y * sin(time * 0.2)) / (10.0 - q.y * (0.05 + disc * 0.32)), row = fract(at.z / (7.0 - q.y * 0.020) + time * 0.25) - 0.5; e = mix(e, mix(sun, low, 0.35), step(q.y, 0.0) * step(0.01, disc) * over(0.62 * (1.0 - road * road) - abs(row) * 1.5 - 0.16 * hash(floor(at.z / 7.0))) * (1.0 - 0.45 * night));
  o = vec4(haze(e, far), deepness(far));
}`;

// Scrolls stand square to the way one looks and grow only from a rim or a crest.
const SCROLL_V = `${COMMON_V}
in vec3 i_p, i_t, i_n; in float i_v; uniform vec3 c; out vec2 uv; out float d;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); float a = 0.10 * sin(time * 1.8 + i_p.z * 0.05) + 0.10 * beat; vec3 t = i_t * cos(a) + i_n * sin(a), n = i_n * cos(a) - i_t * sin(a), p = c + i_p + t * (q.x - 0.05) + n * (q.y - 0.42);
  uv = vec2((q.x * 0.98 + 0.01 + floor(i_v * 3.99)) / 4.0, (q.y * 0.98 + 0.01) / 4.0); gl_Position = view * vec4(p, 1.0); d = gl_Position.w; if (d < 2.2) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SCROLL_F = `${SHARED}${PATTERN}
in vec2 uv; in float d; uniform sampler2D cards; out vec4 o;
void main() { vec4 t = texture(cards, uv); if (t.a < 0.5) discard; vec3 c = mix(foam, mix(foam, light, 0.62), smoothstep(0.3, 0.7, t.g / t.a)); c = mix(c, ink, smoothstep(0.35, 0.65, t.r / t.a)); o = vec4(haze(c, d), deepness(d)); }`;

// Flat things that turn to whoever looks: palms, torches, flames, a canoe, birds, lanterns.
const CARD_V = `${COMMON_V}
in vec3 i_p; in vec4 i_e; uniform vec3 c, side; out vec2 uv, q; out float d, kind;
void main() {
  q = vec2(gl_VertexID & 1, gl_VertexID >> 1); kind = i_e.y; float big = abs(i_e.x), k = kind, chance = i_e.z * 6.2832; vec3 p = c + i_p, right = side;
  if (k == 7.0) { p += vec3(sin(time * 0.35 + chance) * 26.0, sin(time * 0.8 + chance) * 4.0, cos(time * 0.35 + chance) * 26.0); if (sin(time * 7.0 + chance) > 0.0) k = 8.0; }
  if (k == 10.0) { if (fract(time * 5.0 + i_e.z) > 0.5) k = 11.0; big *= 0.86 + 0.34 * beat + 0.10 * sin(time * 17.0 + chance); }
  if (k == 6.0) p.y += 0.9 * sin(time * 0.9 + chance);
  if (k == 12.0) big *= smoothstep(0.6, 1.0, night); if (k == 13.0) big *= smoothstep(0.05, 0.9, night) * (0.9 + 0.25 * beat);
  p += right * (q.x - 0.5) * big * sign(i_e.x) + vec3(0.0, 1.0, 0.0) * q.y * big; p += right * i_e.w * big * q.y * q.y * sin(time * 1.1 + chance);
  uv = (vec2(mod(k, 4.0), floor(k / 4.0)) + vec2(q.x * 0.98 + 0.01, 0.99 - q.y * 0.98)) / 4.0; gl_Position = view * vec4(p, 1.0); d = gl_Position.w; if (d < 1.4 || big < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const CARD_F = `${SHARED}${PATTERN}
in vec2 uv, q; in float d, kind; uniform sampler2D cards; out vec4 o;
void main() {
  if (kind == 13.0) {
    // Light in a print is a screen of dots that shrink.
    float r = length(q - 0.5) * 2.0; vec2 g = fract(mat2(0.8, 0.6, -0.6, 0.8) * gl_FragCoord.xy / 7.0) - 0.5; if (length(g) > 0.62 * (1.0 - r) || r > 1.0) discard; o = vec4(hot * 0.75 + sun * 0.25, 1.9); return;
  }
  vec4 t = texture(cards, uv); if (t.a < 0.5) discard;
  vec3 A = wood, B = mix(wood, bark, 0.62); bool fire = kind == 10.0 || kind == 12.0;
  if (kind == 4.0 || kind == 5.0) { A = mix(wood, ink, 0.45); B = mix(mix(wood, mid, 0.55), hot, 0.10); } else if (kind == 6.0) { A = hot; B = foam; } else if (kind == 7.0) { A = foam; B = mix(foam, light, 0.5); } else if (kind == 10.0) { A = mix(hot, vec3(1.0, 0.45, 0.08), 0.5); B = vec3(1.0, 0.90, 0.48); } else if (kind == 12.0) { A = mix(hot, sun, 0.25 + 0.4 * beat); B = foam; }
  vec3 c = mix(A, B, smoothstep(0.35, 0.65, t.g / t.a)); c = mix(c, fire ? mix(ink, hot, 0.45) : ink, smoothstep(0.35, 0.65, t.r / t.a)); o = vec4(fire ? c : haze(c, d), deepness(d));
}`;

// The heads. Wood in four flat tones by how it is cut, and what is painted on it.
const HEAD_V = `${COMMON_V}
in vec4 a_p; uniform vec3 c, right, sizes; out vec3 at, own; out float far, what;
void main() { vec3 out_ = vec3(-right.z, 0.0, right.x); own = a_p.xyz; what = a_p.w; at = c + right * a_p.x * sizes.x + vec3(0.0, a_p.y * sizes.y, 0.0) + out_ * a_p.z * sizes.z; gl_Position = view * vec4(at, 1.0); far = gl_Position.w; }`;
const HEAD_F = `${SHARED}${PATTERN}
in vec3 at, own; in float far, what; uniform highp sampler2DArray paint; uniform vec3 right, sizes; uniform float layer, awake, part; out vec4 o;
void main() {
  vec2 uv = vec2(own.x * 0.5 + 0.5, own.y); bool front = own.z > 0.02 || part > 0.5;
  if (layer > 2.5 && part < 0.5) { vec2 k = vec2(own.x / ${(MOUTH.half * 2).toFixed(3)}, (own.y - ${((MOUTH.low + MOUTH.high) / 2).toFixed(4)}) / ${((MOUTH.high - MOUTH.low) / 2).toFixed(4)}); if (pow(abs(k.x), 5.0) + pow(abs(k.y), 5.0) < 1.02) discard; }
  vec3 n = normalize(cross(dFdx(at), dFdy(at))), v = normalize(eye - at); if (dot(n, v) < 0.0) n = -n;
  // Lit from the side, as a stage is: from the left and above, and a little from the torches below.
  float l = dot(n, normalize(vec3(-0.62, 0.52, 0.58))), g = own.y * sizes.y; vec3 c = mix(wood, mix(wood, bark, 0.42), step(0.10, l)); c = mix(c, bark, step(0.42, l)); c = mix(c, mix(bark, low, 0.42), step(0.80, l)); c = mix(c, mix(c, hot, 0.5), (0.35 + night * 0.5 + 0.3 * beat * night) * step(0.35, -n.y) );
  float grain = stroke(fract(own.x * 9.0 + 0.35 * sin(own.y * 13.0) + 0.12 * sin(own.y * 47.0)) - 0.5, 0.05); c = mix(c, mix(c, ink, 0.5), grain * (1.0 - smoothstep(60.0, 260.0, far)));
  if (part > 0.5) { c = what < 0.5 ? mix(hot, foam, cut(vec2(atan(own.y - 0.2775, own.x * 0.4) * 9.0, own.z * 2.0), 1.0, 0.03)) : what < 1.5 ? mix(mix(ink, hot, 0.35), ink, cut(vec2(own.z * 3.0, own.x * 4.0 + own.y * 14.0), 0.0, footing(vec2(own.z * 3.0, own.x * 4.0 + own.y * 14.0)))) : mix(mix(foam, bark, 0.45), foam, step(0.1, l)); c = mix(c, mix(low, sun, 0.5), what > 0.5 && what < 1.5 ? 0.18 * smoothstep(0.6, -0.6, own.z) : 0.0); }
  else if (front) {
    vec4 t = texture(paint, vec3(uv, layer)); vec4 e = clamp((t - 0.5) / max(fwidth(t), vec4(0.02)) * 0.8 + 0.5, 0.0, 1.0);
    float shade = 0.62 + 0.38 * step(0.10, l); c = mix(c, foam * mix(vec3(0.72, 0.62, 0.66), vec3(1.0), step(0.05, l)), e.g); c = mix(c, hot * shade, e.b); c = mix(c, ink, e.r);
    c = mix(c, mix(mix(ink, hot, 0.35), mix(vec3(1.0, 0.86, 0.30), vec3(1.0, 0.97, 0.70), beat), awake * (0.80 + 0.20 * beat)), e.a);
  }
  // Where it stands in the sea there is foam about it.
  float sea = at.y - (${TILT.toFixed(3)} * at.z - ${HIGH.toFixed(1)}), foot = 2.6 * (0.6 + 1.4 * hooks(at.x * 0.25 + at.z * 0.25, time)) - sea + 1.0; c = mix(c, foam, over(foot)); c = mix(c, ink, stroke(foot + 0.12, 0.2));
  o = vec4(haze(c, far * 0.85), deepness(far));
}`;

const SKY_F = `${SHARED}${PATTERN}
uniform vec2 size; uniform vec3 fx, fy, fz; out vec4 o;
float bar(vec2 p, vec2 c, float w, float h) { p -= c; p.x -= clamp(p.x, -w, w); return h - length(p * vec2(1.0, 1.25)); }
void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - size) / size.y; vec3 d = normalize(fz + fx * p.x + fy * p.y); float a = atan(-d.x, -d.z), e = asin(dot(d, normalize(vec3(0.0, 1.0, -${TILT.toFixed(3)}))));
  // Seven inks from the sea up, each with a hand-cut edge.
  float lift = e * 11.0 + 0.42 * sin(a * 5.0 + 1.0) + 0.22 * sin(a * 13.0 + 2.0) - 0.3, n = floor(lift), f = clamp(n / 6.0, 0.0, 1.0); vec3 c = mix(low, top, f); c = mix(mix(low, top, clamp((n - 1.0) / 6.0, 0.0, 1.0)), c, over(fract(lift) - 0.02));
  // Where the sun stands, round on the paper wherever that is, and the rays about it.
  float t_ = tall + ${Math.atan(TILT).toFixed(4)}; vec3 sd = vec3(0.0, sin(t_ - ${(2 * Math.atan(TILT)).toFixed(4)}), -cos(t_ - ${(2 * Math.atan(TILT)).toFixed(4)})); float ahead = dot(sd, fz); vec2 sp = vec2(dot(sd, fx) / dot(fx, fx), dot(sd, fy) / dot(fy, fy)) / max(ahead, 0.05), q = p - sp; float r = length(q), R = disc * (1.0 + 0.035 * beat);
  if (ahead > 0.05) {
    float ray = over(sin(atan(q.y, q.x) * 14.0 + 0.10 * time) - 0.1); c = mix(c, mix(c, mix(sun, low, 0.35), 0.42), ray * rays * step(R, r) * step(0.01, disc));
    c = mix(c, mix(low, sun, 0.55), over(R * 1.18 - r) * step(0.01, disc) * (1.0 - night * 0.7)); vec3 s = sun; float y = (q.y + R) / (2.0 * R), cutline = fract(y * 9.0) - (0.12 + 0.62 * (1.0 - y)); s = mix(s, mix(hot, low, 0.35), stripe * (1.0 - over(cutline + 0.0)) * step(y, 0.72)); c = mix(c, s, over(R - r) * step(0.01, disc));
    if (night > 0.6) { float pits = max(over(0.030 - length(q - vec2(-0.05, 0.05))), max(over(0.020 - length(q - vec2(0.06, 0.02))), over(0.024 - length(q - vec2(0.01, -0.08))))); c = mix(c, mix(sun, bark, 0.35), pits * over(R - r)); }
  }
  if (night > 0.5) { vec2 g = vec2(a, e) * 20.0, i = floor(g); float h = hash(i.x * 3.1 + i.y * 57.0); vec2 k = abs(fract(g) - 0.5 - (h - 0.5) * 0.5); c = mix(c, foam, smoothstep(0.5, 1.0, night) * step(0.72, h) * over(0.11 * h - sqrt(k.x * k.y) - max(k.x, k.y) * 0.4)); }
  // Clouds as they were drawn in sixty-two: long lenses, two inks, one beside the other.
  float b = -1.0, b2 = -1.0; for (int i = 0; i < 7; i++) { float k = float(i); vec2 m = vec2(1.15 * sin(k * 2.4) + 0.02 * sin(time * 0.08 + k), 0.20 + 0.062 * k); float w = 0.16 + 0.08 * cos(k * 3.0); b = max(b, max(bar(vec2(a, e), m, w, 0.012), bar(vec2(a, e), m + vec2(0.05, 0.016), w * 0.55, 0.011))); b2 = max(b2, bar(vec2(a, e), m + vec2(-0.03, -0.012), w * 0.8, 0.010)); }
  c = mix(c, mix(top, ink, 0.35), over(b2) * 0.75); c = mix(c, mix(mix(low, foam, 0.55), mix(top, foam, 0.16), max(night, rain * 0.8)), over(b));
  // The volcano on the horizon. It smokes, and in its hour it wakes.
  vec2 u = vec2(a + 0.50, e); float m = abs(u.x), slope = 0.215 * exp(-pow(m * 3.7, 0.95)) + 0.003 * tri(u.x * 24.0), lipy = 0.158, body = min(slope, lipy + 0.004 * tri(u.x * 60.0));
  float puff = -1.0, puff2 = -1.0; for (int i = 0; i < 7; i++) { float k = float(i), g = fract(k / 7.0 + time * 0.02); vec2 m2 = vec2(0.05 * sin(k * 2.7) * (0.4 + g) + g * 0.24, lipy + 0.03 + g * 0.34); float r2 = 0.020 + 0.075 * g; puff = max(puff, r2 - length(u - m2)); puff2 = max(puff2, r2 * 0.74 - length(u - m2 + vec2(0.012, -0.012) * (1.0 + g))); }
  c = mix(c, mix(hill, ink, 0.35), over(puff)); c = mix(c, mix(mix(hill, top, 0.45), hot, 0.45 * lava), over(puff2));
  if (lava > 0.3) {
    // Fountains of fire, each a bow with a drop at its end.
    float fire = -1.0; for (int i = 0; i < 9; i++) { float k = float(i) - 4.0, g = u.x / (0.022 + 0.030 * abs(k)) * sign(k + 0.01), y = lipy + (0.10 + 0.045 * hash(k + 9.0) + 0.02 * beat) * (1.0 - pow(abs(g - 1.0), 2.0)); fire = max(fire, g > -0.05 && g < 2.42 ? 0.0055 - abs(u.y - y) * 0.6 : -1.0); } fire = max(fire, u.y < lipy - 0.01 ? -1.0 : 0.030 * (1.0 - (u.y - lipy) / (0.15 + 0.03 * beat)) - abs(u.x + 0.004 * sin(u.y * 90.0 + time * 9.0)));
    c = mix(c, hot, over(fire + 0.004) * step(0.03, u.y) * smoothstep(0.3, 0.8, lava)); c = mix(c, vec3(1.0, 0.86, 0.42), over(fire - 0.0012) * step(0.03, u.y) * smoothstep(0.3, 0.8, lava));
  }
  vec3 rock = mix(hill, ink, 0.25); rock = mix(rock, mix(hill, bark, 0.45), over(sin(u.x * 46.0 + 3.0 * sin(u.y * 40.0)) - 0.2) * step(u.x, 0.02));
  float run = 0.0075 * (1.0 + (lipy - u.y) * 9.0) - abs(tri(u.x * 7.5 * (0.10 / max(0.03, lipy + 0.05 - u.y)) + 0.25 + 0.10 * sin(u.y * 70.0)) - 0.5) * 0.06; rock = mix(rock, mix(hot, vec3(1.0, 0.8, 0.35), step(0.5, fract(u.y * 26.0 + time * 0.8))), over(run) * smoothstep(0.08, 0.6, lava) * step(0.05, u.y)); c = mix(c, rock, over(body - e)); c = mix(c, ink, (1.0 - smoothstep(0.0012, 0.003, abs(body - e))) * step(m, 0.7));
  float isles = 0.012 + 0.020 * max(0.0, sin(a * 3.0 + 0.6)) + 0.010 * max(0.0, sin(a * 11.0)) + 0.005 * tri(a * 40.0) * step(0.2, sin(a * 11.0)); c = mix(c, mix(hill, ink, 0.45), over(isles - e));
  if (rain > 0.0) { float w = floor(time * 1.3), h = hash(w), z = fract(time * 1.3), x = a - (h - 0.5) * 1.5, y = e; for (int i = 0; i < 3; i++) x += (tri(y * (6.0 + 9.0 * float(i)) + h * 5.0 + float(i)) - 0.5) * 0.10 / float(i + 1); float bolt = over(0.004 + 0.010 * y - abs(x)) * step(0.02, y); c = mix(c, foam, rain * step(0.55, hash(w + 5.0)) * step(z, 0.22) * max(bolt, 0.04)); }
  o = vec4(c, 1.3);
}`;
// Torn water as commas that lie the way they fly; and one in five is a flower, off somebody's lei.
const DOT_V = `${COMMON_V}
in vec4 a_p; in vec3 a_v; uniform vec2 size; out float d, r, side, which; out vec2 way;
void main() {
  gl_Position = view * vec4(a_p.xyz, 1.0); d = gl_Position.w; vec4 on = view * vec4(a_p.xyz + a_v * 0.03, 1.0); way = (on.xy / max(on.w, 0.1) - gl_Position.xy / max(d, 0.1)) * size; way = length(way) > 1e-3 ? normalize(way) : vec2(1.0, 0.0);
  float k = fract(abs(a_p.w) * 971.0); which = a_p.w < 0.0 ? 1.0 + floor(k * 2.99) : 0.0; r = clamp(abs(a_p.w) * size.y / d * (which > 0.0 ? 2.4 : 1.0), 1.5, size.x / 1280.0 * (which > 0.0 ? 22.0 : 4.0 + 5.0 * k)); side = k > 0.5 ? 1.0 : -1.0; gl_PointSize = r;
}`;
const DOT_F = `${SHARED}
in float d, r, side, which; in vec2 way; out vec4 o;
void main() {
  vec2 q = gl_PointCoord * vec2(2.0, -2.0) - vec2(1.0, -1.0);
  if (which > 0.0) {
    float a = atan(q.y, q.x) + time * side * 3.0, l = length(q), petal = which < 1.5 ? 0.62 + 0.34 * abs(sin(a * 2.5)) : 0.46 + 0.50 * abs(sin(a * 2.5)); if (l > petal) discard;
    vec3 c = which < 1.5 ? hot : which < 2.5 ? foam : mix(hot, foam, 0.45), m = which < 1.5 ? mix(ink, hot, 0.4) : vec3(1.0, 0.76, 0.2); c = mix(m, c, smoothstep(0.26, 0.34, l)); o = vec4(mix(c, ink, smoothstep(petal - 3.6 / r, petal - 2.0 / r, l) * step(8.0, r)), 2.0); return;
  }
  q = vec2(dot(q, way), dot(q, vec2(-way.y, way.x)));
  float t = clamp((0.42 - q.x) / 1.35, 0.0, 1.0), l = length(vec2(max(q.x - 0.42, 0.0), q.y - side * 0.5 * t * t)) - 0.54 * pow(1.0 - t, 0.8); if (l > 0.0) discard;
  o = vec4(mix(mix(foam, vec3(0.3, 1.0, 0.8), night * 0.6), ink, smoothstep(-2.6 / r, -1.4 / r, l) * step(5.0, r)), 2.0);
}`;
const PRINT_F = `${SHARED}${PATTERN}
uniform sampler2D scene; uniform highp sampler2DArray paint; uniform vec2 size; uniform float hurt, mask; out vec4 o;
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = i.x + i.y * 157.0; return mix(mix(hash(a), hash(a + 1.0), f.x), mix(hash(a + 157.0), hash(a + 158.0), f.x), f.y); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), last = ivec2(size) - 1; float k = size.y / 800.0; vec2 m = gl_FragCoord.xy / k;
  // The colours were printed a hair beside the lines.
  vec4 c = texelFetch(scene, p, 0); vec3 col = texelFetch(scene, clamp(p + ivec2(round(vec2(1.6, -1.2) * k)), ivec2(0), last), 0).rgb; if (c.a > 1.32) col = c.rgb;
  // A brush line, thick and thin.
  int r = int(round(k * (1.0 + 1.1 * grain(m * 0.022)))); r = max(r, 1);
  float a = texelFetch(scene, min(p + ivec2(r, 0), last), 0).a, b = texelFetch(scene, max(p - ivec2(r, 0), ivec2(0)), 0).a, d = texelFetch(scene, min(p + ivec2(0, r), last), 0).a, e = texelFetch(scene, max(p - ivec2(0, r), ivec2(0)), 0).a;
  // Flecks carry their own ink; the pass draws none about them.
  if (a > 1.32) a = c.a; if (b > 1.32) b = c.a; if (d > 1.32) d = c.a; if (e > 1.32) e = c.a;
  col = mix(col, ink, smoothstep(0.012, 0.03, max(abs(a + b - 2.0 * c.a), abs(d + e - 2.0 * c.a))) * step(c.a, 1.25) * 0.94);
  vec2 q = gl_FragCoord.xy / size;
  if (rain > 0.0) { vec2 w = m; w.x += w.y * 0.42; float n = floor(w.x / 8.0), h = hash(n), y = fract(w.y / 420.0 + time * (2.4 + h) + h * 7.0); col = mix(col, mix(light, foam, 0.5), rain * step(0.60, h) * step(abs(fract(w.x / 8.0) - 0.5), 0.10) * step(y, 0.20) * 0.6); }
  // Velvet and card: a fine tooth, and specks where the ink did not take.
  float g = grain(m * 1.1), s = grain(m * 0.42 + 40.0); col *= 0.955 + 0.075 * g; col = mix(col, foam, step(0.965, s) * step(0.55, g) * 0.16);
  // After a fall a mask flies at one out of a splash of cloth.
  if (hurt > 0.0) {
    vec2 z = (q - 0.5) * vec2(size.x / size.y, 1.0); float l = length(z), t = atan(z.y, z.x), edge = 0.36 + 0.5 * hurt - 0.10 * tri(t * 2.5465) - 0.04 * tri(t * 7.6394); vec2 u = vec2(t * 3.8197, l * 9.0 - time * 3.0); float fw = 0.05;
    vec3 cloth = mix(wood, foam, cut(u, 1.0, fw)); cloth = mix(cloth, mix(hot, foam, cut(u * vec2(1.0, 1.0), 3.0, fw)), step(1.0, mod(floor(u.y), 3.0))); cloth = mix(cloth, ink, step(abs(fract(u.y) - 0.5), 0.5) * smoothstep(0.44, 0.47, abs(fract(u.y) - 0.5)));
    float band = step(l, edge) * step(0.24 + 0.22 * hurt, l + 0.08 * tri(t * 5.093)); col = mix(col, cloth, band * step(0.12, hurt)); col = mix(col, ink, step(abs(l - edge), 0.007) * step(0.12, hurt));
    vec2 f = z / (0.30 + 0.62 * hurt) + vec2(0.0, 0.02); if (abs(f.x) < 0.42 * (0.9 + 0.1 * smoothstep(-0.5, -0.38, f.y)) && abs(f.y) < 0.5) { vec4 v = step(0.5, texture(paint, vec3(f.x / 0.84 + 0.5, f.y + 0.5, mask))); vec3 face = mix(bark, wood, step(0.0, f.x)); face = mix(face, foam, v.g); face = mix(face, hot, v.b); face = mix(face, ink, v.r); face = mix(face, sun, v.a); col = mix(col, face, step(0.12, hurt)); if (abs(f.x) > 0.408 || abs(f.y) > 0.49) col = mix(col, ink, step(0.12, hurt)); }
  }
  // The card's edge: cream, round at the corners, with a row of red teeth along it.
  vec2 half_ = size / k * 0.5, w = half_ - abs(m - half_), z = max(28.0 - w, 0.0); float in_ = 16.0 - length(z), out_ = min(w.x, w.y), along_ = w.x < w.y ? m.y : m.x;
  vec3 card = mix(vec3(0.97, 0.91, 0.78), vec3(0.78, 0.70, 0.58), night * 0.8) * (0.96 + 0.06 * g); card = mix(card, hot, step(out_, 9.0 * (1.0 - tri(along_ / 12.0))) * step(14.0, max(w.x, w.y)));
  col = mix(ink, col, smoothstep(1.6, 2.6, in_)); col = mix(card, col, smoothstep(-0.6, 0.6, in_));
  o = vec4(col, 1.0);
}`;

export async function painter(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This game needs WebGL2.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This game needs pictures of half floats.');
  const P = { sky: program(gl, COVER, SKY_F), sea: program(gl, SEA_V, SEA_F, ['a']), water: program(gl, WATER_V, WATER_F, ['a_p', 'a_e']), scroll: program(gl, SCROLL_V, SCROLL_F, ['i_p', 'i_t', 'i_n', 'i_v']), card: program(gl, CARD_V, CARD_F, ['i_p', 'i_e']), head: program(gl, HEAD_V, HEAD_F, ['a_p']), dot: program(gl, DOT_V, DOT_F, ['a_p', 'a_v']), print: program(gl, COVER, PRINT_F) };
  await settled(gl, Object.values(P));
  const make = (sizes, data, faces, each = 0) => {
    const m = { vao: gl.createVertexArray(), v: gl.createBuffer(), i: faces && gl.createBuffer(), n: faces?.length ?? 0 }, all = sizes.reduce((a, b) => a + b) * 4; let from = 0;
    gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.v); if (data) gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, all, from); if (each) gl.vertexAttribDivisor(i, 1); from += s * 4; });
    if (faces) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(faces), gl.STATIC_DRAW); }
    gl.bindVertexArray(null); return m;
  };
  const corners = [], faces = [], W = 90, H = 150;
  for (let i = 0; i <= W; i++) for (let j = 0; j <= H; j++) { const u = i / W * 2 - 1; corners.push(Math.sign(u) * (Math.abs(u) * 130 + Math.abs(u) ** 3 * 1300), 60 - j * 2.6 - (j / H) ** 3 * 1300); if (i < W && j < H) { const a = i * (H + 1) + j; faces.push(a, a + H + 1, a + 1, a + 1, a + H + 1, a + H + 2); } }
  const sea = make([2], corners, faces), dots = make([4, 3]), carved = heads(), skulls = carved.shapes.map((two) => two.map((s) => make([3], s.data, s.faces))), maw = make([4], carved.maw.data, carved.maw.faces);
  const cards = gl.createTexture(), drawn = atlas(); gl.bindTexture(gl.TEXTURE_2D, cards); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  // As plain numbers: handed over as a canvas, some browsers change red for blue.
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, drawn.width, drawn.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(drawn.getContext('2d').getImageData(0, 0, drawn.width, drawn.height).data.buffer)); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const paint = gl.createTexture(), kind = gl.TEXTURE_2D_ARRAY; gl.bindTexture(kind, paint); gl.texImage3D(kind, 0, gl.RGBA8, SIZE, SIZE, LAYERS, 0, gl.RGBA, gl.UNSIGNED_BYTE, flipped(carved.paint)); gl.generateMipmap(kind); gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(kind, k, gl.CLAMP_TO_EDGE);
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic'); if (sharp) gl.texParameterf(kind, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);

  let w = 0, h = 0, most = 2e6, slow = 0, soft, hard, scene, colour, depth, now, set, view = new Float32Array(16);
  const fit = () => {
    const k = Math.min(devicePixelRatio, Math.sqrt(most / (innerWidth * innerHeight))), W = Math.max(8, Math.round(innerWidth * k)), H = Math.max(8, Math.round(innerHeight * k));
    if (W === w && H === h) return;
    canvas.width = w = W; canvas.height = h = H;
    for (const b of [colour, depth]) if (b) gl.deleteRenderbuffer(b);
    if (scene) { gl.deleteTexture(scene); gl.deleteFramebuffer(soft); gl.deleteFramebuffer(hard); }
    soft = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, soft);
    colour = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, colour); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colour);
    depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    scene = picture(gl, gl.RGBA16F, w, h); hard = target(gl, [scene]);
  };
  const v3 = (n, v) => { if (now[n]) gl.uniform3f(now[n], v[0], v[1], v[2]); }, f1 = (n, x) => { if (now[n]) gl.uniform1f(now[n], x); };
  const hold = (n, unit, what, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(what, t); gl.uniform1i(now[n], unit); };
  const use = (p) => {
    gl.useProgram(p.p); now = p.at;
    if (now.view) gl.uniformMatrix4fv(now.view, false, view);
    v3('eye', set.cam.eye); f1('time', set.time); f1('beat', set.beat);
    for (const k of COLOURS) v3(k, set.look[k]); for (const k of AMOUNTS) f1(k, set.look[k]);
    if (now.size) gl.uniform2f(now.size, w, h);
  };
  return {
    /** A ramp's water and all that stands about it, on the card. */
    bring(route, ramp) { const { data, faces: f } = water(route, ramp), c = scrolls(route, ramp), a = about(route, ramp); ramp.water = make([3, 4], data, f); ramp.scrolls = make([3, 3, 3, 1], c, null, 1); ramp.scrolls.n = c.length / 10; ramp.cards = make([3, 4], a.flat, null, 1); ramp.cards.n = a.flat.length / 7; ramp.heads = a.heads; },
    drop(ramp) { for (const m of [ramp.water, ramp.scrolls, ramp.cards]) if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.v); if (m.i) gl.deleteBuffer(m.i); } },
    /** `s`: cam { eye, f, u, wide }, look (an hour), time, beat (1 on the beat, then less), close (how far one is within the great wave), ramps, next (the one to go to). */
    begin(s, dt) {
      slow += ((dt > 0.021 ? 1 : 0) - slow) * 0.03; if (slow > 0.6 && most > 6e5) { most *= 0.78; slow = 0; }
      fit(); set = s;
      const { eye: e, f, u, wide } = s.cam, r = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], y = 1 / Math.tan(wide / 2), x = y * h / w, n = 0.2, z = 2600, a = -(z + n) / (z - n), b = -2 * z * n / (z - n), d = (v) => v[0] * e[0] + v[1] * e[1] + v[2] * e[2];
      view.set([r[0] * x, u[0] * y, -f[0] * a, f[0], r[1] * x, u[1] * y, -f[1] * a, f[1], r[2] * x, u[2] * y, -f[2] * a, f[2], -d(r) * x, -d(u) * y, d(f) * a + b, -d(f)]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, soft); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      use(P.sky); v3('fx', r.map((v) => v / y)); v3('fy', u.map((v) => v / y)); v3('fz', f); cover(gl);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      use(P.water); for (const m of s.ramps) if (m.water) { v3('c', m.line[0].p); f1('next', m === s.next ? 1 : 0); f1('close', s.close); f1('long_', m.barrel ? m.long : 0); gl.bindVertexArray(m.water.vao); gl.drawElements(gl.TRIANGLES, m.water.n, gl.UNSIGNED_INT, 0); }
      use(P.head); hold('paint', 1, kind, paint);
      for (const m of s.ramps) for (const q of m.heads ?? []) {
        const v = [q.p[0] - e[0], q.p[1] + q.high / 2 - e[1], q.p[2] - e[2]], on = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], far = Math.hypot(...v), off = Math.abs(v[0] * r[0] + v[1] * r[1] + v[2] * r[2]), skull = skulls[q.which][far > (q.which === 3 ? 420 : 210) ? 1 : 0];
        // Not what is behind one, or out of the picture, or lost in the haze.
        if (on < -q.wide || off > Math.max(on, 0) / x + q.wide * 1.7 + 12 || (far > 1250 && q.which !== 3)) continue;
        v3('c', q.p); v3('right', q.right); gl.uniform3f(now.sizes, q.wide, q.high, q.which === 3 ? 27 : q.wide * 0.9); f1('layer', q.which); f1('awake', q.which === 3 ? Math.max(0.6, s.close) : Math.max(0.18 + 0.4 * set.look.night, Math.min(1, 1.9 - far / 170))); f1('part', 0);
        gl.bindVertexArray(skull.vao); gl.drawElements(gl.TRIANGLES, skull.n, gl.UNSIGNED_INT, 0);
        if (q.which === 3) { f1('part', 1); gl.bindVertexArray(maw.vao); gl.drawElements(gl.TRIANGLES, maw.n, gl.UNSIGNED_INT, 0); }
      }
      use(P.sea); gl.bindVertexArray(sea.vao); gl.drawElements(gl.TRIANGLES, sea.n, gl.UNSIGNED_INT, 0);
      use(P.scroll); hold('cards', 0, gl.TEXTURE_2D, cards); for (const m of s.ramps) if (m.scrolls?.n) { v3('c', m.line[0].p); gl.bindVertexArray(m.scrolls.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.scrolls.n); }
      const level = Math.hypot(r[0], r[2]) || 1; use(P.card); hold('cards', 0, gl.TEXTURE_2D, cards); v3('side', [r[0] / level, 0, r[2] / level]); for (const m of s.ramps) if (m.cards?.n) { v3('c', m.line[0].p); gl.bindVertexArray(m.cards.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.cards.n); }
    },
    /** Seven numbers each: a place, a size (less than nothing for a flower), a speed. */
    dots(data, n) { if (!n) return; use(P.dot); gl.bindVertexArray(dots.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dots.v); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 7), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, n); },
    /** The print. `hurt`: how near the mask is that flies at one after a fall; `mask`: which. */
    end(hurt, mask) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, soft); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, hard); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST);
      use(P.print); f1('hurt', hurt); f1('mask', mask); hold('scene', 0, gl.TEXTURE_2D, scene); hold('paint', 1, kind, paint); cover(gl);
    },
  };
}
/** Rows from the foot up, as the card reads them. */
function flipped(d) { const o = new Uint8Array(d.length), row = SIZE * 4; for (let k = 0; k < LAYERS; k++) for (let y = 0; y < SIZE; y++) { const from = (k * SIZE + y) * row; o.set(d.subarray(from, from + row), (k * SIZE + SIZE - 1 - y) * row); } return o; }
