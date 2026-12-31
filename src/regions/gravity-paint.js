// The Moons' inks: lacquered toys against a blue that is nearly black. Flat
// stripes with stripes in them, one hard edge between light and dark, and a
// mirror below in which the giant one hangs again.

import { CELL } from '../map.js';
import { cross, dot, unit } from '../vec.js';
import { HOLE, MOON, RING } from './gravity-lines.js';

const RAD = Math.PI / 180, lean = Math.tan(RING.lean * RAD);
/** The way to the sun, and the giant's own axes: across its ring, and two along that. */
export const SUN = unit([-0.62, 0.5, 0.6]), AXIS = unit([-lean * Math.cos(RING.high * RAD), 1, -lean * Math.sin(RING.high * RAD)]), SIDE = unit(cross([0, 0, 1], AXIS)), BACK = cross(SIDE, AXIS);
/** A way as the giant has it. */
export const own = (v) => [dot(v, SIDE), dot(v, AXIS), dot(v, BACK)];
const f = (x) => x.toFixed(5), vec = (v) => `vec3(${v.map(f).join(', ')})`, R = f(MOON.r);

export const paint = {
  glsl: `
const vec3 AX = ${vec(AXIS)}, SX = ${vec(SIDE)}, BX = ${vec(BACK)}, SO = ${vec(own(SUN))}, WO = ${vec(own(HOLE.way))};
vec3 own_(vec3 v) { return vec3(dot(v, SX), dot(v, AX), dot(v, BX)); }
vec3 toy(float k) { k = floor(mod(k, 5.0)); return k < 0.5 ? inks[5] : k < 1.5 ? inks[6] : k < 2.5 ? inks[2] : k < 3.5 ? inks[7] : vec3(1.0, 0.36, 0.60); }
float saw(float x) { return abs(fract(x) - 0.5) * 2.0; }
/** A moon's stripes by the way from its middle, y along its axis; each has finer ones in it, and those again. */
vec3 striped(vec3 o, float seed, float many) {
  float v = o.y * many + 0.13 * sin(o.x * 5.0 + seed * 40.0) + 0.07 * sin(o.z * 11.0 + o.y * 9.0) + seed * 7.0, i = floor(v), u = v - i, h = hash(vec2(i, seed * 91.0)), w = fwidth(v);
  float first = floor(seed * 5.0); vec3 c = mod(i, 2.0) < 0.5 ? inks[3] : toy(first + (h < 0.6 ? 0.0 : 1.0));
  // Within a stripe thinner ones, in a tone of the same.
  float g = fract(u * 4.0 + 0.06 * sin(o.x * 31.0 + 4.0 * sin(o.z * 13.0))), near = 1.0 - smoothstep(0.06, 0.2, w);
  c *= 1.0 - 0.13 * edge(g - 0.5) * near;
  float g2 = v * 28.0 + 0.8 * sin(o.x * 90.0 + 3.0 * sin(o.z * 57.0)); c = mix(c, c * 0.62, 0.6 * lines(g2, 2.0, 0.16));
  return mix(c, inks[4], 0.8 * max(1.0 - smoothstep(0.02, 0.02 + w * 1.5, min(u, 1.0 - u)), 0.0) * near);
}
/** Bowls, by the cells of a grid laid on the ball. */
vec3 bowls(vec3 c, vec3 o, float seed) {
  vec3 a = abs(o); vec2 q = (a.y > a.x && a.y > a.z ? o.xz / a.y : a.x > a.z ? o.yz / a.x : o.xy / a.z) * 2.1 + seed * 17.0, i = floor(q); float d = length(q - i - 0.5 - 0.22 * (vec2(hash(i), hash(i + 7.0)) - 0.5)), r = 0.17 + 0.2 * hash(i + 3.0);
  c = mix(c, c * 0.62, edge(r - d)); c = mix(c, inks[3], edge(0.035 - abs(d - r))); return mix(c, c * 1.35, edge(r * 0.45 - d));
}
/** Light on a toy: a hard edge, a violet dark, gloss, a rim; awake it shines by itself. */
vec3 lacquer(vec3 c, vec3 n, vec3 d, float open_) {
  float l = edge(dot(n, sun) - 0.02) * open_, e = 1.0 - abs(dot(n, d)), gl = edge(dot(reflect(d, n), sun) - 0.955);
  vec3 dark = c * mix(vec3(0.17, 0.14, 0.42), vec3(0.30, 0.22, 0.56), 1.0 - e) + inks[2] * 0.30 * pow(e, 3.0);
  dark = mix(dark, c * (0.80 + 0.10 * beat) + inks[0] * 0.30 * e * e, awake);
  return mix(dark, c * 1.02 + inks[3] * 0.2 * pow(e, 4.0), l) + gl * l * 0.42;
}
/** The giant: its stripes, a great eye, the shadow its ring throws on it. */
vec3 giant(vec3 o, vec3 n, vec3 d) {
  vec3 c = striped(o, 0.03, 4.6), e = normalize(vec3(-0.42, -0.20, 0.88)); vec2 q = vec2(dot(o - e, normalize(vec3(e.z, 0.0, -e.x))), (o.y - e.y) * 1.75); float r = length(q);
  if (dot(o, e) > 0.0 && r < 0.42) { float v = r * 14.0 + 0.35 * sin(atan(q.y, q.x) * 3.0 + r * 20.0 - time * 0.2); vec3 k = mod(floor(v), 2.0) < 0.5 ? inks[2] : inks[3]; k = r < 0.09 ? inks[6] : k; c = mix(c, mix(k, k * 0.72, lines(v * 5.0, 1.0, 0.14)), edge(0.40 - r)); }
  float s = -o.y / SO.y, far = length(o.xz + SO.xz * s) * ${R}, shade = s > 0.0 ? edge(far - ${f(RING.from)}) * edge(${f(RING.to)} - far) : 0.0;
  return lacquer(c, n, d, 1.0 - shade * 0.92);
}
/** A ring: \`x\` across it, \`q\` where on it in radii of its moon. */
vec3 hoop(float x, vec2 q, vec3 n, vec3 d, float many) {
  float v = x * many, i = floor(v), h = hash(vec2(i, 5.0)), g = fract(v); vec3 c = h < 0.42 ? inks[3] : h < 0.66 ? inks[6] : h < 0.86 ? inks[7] : inks[5];
  c *= 1.0 - 0.16 * edge(fract(v * 5.0) - 0.5) * (1.0 - smoothstep(0.1, 0.3, fwidth(v))); c = mix(c, inks[4], edge(0.09 - g));
  float t = dot(-q, SO.xz), off = length(vec3(q.x, 0.0, q.y) - SO * dot(vec3(q.x, 0.0, q.y), SO)), shade = t > 0.0 ? edge(1.0 - off) : 0.0;
  c *= mix(mix(0.80, 1.0, awake), mix(0.20, 0.62, awake), shade);
  // Awake, light runs round it.
  float a = atan(q.y, q.x); return c + inks[0] * awake * 0.5 * pow(0.5 + 0.5 * sin(a * 3.0 - time * 1.6 + i * 0.5), 6.0);
}
/** Far behind it all: stars, two more moons, and a whirl whose arms are made of arms. */
float stars(vec3 d, float n) { vec3 a = abs(d); vec2 q = (a.y > a.x && a.y > a.z ? d.xz / a.y : a.x > a.z ? d.yz / a.x + 9.0 : d.xy / a.z + 19.0) * n, i = floor(q), h = vec2(hash(i), hash(i + 31.0)); if (h.x < 0.80) return 0.0; vec2 k = abs(q - i - 0.5 - 0.5 * (vec2(hash(i + 5.0), hash(i + 9.0)) - 0.5)); float s = 0.10 + 0.26 * h.y * h.y * h.y; return (1.0 - smoothstep(0.7, 1.05, (sqrt(k.x) + sqrt(k.y)) / sqrt(s))) * (0.45 + 0.55 * h.y); }
vec3 ball(vec3 c, vec3 d, vec3 at_, float r, float seed) {
  at_ = normalize(at_); float b = dot(d, at_), k = b * b - 1.0 + r * r; if (b < 0.0 || k < 0.0) return c;
  vec3 n = (d * (b - sqrt(k)) - at_) / r; float l = edge(dot(n, sun) - 0.02); vec3 s = striped(own_(n), seed, 3.1);
  return mix(c, s * mix(vec3(0.20, 0.16, 0.46), vec3(0.86), max(l, awake * 0.75)), smoothstep(0.0, 0.03, k / (r * r)));
}
vec3 deep(vec3 d) {
  vec3 n = normalize(vec3(0.50, 0.52, -0.69)), u = normalize(cross(n, vec3(0.0, 1.0, 0.0))), v = cross(n, u);
  float c = clamp(dot(d, n), -0.9995, 0.9995), l = 0.5 * log((1.0 - c) / (1.0 + c)), a = atan(dot(d, v), dot(d, u)), h = 0.0, k = 0.5;
  for (int i = 0; i < 4; i++) { float m = float(i + 1); h += k * saw((a * (m * 2.0 - 1.0) + l * (2.6 + m * 2.2) * (i == 1 ? -1.0 : 1.0) + h * 3.0 + time * 0.006 * m) / 6.2831853); k *= 0.55; }
  float t = 0.35 * edge(h - 0.45) + 0.3 * edge(h - 0.60) + 0.35 * edge(h - 0.76);
  vec3 o = mix(haze, inks[1], smoothstep(0.02, 0.62, d.y)) + mix(vec3(0.13, 0.12, 0.52), vec3(0.46, 0.20, 0.62), awake) * t * (0.62 + 0.35 * awake) * smoothstep(0.0, 0.3, d.y);
  o += inks[3] * (stars(d, 15.0) + 0.6 * stars(d.zxy, 34.0)) * smoothstep(0.04, 0.25, d.y);
  return ball(ball(o, d, vec3(0.80, 0.42, -0.62), 0.115, 0.47), d, vec3(-0.66, 0.62, -0.30), 0.052, 0.86);
}
`,
  sky: 'vec3 sky(vec3 d) { return deep(d); }',
  floor: `vec3 shallows(vec3 p, vec3 n, vec3 d, float t) {
    // A dark mirror with slow rings in it.
    vec2 g = floor(p.xz / 46.0), m = (g + 0.5 + 0.5 * (vec2(hash(g), hash(g + 5.0)) - 0.5)) * 46.0; float a = distance(p.xz, m), old = fract(time * 0.09 + hash(g + 9.0)), wide = old * 17.0, rim = (1.0 - smoothstep(0.0, 0.5 + 0.02 * t, abs(a - wide))) * (1.0 - old) * (1.0 - smoothstep(60.0, 220.0, t));
    n = normalize(n + vec3(p.x - m.x, 0.0, p.z - m.y) / max(a, 0.5) * rim * 0.10 + 0.012 * vec3(sin(p.z * 0.7 + time), 0.0, sin(p.x * 0.6 - time * 0.8)) * exp(-t / 90.0));
    vec3 r = reflect(d, n); r.y = abs(r.y); vec3 c = deep(r);
    // The giant in it, of the cell this is in or borders on.
    vec2 i = floor(p.xz / ${CELL}.0 + 0.5), at_ = i;
    for (int k = 0; k < 5; k++) { vec2 j = i + (k == 0 ? vec2(0) : k == 1 ? vec2(1, 0) : k == 2 ? vec2(-1, 0) : k == 3 ? vec2(0, 1) : vec2(0, -1)); if (mod(j.x + 3.0 * j.y, 11.0) == 6.0) { at_ = j; break; } }
    vec2 mid = at_ * ${CELL}.0; vec3 from = (p - vec3(mid.x, depths(mid) + ${f(MOON.at[1])}, mid.y)) / ${R}; float b = dot(from, r), k = b * b - dot(from, from) + 1.0, hit = 1e9; if (b > 0.0) k = -1.0;
    vec3 fo = own_(from), ro = own_(r);
    if (k > 0.0) { hit = -b - sqrt(k); vec3 o = fo + ro * hit; float hole = length(o - WO * dot(o, WO)); vec3 w = giant(o, normalize(from + r * hit), r); w = mix(w, inks[0] * (0.25 + 0.75 * awake), edge(${f(HOLE.r / MOON.r)} - hole)); c = mix(c, w, smoothstep(0.0, 0.03, k)); }
    float s = -fo.y / ro.y; vec2 q = fo.xz + ro.xz * s; float x = (length(q) * ${R} - ${f(RING.from)}) / ${f(RING.to - RING.from)}; if (s > 0.0 && s < hit) c = mix(c, hoop(x, q, AX, r, 9.0), edge(x) * edge(1.0 - x));
    float glance = pow(1.0 - abs(dot(d, n)), 3.0); c = c * mix(0.34, 0.80, glance) + inks[1] * 0.5;
    c += inks[2] * rim * 0.45 + inks[2] * 0.10 * lines(depths(p.xz), 1.5, 0.07);
    return c;
  }`,
  pad: `vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) {
    float k = floor(noise(p.xz / 130.0 + 3.0) * 6.0 + seed * 0.9), r = length(q), far = 1.0 - smoothstep(60.0, 200.0, t); vec3 a = toy(k), c;
    if (rim < 0.0) { c = mod(floor(-rim * 2.2), 2.0) < 0.5 ? a : inks[3]; return c * mix(0.62, 0.16, clamp(-rim * 0.6, 0.0, 1.0)) * mix(vec3(0.6, 0.5, 1.0), vec3(1.0), 0.5 + 0.5 * edge(dot(n, sun))) + inks[0] * lit * 0.5; }
    if (size < 0.5) { c = mix(inks[3], a, 0.10); c = mix(c, a, edge(0.17 - abs(r - 0.95))); c *= 1.0 - 0.10 * far * lines(r * 5.0, 1.0, 0.12); }
    else if (size < 1.5) { float v = (q.y + 0.18 * sin(q.x * 0.9 + seed * 20.0)) * 0.62 + seed * 3.0, u = fract(v); c = mod(floor(v), 2.0) < 0.5 ? inks[3] : a; c *= 1.0 - 0.12 * far * edge(fract(u * 4.0) - 0.5); c = mix(c, inks[4], 0.7 * far * edge(0.04 - min(u, 1.0 - u))); }
    else { c = mix(inks[6], inks[3], edge(sin(r * 1.5 + 0.4) - 0.1)); c *= 1.0 - 0.10 * far * edge(fract(r * 1.1) - 0.5); vec2 i = floor(q / 4.2 + seed * 9.0), l = (fract(q / 4.2 + seed * 9.0) - 0.5) * 4.2; float w = 0.6 + 1.1 * hash(i), e = length(l); c = mix(c, a, edge(w - e)); c = mix(c, inks[4], 0.75 * edge(0.09 - abs(e - w))); c = mix(c, a * 0.7, edge(w * 0.5 - e)); }
    c *= mix(0.95, 1.04, awake);
    // A dark line, and outside of it a rim of light.
    float wide = 0.15 + 0.07 * size; c = mix(c, inks[4], edge(wide * 1.7 - rim)); c = mix(c, mix(inks[3], inks[0], awake * (0.4 + 0.6 * beat)), edge(wide - rim));
    float run = (1.0 - lit) * 9.0; return mix(c, inks[0] * 1.1, lit * (0.35 + 0.65 * edge(0.28 - abs(r - run)))) + inks[0] * 0.25 * lit;
  }`,
  ramp: `vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
    vec3 a = kind < 0.5 ? inks[5] : kind < 1.5 ? inks[6] : kind < 2.5 ? inks[7] : kind < 3.5 ? vec3(1.0, 0.36, 0.60) : inks[2]; if (rises > 0.5) a = inks[2];
    float near = 1.0 - smoothstep(20.0, 90.0, t), band = edge(abs(fract(s / 20.0) - 0.5) - 0.25); vec3 c = mix(a, inks[3], band);
    // The moons' stripes along it, and finer ones in them.
    float h = across * 0.30 + 0.5 * sin(s * 0.13 + 1.3 * sin(across * 0.31)) + 0.2 * sin(s * 0.41); c *= 1.0 - 0.10 * edge(fract(h) - 0.5); c = mix(c, inks[4], 0.30 * near * lines(h * 4.0, 1.0, 0.07));
    c *= mix(vec3(0.62, 0.55, 0.86), vec3(1.0), edge(dot(n, sun) - 0.05));
    c = mix(c, inks[4], 0.75 * lines(s, 10.0, 0.32)); c = mix(c, inks[4], 0.35 * near * lines(s + 2.5, 5.0, 0.10));
    if (rises > 0.5) { float v = fract((s - across * 0.8 - time * 62.0) / 26.0); c = mix(c, inks[0], 0.9 * edge(v - 0.62) * edge(0.97 - v)); c += inks[0] * 0.25 * pow(v, 3.0); }
    if (under > 0.5) c = c * vec3(0.22, 0.19, 0.40) + a * 0.05;
    c = mix(c, mix(vec3(1.0, 0.98, 0.92), inks[0], awake * beat * 0.7), max(edge(0.30 - lip), under > 0.5 ? 0.0 : edge(0.26 - across)) * (under > 0.5 ? 0.7 : 1.0));
    return c + a * awake * 0.10 * (0.5 + 0.5 * beat) * (1.0 - under);
  }`,
  // paint.x: 0 the giant, 1 its ring, 2 the hole through it, 3 a moon, 4 a small moon's ring, 5 gold, 6 the heart.
  solid: `vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) {
    float k = floor(paint.x + 0.5); vec3 q = paint.yzw; seed = fract(seed);
    if (k < 0.5) return giant(normalize(q), n, d);
    if (k < 1.5) return hoop(q.x, q.yz, n, d, 9.0);
    if (k < 2.5) { float s = q.x * ${f(MOON.r * 2)}, in_ = abs(q.x), run = fract((s * sign(-q.x) - time * 34.0) / 28.0); vec3 c = mix(inks[4] * 1.3, inks[2] * 0.55, 0.5 * edge(fract(s / 14.0) - 0.5)); c = mix(c, inks[6] * 0.9, lines(s, 7.0, 0.5)); c += inks[0] * (0.10 + 0.55 * awake) * edge(run - 0.72); return c + inks[0] * (0.25 + 0.5 * awake) * exp(-in_ * 7.0); }
    if (k < 3.5) { vec3 o = normalize(q); return lacquer(seed < 0.38 ? bowls(mix(toy(seed * 50.0), inks[3], 0.15), o, seed) : striped(o, seed, 2.6 + 2.0 * fract(seed * 13.0)), n, d, 1.0); }
    if (k < 4.5) return hoop(q.x, q.yz, n, d, 4.0);
    if (k < 5.5) return lacquer(mix(inks[6], inks[3], edge(sin(q.x * 6.2831853 * 24.0))), n, d, 1.0);
    return mix(inks[0], vec3(1.0), 0.5 + 0.5 * beat) * (0.7 + 0.3 * awake);
  }`,
  move: `vec3 moved(vec3 p, inout vec3 n, vec4 paint, float seed) {
    // The strewn ones, whose seed is over 1, ride up and down a little.
    if (seed < 1.0) return p;
    p.y += 0.16 * sin(time * 0.5 + seed * 40.0) + 0.05 * awake * beat; return p;
  }`,
};
