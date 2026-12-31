// The picture: the creature bent by its spine in the vertex shader, its own
// shadow, a sea of cloud marched behind and round it, and the light spilling.

import { COVER, bind, cover, picture, program, settled, target } from '../shared/gl.js';
import { NODES } from './beast.js';

const hex = (h) => [16, 8, 0].map((s) => (((h >> s) & 255) / 255) ** 2.2);
/** One mood a creature: few colours, and red kept for pain. */
const MOODS = [
  { top: 0x2f7f93, low: 0xf6dfb6, sun: 0xffedc4, cloud: 0xfff4e2, shade: 0x5d93a8, skin: 0x0b3350, stone: 0x7fa09f, ramp: 0xfff1d6, glow: 0xffc061, pain: 0xff2412, dir: [-0.52, 0.42, 0.74] },
  { top: 0x2c2566, low: 0xe59a9c, sun: 0xffd3b0, cloud: 0xe9b7bd, shade: 0x453a80, skin: 0x8c86a8, stone: 0x1e1638, ramp: 0xff9d52, glow: 0xffc46a, pain: 0xff0a30, dir: [0.62, 0.30, 0.72] },
  { top: 0x040818, low: 0x2f6a86, sun: 0xcfe4ff, cloud: 0x86aecb, shade: 0x0d1c3a, skin: 0x0a1226, stone: 0x4f7f95, ramp: 0xc9e6ea, glow: 0x62ffd2, pain: 0xff2a48, dir: [-0.6, 0.5, 0.62] },
];
export const CLOUD = -88;
const SHADOW = 4096, PIXELS = 1.7e6;

const SPINE = `uniform sampler2D spine; uniform float spanned, tide;
vec3 row(int r, int i, float t) { return mix(texelFetch(spine, ivec2(i, r), 0).xyz, texelFetch(spine, ivec2(i + 1, r), 0).xyz, t); }
void bend(vec3 p, vec3 n, out vec3 at, out vec3 normal) {
  float f = clamp(p.z / spanned * ${NODES - 1}.0, 0.0, ${NODES - 1}.0 - 0.001); int i = int(f); float t = f - float(i);
  vec3 x = row(1, i, t), y = row(2, i, t), z = cross(x, y);
  at = row(0, i, t) + x * p.x + y * p.y + z * (p.z - clamp(p.z, 0.0, spanned));
  normal = normalize(x * n.x + y * n.y + z * n.z);
}
vec3 beaten(vec3 p, vec2 beat) { p.y += beat.x * tide * sin(beat.y); return p; }`;
const SKY = `uniform vec3 eye, sun, sTop, sLow, sSun, sCloud, sShade; uniform float time, night, haze;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 sky(vec3 d) {
  float up = max(d.y, 0.0), s = max(dot(d, sun), 0.0);
  vec3 c = mix(sLow, sTop, 1.0 - pow(1.0 - min(up, 1.0), 3.2));
  c = mix(c, sSun, 0.42 * pow(s, 7.0) * (1.0 - night * 0.6));
  return c + sSun * (pow(s, 90.0) * 0.35 + smoothstep(0.99930, 0.99955, s) * 2.6);
}
/** Air between: it takes a colour from the sky behind, and that is what makes it far. */
vec3 air(vec3 c, vec3 p) {
  vec3 v = p - eye; float d = length(v); v /= d;
  float thick = 1.0 - exp((-d * 0.00013 - max(0.0, d - 900.0) * 0.00016) * haze), low = exp(-max(p.y - ${CLOUD.toFixed(1)}, 0.0) * 0.012);
  return mix(c, mix(sky(vec3(v.x, max(v.y, 0.0) * 0.5 + 0.03, v.z)), sCloud, low * 0.25 * exp(-d * 0.0004)), clamp(thick * (0.8 + 0.5 * low), 0.0, 1.0));
}`;

const BODY_V = `${SPINE}
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec2 b;
uniform mat4 view, shade; uniform vec3 beats; out vec3 at, normal, rest, inShade; out vec4 skin;
void main() {
  // Every fin has its own beat, told apart by its phase.
  vec3 q = p; q.y += b.x * tide * sin(beats.x - b.y);
  vec3 m = n;
  bend(q, m, at, normal); rest = q; skin = a;
  vec4 s = shade * vec4(at, 1.0); inShade = s.xyz * 0.5 + 0.5;
  gl_Position = view * vec4(at, 1.0);
}`;
const LIT = `uniform highp sampler2DShadow shadow;
float lightAt(vec3 q, float slope) {
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 1.0;
  float e = 0.0009 + 0.0016 * slope, sum = 0.0, o = 0.75 / ${SHADOW}.0;
  sum += texture(shadow, vec3(q.xy + vec2(-o, -o), q.z - e)); sum += texture(shadow, vec3(q.xy + vec2(o, -o), q.z - e));
  sum += texture(shadow, vec3(q.xy + vec2(-o, o), q.z - e)); sum += texture(shadow, vec3(q.xy + vec2(o, o), q.z - e));
  return sum * 0.25;
}`;
const BODY_F = `${SKY}${LIT}
in vec3 at, normal, rest, inShade; in vec4 skin; out vec4 c;
uniform vec3 cSkin, cStone, cRamp, cGlow, cPain; uniform vec4 waves[4]; uniform vec4 wounds[12]; uniform float ease;
/** Pointed arches within pointed arches: windows, and in every window two smaller. */
vec2 lace(vec2 q, float px) {
  float line = 0.0, pane = 0.0, w = 1.0, size = 128.0;
  for (int i = 0; i < 8; i++) {
    float seen = smoothstep(0.42, 0.10, px / size);
    if (seen <= 0.0) break;
    vec2 cell = floor(q / size), f = q / size - cell;
    f.x = abs(f.x - 0.5);
    float arc = length(vec2(f.x + 0.272, max(f.y - 0.30, 0.0))) - 0.733, thin = max(0.004, 0.075 / size), aa = px / size;
    float d = min(abs(arc), min(f.y, 1.0 - f.y));
    line = max(line, smoothstep(thin + aa, thin * 0.6, d) * clamp(thin * 2.5 / aa, 0.3, 1.0) * w * seen);
    pane += (hash(cell + float(i) * 7.1) - 0.5) * w * seen * smoothstep(aa, -aa, arc);
    w *= 0.74; size *= 0.5;
  }
  return vec2(line, pane);
}
void main() {
  vec3 n = normalize(normal), v = eye - at;
  float far = length(v); v /= far;
  if (dot(n, v) < 0.0 && (skin.x > 0.5 || skin.w > 2.5)) n = -n;
  float slope = 1.0 - max(dot(n, sun), 0.0), lit = lightAt(inShade, slope) * smoothstep(-0.05, 0.25, dot(n, sun)) * (0.35 + 0.65 * max(dot(n, sun), 0.0));
  float px = max(length(dFdx(skin.yz)), length(dFdy(skin.yz)));
  vec3 base, shine = vec3(0.0); float glow = 0.0;
  // Light that runs out from a wound when it closes.
  float run = 0.0;
  for (int i = 0; i < 4; i++) { float d = distance(rest, waves[i].xyz) - waves[i].w * 520.0; run += smoothstep(-260.0, 0.0, d) * smoothstep(26.0, 0.0, d) * exp(-waves[i].w * 0.35); }
  float heal = 0.0, hurt = 0.0;
  for (int i = 0; i < 12; i++) { float d = distance(rest, wounds[i].xyz); if (wounds[i].w > 0.5) hurt += exp(-d * 0.055); else if (wounds[i].w > 0.0) heal += exp(-d * 0.010); }
  if (skin.x < 0.5) {
    vec2 l = lace(skin.w > 0.0 ? skin.yz : skin.yz * vec2(1.0, 0.6), px);
    bool under = skin.w < 0.0;
    base = mix(cSkin, cSkin * 1.9 + 0.012, clamp(0.5 + l.y * 0.55, 0.0, 1.0));
    // The belly is pale and pleated, as a whale's is.
    if (under) base = mix(base, cStone * 0.75, smoothstep(0.15, -0.6, normal.y) * (0.72 + 0.28 * smoothstep(-0.3, 0.3, sin(skin.z * 0.42))));
    float vein = l.x * (0.20 + 0.8 * smoothstep(0.15, 0.9, sin(skin.y * 0.011 - time * 0.9) * 0.5 + 0.5) * ease);
    base = mix(base, cStone * 0.8, l.x * 0.42);
    glow = min(vein * (0.10 + 0.55 * ease) + min(run, 1.0) * (0.05 + 1.1 * l.x) + min(heal, 0.6) * l.x * 0.9, 1.1);
    shine = cPain * hurt * (0.10 + l.x * 1.1) * (0.75 + 0.25 * sin(time * 5.0));
    base *= mix(1.0, 0.25, clamp(hurt * 0.8, 0.0, 1.0));
  } else if (skin.x < 1.5) { base = cStone * (0.72 + 0.28 * skin.w); glow = min(run, 1.0) * 0.35 + ease * 0.05; }
  else if (skin.x > 3.5) {
    // A ramp: its two sides two tones, its ridge lit, and a line every eight metres to count the speed by. Toward its foot it is skin.
    float wide = abs(skin.w), foot = skin.w > 0.0 ? wide - skin.y : skin.y, ap = max(fwidth(skin.y), 1e-4), al = max(fwidth(skin.z), 1e-4), rib = abs(mod(skin.z, 8.0) - 4.0);
    float edge = smoothstep(0.42 + ap, 0.42, wide - foot) * clamp(0.8 / ap, 0.35, 1.0), rung = smoothstep(0.24 + al, 0.24, rib) * clamp(0.9 / al, 0.0, 1.0);
    vec2 l = lace(rest.zx, px);
    float grown = smoothstep(7.0, 0.6, foot - 3.2 * l.x - 2.0 * l.y) * step(8.0, wide);
    base = cRamp * (skin.w > 0.0 ? 0.74 : 0.56) * vec3(1.04, 0.98, 0.90) * (1.0 - 0.20 * l.x + 0.10 * l.y);
    base = mix(base, mix(cSkin * 1.5, cStone * 0.8, l.x * 0.5), grown);
    base = mix(base, mix(cSkin * 0.9, cGlow, 0.12), rung * (0.86 - 0.5 * grown));
    glow = edge * (0.30 + 0.30 * ease) + min(run, 1.0) * (0.10 + 0.8 * rung) + grown * l.x * (0.05 + 0.25 * ease);
    base = mix(base, cGlow * 0.8, edge);
    shine = cPain * hurt * (0.10 + 0.7 * l.x) * (0.75 + 0.25 * sin(time * 5.0));
    lit = lit * 0.30 + 0.20;
  } else if (skin.x > 2.5) {
    // The eye: shut to a slit in pain, and slowly opening.
    vec2 q = vec2(cos(skin.z), sin(skin.z)) * skin.y; float lid = mix(0.10, 0.80, ease) * sqrt(max(0.0, 1.0 - q.x * q.x)), r = length(q - vec2(0.08, 0.0));
    float open = smoothstep(0.03, -0.02, abs(q.y) - lid), iris = smoothstep(0.62, 0.55, r) * smoothstep(0.16, 0.22, length((q - vec2(0.08, 0.0)) * vec2(1.7, 1.0)));
    base = mix(cSkin * 0.6, vec3(0.01), open);
    shine = open * cGlow * iris * (0.5 + 0.9 * smoothstep(0.62, 0.2, r)) * (1.0 + 0.3 * sin(atan(q.y, q.x) * 24.0)) * 1.6 + open * vec3(0.9) * smoothstep(0.10, 0.06, length(q - vec2(0.22, 0.2)));
  } else {
    // Glass: lit from behind, in panes.
    vec2 l = lace(skin.yz + vec2(0.0, 20.0), px);
    float through = max(dot(-n, sun), 0.0) * 0.6 + pow(max(dot(-v, sun), 0.0), 3.0) * 0.8;
    base = mix(cGlow * (0.42 + 0.35 * l.y), cStone * 0.35, l.x);
    shine = cGlow * (0.22 + 0.5 * l.y + 0.3 * ease) * through * (1.0 - l.x) * 1.3;
    glow = run * (0.3 + l.x);
    lit = lit * 0.5 + 0.2;
  }
  vec3 round = mix(sShade * 0.75, sTop * 0.55 + sLow * 0.35, n.y * 0.5 + 0.5);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  vec3 o = base * (sSun * lit * 2.3 + round) + sLow * rim * 0.22 * (0.4 + lit);
  if (skin.x < 0.5) { vec3 r = reflect(-v, n); o += sSun * pow(max(dot(r, sun), 0.0), 38.0) * lit * 0.55; }
  o += cGlow * glow * 1.5 + shine;
  c = vec4(air(o, at), 1.0);
}`;
const SHADE_V = `${SPINE} layout(location=0) in vec3 p; layout(location=3) in vec2 b; uniform mat4 shade; uniform vec3 beats;
void main() { vec3 q = p, at, n; q.y += b.x * tide * sin(beats.x - b.y); bend(q, vec3(0.0, 1.0, 0.0), at, n); gl_Position = shade * vec4(at, 1.0); }`;

// The small things (rider, barbs, birds), ribbons and sparks: already in place.
const THING_V = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 a; uniform mat4 view; out vec3 at, normal; out vec4 dye;
void main() { at = p; normal = n; dye = a; gl_Position = view * vec4(p, 1.0); }`;
const THING_F = `${SKY} in vec3 at, normal; in vec4 dye; out vec4 c;
void main() {
  vec3 n = normalize(normal), v = normalize(eye - at); if (dot(n, v) < 0.0) n = -n;
  vec3 o = dye.rgb * (sSun * max(dot(n, sun), 0.0) * 1.9 + mix(sShade, sLow, n.y * 0.5 + 0.5) * 0.8) + sLow * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.3 + dye.rgb * dye.a;
  c = vec4(air(o, at), 1.0);
}`;
const GLOW_F = `${SKY} in vec3 at, normal; in vec4 dye; out vec4 c;
void main() { float side = 1.0 - abs(normal.x), d = distance(eye, at); c = vec4(dye.rgb * dye.a * smoothstep(0.0, 0.6, side) * exp(-d * 0.0002), 0.0); }`;
const SPARK_V = `layout(location=0) in vec4 p; layout(location=1) in vec4 v; layout(location=2) in vec4 a; uniform mat4 view; uniform float now, tall; out vec4 dye;
void main() {
  float age = now - p.w, t = age / v.w; vec3 at = p.xyz + v.xyz * age * (1.0 - 0.35 * t) - vec3(0.0, 5.0 * age * age * a.w, 0.0);
  gl_Position = t < 0.0 || t > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : view * vec4(at, 1.0);
  gl_PointSize = clamp(tall * (0.10 + 0.25 * t) * (a.w > 2.0 ? 90.0 : 1.0) / max(gl_Position.w, 0.1), 1.0, 90.0); dye = vec4(a.rgb, 1.0 - t);
}`;
const SPARK_F = 'in vec4 dye; out vec4 c; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; c = vec4(dye.rgb * dye.a * smoothstep(1.0, 0.0, d), 0.0); }';

/** Billows that repeat: how high the cloud stands. */
const BILLOW = `out vec4 c; vec2 h(vec2 p, float n) { p = mod(p, n); return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float puff(vec2 p, float n) { vec2 i = floor(p), f = fract(p); float d = 1.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), r = g + h(i + g, n) - f; d = min(d, dot(r, r)); } return 1.0 - sqrt(d); }
void main() { vec2 u = gl_FragCoord.xy / 512.0; float a = puff(u * 5.0, 5.0) * 0.52 + puff(u * 11.0 + 3.0, 11.0) * 0.27 + puff(u * 23.0, 23.0) * 0.14 + puff(u * 51.0, 51.0) * 0.07;
  c = vec4(a, puff(u * 9.0 + 1.0, 9.0) * 0.6 + puff(u * 27.0, 27.0) * 0.4, 0.0, 1.0); }`;
const CLOUD_F = `${SKY}${LIT} uniform sampler2D colour, depth, billow; uniform mat4 back, shade; uniform vec2 drift; uniform float splash; uniform vec3 burst; out vec4 c;
float tall(vec2 p) { float s = splash > 0.0 ? exp(-pow((length(p - burst.xy) - splash * 330.0) / 170.0, 2.0)) * 0.62 * exp(-splash * 0.4) : 0.0;
  float a = texture(billow, (p + drift) / 1700.0).r, b = texture(billow, (p + drift * 1.25) / 420.0).g; return a * 0.74 + b * 0.26 + s * (0.15 + b); }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); vec2 uv = gl_FragCoord.xy / vec2(textureSize(colour, 0));
  vec4 h = back * vec4(uv * 2.0 - 1.0, texelFetch(depth, px, 0).r * 2.0 - 1.0, 1.0); vec3 p = h.xyz / h.w, d = p - eye; float end = length(d); d /= end;
  float z = texelFetch(depth, px, 0).r; bool open = z >= 1.0;
  vec4 drawn = max(texelFetch(colour, px, 0), 0.0); vec3 o = drawn.rgb + sky(d) * (1.0 - min(drawn.a, 1.0));
  if (open) { vec2 g = d.xz / (abs(d.y) + 0.35) * 90.0, i = floor(g); float h = hash(i); o += night * step(0.965, h) * smoothstep(0.16 + 0.1 * fract(h * 97.0), 0.02, length(fract(g) - 0.5)) * smoothstep(0.05, 0.4, d.y) * (0.4 + 1.6 * fract(h * 331.0)); end = 1e5; }
  float hi = ${(CLOUD + 34).toFixed(1)} + (splash > 0.0 ? 90.0 * exp(-splash * 0.45) : 0.0), lo = ${(CLOUD - 95).toFixed(1)}, t0 = 0.0, t1 = end;
  float a = (hi - eye.y) / d.y, b = (lo - eye.y) / d.y;
  t0 = max(min(a, b), 0.0); t1 = min(max(a, b), end);
  float alpha = 0.0; vec3 sum = vec3(0.0);
  if (t1 > t0) {
    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), dt = min((t1 - t0) / 26.0, 11.0 + t0 * 0.028), t = t0 + dt * n, shadeAt = -1.0;
    for (int i = 0; i < 26 && alpha < 0.985 && t < t1; i++) {
      vec3 q = eye + d * t; float k = (q.y - lo) / (hi - lo), g = tall(q.xz) - k * 0.92, thick = smoothstep(0.0, 0.16, g);
      if (thick > 0.0) {
        if (shadeAt < 0.0) shadeAt = lightAt((shade * vec4(q, 1.0)).xyz * 0.5 + 0.5, 0.0);
        float bright = clamp(0.35 + (tall(q.xz) - tall(q.xz + sun.xz * 75.0)) * 2.6 + (k - 0.5) * 0.9, 0.0, 1.0) * (0.35 + 0.65 * shadeAt);
        vec3 col = mix(sShade, mix(sCloud, sSun, 0.25), bright) * (0.9 + 0.35 * bright);
        float w = (1.0 - exp(-thick * dt * 0.045)) * (1.0 - alpha);
        sum += air(col, q) * w; alpha += w;
      }
      t += dt; dt *= 1.09;
    }
    // Low over the sea the steps end before the cloud does: what is left is cloud, far off.
    if (t < t1 && d.y < 0.0) { vec3 q = eye + d * t1; float w = 1.0 - alpha; sum += air(mix(sShade, sCloud, 0.62), q) * w; alpha = 1.0; }
  }
  c = vec4(o * (1.0 - alpha) + sum, 1.0);
}`;
const DIM_F = `uniform sampler2D from; uniform float first; out vec4 c; void main() { vec2 s = 1.0 / vec2(textureSize(from, 0)), u = gl_FragCoord.xy * 2.0 * s; vec3 o = vec3(0.0);
  for (int y = -1; y < 2; y += 2) for (int x = -1; x < 2; x += 2) o += texture(from, u + vec2(x, y) * s).rgb; o *= 0.25; if (first > 0.5) { float l = max(o.r, max(o.g, o.b)); o *= smoothstep(0.85, 1.9, l); o = min(o, 5.0); } c = vec4(o, 1.0); }`;
const SPREAD_F = `uniform sampler2D from; out vec4 c; void main() { vec2 s = 1.0 / vec2(textureSize(from, 0)), u = gl_FragCoord.xy * 0.5 * s; vec3 o = texture(from, u).rgb * 0.25;
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.785; o += texture(from, u + vec2(cos(a), sin(a)) * s * 1.6).rgb * 0.09375; } c = vec4(o, 1.0); }`;
const LAST_F = `uniform sampler2D colour, glow; uniform vec2 size; uniform float white, rush, time; uniform vec3 sLow; out vec4 c;
void main() { vec2 u = gl_FragCoord.xy / size, m = u - 0.5; float r = dot(m, m);
  vec3 o = texture(colour, u).rgb;
  if (rush > 0.01) { for (int i = 1; i < 6; i++) o += texture(colour, 0.5 + m * (1.0 - float(i) * 0.012 * rush * r * 4.0)).rgb; o /= 6.0; }
  o += texture(glow, u).rgb * 0.55; o = mix(o, sLow * 1.2, white);
  o = o * (2.51 * o * 0.62 + 0.03) / (o * 0.62 * (2.43 * o * 0.62 + 0.59) + 0.14); o *= 1.0 - r * 0.42;
  c = vec4(pow(clamp(o, 0.0, 1.0), vec3(1.0 / 2.2)) + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9, 78.2)) + time) * 43758.5) - 0.5) / 160.0, 1.0); }`;

// ---- Matrices, column by column.
const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const facing = (eye, x, y, z) => [x[0], y[0], -z[0], 0, x[1], y[1], -z[1], 0, x[2], y[2], -z[2], 0, -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]), -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]), z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2], 1];
const NEAR = 0.3, FAR = 14000;

const MOST = 60000, SPARKS = 4096;

export class View {
  constructor(canvas) {
    const gl = (this.gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('This needs WebGL2.');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This needs float colours to draw into.');
    this.canvas = canvas;
    this.make = {
      body: program(gl, BODY_V, BODY_F), shade: program(gl, SHADE_V, 'void main() {}'), thing: program(gl, THING_V, THING_F), glow: program(gl, THING_V, GLOW_F),
      spark: program(gl, SPARK_V, SPARK_F), billow: program(gl, COVER, BILLOW), cloud: program(gl, COVER, CLOUD_F), dim: program(gl, COVER, DIM_F), spread: program(gl, COVER, SPREAD_F), last: program(gl, COVER, LAST_F),
    };
    this.spine = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.spine);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, NODES, 3);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    this.shadow = picture(gl, gl.DEPTH_COMPONENT24, SHADOW, SHADOW, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    this.toShadow = target(gl, [], this.shadow);
    /** Triangles made anew each frame, and the sparks' ring. */
    const live = (floats, sizes) => { const m = { vao: gl.createVertexArray(), b: gl.createBuffer(), data: new Float32Array(floats), n: 0 }, stride = sizes.reduce((a, b) => a + b) * 4; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, m.data.byteLength, gl.DYNAMIC_DRAW); let at = 0; sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, stride, at); at += s * 4; }); gl.bindVertexArray(null); return m; };
    this.things = live(MOST * 10, [3, 3, 4]);
    this.light = live(MOST * 3, [3, 3, 4]);
    this.sparks = live(SPARKS * 12, [4, 4, 4]);
    this.spark = 0;
    this.scale = 1; this.late = 0;
  }

  async ready() {
    const { gl } = this;
    await settled(gl, Object.values(this.make));
    this.billow = picture(gl, gl.RGBA16F, 512, 512, gl.LINEAR);
    const f = target(gl, [this.billow]);
    gl.viewport(0, 0, 512, 512);
    gl.useProgram(this.make.billow.p);
    cover(gl);
    gl.deleteFramebuffer(f);
    gl.bindTexture(gl.TEXTURE_2D, this.billow);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT);
  }

  /** A creature's flesh goes to the card, and its mood with it. */
  show(beast) {
    const { gl } = this, { vertices, indices } = beast.mesh();
    if (this.flesh) { gl.deleteVertexArray(this.flesh.vao); gl.deleteBuffer(this.flesh.b); gl.deleteBuffer(this.flesh.i); }
    const m = (this.flesh = { vao: gl.createVertexArray(), b: gl.createBuffer(), i: gl.createBuffer(), n: indices.length });
    gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    [[3, 0], [3, 12], [4, 24], [2, 40]].forEach(([size, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 48, at); });
    gl.bindVertexArray(null);
    const mood = MOODS[beast.n % MOODS.length], l = Math.hypot(...mood.dir);
    this.mood = Object.fromEntries(Object.entries(mood).map(([k, c]) => [k, k === 'dir' ? c.map((x) => x / l) : hex(c)]));
    this.mood.night = beast.n % MOODS.length === 2 ? 1 : 0;
  }

  /** Pictures as large as the canvas, but never more than the card has time for. */
  fit(dt) {
    const { gl, canvas } = this;
    this.late = dt > 0.0215 ? this.late + 1 : Math.max(0, this.late - 0.34);
    if (this.late > 24 && this.scale > 0.55) { this.scale *= 0.88; this.late = 0; }
    const ratio = globalThis.devicePixelRatio || 1, W = innerWidth * ratio, H = innerHeight * ratio, k = Math.min(1, Math.sqrt(PIXELS / (W * H))) * this.scale, w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
    if (w === this.w && h === this.h) return;
    Object.assign(this, { w, h });
    canvas.width = w; canvas.height = h;
    for (const t of this.pictures ?? []) gl.deleteTexture(t);
    for (const f of this.targets ?? []) gl.deleteFramebuffer(f);
    for (const r of this.stores ?? []) gl.deleteRenderbuffer(r);
    const store = (format) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, w, h); return r; };
    this.stores = [store(gl.RGBA16F), store(gl.DEPTH_COMPONENT24)];
    this.many = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.many);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.stores[0]);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.stores[1]);
    this.scene = picture(gl, gl.RGBA16F, w, h); this.depth = picture(gl, gl.DEPTH_COMPONENT24, w, h);
    this.full = picture(gl, gl.RGBA16F, w, h, gl.LINEAR);
    this.toScene = target(gl, [this.scene], this.depth); this.toFull = target(gl, [this.full]);
    this.steps = Array.from({ length: 5 }, (_, i) => { const a = Math.max(1, w >> (i + 1)), b = Math.max(1, h >> (i + 1)), t = picture(gl, gl.RGBA16F, a, b, gl.LINEAR); return { t, f: target(gl, [t]), w: a, h: b }; });
    this.pictures = [this.scene, this.depth, this.full, ...this.steps.map((s) => s.t)];
    this.targets = [this.many, this.toScene, this.toFull, ...this.steps.map((s) => s.f)];
  }

  /** One spark: where, how fast, for how long, its colour, and how it falls (above 2: spray as large as a house). */
  sparkle(now, p, v, life, colour, fall) {
    this.sparks.data.set([p[0], p[1], p[2], now, v[0], v[1], v[2], life, colour[0], colour[1], colour[2], fall], (this.spark % SPARKS) * 12);
    this.spark++;
  }
  /** A triangle's corner among the solid things. */
  put(p, n, colour, own = 0) { const m = this.things, i = m.n++ * 10; if (m.n < MOST) m.data.set([p[0], p[1], p[2], n[0], n[1], n[2], colour[0], colour[1], colour[2], own], i); else m.n--; }
  /** A band of light through `points`, turned to the eye. `look(i)` gives [width, strength]. */
  band(points, colour, look, eye) {
    const m = this.light;
    let was = null;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], [w, s] = look(i);
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], ex = p[0] - eye[0], ey = p[1] - eye[1], ez = p[2] - eye[2];
      let x = dy * ez - dz * ey, y = dz * ex - dx * ez, z = dx * ey - dy * ex;
      const l = Math.hypot(x, y, z) || 1; x *= w / l; y *= w / l; z *= w / l;
      const row = [p[0] - x, p[1] - y, p[2] - z, -1, 0, 0, ...colour, s, p[0] + x, p[1] + y, p[2] + z, 1, 0, 0, ...colour, s];
      if (was && (m.n + 6) * 10 < m.data.length) {
        const L = (r, k) => r.slice(k * 10, k * 10 + 10);
        for (const c of [L(was, 0), L(was, 1), L(row, 0), L(row, 0), L(was, 1), L(row, 1)]) m.data.set(c, m.n++ * 10);
      }
      was = row;
    }
  }

  /** `at`: { eye, x, y, z } the camera; `s`: what else the shaders ask. */
  draw(beast, at, s) {
    const { gl, make, mood, w, h } = this, use = (p) => { gl.useProgram(p.p); return p.at; };
    const f = 1 / Math.tan(s.fov / 2), lens = [f / (w / h), 0, 0, 0, 0, f, 0, 0, 0, 0, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0];
    const view = times(lens, facing(at.eye, at.x, at.y, at.z));
    // The way back from the picture: the camera's axes scaled by the lens.
    const { x, y, z } = at, A = lens[10], B = lens[14], e = at.eye;
    const inverse = [x[0] / lens[0], x[1] / lens[0], x[2] / lens[0], 0, y[0] / f, y[1] / f, y[2] / f, 0, e[0] / B, e[1] / B, e[2] / B, 1 / B, z[0] + e[0] * A / B, z[1] + e[1] * A / B, z[2] + e[2] * A / B, A / B];
    // The sun's own view, round the whole creature.
    const sun = mood.dir, r = beast.long * 0.56, sz = sun.map((c) => -c), sl = Math.hypot(sz[2], sz[0]), sx = [-sz[2] / sl, 0, sz[0] / sl], sy = [sx[1] * sz[2] - sx[2] * sz[1], sx[2] * sz[0] - sx[0] * sz[2], sx[0] * sz[1] - sx[1] * sz[0]];
    const mid = [0, beast.whole.up, 0], from = facing(mid, sx, sy, sz), shade = times([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -1 / (r * 1.4), 0, 0, 0, 0, 1], from);

    gl.bindTexture(gl.TEXTURE_2D, this.spine);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODES, 3, gl.RGBA, gl.FLOAT, beast.nodes);
    const spine = (u) => { gl.uniform1f(u.spanned, beast.long); gl.uniform1f(u.tide, 0.35 + 0.65 * beast.ease); gl.uniform3f(u.beats, beast.phase[2] * 1.3, 0, 0); gl.uniformMatrix4fv(u.shade, false, shade); };
    const sky = (u) => {
      for (const [k, v] of [['eye', e], ['sun', sun], ['sTop', mood.top], ['sLow', mood.low], ['sSun', mood.sun], ['sCloud', mood.cloud], ['sShade', mood.shade]]) gl.uniform3fv(u[k] ?? null, v);
      gl.uniform1f(u.time ?? null, s.time % 1000); gl.uniform1f(u.night ?? null, mood.night); gl.uniform1f(u.haze ?? null, s.haze); gl.uniformMatrix4fv(u.view ?? null, false, view);
    };

    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.toShadow);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    let u = use(make.shade);
    spine(u); bind(gl, u, { spine: this.spine });
    gl.bindVertexArray(this.flesh.vao);
    gl.drawElements(gl.TRIANGLES, this.flesh.n, gl.UNSIGNED_INT, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.many);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    u = use(make.body);
    spine(u); sky(u); bind(gl, u, { spine: this.spine, shadow: this.shadow });
    gl.uniform3fv(u.cSkin, mood.skin); gl.uniform3fv(u.cStone, mood.stone); gl.uniform3fv(u.cRamp, mood.ramp); gl.uniform3fv(u.cGlow, mood.glow); gl.uniform3fv(u.cPain, mood.pain);
    gl.uniform4fv(u.waves, s.waves); gl.uniform4fv(u.wounds, s.wounds); gl.uniform1f(u.ease, beast.ease);
    gl.bindVertexArray(this.flesh.vao);
    gl.drawElements(gl.TRIANGLES, this.flesh.n, gl.UNSIGNED_INT, 0);

    const fresh = (m, floats) => { gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.data, 0, floats); };
    if (this.things.n) { u = use(make.thing); sky(u); fresh(this.things, this.things.n * 10); gl.drawArrays(gl.TRIANGLES, 0, this.things.n); }
    // Light is added and hides nothing.
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    if (this.light.n) { u = use(make.glow); sky(u); fresh(this.light, this.light.n * 10); gl.drawArrays(gl.TRIANGLES, 0, this.light.n); }
    u = use(make.spark); gl.uniformMatrix4fv(u.view, false, view); gl.uniform1f(u.now, s.time); gl.uniform1f(u.tall, h * f * 0.5);
    fresh(this.sparks, this.sparks.data.length); gl.drawArrays(gl.POINTS, 0, SPARKS);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    this.things.n = this.light.n = 0;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.many);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.toScene);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.toFull);
    u = use(make.cloud);
    sky(u); bind(gl, u, { colour: this.scene, depth: this.depth, billow: this.billow, shadow: this.shadow });
    gl.uniformMatrix4fv(u.back, false, inverse); gl.uniformMatrix4fv(u.shade, false, shade);
    gl.uniform2fv(u.drift, s.drift); gl.uniform1f(u.splash, s.splash); gl.uniform3fv(u.burst, s.burst);
    cover(gl);
    u = use(make.dim);
    this.steps.forEach((to, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); bind(gl, u, { from: i ? this.steps[i - 1].t : this.full }); gl.uniform1f(u.first, i ? 0 : 1); cover(gl); });
    u = use(make.spread);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.steps.length - 1; i > 0; i--) { const to = this.steps[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); bind(gl, u, { from: this.steps[i].t }); cover(gl); }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    u = use(make.last);
    bind(gl, u, { colour: this.full, glow: this.steps[0].t });
    gl.uniform2f(u.size, w, h); gl.uniform1f(u.white, s.white); gl.uniform1f(u.rush, s.rush); gl.uniform1f(u.time, s.time % 100); gl.uniform3fv(u.sLow, mood.low);
    cover(gl);
  }
}
