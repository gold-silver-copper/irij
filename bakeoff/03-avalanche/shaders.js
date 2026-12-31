// Every shader of the mountain. Places are given from the eye, so that nothing
// trembles however far down one is. Two blues, and the lamp one carries.

export const N = 160, LEVELS = 7;

const COMMON = `
uniform vec3 lamp, eyeMod; uniform float time, late, wall, glare, dread;
uniform sampler2D grain;
const vec3 MOON = normalize(vec3(-0.62, 0.36, -0.50));
vec3 haze(vec3 d) {
  float h = d.y, sun = max(0.0, dot(normalize(d.xz + 1e-5), normalize(vec2(0.45, -1.0))));
  vec3 low = mix(vec3(0.47, 0.63, 0.84), vec3(0.17, 0.30, 0.50), late), mid = mix(vec3(0.17, 0.30, 0.58), vec3(0.055, 0.12, 0.27), late), top = mix(vec3(0.045, 0.09, 0.25), vec3(0.012, 0.028, 0.09), late);
  low += (0.75 - 0.5 * late) * vec3(0.24, 0.17, 0.17) * pow(sun, 5.0);
  vec3 c = mix(low, mid, smoothstep(-0.02, 0.24, h));
  return mix(c, top, smoothstep(0.12, 0.75, h));
}
vec3 veil(vec3 c, vec3 at) {
  float d = length(at), f = 1.0 - exp(-pow(d * 0.00165, 1.25));
  vec3 v = at / d; v.y = max(v.y, 0.0) * 0.4;
  return mix(c, haze(v), f);
}
/** The shadow of the cloud: it reaches far down the slope ahead of the snow, and so tells how near that is. */
float gloom(vec3 at) {
  float n = texture(grain, vec2((at.x + eyeMod.x) * 0.0045, time * 0.011)).g * 0.7 + texture(grain, vec2((at.x + eyeMod.x) * 0.017, time * 0.03 + 0.4)).g * 0.3, edge = 46.0 + n * 64.0;
  return smoothstep(edge + 9.0, edge - 9.0, wall - at.z) * dread;
}
/** Moon, sky, the lamp and the pale light of what comes behind, on a surface. */
vec3 lit(vec3 at, vec3 n, vec3 dark, vec3 light, float moon, float near) {
  float m = max(0.0, dot(n, MOON) * 0.8 + 0.2) * moon, s = 0.5 + 0.5 * n.y;
  vec3 c = mix(dark, light, clamp(m * 1.15 + s * 0.13 - 0.05, 0.0, 1.0)) * mix(1.0, 0.66, late);
  vec3 to = lamp - at; float d = dot(to, to);
  float k = (0.3 + 0.7 * max(0.0, dot(n, to) / sqrt(d))) * (3.6 / (3.0 + d) + 0.06 * exp(-d * 0.007)) * near;
  // It dyes what it falls on: blue goes out of the snow as gold comes in.
  c = c * (1.0 - min(0.85, k) * vec3(0.0, 0.32, 0.78)) + vec3(0.80, 0.36, 0.07) * k * (0.3 + 0.7 * light.b);
  float w = max(0.0, wall - at.z);
  c *= mix(vec3(1.0), vec3(0.40, 0.48, 0.66), gloom(at));
  return c + (light * 0.8 - c * 0.5) * vec3(0.52, 0.60, 0.70) * glare * exp(-w / 38.0);
}`;

const LAND = `
uniform highp sampler2DArray land; uniform ivec2 bases[${LEVELS}]; uniform vec2 origins[${LEVELS}]; uniform float eyeY;
// The remainder of a negative number is undefined here, so none is asked for.
vec2 at(ivec2 q, int l) { return texelFetch(land, ivec3((q + ${N * 1000000}) % ${N}, l), 0).rg; }
/** The ground's height under a place, from the eye. */
float ground(vec2 p) {
  for (int l = 0; l < ${LEVELS}; l++) {
    vec2 g = (p - origins[l]) / (0.5 * float(1 << l));
    if (l < ${LEVELS - 1} && (min(g.x, g.y) < 6.0 || max(g.x, g.y) > float(${N} - 8))) continue;
    g = clamp(g, vec2(2.0), vec2(float(${N} - 4)));
    ivec2 i = ivec2(floor(g)), b = bases[l] + i; vec2 f = g - vec2(i);
    return mix(mix(at(b, l).r, at(b + ivec2(1, 0), l).r, f.x), mix(at(b + ivec2(0, 1), l).r, at(b + ivec2(1, 1), l).r, f.x), f.y) - eyeY;
  }
  return 0.0;
}`;

const land = [`
in vec2 ij; uniform mat4 vp; uniform int level; uniform vec2 centre; ${LAND}
out vec3 rel, nor; out float slick;
void main() {
  float cell = 0.5 * float(1 << level); ivec2 i = ivec2(ij), q = bases[level] + i;
  vec2 p = origins[level] + ij * cell, away = abs(p - centre) / (cell * float(${N / 2}));
  float m = smoothstep(0.62, 0.86, max(away.x, away.y));
  vec2 h = at(q, level);
  float l1 = at(q - ivec2(1, 0), level).r, r1 = at(q + ivec2(1, 0), level).r, d1 = at(q - ivec2(0, 1), level).r, u1 = at(q + ivec2(0, 1), level).r;
  ivec2 odd = q & 1; float y = h.r;
  // Toward its edge a ring becomes the coarser one around it.
  if (m > 0.0 && odd != ivec2(0)) {
    float c = odd.x == 1 && odd.y == 1 ? 0.5 * (at(q + ivec2(1, -1), level).r + at(q + ivec2(-1, 1), level).r) : odd.x == 1 ? 0.5 * (l1 + r1) : 0.5 * (d1 + u1);
    y = mix(y, c, m);
  }
  vec2 fine = vec2(l1 - r1, d1 - u1) / (2.0 * cell), wide = vec2(at(q - ivec2(2, 0), level).r - at(q + ivec2(2, 0), level).r, at(q - ivec2(0, 2), level).r - at(q + ivec2(0, 2), level).r) / (4.0 * cell);
  vec2 g = mix(fine, wide, m);
  nor = vec3(g.x, 1.0, g.y); slick = h.g; rel = vec3(p.x, y - eyeY, p.y);
  gl_Position = vp * vec4(rel, 1.0);
}`, `
in vec3 rel, nor; in float slick; out vec4 o; ${COMMON}
void main() {
  float d = length(rel); vec3 n = normalize(nor), v = rel / d; vec2 w = rel.xz + eyeMod.xz;
  float steep = smoothstep(0.62, 0.40, n.y), hard = clamp(slick + steep * smoothstep(0.1, 0.5, slick + 0.25), 0.0, 1.0);
  // Wind has combed the snow; the combing fades before it can shimmer.
  float near = exp(-d * 0.02), far = exp(-d * 0.004);
  vec2 u = vec2(w.x * 0.045 + w.y * 0.01, w.y * 0.16); float e = 0.012;
  float a = textureLod(grain, u, 0.5 + d * 0.03).r, ax = textureLod(grain, u + vec2(e, 0.0), 0.5 + d * 0.03).r, ay = textureLod(grain, u + vec2(0.0, e), 0.5 + d * 0.03).r;
  n = normalize(n + vec3(a - ax, 0.0, a - ay) * vec3(1.1, 0.0, 3.4) * near * (1.0 - 0.85 * hard) * 1.7);
  // Close by, the crust: small scales and the shadows in them.
  float c1 = texture(grain, w * vec2(0.42, 0.9)).r, c2 = texture(grain, w * vec2(0.42, 0.9) + vec2(0.006, 0.012)).r, crisp = exp(-d * 0.09) * (1.0 - hard);
  n = normalize(n + vec3(c1 - c2, 0.0, (c1 - c2) * 1.6) * 1.5 * crisp);
  float big = texture(grain, w * 0.0045).r;
  vec3 dark = mix(vec3(0.055, 0.115, 0.29), vec3(0.02, 0.10, 0.23), hard), light = mix(vec3(0.60, 0.75, 0.96), vec3(0.36, 0.66, 0.86), hard);
  dark *= 0.8 + 0.5 * big;
  // Rock looks through where it is too steep for snow to lie.
  float rock = smoothstep(0.64, 0.48, n.y + (big - 0.5) * 0.35 + (a - 0.5) * 0.25 * far) * (1.0 - hard);
  dark = mix(dark, vec3(0.03, 0.05, 0.12), rock); light = mix(light, vec3(0.20, 0.27, 0.42), rock);
  vec3 c = lit(rel, n, dark, light, 1.0, 1.0);
  if (hard > 0.01) {
    vec3 r = reflect(v, n); float f = pow(1.0 - max(0.0, -dot(v, n)), 3.0);
    float streak = steep > 0.2 ? texture(grain, vec2(w.x * 0.21, rel.y * 0.012 + eyeMod.y * 0.012)).r : texture(grain, vec2(w.x * 0.16, w.y * 0.018)).r;
    c += hard * (haze(vec3(r.x, abs(r.y), r.z)) * (0.10 + 0.65 * f) * (0.55 + 0.9 * streak) + vec3(0.30, 0.58, 0.85) * smoothstep(0.52, 0.72, streak) * 0.12 * far);
    c += hard * vec3(1.0, 0.5, 0.14) * pow(max(0.0, dot(r, normalize(lamp - rel))), 24.0) * 5.0 / (4.0 + dot(lamp - rel, lamp - rel));
  }
  float s = texture(grain, w * 1.37).b, s2 = texture(grain, w * 0.71 + v.xy * 0.13).b;
  c += vec3(0.8, 0.9, 1.0) * step(0.93, s) * step(0.86, s2) * near * (1.0 - hard) * 0.55;
  o = vec4(veil(c, rel), 1.0);
}`, ['ij']];

const sky = [`out vec2 uv; void main() { uv = vec2(gl_VertexID == 1, gl_VertexID == 2) * 4.0 - 1.0; gl_Position = vec4(uv, 1.0, 1.0); }`, `
in vec2 uv; out vec4 o; uniform vec3 rx, ry, rz; uniform vec2 lens; ${COMMON}
float crest(float a, float s, float f) { float h = 0.0, k = 0.5; for (int i = 0; i < 6; i++) { float n = texture(grain, vec2(a * f + s, s * 1.7)).r; h += k * (1.0 - abs(n * 2.0 - 1.0)); f *= 2.03; s += 0.37; k *= 0.52; } return h; }
void main() {
  vec3 d = normalize(rx * uv.x * lens.x + ry * uv.y * lens.y - rz); vec3 c = haze(d);
  float a = atan(d.x, -d.z), up = d.y / length(d.xz);
  vec2 g = d.xy / (0.3 + abs(d.z)) * 9.0;
  float st = texture(grain, g * 0.31).b; c += vec3(0.7, 0.85, 1.0) * smoothstep(0.965, 1.0, st) * smoothstep(0.12, 0.5, d.y) * (0.45 + 0.55 * late) * (0.7 + 0.3 * sin(time * 2.0 + st * 900.0));
  // A thin moon, and further down the mountain a curtain of light.
  vec3 m = normalize(vec3(-0.50, 0.40, -0.80)); float r = acos(clamp(dot(d, m), -1.0, 1.0)), r2 = acos(clamp(dot(d, normalize(m + vec3(0.012, 0.007, 0.0))), -1.0, 1.0));
  c += vec3(0.9, 0.96, 1.0) * smoothstep(0.0285, 0.0265, r) * smoothstep(0.0255, 0.0285, r2) + vec3(0.25, 0.36, 0.55) * exp(-r * 9.0) * 0.5;
  float fold = texture(grain, vec2(a * 0.35 + time * 0.004, 0.2)).r + 0.35 * texture(grain, vec2(a * 1.7 - time * 0.011, 0.6)).r, foot = 0.10 + fold * 0.26;
  float ray = 0.55 + 0.45 * texture(grain, vec2(a * 5.0 + fold, time * 0.01)).r;
  c += vec3(0.16, 0.62, 0.66) * late * late * smoothstep(foot - 0.02, foot + 0.03, d.y) * exp(-(d.y - foot) * 6.0) * ray * 0.75;
  for (int i = 0; i < 3; i++) {
    float k = float(i), h = crest(a, 0.13 + k * 0.29, 0.10 + 0.05 * k) * (0.26 - 0.04 * k) - 0.065 - 0.045 * k;
    float in_ = smoothstep(0.0, 0.0022, h - up), foot = 0.10 - 0.045 * k;
    vec3 t = mix(haze(vec3(d.x, 0.02, d.z)), vec3(0.10, 0.19, 0.40) * (1.0 - 0.6 * late), 0.30 + 0.20 * k);
    c = mix(c, mix(t, haze(vec3(d.x, 0.0, d.z)), smoothstep(foot, foot - 0.17, up)), in_);
  }
  o = vec4(c, 1.0);
}`];

const thing = [`
in vec3 pos, nor; in float snow; in vec4 place; in vec2 how; uniform mat4 vp; uniform float time;
out vec3 rel, n; out float white;
void main() {
  float c = cos(how.x), s = sin(how.x); mat3 r = mat3(c, 0, -s, 0, 1, 0, s, 0, c);
  vec3 p = r * pos; p.xz += how.y * pos.y * pos.y * 0.012 * vec2(sin(time * 1.3 + place.w), cos(time * 1.1 + place.w));
  rel = place.xyz + p * place.w; n = r * nor; white = snow; gl_Position = vp * vec4(rel, 1.0);
}`, `
in vec3 rel, n; in float white; out vec4 o; uniform float kind; ${COMMON}
void main() {
  vec3 m = normalize(n), v = normalize(rel); float d = length(rel); vec3 c;
  // What stands before the lens gives way to it, grain by grain.
  if (d < 7.0 && texelFetch(grain, ivec2(gl_FragCoord.xy) & 255, 0).b > (d - 2.6) / 4.4) discard;
  if (kind > 0.5) {
    vec2 w = (rel + eyeMod).xy; float streak = texture(grain, vec2((rel.x + rel.z + eyeMod.x + eyeMod.z) * 0.35, w.y * 0.05)).r;
    c = lit(rel, m, vec3(0.05, 0.17, 0.33), vec3(0.45, 0.78, 0.95), 0.9, 1.0);
    c += haze(abs(reflect(v, m))) * (0.18 + 0.7 * pow(1.0 - abs(dot(v, m)), 3.0)) * (0.5 + streak) + vec3(0.18, 0.42, 0.55) * smoothstep(0.45, 0.8, streak) * 0.5;
  } else {
    if (!gl_FrontFacing) m = -m;
    float s = white * smoothstep(-0.15, 0.55, m.y);
    c = lit(rel, m, mix(vec3(0.018, 0.045, 0.12), vec3(0.09, 0.17, 0.36), s), mix(vec3(0.07, 0.15, 0.28), vec3(0.68, 0.81, 0.97), s), 0.95, 1.0);
  }
  o = vec4(veil(c, rel), 1.0);
}`, ['pos', 'nor', 'snow', 'place', 'how']];

const shade = [`
in vec4 place; uniform mat4 vp; ${LAND} out vec2 uv; out float far;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) ; float k = q.y / 7.0;
  vec2 along = normalize(vec2(0.62, 0.50)), side = vec2(-along.y, along.x);
  vec2 p = place.xz + along * (k * 1.75 - 0.06) * place.w + side * (q.x - 0.5) * place.w * 0.6;
  uv = vec2(q.x * 2.0 - 1.0, k); vec3 r = vec3(p.x, ground(p) + 0.05, p.y); far = length(r);
  gl_Position = vp * vec4(r, 1.0); gl_Position.z -= 0.0006 * gl_Position.w;
}`, `
in vec2 uv; in float far; out vec4 o; uniform float late;
void main() {
  float teeth = abs(fract(uv.y * 6.0) * 2.0 - 1.0), w = (1.0 - uv.y) * 0.95 * (0.62 + 0.38 * teeth) + 0.05;
  float a = smoothstep(w, w * 0.55, abs(uv.x)) * smoothstep(1.0, 0.25, uv.y) * smoothstep(150.0, 70.0, far) * smoothstep(0.0, 0.03, uv.y);
  o = vec4(vec3(0.03, 0.075, 0.21) * (1.0 - 0.5 * late), 1.0) * a * 0.62;
}`, ['place']];

const ramp = [`
in vec3 pos, nor; in vec4 how; uniform mat4 vp; uniform vec3 at, eyeMod; uniform float from, front, time;
out vec3 rel, n; out vec4 k; out float gone;
void main() {
  // What the avalanche has reached breaks off, piece by piece, and goes down with it.
  float mark = fract(how.w), late = max(0.0, front - (from + how.y) - 6.0 + mark * 9.0), t = late * 0.035;
  vec3 p = pos; p.y -= 9.0 * t * t + 1.5 * t; p.xz += (vec2(fract(mark * 7.7), fract(mark * 13.3)) - 0.5) * 9.0 * t;
  gone = min(1.0, t); rel = at + p; n = nor; k = how; gl_Position = vp * vec4(rel, 1.0);
}`, `
in vec3 rel, n; in vec4 k; in float gone; out vec4 o; uniform float dive, from, front; ${COMMON}
/** Where three plates of ice would meet, and along their edges: the second nearest of scattered points as near as the nearest. */
float crack(vec2 p, float w, float fine) {
  vec2 id = floor(p), a = vec2(9.0);
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 g = vec2(i, j) + id, h = fract(sin(vec2(dot(g, vec2(127.1, 311.7)), dot(g, vec2(269.5, 183.3)))) * 43758.5); float d = length(g + 0.1 + 0.8 * h - p); a = d < a.x ? vec2(d, a.x) : vec2(a.x, min(a.y, d)); }
  float e = a.y - a.x; return (smoothstep(w + fine * 1.5, w, e) + 0.22 * smoothstep(w * 7.0, w, e)) * smoothstep(0.45, 0.10, fine);
}
float rule(float x, float w) { float f = fwidth(x); return smoothstep(w + f, w, abs(fract(x + 0.5) - 0.5)) * smoothstep(0.7, 0.2, f); }
void main() {
  vec3 m = normalize(n), v = normalize(rel); float d = length(rel); vec2 w = rel.xz + eyeMod.xz; vec3 c;
  if (dot(m, v) > 0.0 && k.w > 0.95) m = -m;
  if (k.w < 0.95) {
    // A face of clear black-blue ice. What is drawn on it is as long as it is wide, and stops where it would only
    // smear: nothing here is a streak. The lines across it are the boldest thing, for they carry the speed.
    float ridge = k.x, foot = k.z, t = ridge / (ridge + foot), f = pow(1.0 - abs(dot(v, m)), 3.0);
    vec2 u = vec2(k.y, ridge), px = vec2(length(dFdx(u)), length(dFdy(u))); float fine = max(px.x, px.y);
    vec3 deep = mix(vec3(0.03, 0.25, 0.56), vec3(0.010, 0.075, 0.26), smoothstep(0.0, 0.9, t)), pale = mix(vec3(0.34, 0.74, 0.98), vec3(0.13, 0.42, 0.76), t);
    float cloudy = texture(grain, u * vec2(0.018, 0.022)).r; deep = mix(deep, deep * 1.9 + 0.02, smoothstep(0.45, 0.8, cloudy));
    c = lit(rel, m, deep, pale, 0.75, 0.25); c += haze(reflect(v, m) * vec3(1.0, sign(reflect(v, m).y), 1.0)) * (0.07 + 0.55 * f);
    // Cracks: great ones, others seen deep under them, and small ones close by. Where the snow comes they open.
    float stress = smoothstep(-95.0, -8.0, front - (from + k.y)) * dread; vec2 bent = u + (vec2(texture(grain, u * 0.06).r, texture(grain, u * 0.06 + 0.5).r) - 0.5) * 3.2;
    vec2 into = vec2(dot(v, vec3(0.0, 0.0, -1.0)), 0.4) * 1.1;
    float under = crack(bent * 0.115 + into * 0.10 + 7.3, 0.016, fine * 0.115), great = crack(bent * 0.085, 0.007 + 0.020 * stress, fine * 0.085), small = crack(bent * 0.42 + 3.1, 0.012, fine * 0.42) * smoothstep(0.16, 0.03, fine);
    c = mix(c, vec3(0.10, 0.36, 0.66), under * 0.55); c = mix(c, vec3(0.55, 0.88, 1.0), small * 0.42); c = mix(c, vec3(0.82, 0.97, 1.0), great * (0.78 + 0.22 * stress));
    // Bubbles, frozen on their way up: rings, in two depths.
    for (int i = 0; i < 2; i++) { vec2 q = u * (i == 0 ? 1.15 : 1.9) + into * (i == 0 ? 0.0 : 0.6) + float(i) * 9.7, id = floor(q), h = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))) * 43758.5); float r = length(fract(q) - 0.25 - 0.5 * h), z = 0.05 + 0.13 * h.x * h.y, a = fine * 2.0; c = mix(c, vec3(0.70, 0.93, 1.0), (smoothstep(z + a, z, r) - 0.65 * smoothstep(z * 0.75 + a, z * 0.75, r)) * step(0.45, h.y) * smoothstep(0.10, 0.02, fine) * (i == 0 ? 0.8 : 0.4)); }
    float line = rule(k.y / 4.0, 0.015), strong = rule(k.y / 20.0, 0.0075), along = rule(ridge / 3.4, 0.010);
    c = mix(c, vec3(0.66, 0.94, 1.0), max(max(line * 0.72, strong), along * 0.30));
    // Snow has blown over the crest, and the crest and the foot are drawn in light.
    float snow = smoothstep(0.75, 0.55, ridge + (texture(grain, vec2(k.y * 0.11, 0.3)).r - 0.5) * 1.1); c = mix(c, lit(rel, normalize(m + vec3(0, 1, 0)), vec3(0.30, 0.42, 0.66), vec3(0.94, 0.98, 1.0), 1.0, 0.4), snow);
    float fe = fwidth(foot); c = mix(c, vec3(0.74, 0.97, 1.0), smoothstep(0.20 + fe, 0.14, foot));
    c += vec3(1.0, 0.5, 0.14) * pow(max(0.0, dot(reflect(v, m), normalize(lamp - rel))), 30.0) * 3.0 / (4.0 + dot(lamp - rel, lamp - rel));
    c *= mix(1.0, 0.62, gloom(rel) * (1.0 - stress * 0.6)); c += vec3(0.35, 0.60, 0.80) * great * stress * (0.5 + 0.5 * sin(time * 31.0 + k.y * 0.4)) * 0.8;
  } else {
    float hang = step(1.95, k.w), streak = texture(grain, vec2((w.x + w.y) * 0.20, (rel.y + eyeMod.y) * 0.03)).r;
    c = lit(rel, m, vec3(0.02, 0.09, 0.22), vec3(0.20, 0.52, 0.76), 0.8, 1.0) + vec3(0.10, 0.28, 0.40) * smoothstep(0.45, 0.8, streak) * (0.5 + hang * 0.5) + haze(abs(reflect(v, m))) * 0.14;
    c = mix(c, vec3(0.62, 0.90, 1.0), hang * 0.35 * smoothstep(0.0, 1.5, k.z - 0.2 * k.x));
  }
  c = mix(c, vec3(0.72, 0.84, 0.98) * mix(1.0, 0.7, late), gone * 0.7);
  // The way stays clear longer than the mountain does: one has to read it far ahead.
  o = vec4(mix(c, veil(c, rel), 0.72), 1.0);
}`, ['pos', 'nor', 'how']];

const sprite = [`
in vec4 place; in vec4 how; uniform mat4 vp; uniform vec3 rx, ry, lamp; uniform float late; out vec2 uv; out vec4 c;
void main() {
  // how: alpha, glow (adds, and hides nothing), turn, and how many frames' worth of streak.
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; float k = cos(how.z), s = sin(how.z);
  vec2 q = vec2(uv.x * k - uv.y * s, uv.x * s + uv.y * k);
  vec3 p = place.xyz + (rx * q.x + ry * q.y) * place.w, to = place.xyz - lamp;
  float near = smoothstep(0.8, 5.0, length(place.xyz)), warm = 3.0 / (3.0 + dot(to, to));
  vec3 cold = mix(vec3(0.66, 0.79, 0.97), vec3(0.40, 0.52, 0.74), late);
  c = how.y > 0.5 ? vec4(vec3(1.0, 0.52, 0.16) * how.x, 0.0) : vec4(mix(cold, vec3(1.0, 0.72, 0.42), warm * 0.9) * how.x, how.x) * near;
  gl_Position = vp * vec4(p, 1.0);
}`, `
in vec2 uv; in vec4 c; out vec4 o; void main() { float r = dot(uv, uv); if (r > 1.0) discard; float a = c.a > 0.0 ? (1.0 - r) * (1.0 - r) : pow(1.0 - r, 3.0); o = c * a; }`, ['place', 'how']];

const flakes = [`
uniform mat4 vp; uniform vec3 eyeMod, gust, rx, ry; uniform float time, late, streak; out vec2 uv; out float a;
vec3 h3(float i) { return fract(sin(vec3(i * 12.9898, i * 78.233, i * 37.719)) * 43758.5453); }
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vec3 box = vec3(46.0, 24.0, 46.0), h = h3(float(gl_InstanceID) + 1.0);
  vec3 p = mod(h * box - eyeMod + vec3(1.2, -1.6, 0.6) * time, box) - box * 0.5;
  vec3 dir = gust * streak; float d = length(p), size = 0.018 + 0.02 * h.x;
  vec3 v = normalize(p), side = normalize(cross(length(dir) > 0.02 ? normalize(dir) : ry, v));
  p += dir * uv.y * 0.5 + side * uv.x * size + (length(dir) > 0.02 ? vec3(0) : ry * uv.y * size);
  a = smoothstep(23.0, 12.0, d) * smoothstep(1.0, 3.5, d) * (0.75 - 0.3 * late); gl_Position = vp * vec4(p, 1.0);
}`, `in vec2 uv; in float a; out vec4 o; void main() { o = vec4(0.80, 0.90, 1.0, 1.0) * a * (1.0 - uv.x * uv.x) * (1.0 - uv.y * uv.y); }`];

const cloud = [`
uniform mat4 vp; uniform vec3 rx, ry, front, eyeMod; uniform float high; uniform float time, wall, count; ${LAND}
out vec2 uv; out vec4 k; out vec3 rel; out float seed;
vec4 h4(float i) { return fract(sin(vec4(i * 12.9898, i * 78.233, i * 37.719, i * 4.581)) * vec4(43758.5453, 24634.6345, 56445.234, 9821.13)); }
void main() {
  float i = float(gl_InstanceID); vec4 h = h4(i + 1.0); uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  // Its arms run ahead along both walls of the valley, so that it is seen before it arrives.
  float back = 1.0 - i / count, far = back * back * 95.0, x = (h.x * 2.0 - 1.0) * (80.0 + far * 0.8), life = fract(h.y + time * (0.22 + 0.22 * h.z));
  float lead = 104.0 * smoothstep(20.0, 92.0, abs(x)) - far, z = wall - lead - sin(life * 3.14) * 7.0;
  vec2 p = vec2(front.x + front.y * (wall - z) + x, z);
  float size = mix(5.0, 15.0, h.w) * (0.55 + life) * (1.0 + far * 0.028) * (1.0 + 0.4 * smoothstep(30.0, 90.0, abs(x)));
  float foot = ground(p), y = mix(foot, max(high + 6.0 + far * 0.35, foot + 8.0), h.w * h.w * 0.35 + life * (0.45 + 0.6 * h.z)) + size * 0.3, t = h.z * 6.28 + time * (h.x - 0.5) * 0.9;
  vec3 c = vec3(p.x, y, p.y); float d = length(c);
  uv *= 1.0; vec2 q = uv * size; rel = c + rx * q.x + ry * q.y; seed = h.w * 7.0 + t * 0.02;
  k = vec4(smoothstep(0.0, 0.2, life) * (1.0 - smoothstep(0.6, 1.0, life)) * smoothstep(2.0, 11.0, d), 0.35 + 0.65 * smoothstep(0.0, 40.0, y - foot), pow(max(0.0, sin(time * (2.0 + 3.0 * h.x) + h.y * 40.0)), 24.0) * step(0.8, h.z), rel.y - ground(rel.xz));
  gl_Position = vp * vec4(rel, 1.0);
}`, `
in vec2 uv; in vec4 k; in vec3 rel; in float seed; out vec4 o; ${COMMON}
void main() {
  float r = length(uv); if (r > 1.0) discard;
  float t = texture(grain, uv * 0.13 + seed).g, t2 = texture(grain, uv * 0.31 + seed * 1.7 - vec2(0.0, time * 0.02)).g, b = t * 0.65 + t2 * 0.35;
  float a = smoothstep(0.05, 0.55, (1.0 - r) * 0.9 + (b - 0.5) * 1.15) * k.x * smoothstep(-0.5, 2.5, k.w);
  vec3 n = normalize(vec3(uv * 0.8 + (b - 0.5) * 1.6, sqrt(max(0.05, 1.0 - r * r))));
  float s = clamp(0.52 + 0.42 * n.y - 0.22 * n.x + (b - 0.5) * 1.25, 0.0, 1.0) * k.y;
  vec3 c = mix(vec3(0.15, 0.25, 0.49), vec3(0.90, 0.96, 1.0), s) * mix(1.0, 0.68, late) + vec3(0.30, 0.42, 0.75) * k.z * 0.6 * (1.0 - r);
  o = vec4(veil(c, rel), 1.0) * a * 0.9;
}`];

const edge = [sky[0], `
in vec2 uv; out vec4 o; uniform float near, white, buried, wide; ${COMMON}
void main() {
  vec2 p = uv * vec2(wide, 1.0); float t = texture(grain, p * 0.10 + vec2(0.0, -time * 0.05)).g, t2 = texture(grain, p * 0.27 + vec2(time * 0.03, -time * 0.12)).g, b = t * 0.6 + t2 * 0.4;
  float x = max(abs(uv.x), 0.0), y = max(0.0, -uv.y), rim = max(x * x * 0.95, y * y * y * 0.8) + 0.35 * x * y;
  float a = smoothstep(1.02 - near * 0.78, 1.34 - near * 0.56, rim + (b - 0.5) * 0.85) * min(1.0, near * 2.5);
  vec3 c = mix(vec3(0.20, 0.32, 0.56), vec3(0.84, 0.92, 1.0), clamp(b * 1.5 - 0.25 + uv.y * 0.12, 0.0, 1.0)) * mix(1.0, 0.7, late);
  a = max(a * 0.92, smoothstep(0.0, 1.0, white * 1.6 - (1.0 - rim) * 0.5 + (b - 0.5) * 0.7 * (1.0 - white)));
  // Under the snow it is dark blue and still, and the lamp burns on.
  float r = length((uv - vec2(0.0, -0.42)) * vec2(wide, 1.15)) + (b - 0.5) * 0.35;
  vec3 deep = mix(vec3(0.035, 0.075, 0.20), vec3(0.09, 0.17, 0.36), b) * (0.75 + 0.2 * uv.y) + vec3(1.0, 0.46, 0.12) * exp(-r * 3.1) * 0.8 * (0.92 + 0.08 * sin(time * 2.2)) + vec3(0.5, 0.34, 0.18) * exp(-r * 8.0);
  c = mix(c, deep, buried); a = max(a, buried);
  float v = 1.0 - 0.26 * dot(uv * 0.72, uv * 0.72);
  o = vec4(c * a, 1.0 - (1.0 - a) * v);
}`];

export const SHADERS = { land, sky, thing, shade, ramp, sprite, flakes, cloud, edge };
