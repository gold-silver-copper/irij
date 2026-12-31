// Blue Hour: night-blue ice under a thin moon. One hops over snow-capped floes on
// black water; in the middle a mountain that carries itself again and again.
// Blue and white, and one warm colour, which is the light that carries one.

import { CHUNK, depth, middle, platforms, region } from '../map.js';
import { met, mountain, rides, shelf, skin } from './avalanche-mountain.js';
import { voice } from './avalanche-voice.js';
import { met as holds } from './hook-met.js';
import { Shape, circle } from './tools.js';

const { sin, cos, PI, hypot, floor, abs } = Math;

/** Pines whose skirts are toothed, each tier the one below made smaller; and clusters of ice that grow smaller clusters. Paint: 0, how much snow, what it is. */
function pine() {
  const s = new Shape(), tiers = 6, n = 7;
  for (let k = 0; k < tiers; k++) {
    const y = 0.10 + k * 0.145, r = 0.27 * (1 - k / (tiers + 0.35)) ** 0.9, top = [0, y + 0.27, 0];
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI + k * 0.9, b = a + (2 * PI) / n, c = (a + b) / 2, p = (q, l, h) => [cos(q) * l, h, sin(q) * l], P = (w) => [0, w, 1, 0]; s.tri(top, p(b, r * 0.55, y + 0.06), p(c, r, y - 0.03), [P(1), P(0.1), P(0.9)]).tri(top, p(c, r, y - 0.03), p(a, r * 0.55, y + 0.06), [P(1), P(0.9), P(0.1)]); }
  }
  return s;
}
function crystal(deep = 2) {
  const s = new Shape();
  (function grow(p, d, long, r, k, turn) {
    const side = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]], l = hypot(...x), u = x.map((v) => v / l), w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const ring = (t, q) => Array.from({ length: 6 }, (_, i) => { const a = -(i / 6) * 2 * PI; return p.map((v, j) => v + d[j] * long * t + (u[j] * cos(a) + w[j] * sin(a)) * q); });
    s.loft([ring(0, r), ring(0.72, r * 0.86), ring(1, r * 0.02)], (i) => [i / 2, 0, 2, 0]);
    if (k) for (let i = 0; i < 4; i++) { const a = turn + i * 1.7, e = [d[0] + cos(a) * 0.62, d[1] * 0.85, d[2] + sin(a) * 0.62], m = hypot(...e); grow(p.map((v, j) => v + d[j] * long * (0.05 + 0.12 * i)), e.map((v) => v / m), long * (0.62 - 0.09 * i), r * 0.55, k - 1, a * 1.9); }
  })([0, -0.1, 0], [0.05, 0.998, 0.03], 1.05, 0.15, deep, 0.4);
  return s;
}
/** A hump of snow in the water. */
const islet = () => new Shape().loft([circle(0, -1.2, 0, 1.12, 9), circle(0, 0.05, 0, 1, 9), circle(0, 0.32, 0, 0.72, 9, 0.2), circle(0, 0.44, 0, 0.02, 9)], (i) => [i / 3, 1, 3, 0], true);

const GLSL = `
const vec3 MOON = vec3(-0.4519, 0.4217, -0.7864);
const vec3 GOLD = vec3(1.0, 0.70, 0.32);
/** How far a place is from the arms of a snow crystal that reaches to 1: arms that have arms that have arms. */
float flake(vec2 p) {
  float a = atan(p.y, p.x); a = abs(mod(a + 0.5236, 1.0472) - 0.5236); p = length(p) * vec2(cos(a), sin(a));
  float d = p.x < 1.0 ? abs(p.y) : length(p - vec2(1.0, 0.0)), k = 1.0;
  for (int i = 0; i < 3; i++) { float c = clamp(floor(p.x * 4.0) * 0.25, 0.25, 0.75), l = (1.0 - c) * 0.62; vec2 q = p - vec2(c, 0.0); q = vec2(q.x * 0.5 + q.y * 0.866, q.y * 0.5 - q.x * 0.866); if (q.x > 0.0 && q.x < l) d = min(d, abs(q.y) * k); p = vec2(q.x, abs(q.y)) / l; k *= l; }
  return d;
}
/** Where plates of ice meet: 1 on a crack, as wide as wide. */
float crack(vec2 p, float wide, float fine) {
  vec2 id = floor(p), a = vec2(9.0);
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 g = vec2(i, j) + id; float d = length(g + 0.1 + 0.8 * vec2(hash(g), hash(g + 71.3)) - p); a = d < a.x ? vec2(d, a.x) : vec2(a.x, min(a.y, d)); }
  return (smoothstep(wide + fine * 1.5, wide, a.y - a.x) + 0.2 * smoothstep(wide * 7.0, wide, a.y - a.x)) * smoothstep(0.45, 0.10, fine);
}
/** Curtains of light, one behind another. */
vec3 aurora(vec3 d) {
  vec3 c = vec3(0.0); vec2 a = normalize(d.xz + 1e-5);
  for (int i = 0; i < 3; i++) {
    float k = float(i); vec2 u = a * (1.7 + k * 0.8) + k * 5.3; float fold = noise(u * 1.3 + time * vec2(0.05, 0.03)) + 0.4 * noise(u * 4.1 - time * vec2(0.12, 0.05)), foot = 0.09 + 0.16 * k + 0.26 * fold;
    float ray = 0.45 + 0.55 * noise(u * 22.0 + fold * 6.0 + time * 0.35), up = d.y - foot;
    c += mix(vec3(0.10, 0.95, 0.62), vec3(0.42, 0.36, 1.0), smoothstep(0.0, 0.42, up)) * smoothstep(-0.015, 0.03, up) * exp(-max(up, 0.0) * 5.2) * ray * (0.75 - 0.15 * k);
  }
  return c;
}
vec3 lit_(vec3 n, vec3 dark, vec3 light) { return mix(dark, light, clamp(max(0.0, dot(n, MOON) * 0.85 + 0.15) + 0.16 * n.y, 0.0, 1.0)) + awake * light * vec3(0.03, 0.20, 0.15) * (0.4 + 0.6 * max(0.0, n.y)); }`;

const SKY = `vec3 sky(vec3 d) {
  float h = max(d.y, 0.0); vec3 c = mix(haze, vec3(0.085, 0.17, 0.44), smoothstep(0.0, 0.32, h)); c = mix(c, vec3(0.018, 0.045, 0.16), smoothstep(0.18, 0.85, h));
  // Ranges beyond the ranges.
  vec2 a = normalize(d.xz + 1e-5); float up = d.y / length(d.xz);
  for (int i = 0; i < 2; i++) { float k = float(i), r = 0.0, w = 0.5, f = 5.0 + 4.0 * k; for (int j = 0; j < 4; j++) { r += w * (1.0 - abs(noise(a * f + k * 9.0) * 2.0 - 1.0)); f *= 2.1; w *= 0.5; } float top = 0.23 * r - 0.055 - 0.05 * k; c = mix(c, mix(haze, vec3(0.13, 0.23, 0.50), 0.55 + 0.25 * k), edge(top - up) * 0.75); }
  vec2 g = d.xz / (0.35 + abs(d.y)) * 26.0, id = floor(g); float s = hash(id); c += vec3(0.8, 0.9, 1.0) * step(0.93, s) * smoothstep(0.16, 0.02, length(fract(g) - 0.3 - 0.4 * hash(id + 9.0))) * smoothstep(0.12, 0.45, d.y) * (0.65 + 0.35 * sin(time * 2.0 + s * 900.0)) * (s - 0.9) * 10.0;
  float m = acos(clamp(dot(d, MOON), -1.0, 1.0)), n = acos(clamp(dot(d, normalize(MOON + vec3(0.020, 0.012, 0.0))), -1.0, 1.0));
  c += vec3(0.95, 0.98, 1.0) * edge(0.045 - m) * edge(n - 0.044) + vec3(0.20, 0.31, 0.52) * exp(-m * 6.0) * 0.8;
  return awake > 0.0 ? c + aurora(d) * awake : c;
}`;

const FLOOR = `vec3 shallows(vec3 p, vec3 n, vec3 d, float t) {
  // Black water: only the moon, the sky low down, and a skin of new ice here and there.
  float calm = 1.0 / (1.0 + t * 0.025); vec2 w = p.xz; float a = noise(w * 0.55 + time * vec2(0.35, 0.2)), b = noise(w * 1.7 - time * vec2(0.3, 0.5));
  vec3 m = normalize(vec3((a - 0.5) * 0.30 * calm + (b - 0.5) * 0.12 * calm, 1.0, (b - 0.5) * 0.30 * calm + (a - 0.5) * 0.12 * calm)), r = reflect(d, m); r.y = abs(r.y);
  float f = pow(1.0 - max(0.0, -dot(d, m)), 5.0); vec3 c = vec3(0.006, 0.018, 0.060) + mix(vec3(0.03, 0.07, 0.20), haze, exp(-r.y * 7.0)) * (0.07 + 0.62 * f);
  c += vec3(0.75, 0.88, 1.0) * pow(max(0.0, dot(r, MOON)), mix(24.0, 220.0, calm)) * mix(0.25, 1.1, calm);
  float skin = smoothstep(0.62, 0.70, noise(w * 0.045 + 7.0) * 0.7 + noise(w * 0.21) * 0.3); c = mix(c, vec3(0.045, 0.11, 0.24) + 0.05 * crack(w * 0.35, 0.02, t * 0.0012), skin * 0.7);
  return awake > 0.0 ? c + aurora(normalize(vec3(r.x, max(r.y, 0.06), r.z))) * awake * (0.10 + 0.55 * f) : c;
}`;

const PAD = `vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) {
  float fine = t * 0.0011;
  if (rim < 0.0) { float k = clamp(-rim / 2.2, 0.0, 1.0); vec3 c = mix(vec3(0.42, 0.74, 0.95), vec3(0.03, 0.12, 0.30), sqrt(k)); c *= 0.75 + 0.4 * max(0.0, dot(n, MOON)); return c + GOLD * lit * 0.55 * (1.0 - k); }
  float R = rim + length(q), l = length(q), grain = noise(q * 2.2 + seed * 40.0), front = (1.0 - lit) * R * 2.6, fl = flake(q / (R * (size > 1.5 ? 0.80 : 0.74))) * R;
  // A step is clear ice, a stone wears snow, a plate has a whole crystal frozen into it.
  vec3 ice = mix(vec3(0.27, 0.52, 0.82), vec3(0.40, 0.68, 0.93), grain), snow = mix(vec3(0.66, 0.78, 0.95), vec3(0.84, 0.92, 1.0), grain), c = size < 0.5 ? ice : snow;
  if (size < 0.5) c = mix(c, vec3(0.72, 0.92, 1.0), crack(q * 0.55 + seed * 90.0, 0.025, fine * 0.55) * 0.7);
  float wide = size > 1.5 ? 0.16 : 0.085, arm = smoothstep(wide + fine * 2.0, wide * 0.5, fl) * smoothstep(0.35, 0.05, fine * 2.0);
  c = mix(c, size < 0.5 ? vec3(0.80, 0.95, 1.0) : vec3(0.17, 0.42, 0.80), arm * (size < 0.5 ? 0.55 : 0.85));
  if (size > 1.5) c = mix(c, vec3(0.17, 0.42, 0.80), 0.7 * edge(0.09 - abs(rim - 1.1)));
  // The rim: a dark line and then the brightest there is.
  c = mix(c, vec3(0.10, 0.28, 0.62), edge(0.46 - rim) * 0.75); c = mix(c, vec3(0.93, 0.99, 1.0), edge(0.30 - rim));
  // Hopped on, the crystal takes fire from its middle outward.
  float on = lit * smoothstep(front + 0.6, front - 0.4, l); c = mix(c, GOLD, on * (0.25 + 0.75 * max(arm, edge(0.30 - rim)))); return c + GOLD * lit * exp(-abs(l - front) * 2.2) * 0.8;
}`;

const RAMP = `vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
  float f = pow(1.0 - abs(dot(d, n)), 3.0), fine = max(fwidth(s), fwidth(across)), whole = across + lip; vec2 u = vec2(s, across);
  // The glacier's wall from without: thick clear ice, and light that wanders in it.
  if (under < 0.5 && kind > 0.5 && kind < 1.5 && n.y < -0.03) { float k = noise(vec2(s * 0.16, across * 0.10)), pipes = noise(vec2(s * 0.62, across * 0.06)), deep = across / max(whole, 0.1), glow = 0.35 + 0.65 * noise(vec2(s * 0.022 - time * 0.12, 3.0)); vec2 bent = u + (vec2(noise(u * 0.35), noise(u * 0.35 + 40.0)) - 0.5) * 2.6; vec3 c = mix(vec3(0.07, 0.27, 0.60), vec3(0.34, 0.72, 0.97), 0.25 * k + 0.55 * deep * deep + 0.25 * pipes); c += vec3(0.16, 0.46, 0.52) * glow * exp(-pow((deep - 0.45) * 2.6, 2.0)) * (0.55 + 0.7 * pipes); c = mix(c, vec3(0.82, 0.97, 1.0), crack(bent * 0.095, 0.012, fine * 0.095) * 0.7); return mix(c, vec3(0.90, 0.97, 1.0), smoothstep(2.2 + 2.6 * pipes, 0.6, lip)) + haze * f * 0.2; }
  // A wall seen from without is a frozen fall, as dim as an under side.
  if (under > 0.5 || (kind < 1.5 && n.y < -0.03)) { float pipes = noise(vec2(s * 0.55, across * 0.05)) * 0.6 + noise(vec2(s * 1.7, across * 0.12)) * 0.4 * smoothstep(1.2, 0.3, fine), k = smoothstep(0.30, 0.75, pipes); return mix(vec3(0.035, 0.10, 0.27), vec3(0.17, 0.42, 0.72), k * k) * (0.8 + 0.4 * max(0.0, dot(n, MOON))) + vec3(0.75, 0.90, 1.0) * smoothstep(3.5 + 5.0 * pipes, 0.3, lip) * 0.55 + haze * f * 0.25 + GOLD * rises * 0.10; }
  float glass = kind > 1.5 ? 1.0 : 0.0, depth_ = smoothstep(0.0, 0.95, across / max(whole, 0.1));
  vec3 c = lit_(n, mix(vec3(0.05, 0.24, 0.56), vec3(0.03, 0.13, 0.38), depth_), mix(vec3(0.36, 0.73, 0.98), vec3(0.22, 0.54, 0.88), depth_)) + haze * (0.05 + 0.5 * f);
  // Cracks as long as they are wide, never streaks; near ones only near by.
  vec2 bent = u + (vec2(noise(u * 0.35), noise(u * 0.35 + 40.0)) - 0.5) * 2.6; float great = crack(bent * 0.095, 0.010, fine * 0.095), small = fine < 0.12 ? crack(bent * 0.45 + 3.1, 0.014, fine * 0.45) : 0.0;
  c = mix(c, vec3(0.80, 0.96, 1.0), great * 0.75); c = mix(c, vec3(0.52, 0.86, 1.0), small * 0.35);
  if (kind > 0.5 && kind < 1.5) { float melt = noise(vec2(s * 0.05, across * 0.22)); c = mix(c, vec3(0.80, 0.90, 1.0), smoothstep(0.42, 0.75, melt) * 0.45 + smoothstep(whole * 0.55, whole, across) * 0.35); }
  c = mix(c, vec3(0.72, 0.95, 1.0), max(0.62 * lines(s, 5.0, 0.13), 0.95 * lines(s, 25.0, 0.36))); c = mix(c, vec3(0.93, 0.99, 1.0), max(edge(0.36 - lip), 0.85 * edge(0.16 - across)));
  // In the tube light runs ahead of one, a gold ring to every four of ice.
  if (glass > 0.5) { float ring = pow(0.5 + 0.5 * cos((s - time * 34.0) * 0.12566), 14.0), gold = step(0.75, fract(floor((s - time * 34.0) / 50.0 + 0.5) * 0.25 + 0.01)); c = c * 0.85 + mix(vec3(0.15, 0.55, 0.85), GOLD, gold) * ring * 0.50 + vec3(0.02, 0.07, 0.14); }
  if (rises > 0.5) { float q = (s + across * 1.1) / 26.0 - time * 2.0, w = fwidth(q); float tip = smoothstep(0.15 + w, 0.15 - w, abs(fract(q) - 0.5)) * smoothstep(0.9, 0.3, w); c = mix(c * 0.95, GOLD, tip * mix(0.52, 0.85, smoothstep(6.0, 60.0, t)) * smoothstep(0.2, 1.2, lip)); c += GOLD * 0.08; }
  return c;
}`;

const SOLID = `vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) {
  // A block of the shelf: snow on top, and light in the ice of its sides.
  if (paint.z > 3.5) { if (n.y > 0.8) { float k = noise(p.xz * 0.5); return lit_(n, vec3(0.27, 0.42, 0.78), vec3(0.90, 0.96, 1.0)) * (0.94 + 0.08 * k); } float k = noise(vec2((p.x - p.z) * 0.5, p.y * 0.9)), y = clamp(paint.x, 0.0, 1.0); return lit_(n, vec3(0.05, 0.24, 0.52), vec3(0.40, 0.76, 0.98)) * (0.75 + 0.45 * k) + vec3(0.10, 0.34, 0.44) * smoothstep(0.35, 0.95, y) + vec3(0.7, 0.9, 1.0) * edge(y - 0.955) * 0.5; }
  if (paint.z > 2.5) return lit_(n, vec3(0.12, 0.21, 0.46), vec3(0.74, 0.86, 1.0));
  if (paint.z > 1.5) { float f = pow(1.0 - abs(dot(d, n)), 3.0), k = noise(vec2(p.x + p.z, p.y * 0.3) * 0.7); return lit_(n, vec3(0.04, 0.17, 0.40), vec3(0.42, 0.80, 1.0)) * (0.75 + 0.5 * k) + haze * (0.08 + 0.55 * f) + vec3(0.4, 0.75, 0.9) * smoothstep(0.8, 1.0, paint.x) * 0.35; }
  if (paint.z > 0.5) { float s = paint.y * smoothstep(-0.2, 0.5, abs(n.y)); return lit_(n, mix(vec3(0.015, 0.04, 0.12), vec3(0.10, 0.18, 0.40), s), mix(vec3(0.05, 0.12, 0.26), vec3(0.72, 0.84, 1.0), s)); }
  // The mountain: clean planes. Snow lies where it is flat enough and on the side the wind comes from, with a sharp
  // edge; the rest is rock and ice, broken into facets that are broken into smaller ones.
  vec2 h = normalize(n.xz + 1e-4); float u = dot(p.xz, vec2(-h.y, h.x)), steep = 1.0 - smoothstep(0.80, 0.90, n.y), tone = 0.0, w = 1.0, g = 1.0 / 34.0; vec3 m = n;
  for (int i = 0; i < 2; i++) { vec2 q = vec2(u + p.y * 0.35, p.y * 0.8 - u * 0.22) * g; float row = floor(q.y), of = hash(vec2(row, g * 90.0)); q.x = q.x * (0.55 + 0.75 * of) + of * 17.0 + fract(q.y) * (hash(vec2(row, 5.0)) - 0.5) * 1.3; vec2 id = floor(q), e = fract(q); if (hash(id + 11.0) > 0.35 && e.x + (hash(id + 3.0) > 0.5 ? e.y : 1.0 - e.y) > 1.0) id += 0.37; float fine = smoothstep(0.8, 0.25, max(fwidth(q.x), fwidth(q.y))), a = hash(id), b = hash(id + 37.0); tone += (a - 0.5) * w * fine; m += (vec3(-h.y, 0.0, h.x) * (a - 0.5) + vec3(0.0, b - 0.5, 0.0) * 0.6) * w * 0.75 * fine * steep; g *= 3.1; w *= 0.6; }
  m = normalize(m); float big = noise(p.xz * 0.021 + 3.0), mid = noise(p.xz * 0.10 + p.y * 0.05), lie = n.y - 0.13 * h.x * (1.0 - n.y) * 3.0 + (big - 0.5) * 0.17 + (mid - 0.5) * 0.05 + tone * 0.035;
  // Down the bare walls it lies in the chutes only.
  float chute = noise(vec2(u * 0.075, p.y * 0.012 + big)) + 0.35 * noise(vec2(u * 0.24, p.y * 0.03)), snow = max(edge(lie - 0.60), edge(chute - 1.04) * step(0.36, n.y));
  float blue = smoothstep(0.45, 0.55, noise(p.xz * 0.012 + 9.0)); vec3 dark = mix(vec3(0.026, 0.045, 0.125), vec3(0.018, 0.085, 0.270), blue), light = mix(vec3(0.150, 0.215, 0.400), vec3(0.120, 0.360, 0.700), blue);
  dark = mix(dark, vec3(0.05, 0.24, 0.54), paint.y * 0.8 * (1.0 - snow)); light = mix(light, vec3(0.45, 0.80, 1.0), paint.y * 0.7 * (1.0 - snow));
  vec3 c = mix(lit_(m, dark, light) * (1.0 + tone * 0.55), lit_(n, vec3(0.27, 0.42, 0.78), vec3(0.93, 0.97, 1.0)), snow) * (0.72 + 0.36 * paint.x);
  c += vec3(0.25, 0.36, 0.56) * pow(1.0 - abs(dot(d, m)), 4.0) * smoothstep(-0.3, 0.6, dot(d, MOON)); if (t < 120.0) c += vec3(0.6, 0.75, 0.9) * step(0.985, hash(floor(p.xz * 7.0) + floor(p.y * 7.0))) * snow * (1.0 - t / 120.0) * 0.5;
  // Awake, the snow comes down all its sides at once.
  if (awake > 0.0) { float run = noise(vec2(u * 0.10, p.y * 0.022 + time * 0.75)) * 0.65 + noise(vec2(u * 0.34, p.y * 0.06 + time * 1.7)) * 0.35; c = mix(c, vec3(0.86, 0.96, 1.0) + vec3(-0.10, 0.03, 0.0) * run, awake * smoothstep(0.50, 0.66, run) * smoothstep(0.97, 0.80, n.y) * 0.85); }
  return c;
}`;

export default {
  id: 'avalanche', name: 'Blue Hour',
  haze: [0.33, 0.48, 0.76], dawn: [0.21, 0.47, 0.60], sun: [-0.4519, 0.4217, -0.7864],
  inks: [[1.0, 0.70, 0.32], [0.006, 0.018, 0.06], [0.03, 0.13, 0.38], [0.84, 0.92, 1.0], [0.03, 0.12, 0.30], [0.36, 0.73, 0.98], [1.0, 0.70, 0.32], [0.93, 0.99, 1.0]],
  start: [-300, 44, -560, 2.62, -0.02],
  sides: [6, 7, 12], clear: 396,
  glsl: GLSL, sky: SKY, floor: FLOOR, pad: PAD, ramp: RAMP, solid: SOLID,
  async build() {
    let from = performance.now();
    const rest = async () => { if (performance.now() - from > 5) { await new Promise((r) => { setTimeout(r); }); from = performance.now(); } };
    const ride = await rides(rest); await rest();
    const m = await mountain(ride, rest), mesh = await skin(m, rest), blocks = await shelf(m, ride, rest), ledge = new Shape(), landmark = [{ mesh: 'mountain', x: 0, y: 0, z: 0 }, { mesh: 'shelf', x: 0, y: 0, z: 0 }];
    for (const [i, t] of blocks.entries()) { if (i % 200 === 0) await rest(); ledge.tri(...t, t.map((q) => [q[1] < -5 ? 0 : 1, 0, 4, 0])); }
    // Pines on its lower sides, ice under what hangs in the air, and about the mouths of the tube.
    for (let i = 0; i < 900 && landmark.length < 50; i++) { if (i % 10 === 0) await rest(); const a = i * 2.39996, r = 140 + 255 * ((i * 0.618034) % 1), x = cos(a) * r, z = sin(a) * r, y = m.height(x, z), slope = hypot(m.height(x + 4, z) - m.height(x - 4, z), m.height(x, z + 4) - m.height(x, z - 4)) / 8; if (y < 5 || y > 90 || slope > 0.62 || ride.tracks.some((t) => t.rings.some((q, n) => n % 3 === 0 && abs(q.at[0] - x) < 28 && hypot(q.at[0] - x, q.at[2] - z) < 28))) continue; landmark.push({ mesh: 'pine', x, y: y - 0.8, z, scale: 9 + 9 * ((i * 0.37) % 1), yaw: i, seed: (i * 0.71) % 1 }); }
    for (let i = 0; i < blocks.length; i += 16) { const [a, b, c] = blocks[i], k = (i * 0.618034) % 1, top = a[1]; if (top > 2.2 && k < 0.22) for (let n = 0; n < 1 + 9 * k; n++) { const u = (n * 0.37 + k) % 0.6 + 0.15, v = (1 - u) * ((n * 0.71 + k) % 1); landmark.push({ mesh: 'pine', x: a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, y: top - 0.9, z: a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v, scale: 6 + 8 * ((k * 7 + n * 0.3) % 1), yaw: i + n, seed: k }); } }
    // Ice hangs from what goes through the air.
    for (const t of ride.tracks) for (let i = 5; i < t.count - 4; i += 3) { const q = t.rings[i], k = (i * 0.618034) % 1, y = Math.max(m.height(q.at[0], q.at[2]), 0), gap = q.at[1] - y; if (gap > 9) landmark.push({ mesh: 'icicle', x: q.at[0] + q.out[0] * (k - 0.5) * 3, y: q.at[1] + 0.6, z: q.at[2] + q.out[2] * (k - 0.5) * 3, scale: Math.min(gap - 3, 6 + 26 * k ** 3), yaw: i, seed: k }); }
    const rock = met(m), block = await holds(blocks, rest);
    // High on the outer wall, where only who is fast comes by.
    const heart = ride.pipe.rings.find((q) => q.s > ride.pipe.long * 0.6);
    return { meshes: { mountain: mesh, shelf: ledge.mesh, pine: pine().mesh, crystal: crystal().mesh, islet: islet().mesh, icicle: new Shape().loft([circle(0, -1, 0, 0.004, 5), circle(0, -0.45, 0, 0.055, 5, 0.3), circle(0, 0, 0, 0.13, 5, 0.6)], (i) => [i / 2, 0, 2, 0]).mesh }, landmark, tracks: ride.tracks, near: (lo, hi, out) => { rock(lo, hi, out); block(lo, hi, out); }, reach: 419, beacon: [heart.at[0] + heart.out[0] * 8, heart.at[1] + 15, heart.at[2] + heart.out[2] * 8] };
  },
  strew: (r, x, z, side) => {
    const out = [], put = (o) => { const g = region(o.x, o.z), [p, q] = middle(g.i, g.j); if (hypot(o.x - p, o.z - q) > 405) out.push({ ...o, y: o.y + depth(o.x, o.z) }); };
    for (let i = 0; i < 80 && out.length < 36; i++) {
      const a = x + r() * side, b = z + r() * side, big = r(), free = platforms(floor(a / CHUNK), floor(b / CHUNK)).every((p) => hypot(p.x - a, p.z - b) > p.r + 1.4);
      if (!free) continue;
      if (big < 0.45) { put({ mesh: 'islet', x: a, y: -0.1, z: b, scale: 1.6 + big, yaw: r() * 6, seed: r() }); for (let k = 0; k < 1 + (big < 0.2 ? 1 : 0); k++) put({ mesh: 'pine', x: a + (r() - 0.5) * 1.4, y: 0.2, z: b + (r() - 0.5) * 1.4, scale: 4 + 6 * r(), yaw: r() * 6, seed: r() }); }
      else put({ mesh: 'crystal', x: a, y: -0.6, z: b, scale: 2.2 + 5 * (big - 0.45) ** 2 * 6, yaw: r() * 6, seed: r() });
    }
    return out;
  },
  voice,
};
