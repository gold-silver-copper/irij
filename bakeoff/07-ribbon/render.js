// How it looks: a dark sea that mirrors, one great moon, black growths against
// its haze, ramps edged with light, and those of light that one has drawn.

import { bind, cover, COVER, picture, program, settled, target } from '../shared/gl.js';
import { CORNER } from './growth.js';
import { POINT } from './ink.js';
import { normal, right, STEEP } from './surf.js';

const MOST = 2.0e6;
/** Haze, height, moon, and the blossom's deep colour, for each great plant in turn. */
const MOODS = [
  [[0.040, 0.064, 0.118], [0.0030, 0.0055, 0.017], [0.95, 0.80, 0.60], [0.95, 0.17, 0.13]],
  [[0.088, 0.042, 0.066], [0.0085, 0.0035, 0.014], [1.00, 0.66, 0.52], [0.98, 0.42, 0.10]],
  [[0.028, 0.076, 0.082], [0.0020, 0.0075, 0.013], [0.86, 0.92, 0.74], [0.92, 0.20, 0.34]],
  [[0.066, 0.054, 0.112], [0.0060, 0.0038, 0.018], [0.92, 0.84, 0.90], [0.80, 0.26, 0.62]],
];

const AIR = `
uniform vec3 eye, moon, haze, zenith, glow, deep; uniform float time;
vec3 sky(vec3 d) {
  float h = max(d.y, 0.0), m = max(dot(d, moon), 0.0);
  vec3 c = mix(haze, zenith, 1.0 - exp(-h * 4.6));
  return c + (glow * 0.13 * pow(m, 48.0) + haze * (0.85 + glow * 0.5) * pow(m, 7.0)) * exp(-h * 1.6);
}
float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
float fog(float far) { return 1.0 - exp(-pow(far * 0.00092, 1.4)); }
vec3 into(vec3 c, vec3 at) { vec3 d = at - eye; float far = length(d); d /= far; d.y = abs(d.y) * 0.4; return mix(c, sky(normalize(d)), fog(far)); }
`;
const SKY = `${AIR} uniform mat4 back; in vec2 uv; out vec4 o;
void main() {
  vec4 q = back * vec4(uv, 1, 1); vec3 d = normalize(q.xyz / q.w - eye);
  d.y = max(d.y, -0.02);
  vec3 c = sky(d);
  float a = acos(clamp(dot(d, moon), -1.0, 1.0)), r = 0.235;
  vec3 x = normalize(cross(moon, vec3(0, 1, 0))), y = cross(x, moon);
  vec2 p = vec2(dot(d, x), dot(d, y)) / r;
  float disc = smoothstep(r, r - 0.0025, a);
  float n = noise(p * 2.1 + 3.0) * 0.55 + noise(p * 4.7) * 0.28 + noise(p * 11.0) * 0.17;
  float rise = smoothstep(-0.05, 0.42, d.y);
  c = mix(c, glow * (0.30 + 0.17 * smoothstep(0.36, 0.62, n)), disc * (0.30 + 0.70 * rise));
  c += glow * 0.06 * smoothstep(0.006, 0.0, abs(a - r * 1.23)) * rise;
  vec3 g = abs(d); vec2 s = g.x > g.z ? d.yz / g.x : d.xy / g.z; s *= 90.0;
  float star = hash(floor(s) + (g.x > g.z ? 7.0 : 0.0));
  c += (1.0 - disc) * step(0.985, star) * smoothstep(0.16, 0.0, length(fract(s) - 0.5)) * smoothstep(0.05, 0.5, d.y) * vec3(0.9, 0.95, 1.0) * (0.3 + 0.7 * fract(star * 977.0));
  o = vec4(c, 1);
}`;

const GROW_V = `${AIR} uniform mat4 view; uniform float flip;
in vec3 a, b, n; in vec3 what; in vec4 where, turn, life;
out vec3 at, normal; out vec2 kind; out float lit, edge;
vec3 rot(vec3 v) { return v + 2.0 * cross(turn.xyz, cross(turn.xyz, v) + turn.w * v); }
void main() {
  float r = what.x, t = what.y, k = smoothstep(t - 0.07, t + 0.05, life.x * 1.08);
  lit = smoothstep(t - 0.02, t + 0.04, life.y * 1.1) * step(0.002, life.y);
  edge = lit * (1.0 - smoothstep(t + 0.04, t + 0.22, life.y * 1.1));
  bool petal = what.z > 0.5 && what.z < 1.5;
  float open = petal ? mix(0.30, 1.0, lit) * (1.0 + 0.7 * edge) : 1.0;
  vec3 p = mix(a, b, k);
  float sway = petal || what.z < 0.5 ? 1.0 : 0.0;
  p += sway * 0.004 * length(b) * vec3(sin(time * 0.7 + b.y * 0.07 + life.z * 9.0), 0.0, cos(time * 0.6 + b.x * 0.06 + life.z * 5.0));
  vec3 q = where.xyz + rot(p + n * r * k * open) * where.w;
  normal = rot(petal ? n + vec3(0.001) : n); kind = vec2(what.z, length(n) * (petal ? 1.0 : 0.0) + life.z * 10.0);
  at = q; q.y *= flip; gl_Position = view * vec4(q, 1);
}`;
const GROW_F = `${AIR} uniform float flip; in vec3 at, normal; in vec2 kind; in float lit, edge; out vec4 o;
void main() {
  if (flip < 0.0 && at.y < 0.0) discard;
  vec3 v = normalize(at - eye), n = normalize(normal), c;
  float back = pow(max(dot(v, moon), 0.0), 3.0), rim = pow(1.0 - abs(dot(n, v)), 2.5), seed = floor(kind.y * 0.1 * 97.0);
  float side = max(dot(n, moon), 0.0);
  if (kind.x < 0.5) {
    c = haze * (0.03 + 0.30 * rim) + glow * (0.02 * side + 0.10 * rim * back);
    c += lit * mix(deep * 0.16, glow * 0.22, 0.3 + 0.7 * rim) + edge * glow * 1.3;
  } else if (kind.x < 1.5) {
    float h = fract(kind.y); // Pale at the heart, deep at the tip.
    vec3 p = mix(glow * 1.05, deep * 1.15, smoothstep(0.05, 0.75, h));
    c = mix(haze * 0.22 + deep * 0.012, p * (0.62 + 0.38 * abs(dot(n, moon))), lit) + edge * mix(glow, deep, 0.3) * 1.3;
  } else c = glow * 2.7;
  o = vec4(into(c, at), 1);
}`;

const INK_V = `${AIR} uniform mat4 view; uniform float flip, halo, tall, now;
in vec3 p, side; in vec4 how;
out vec3 at; out vec4 mark; out float thin;
void main() {
  float e = gl_VertexID % 2 == 0 ? -1.0 : 1.0, half_ = how.x, far = length(p - eye);
  vec3 v = (p - eye) / max(far, 0.01), s = side;
  // Never thinner than a hair of the picture, and fainter instead.
  float least = far * 0.8 / tall, w = half_ <= 0.0 ? 0.0 : max(half_, least);
  thin = half_ / max(w, 1e-4);
  // Seen on its edge a stroke has no width; it is given a hair of it across the view.
  vec3 q = s - v * dot(s, v); float face = length(q); q = face > 0.001 ? q / face : normalize(cross(v, vec3(0.3, 1, 0.1)));
  vec3 out_ = q * max(w * face, half_ <= 0.0 ? 0.0 : least) + v * dot(s, v) * w;
  if (halo > 0.0) out_ = half_ <= 0.0 ? vec3(0) : q * (w * 2.0 + halo);
  at = p + out_ * e; mark = vec4(e, how.yzw);
  vec3 g = at; g.y *= flip; gl_Position = view * vec4(g, 1);
}`;
const INK_F = `${AIR} uniform float halo, now, flip; in vec3 at; in vec4 mark; in float thin; out vec4 o;
void main() {
  if (flip < 0.0 && at.y < 0.0) discard;
  float age = now - mark.z, x = abs(mark.x), hot = mark.w * exp(-age * 0.7), old = exp(-age * 0.02), far = length(at - eye), air = 1.0 - 0.6 * fog(far);
  vec3 c = mix(glow * 1.15, mix(deep, glow, 0.45 + 0.55 * old) * 1.35, mark.w) + glow * hot * 1.6;
  if (age < 0.0) discard;
  if (halo > 0.0) { float g = (1.0 - x) * (1.0 - x); o = vec4(c * g * (0.06 + mark.w * 0.07 + 0.30 * hot) * air * smoothstep(3.0, 22.0, far) * sqrt(thin), 0); return; }
  float a = thin * air * smoothstep(1.0, 0.7, x) * smoothstep(5.0, 30.0, far); // Near by the ramp has an edge of its own. o = vec4(c * a, a * 0.9);
}`;
// A ramp. Standing ones are slate in the moon's light with lit edges and lines across; one's own is hairs of light.
const RAMP_V = `${AIR} uniform mat4 spin; uniform vec3 base; in vec4 where; in vec3 n; in vec2 how; out vec3 at, face; out vec3 mark; void main() { vec3 p = where.xyz + base; at = p + eye; face = n; mark = vec3(where.w, how); gl_Position = spin * vec4(p, 1); }`;
const RAMP_F = `${AIR} uniform float own, long_, now, wide_, feet; in vec3 at, face, mark; out vec4 o;
float band(float v, float w, float half_) { return smoothstep(w, 0.0, abs(v) - half_); }
void main() {
  float age = now - mark.z; if (age < 0.0) discard;
  vec3 v = at - eye; float far = length(v), x = abs(mark.y), w = fwidth(mark.x), xw = fwidth(mark.y), top = -dot(v, face); v /= far;
  float five = (fract(mark.x / 6.0 + 0.5) - 0.5) * 6.0, wide = (fract(mark.x / 30.0 + 0.5) - 0.5) * 30.0, lines = band(five, w, 0.05) * 0.34 * smoothstep(2.4, 0.5, w), broad = band(wide, w, 0.16) * smoothstep(9.0, 2.0, w);
  float edge = band(x - 1.0, xw, 0.014) + band(x, xw, 0.014) * 1.4 + band(mark.x, w, 0.14) + band(mark.x - long_, w, 0.14) * (1.0 - own), moonlit = max(dot(face, moon), 0.0), rim = pow(1.0 - abs(dot(face, v)), 3.0);
  vec3 c;
  if (own > 1.5) { // The ghost of a stroke: its lines alone, broken, going on ahead.
    if (edge + lines * 2.0 + broad < 0.25 || fract(mark.x / 5.0 - now * 1.6) > 0.62) discard;
    o = vec4(into(glow * (0.9 + 0.5 * sin(now * 5.0)), at), 1); return;
  }
  if (own < 0.5) {
    // Veins of ink run down the slope with twigs and buds, which open and glow round one's feet.
    float ds = mark.x - feet, L = ds < 0.0 ? smoothstep(-110.0, -8.0, ds) : smoothstep(46.0, 6.0, ds), aa = max(xw * wide_, 0.02), vein = 0.0, bud = 0.0, heart = 0.0, side = mark.y < 0.0 ? 3.7 : 0.0;
    for (int i = 0; i < 3; i++) {
      float n = float(i), m = (n + 0.5) / 3.0 + 0.055 * sin(mark.x * 0.105 + n * 2.1 + side) + 0.022 * sin(mark.x * 0.41 + n * 4.0 + side), t = mark.x / 7.0 + n * 0.37 + side, u = fract(t), g = mod(floor(t), 2.0) < 0.5 ? 1.0 : -1.0, d = x - m;
      vein = max(vein, smoothstep(aa, 0.0, abs(d) * wide_ - 0.10 - 0.05 * sin(mark.x * 0.8 + n)));
      vein = max(vein, smoothstep(aa, 0.0, abs(d - g * u * u * 0.12) * wide_ - 0.055 * (1.4 - u)) * step(u, 0.93));
      vec2 b = vec2((u - 0.93) * 7.0, (d - g * 0.104) * wide_); float r = length(b), open = 0.26 + 0.62 * L * (0.72 + 0.28 * cos(atan(b.y, b.x) * 5.0));
      bud = max(bud, smoothstep(aa, 0.0, r - open)); heart = max(heart, smoothstep(aa, 0.0, r - 0.16));
    }
    float quiet = smoothstep(210.0, 60.0, far);
    c = haze * (0.80 + 0.6 * rim) + glow * (0.045 + 0.20 * moonlit); c *= mix(0.55, 1.0, smoothstep(4.0, 80.0, far));
    c = mix(c, haze * 0.22 + deep * 0.20 * L, vein * quiet * 0.8); c = mix(c, mix(haze * 0.30, deep * 0.62, L), bud * quiet); c = mix(c, glow * 0.8, heart * L * quiet); if (top < 0.0) c = haze * 0.30;
    c += glow * (lines * 0.55 + broad * 0.75 + edge * 1.05) * (top < 0.0 ? 0.35 : 1.0);
  } else {
    float hairs = noise(vec2(mark.y * 13.0 + 40.0, mark.x * 0.030)) * 0.6 + noise(vec2(mark.y * 41.0, mark.x * 0.07)) * 0.4, hot = exp(-age * 1.1), old = exp(-age * 0.02);
    vec3 light = mix(mix(deep, glow, 0.35), glow, 0.35 + 0.65 * old);
    float close = smoothstep(70.0, 6.0, far); // Under one's feet it must not blind.
    c = light * (0.07 + 0.60 * smoothstep(0.34, 0.74, hairs)) * mix(1.0, 0.36, close) + haze * 0.35 * close; if (top < 0.0) c *= 0.32;
    c += light * (lines * 0.5 + broad * 0.7) * mix(0.8, 0.5, close); c += light * edge * mix(1.1, 0.75, close) + glow * hot * 0.5 * (1.0 - close);
  }
  o = vec4(into(c, at), 1);
}`;

const SEA_V = `${AIR} uniform mat4 view; out vec3 at;
void main() { float r = pow(float(gl_VertexID / 2 % 32) / 31.0, 3.0) * 6000.0; int ring = gl_VertexID / 64; float a = float(ring + gl_VertexID % 2) / 48.0 * 6.2831853; at = vec3(eye.x + cos(a) * r, 0.0, eye.z + sin(a) * r); gl_Position = view * vec4(at, 1); }`;
const SEA_F = `${AIR} uniform sampler2D mirror; uniform vec2 size; uniform vec4 rings[6]; in vec3 at; out vec4 o;
vec2 swell(vec2 p) { float e = 0.6; vec2 q = p * 0.045; float t = time * 0.35;
  float a = noise(q + t) + 0.5 * noise(q * 2.7 - t * 1.3), b = noise(q + vec2(e, 0) + t) + 0.5 * noise((q + vec2(e, 0)) * 2.7 - t * 1.3), c = noise(q + vec2(0, e) + t) + 0.5 * noise((q + vec2(0, e)) * 2.7 - t * 1.3);
  return vec2(b - a, c - a); }
void main() {
  vec3 d = at - eye; float far = length(d); d /= far;
  vec2 s = swell(at.xz) * exp(-far * 0.0022); float crest = 0.0;
  for (int i = 0; i < 6; i++) { float r = length(at.xz - rings[i].xy), a = time - rings[i].z, w = r - a * 26.0, k = rings[i].w * exp(-a * 0.8) * exp(-w * w * 0.02) * step(0.0, a); crest += k * (0.5 + 0.5 * cos(w * 1.3)); s += k * sin(w * 1.3) * (at.xz - rings[i].xy) / max(r, 1.0); }
  vec2 uv = gl_FragCoord.xy / size + s * vec2(0.035, 0.09);
  float f = mix(0.10, 1.0, pow(1.0 - clamp(-d.y, 0.0, 1.0), 4.0));
  vec3 c = mix(zenith * 0.6, texture(mirror, clamp(uv, 0.002, 0.998)).rgb, f * 0.9);
  c += glow * crest * 0.9;
  o = vec4(mix(c, sky(normalize(vec3(d.x, 0.01, d.z))), smoothstep(0.35, 1.0, fog(far * 0.8))), 1);
}`;

const DOT_V = `${AIR} uniform mat4 view; uniform vec3 drift; uniform float tall; in vec4 p; in vec4 c; out vec4 col; out vec2 uv;
void main() {
  vec2 q = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2.0 - 1.0; uv = q;
  vec4 g = view * vec4(p.xyz, 1); g.xy += q * p.w * vec2(tall, 1.0) * 1.4; gl_Position = g; col = c;
}`;
const DOT_F = `in vec4 col; in vec2 uv; out vec4 o; void main() { float r = 1.0 - dot(uv, uv); if (r < 0.0) discard; o = vec4(col.rgb * col.a * r * r * r, 0); }`;
// Dust that hangs in the air and streaks by; the same few in a box that follows the eye.
const DUST_V = `${AIR} uniform mat4 view; uniform vec3 drift; uniform float wide; out float a;
float h(float n) { return fract(sin(n) * 43758.5453); }
void main() { float i = float(gl_InstanceID); vec3 b = vec3(h(i * 1.7), h(i * 3.1), h(i * 5.3)) * 130.0;
  vec3 p = eye + mod(b - eye, 130.0) - 65.0; float far = length(p - eye);
  vec4 x = view * vec4(p, 1), y = view * vec4(p - drift * 0.028, 1); vec2 d = normalize(y.xy / y.w - x.xy / x.w + 1e-5), n = vec2(-d.y, d.x) * vec2(wide, 1.0);
  vec4 g = gl_VertexID < 2 ? x : y; g.xy += n * (gl_VertexID % 2 == 0 ? -1.0 : 1.0) * 0.0011 * g.w; gl_Position = min(x.w, y.w) < 0.5 ? vec4(2, 2, 2, 1) : g;
  a = smoothstep(65.0, 30.0, far) * (0.10 + 0.0055 * length(drift)) * (0.3 + 0.7 * h(i * 9.1)); }`;
const DUST_F = `${AIR} in float a; out vec4 o; void main() { o = vec4(glow * a, 0); }`;

const FULL = COVER.replace('void main() {', 'out vec2 uv; void main() {').replace(/}$/, ' uv = gl_Position.xy; }');
const DOWN = `uniform sampler2D from; uniform vec2 px; uniform float cut; in vec2 uv; out vec4 o;
void main() { vec2 u = uv * 0.5 + 0.5; vec3 c = texture(from, u).rgb * 4.0; for (int i = 0; i < 4; i++) c += texture(from, u + px * vec2(i % 2 * 2 - 1, i / 2 * 2 - 1)).rgb; c /= 8.0; if (cut > 0.0) c = min(c, 6.0) * smoothstep(cut * 0.4, cut, max(c.r, max(c.g, c.b))); o = vec4(c, 1); }`;
const UP = `uniform sampler2D from; uniform vec2 px; in vec2 uv; out vec4 o;
void main() { vec2 u = uv * 0.5 + 0.5; vec3 c = vec3(0); for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) c += texture(from, u + px * vec2(x, y)).rgb * float((2 - abs(x)) * (2 - abs(y))); o = vec4(c / 16.0 * 0.8, 1); }`;
const LAST = `uniform sampler2D scene, soft; uniform vec2 size; uniform vec3 glow, deep; uniform float time, light, flash, playing, speed; in vec2 uv; out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec2 u = uv * 0.5 + 0.5, q = uv * vec2(size.x / size.y, 1);
  float away = dot(uv, uv), sp = speed * 0.00002 * away;
  vec3 c = vec3(texture(scene, u + uv * sp).r, texture(scene, u).g, texture(scene, u - uv * sp).b);
  c += texture(soft, u).rgb * 0.30;
  c += glow * flash * 0.5;
  c *= 1.0 - 0.17 * away;
  c = 1.0 - exp(-c * 1.65);
  c = pow(c, vec3(1.0 / 2.2));
  // The light that is left: a ring round where one looks, open at the top when it runs down.
  float r = length(q), a = atan(q.x, -q.y) / 3.14159265, w = 1.6 / size.y, ring = smoothstep(w * 1.6, 0.0, abs(r - 0.052) - w * (0.6 + 1.6 * (1.0 - abs(a)))) ;
  float held = smoothstep(0.02, -0.02, abs(a) - light);
  vec3 ink = mix(pow(deep, vec3(0.4545)), vec3(1.0, 0.96, 0.88), smoothstep(0.1, 0.35, light));
  float beat = light < 0.25 ? 0.6 + 0.4 * sin(time * 14.0) : 1.0;
  c = mix(c, ink, playing * ring * mix(0.13, 0.9 * beat, held));
  c = mix(c, ink, playing * smoothstep(w * 2.0, w, r) * 0.8);
  o = vec4(c + (hash(gl_FragCoord.xy + fract(time) * 91.0) - 0.5) * 0.022, 1);
}`;

export async function renderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('This needs WebGL2 and pictures of half floats.');
  gl.getExtension('OES_texture_float_linear');
  const P = {
    sky: program(gl, FULL, SKY), grow: program(gl, GROW_V, GROW_F, ['a', 'b', 'n', 'what', 'where', 'turn', 'life']), ink: program(gl, INK_V, INK_F, ['p', 'side', 'how']), ramp: program(gl, RAMP_V, RAMP_F, ['where', 'n', 'how']),
    sea: program(gl, SEA_V, SEA_F), dot: program(gl, DOT_V, DOT_F, ['p', 'c']), dust: program(gl, DUST_V, DUST_F), down: program(gl, FULL, DOWN), up: program(gl, FULL, UP), last: program(gl, FULL, LAST),
  };
  await settled(gl, Object.values(P));

  const each = gl.createBuffer();
  function mesh(data) {
    const m = { vao: gl.createVertexArray(), b: gl.createBuffer(), n: data.length / CORNER };
    gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, CORNER * 4, i * 12); }
    gl.bindBuffer(gl.ARRAY_BUFFER, each);
    for (let i = 4; i < 7; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    return m;
  }
  function strip(floats) {
    const s = { vao: gl.createVertexArray(), b: gl.createBuffer() };
    gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferData(gl.ARRAY_BUFFER, floats * 4, gl.DYNAMIC_DRAW);
    [[3, 0], [3, 12], [4, 24]].forEach(([n, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, POINT * 4, at); });
    return s;
  }
  /** Room for `most` pieces of a ramp, filled as it grows; its corners are told from its first knot. */
  function ramp(most) {
    const m = { vao: gl.createVertexArray(), b: gl.createBuffer(), n: 0, base: null, done: 1 };
    gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, most * 12 * 36, gl.DYNAMIC_DRAW);
    [[4, 0], [3, 16], [2, 28]].forEach(([n, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, at); });
    gl.bindVertexArray(null);
    return m;
  }
  /** Puts on the card what a ramp has grown by. It appears from `time` on, the farther along the later. */
  function grow(m, r, time) {
    if (r.knots.length <= m.done) return;
    const v = [], base = m.base ??= r.knots[0].p, put = (k, x, side) => { const o = right(k.yaw), w = r.run * x; v.push(k.p[0] - base[0] + o[0] * w, k.p[1] - base[1] - Math.abs(w) * STEEP, k.p[2] - base[2] + o[2] * w, k.s, ...normal(k.yaw, k.pitch, side), x, time + (k.s - r.knots[m.done - 1].s) * 0.004); };
    for (let i = m.done; i < r.knots.length; i++) for (const side of [1, -1]) { const a = r.knots[i - 1], b = r.knots[i]; for (const [k, x] of [[a, 0], [b, 0], [b, side], [a, 0], [b, side], [a, side]]) put(k, x, side); }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferSubData(gl.ARRAY_BUFFER, m.n * 36, new Float32Array(v)); m.n += v.length / 9; m.done = r.knots.length;
  }
  const dots = { vao: gl.createVertexArray(), b: gl.createBuffer() };
  gl.bindVertexArray(dots.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dots.b);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(null);

  let W = 0, H = 0, T = null, scale = 1, late = 0, calm = 0;
  function fit() {
    const w = canvas.clientWidth * devicePixelRatio, h = canvas.clientHeight * devicePixelRatio, k = Math.min(1, Math.sqrt(MOST / (w * h))) * scale;
    const x = Math.max(16, Math.round(w * k)), y = Math.max(16, Math.round(h * k));
    if (x === W && y === H) return;
    W = canvas.width = x; H = canvas.height = y;
    if (T) { T.tex.forEach((t) => gl.deleteTexture(t)); T.rb.forEach((t) => gl.deleteRenderbuffer(t)); T.fb.forEach((t) => gl.deleteFramebuffer(t)); }
    T = { tex: [], rb: [], fb: [], soft: [] };
    const pic = (w2, h2) => { const t = picture(gl, gl.RGBA16F, w2, h2, gl.LINEAR); T.tex.push(t); const f = target(gl, [t]); T.fb.push(f); return { t, f, w: w2, h: h2 }; };
    const deepen = (f, w2, h2, n) => { const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w2, h2); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); T.rb.push(d); };
    T.flat = pic(W, H);
    const c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA16F, W, H); T.rb.push(c);
    T.many = gl.createFramebuffer(); T.fb.push(T.many); gl.bindFramebuffer(gl.FRAMEBUFFER, T.many); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); deepen(T.many, W, H, 4);
    T.mirror = pic(W >> 1, H >> 1); deepen(T.mirror.f, W >> 1, H >> 1, 0);
    for (let i = 1; i < 7; i++) T.soft.push(pic(Math.max(2, W >> i), Math.max(2, H >> i)));
  }

  let mood = MOODS[0].map((c) => [...c]);
  return {
    mesh, strip, ramp, grow,
    drop(m) { gl.deleteBuffer(m.b); gl.deleteVertexArray(m.vao); },
    /** New corners of a strip, `from` to `to` counted in points of two corners. */
    refresh(s, data, from, to) { gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferSubData(gl.ARRAY_BUFFER, from * 2 * POINT * 4, data, from * 2 * POINT, (to - from) * 2 * POINT); },
    /** `s`: view, back, eye, moon, mood, time, dt, plants [{ mesh, data, n, near }], strokes [{ strip, from, n }], ramps [{ mesh, own (1; 2 for a ghost), long, wide, feet: how far along one is on it }], spin, sparks, rings, light, flash, playing, drift. */
    draw(s) {
      // Late frames cost sharpness, not smoothness.
      late = s.dt > 0.0205 ? late + 1 : Math.max(0, late - 0.25); calm = s.dt < 0.0175 ? calm + 1 : 0;
      if (late > 24 && scale > 0.55) { scale *= 0.88; late = 0; calm = 0; } else if (calm > 200 && scale < 1) { scale = Math.min(1, scale * 1.13); calm = 0; }
      fit();
      const want = MOODS[s.mood % MOODS.length], k = 1 - Math.exp(-s.dt * 0.6);
      mood.forEach((c, i) => c.forEach((_, j) => { c[j] += (want[i][j] - c[j]) * k; }));
      const use = (p, extra = {}) => {
        gl.useProgram(p.p); const a = p.at;
        gl.uniform3fv(a.eye ?? null, s.eye); gl.uniform3fv(a.moon ?? null, s.moon); gl.uniform1f(a.time ?? null, s.time); gl.uniform1f(a.now ?? null, s.time);
        gl.uniform3fv(a.haze ?? null, mood[0]); gl.uniform3fv(a.zenith ?? null, mood[1]); gl.uniform3fv(a.glow ?? null, mood[2]); gl.uniform3fv(a.deep ?? null, mood[3]);
        if (a.view) gl.uniformMatrix4fv(a.view, false, s.view); if (a.back) gl.uniformMatrix4fv(a.back, false, s.back);
        for (const [n, v] of Object.entries(extra)) typeof v === 'number' ? gl.uniform1f(a[n] ?? null, v) : v.length === 2 ? gl.uniform2fv(a[n] ?? null, v) : v.length === 3 ? gl.uniform3fv(a[n] ?? null, v) : gl.uniform4fv(a[n] ?? null, v);
        return a;
      };
      const world = (flip) => {
        use(P.grow, { flip }); gl.disable(gl.BLEND);
        for (const it of s.plants) {
          const n = flip < 0 ? it.near : it.n; if (!n) continue;
          gl.bindVertexArray(it.mesh.vao); gl.bindBuffer(gl.ARRAY_BUFFER, each); gl.bufferData(gl.ARRAY_BUFFER, it.data, gl.STREAM_DRAW, 0, n * 12);
          for (let i = 0; i < 3; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 48, i * 16);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, it.mesh.n, n);
        }
      };
      const strokes = (flip) => {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        for (const it of s.strokes) {
          gl.bindVertexArray(it.strip.vao); if (it.n < 2) continue;
          gl.depthMask(false);
          for (const halo of flip < 0 ? [0] : [1.1, 0]) { use(P.ink, { flip, halo, tall: H }); gl.drawArrays(gl.TRIANGLE_STRIP, it.from * 2, it.n * 2); }
        }
        gl.depthMask(true); gl.disable(gl.BLEND);
      };
      const sky = () => { gl.disable(gl.DEPTH_TEST); use(P.sky); cover(gl); gl.enable(gl.DEPTH_TEST); };
      const onto = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); };

      // The mirror picture is the world with its heights turned over, seen from where one is.
      onto(T.mirror.f, T.mirror.w, T.mirror.h); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); use(P.sky); gl.uniformMatrix4fv(P.sky.at.back, false, s.under); cover(gl); gl.enable(gl.DEPTH_TEST);
      world(-1); strokes(-1);

      onto(T.many, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); sky();
      const a = use(P.sea, { size: [W, H] }); gl.uniform4fv(a.rings, s.rings); bind(gl, a, { mirror: T.mirror.t });
      gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 64 * 48);
      const q = use(P.ramp); gl.uniformMatrix4fv(q.spin, false, s.spin);
      for (const it of s.ramps) { const b = it.mesh.base; if (!it.mesh.n) continue; gl.uniform3f(q.base, b[0] - s.eye[0], b[1] - s.eye[1], b[2] - s.eye[2]); gl.uniform1f(q.own, it.own); gl.uniform1f(q.long_, it.long); gl.uniform1f(q.wide_, it.wide); gl.uniform1f(q.feet, it.feet); gl.bindVertexArray(it.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, it.mesh.n); }
      world(1); strokes(1);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      use(P.dust, { drift: s.drift, wide: H / W }); gl.bindVertexArray(null); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 260);
      if (s.sparks.n) { use(P.dot, { tall: H / W }); gl.bindVertexArray(dots.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dots.b); gl.bufferData(gl.ARRAY_BUFFER, s.sparks.data, gl.STREAM_DRAW, 0, s.sparks.n * 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.sparks.n); }
      gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.flat.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);

      let from = T.flat;
      T.soft.forEach((to, i) => { onto(to.f, to.w, to.h); const b = use(P.down, { px: [1 / from.w, 1 / from.h], cut: i ? 0 : 0.9 }); bind(gl, b, { from: from.t }); cover(gl); from = to; });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = T.soft.length - 2; i >= 0; i--) { const to = T.soft[i], f = T.soft[i + 1]; onto(to.f, to.w, to.h); const b = use(P.up, { px: [1 / f.w, 1 / f.h] }); bind(gl, b, { from: f.t }); cover(gl); }
      gl.disable(gl.BLEND);
      onto(null, W, H);
      const b = use(P.last, { size: [W, H], light: s.light, flash: s.flash, playing: s.playing, speed: s.pace }); bind(gl, b, { scene: T.flat.t, soft: T.soft[0].t }); cover(gl);
    },
    size: () => [W, H],
  };
}
