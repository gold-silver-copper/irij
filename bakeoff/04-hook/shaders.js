// Two inks on paper, and one red. Everything is printed: tones are hatched, far
// things are paler sheets, and the dark below is the first ink poured out.

const COMMON = `
uniform vec3 paper, inkA, inkB, red; uniform float time, dark; uniform vec3 eyeMod, sun; uniform sampler2D grain;
/** The sheet behind everything, with the sun printed on it. */
vec3 sheet(vec3 d, float sharp) {
  float h = d.y; vec3 c = mix(paper, mix(paper, inkB, 0.42), smoothstep(0.02, 0.85, h));
  c = mix(c, mix(paper, inkB, 0.62), smoothstep(0.03, -0.10, h)); c = mix(c, mix(inkB, inkA, 0.7), smoothstep(-0.06, -0.42, h));
  float a = acos(clamp(dot(d, sun), -1.0, 1.0));
  c = mix(c, mix(paper, red, 0.55), 0.42 * exp(-a * 3.6) * smoothstep(-0.5, 0.0, h));
  float lines = smoothstep(0.35, 0.65, abs(fract(h * 62.0 + 0.5) * 2.0 - 1.0) + smoothstep(0.02, 0.16, h) * 0.9);
  return mix(c, red, smoothstep(0.150 + sharp, 0.150 - sharp, a) * mix(0.55, 1.0, lines) * 0.94);
}
vec3 fog(vec3 c, vec3 at) {
  float d = length(at), f = 1.0 - exp(-pow(d / 205.0, 1.5)); vec3 v = at / d;
  c = mix(c, sheet(v, 0.02), f);
  // Near the dark all things are steeped in it.
  float y = at.y - dark, wave = texture(grain, (at.xz + eyeMod.xz) * 0.012 + time * 0.01).r * 16.0;
  float deep = smoothstep(26.0, 0.0, y - wave + 6.0);
  float cut = step(abs(fract((y - wave * 0.6) * 0.42) * 2.0 - 1.0), deep * 1.25);
  return mix(c, inkA * 0.9, max(deep * deep, cut * smoothstep(0.02, 0.3, deep)) * exp(-d * 0.0045));
}`;

const city = [`
in vec4 ring; in vec4 a, b; in vec4 kind; uniform mat4 vp; uniform vec3 at; out vec3 rel, round_; out vec4 k; out vec2 way;
void main() {
  // ring: across x and y, along, and how much a collar stands out there.
  vec3 z = b.xyz - a.xyz; float l = length(z); z /= l; vec3 x = normalize(cross(abs(z.y) > 0.97 ? vec3(1, 0, 0) : vec3(0, 1, 0), z)), y = cross(z, x);
  float r = mix(a.w, b.w, ring.z), ang = atan(ring.y, ring.x), great = step(4.5, kind.x), stone = max(great, 1.0 - step(0.5, kind.x));
  float star = stone > 0.5 ? 1.0 - 0.20 * abs(sin(ang * 4.0)) : 1.0 + 0.10 * sin(ang * 3.0 + ring.z * 5.0 + kind.y * 9.0);
  star *= 1.0 + ring.w * (stone > 0.5 ? 0.16 : 0.10);
  // A great spire has many thin ribs, all of them set back behind its round.
  if (great > 0.5) star = 1.0 - (1.6 + 1.6 * step(0.0, sin(ang * 42.0)) - 1.2 * ring.w) / max(r, 4.0) * step(8.0, r);
  round_ = x * ring.x + y * ring.y; rel = at + mix(a.xyz, b.xyz, ring.z) + round_ * r * star;
  k = vec4(kind.x * (1.0 - great), kind.y, r, ang); way = vec2(ring.z * l, l); gl_Position = vp * vec4(rel, 1.0);
}`, `
in vec3 rel, round_; in vec4 k; in vec2 way; out vec4 o; ${COMMON}
void main() {
  float d = length(rel); vec3 v = rel / d, flat_ = normalize(cross(dFdx(rel), dFdy(rel))); if (dot(flat_, v) > 0.0) flat_ = -flat_;
  vec3 n = k.x < 0.5 ? flat_ : normalize(round_ + 0.35 * vec3(0.0, sin(way.x * 5.0 / max(k.z, 0.3)), 0.0));
  vec3 w = rel + eyeMod; float g = texture(grain, w.xz * 0.05 + w.y * vec2(0.021, 0.037)).r;
  // Light from above and behind; the sun only catches edges.
  float tone = 0.40 + 0.46 * dot(n, normalize(vec3(0.62, 0.50, 0.45))) + 0.14 * n.y + (g - 0.5) * 0.30;
  float edge = pow(1.0 - abs(dot(n, v)), 3.0) * smoothstep(-0.2, 0.7, dot(v, sun));
  // Lancet windows, a storey each, on whatever is wide enough to be lived in.
  float glass = 0.0, lit = 0.0;
  if (k.x < 0.5 && k.z > 2.1 && d < 210.0) {
    float bays = k.z > 20.0 ? 84.0 * ceil(k.z / 60.0) / 3.0 : k.z > 4.5 ? 16.0 : 8.0; vec2 q = vec2(k.w / 6.28318 * bays + 0.5, way.x / (k.z > 20.0 ? 13.0 : k.z > 4.5 ? 7.5 : 4.6)); vec2 id = floor(q), f = fract(q) - vec2(0.5, 0.12); f.x *= 1.15;
    float top = 0.56 - 1.25 * abs(f.x) * abs(f.x) * 3.2, in_ = smoothstep(0.02, -0.02, abs(f.x) - 0.24) * step(0.0, f.y) * smoothstep(0.02, -0.02, f.y - top);
    float bar = smoothstep(0.02, 0.035, abs(f.x)) * smoothstep(0.02, 0.04, abs(fract(f.y * 5.0) - 0.5) * 0.2);
    glass = in_ * smoothstep(210.0, 120.0, d); lit = step(0.66, fract(sin(dot(id + k.y * 31.0, vec2(12.99, 78.23))) * 43758.5)) * bar;
    tone += 0.22 * smoothstep(0.06, 0.0, abs(fract(q.y) - 0.02)) * exp(-d * 0.012);
  }
  tone += 0.35 * smoothstep(0.35, 0.0, abs(fract(way.x / way.y + 0.5) - 0.5) * way.y) * (1.0 - step(0.5, k.x));
  // Hatching: lines round the stone, crossed where it is darkest; gone before they could shimmer.
  float y = k.x < 0.5 ? w.y + 0.25 * sin(k.w * 4.0) : way.x + sin(k.w * 2.0) * 0.2, fw = fwidth(y * 2.6), fine = smoothstep(0.55, 0.12, fw);
  float h1 = abs(fract(y * 2.6) * 2.0 - 1.0), h2 = abs(fract((w.x + w.z + w.y) * 1.7) * 2.0 - 1.0), t = clamp(tone, 0.0, 1.0);
  float s1 = smoothstep(-0.12, 0.12, t * 1.7 - 0.22 - h1), s2 = smoothstep(-0.12, 0.12, t * 2.6 - h2 + 0.1), printed = mix(smoothstep(0.12, 0.62, t), s1 * mix(1.0, s2, fine), fine * 0.8);
  vec3 c = mix(inkA, mix(inkA, inkB, 0.86), printed); c = mix(c, mix(inkB, paper, 0.42), smoothstep(0.74, 0.98, t) * 0.8);
  c = mix(c, mix(inkB, paper, 0.55), edge * 0.75);
  c = mix(c, mix(inkA * 0.75, mix(paper, red, 0.06), lit), glass);
  c = mix(c, inkA, 0.42 * exp(-d * 0.016) * (1.0 - edge) * (1.0 - glass * lit));
  // Lanterns and gates are light: they show through the fog long before the stone does.
  if (k.x > 2.5) { c = mix(red, paper, 0.55 * pow(abs(dot(n, v)), 3.0)); o = vec4(mix(c, fog(c, rel), 0.35), 1.0); return; }
  o = vec4(fog(c, rel), 1.0);
}`, ['ring', 'a', 'b', 'kind']];

const sky = [`out vec2 uv; void main() { uv = vec2(gl_VertexID == 1, gl_VertexID == 2) * 4.0 - 1.0; gl_Position = vec4(uv, 1.0, 1.0); }`, `
in vec2 uv; out vec4 o; uniform vec3 rx, ry, rz; uniform vec2 lens; ${COMMON}
void main() {
  vec3 d = normalize(rx * uv.x * lens.x + ry * uv.y * lens.y - rz); vec3 c = sheet(d, 0.0016);
  // Sheets of spires behind the spires, each paler; combed out of one noise at three scales.
  float a = atan(d.x, -d.z), up = d.y / length(d.xz);
  for (int i = 0; i < 3; i++) {
    float k = float(i), f = 26.0 + k * 15.0, q = a * f + k * 7.0, id = floor(q), r = texture(grain, vec2(id * 0.137 + 0.21 * k, 0.37 + k * 0.2)).b, x = abs(fract(q) - 0.5) * 2.0;
    float h = (0.10 + 0.34 * r * r) * (1.25 - 0.28 * k) * (1.0 - x * (0.55 + r)) + 0.10 * step(x, 0.35) * (1.0 - x * 2.8) - 0.05;
    c = mix(c, mix(c, inkB, 0.13 + 0.08 * k), smoothstep(0.004, -0.004, up - h) * smoothstep(-0.35, 0.05, up));
  }
  if (d.y < -0.002) { float t = dark / d.y; vec3 p = d * min(t, 4000.0); c = mix(fog(c, p), c, smoothstep(400.0, 900.0, t)); }
  o = vec4(c, 1.0);
}`];

const ramp = [`
in vec3 pos, nor; in vec4 how; uniform mat4 vp; uniform vec3 at; out vec3 rel, n; out vec4 k;
void main() { rel = at + pos; n = nor; k = how; gl_Position = vp * vec4(rel, 1.0); }`, `
in vec3 rel, n; in vec4 k; out vec4 o; uniform float lifts, wide; ${COMMON}
float rule(float x, float w) { float f = fwidth(x); return smoothstep(w + f, w, abs(fract(x + 0.5) - 0.5)) * smoothstep(0.75, 0.25, f); }
void main() {
  vec3 m = normalize(n), v = normalize(rel); float d = length(rel); vec3 c, bare = paper, ink = inkA;
  if (dot(paper, vec3(1.0)) < dot(inkA, vec3(1.0))) { bare = inkA; ink = paper; }
  if (k.w < 0.95) {
    // A face is the barest sheet there is, so that nothing in the city is as bright; ruled in ink across the way.
    float ridge = k.x, foot = k.z, t = ridge / (ridge + foot), side = 0.5 + 0.5 * dot(m, normalize(vec3(0.75, 0.35, 0.45))), g = texture(grain, vec2(k.y * 0.05, ridge * 0.07)).r;
    c = mix(bare * 1.05, mix(bare, inkB, 0.42), smoothstep(0.75, 0.2, side) * 0.62 + t * 0.20 + (g - 0.5) * 0.22);
    float hatch = rule((ridge + k.y * 0.25) * 1.5, 0.10) * smoothstep(0.55, 0.15, side) * exp(-d * 0.02); c = mix(c, inkB, hatch * 0.35);
    float line = rule(k.y / 4.0, 0.009), strong = rule(k.y / 20.0, 0.0042), along = rule(ridge / 3.4, 0.007);
    c = mix(c, ink, max(max(line * 0.62, strong * 0.95), along * 0.28));
    // The current: red arrows that run up the face the way it carries one.
    if (lifts > 0.5) { float q = (k.y + abs(ridge - (ridge + foot) * 0.5) * 0.9) / 17.0 - time * 1.7, fq = fwidth(q), arrow = smoothstep(0.17 + fq, 0.17, abs(fract(q) - 0.5)) * smoothstep(0.9, 0.3, fq), band = smoothstep(0.36, 0.33, abs(t - 0.5)); c = mix(c, red, arrow * band * 0.80); }
    float fe = fwidth(foot), re = fwidth(ridge); c = mix(c, ink, max(smoothstep(0.42 + fe, 0.36, foot), smoothstep(0.16 + re, 0.12, ridge)));
    c = mix(c, red, smoothstep(0.62 + fe, 0.56, foot) * smoothstep(0.42, 0.42 + fe, foot) * 0.9);
  } else {
    float y = rel.y + eyeMod.y, h = abs(fract(y * 1.6 + (rel.x + rel.z + eyeMod.x + eyeMod.z) * 0.3) * 2.0 - 1.0), fine = smoothstep(0.5, 0.1, fwidth(y * 1.6));
    c = mix(ink, mix(ink, inkB, 0.75), smoothstep(0.55, 0.75, h) * fine * 0.8 + 0.12);
  }
  // The way stays clear longer than the city does: one has to read it far ahead.
  o = vec4(mix(c, fog(c, rel), 0.62), 1.0);
}`, ['pos', 'nor', 'how']];

const pool = [`
uniform mat4 vp; uniform float dark; out vec3 rel; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; rel = vec3(q.x * 700.0, dark, q.y * 700.0); gl_Position = vp * vec4(rel, 1.0); }`, `
in vec3 rel; out vec4 o; ${COMMON}
void main() {
  // The dark: ink that breathes, with thin bright lines where it folds.
  vec2 w = (rel + eyeMod).xz; float d = length(rel), n = texture(grain, w * 0.006 + time * 0.006).r, m = texture(grain, w * 0.017 - time * 0.011 + n * 0.2).r;
  float v = (n * 0.65 + m * 0.35) * 9.0 + time * 0.12, fw = fwidth(v), l = smoothstep(fw * 1.4 + 0.02, 0.0, abs(fract(v) - 0.5) - 0.02 * m);
  vec3 c = mix(inkA * 0.72, mix(inkA, inkB, 0.75), l * smoothstep(0.9, 0.2, fw) * (0.35 + 0.65 * m));
  float f = smoothstep(60.0, 640.0, d); o = vec4(mix(c, sheet(rel / d, 0.02), f), 1.0);
}`];

const limb = [`
in vec3 dir; in float end; in vec4 a, b, tint; in vec4 up; uniform mat4 vp; out vec3 rel, n; out vec4 colour;
void main() {
  vec3 z = b.xyz - a.xyz; float l = length(z); z = l > 1e-5 ? z / l : vec3(0, 1, 0);
  vec3 x = normalize(cross(up.xyz, z) + 1e-5), y = cross(z, x), k = vec3(1.0, up.w, 1.0), q = dir * k; vec3 c = end > 0.5 ? b.xyz : a.xyz;
  // However far off, a rope stays as wide as a line is.
  float r = max(end > 0.5 ? b.w : a.w, tint.a > 1.5 ? length(c) * 0.0014 : 0.0);
  rel = c + (x * q.x + y * q.y + z * q.z) * r; vec3 m = dir / k; n = normalize(x * m.x + y * m.y + z * m.z); colour = tint; gl_Position = vp * vec4(rel, 1.0);
}`, `
in vec3 rel, n; in vec4 colour; out vec4 o; ${COMMON}
void main() {
  vec3 m = normalize(n), v = normalize(rel), body = colour.r < 0.0 ? (colour.r < -1.5 ? mix(inkA, inkB, 0.5) : inkA * 0.8) : colour.r > 1.5 ? paper : mix(inkA, red, colour.r);
  float t = 0.5 + 0.5 * dot(m, normalize(vec3(0.5, 0.7, 0.4))), rim = pow(1.0 - abs(dot(m, v)), 2.2);
  vec3 c = colour.a > 0.5 ? mix(body, paper, 0.16 * rim) : mix(body * (0.72 + 0.45 * t), mix(inkB, paper, 0.7), rim * 0.85);
  float d = length(rel); c = mix(c, sheet(v, 0.02), (1.0 - exp(-pow(d / 260.0, 1.6))) * (colour.a > 0.5 ? 0.5 : 1.0)); o = vec4(c, 1.0);
}`, ['dir', 'end', 'a', 'b', 'tint', 'up']];

const mark = [`
in vec4 place, how; uniform mat4 vp; uniform vec3 rx, ry; out vec2 uv; out vec4 h; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; h = how; gl_Position = vp * vec4(place.xyz + (rx * uv.x + ry * uv.y) * place.w, 1.0); }`, `
in vec2 uv; in vec4 h; out vec4 o; uniform vec3 red, paper, inkA;
void main() {
  // how: which mark, its strength, which side it opens to, and a free number.
  float r = length(uv), a = 0.0, w = fwidth(r) * 1.2; vec3 c = red;
  if (h.x < 0.5) { float s = uv.x * h.z; a = smoothstep(w, -w, abs(r - 0.74) - 0.10) * smoothstep(0.10, 0.22, s) + smoothstep(0.17 + w, 0.17 - w, r); float o_ = smoothstep(w, -w, abs(r - 0.74) - 0.20) * smoothstep(0.0, 0.12, s) + smoothstep(0.27 + w, 0.27 - w, r); c = mix(paper, red, clamp(a, 0.0, 1.0)); a = max(a, o_ * 0.85); }
  else if (h.x < 1.5) { a = pow(max(0.0, 1.0 - r), 2.0) * 0.75; }
  else if (h.x < 2.5) { a = smoothstep(w, -w, abs(r - h.w) - 0.05 * (1.0 - h.w)); }
  else { a = max(0.0, 1.0 - r * r); c = h.x > 3.5 ? red : paper; }
  a = clamp(a, 0.0, 1.0) * h.y; o = vec4(c, 1.0) * a;
}`, ['place', 'how']];

const wind = [`
uniform mat4 vp; uniform vec3 eyeMod, gust, rx, ry; uniform float time, streak; out vec2 uv; out float a;
vec3 h3(float i) { return fract(sin(vec3(i * 12.9898, i * 78.233, i * 37.719)) * 43758.5453); }
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vec3 box = vec3(60.0, 44.0, 60.0), h = h3(float(gl_InstanceID) + 1.0), p = mod(h * box - eyeMod + vec3(0.8, 0.5, 0.4) * time, box) - box * 0.5, dir = gust * streak; float d = length(p), l = length(dir);
  vec3 side = normalize(cross(l > 0.05 ? dir : ry, p)); p += dir * uv.y * 0.5 + side * uv.x * (0.014 + 0.018 * h.y) * (1.0 + d * 0.05) + (l > 0.05 ? vec3(0) : ry * uv.y * 0.05);
  a = smoothstep(30.0, 16.0, d) * smoothstep(2.5, 6.0, d) * clamp(l * 0.8, 0.25, 0.8); gl_Position = vp * vec4(p, 1.0);
}`, `in vec2 uv; in float a; out vec4 o; uniform vec3 paper; void main() { o = vec4(mix(paper, vec3(1.0), 0.5), 1.0) * a * (1.0 - uv.x * uv.x) * (1.0 - uv.y * uv.y); }`];

const press = [sky[0], `
in vec2 uv; out vec4 o; uniform float flash, wide, near; ${COMMON}
void main() {
  // The paper's own grain, and a dark frame when one falls toward the dark.
  float g = texelFetch(grain, ivec2(gl_FragCoord.xy) & 255, 0).b, r = dot(uv * 0.72, uv * 0.72), n = texture(grain, uv * vec2(wide, 1.0) * 0.16 + vec2(0.0, -time * 0.05)).r;
  float a = 0.12 * r * r + (g - 0.5) * 0.045; vec3 c = inkA * 0.75;
  a = max(a, smoothstep(0.55, 1.25, near * 0.95 + max(0.0, -uv.y) * near * 0.75 + (n - 0.5) * 0.7 - 0.10) * 0.9);
  c = mix(c, red, flash); a = max(a, flash * r * 0.55); o = vec4(c * a, a);
}`];

export const SHADERS = { city, sky, ramp, pool, limb, mark, wind, press };
