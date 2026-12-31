// The Night Garden: a great moon over black water, everything dead and dark
// until one comes near it, and then in coral blossom.

import { depth } from '../map.js';
import { solids } from './tools.js';
import { crystal, die, fern, lotus, reed, tree, umbel, vines } from './ribbon-plants.js';
import { BEACON, bough, climb, rides, trunk } from './ribbon-rides.js';
import { voice } from './ribbon-voice.js';

const glsl = `
const vec3 CORAL = vec3(1.0, 0.45, 0.38), IVORY = vec3(1.0, 0.94, 0.83);
/** The night the way d goes: dusk, a moon with its ring, stars. \`fine\` 0 leaves out what a mirror would not show. */
vec3 night(vec3 d, float fine) {
  float h = max(d.y, 0.0), m = max(dot(d, sun), 0.0);
  vec3 low = mix(vec3(0.235, 0.335, 0.52), vec3(0.45, 0.31, 0.44), awake), c = mix(low, mix(inks[2], vec3(0.13, 0.06, 0.17), awake), 1.0 - exp(-h * 3.4));
  c += (vec3(0.30, 0.27, 0.25) * pow(m, 26.0) + low * 0.38 * pow(m, 5.0)) * exp(-h * 1.1);
  float a = acos(clamp(dot(d, sun), -1.0, 1.0)), r = 0.19; vec3 x = normalize(cross(sun, vec3(0, 1, 0))), y = cross(x, sun); vec2 p = vec2(dot(d, x), dot(d, y)) / r;
  float disc = edge(r - a), seas = fine > 0.5 ? smoothstep(0.38, 0.62, noise(p * 2.1 + 3.0) * 0.55 + noise(p * 4.7) * 0.28 + noise(p * 11.0) * 0.17) : 0.4;
  c = mix(c, mix(vec3(0.70, 0.66, 0.60), vec3(0.90, 0.86, 0.76), seas), disc * 0.96);
  c += vec3(0.30, 0.28, 0.24) * smoothstep(0.004, 0.0, abs(a - r * 1.24)) * step(0.02, d.y);
  if (fine > 0.5) { vec3 g = abs(d); vec2 s = (g.y > max(g.x, g.z) ? d.xz / g.y : g.x > g.z ? d.yz / g.x : d.xy / g.z) * 70.0; float k = hash(floor(s) + floor(g.y * 1.7) * 13.0); c += (1.0 - disc) * step(0.972, k) * smoothstep(0.17, 0.02, length(fract(s) - 0.5)) * smoothstep(0.06, 0.4, d.y) * (0.3 + 0.7 * fract(k * 977.0)) * vec3(0.9, 0.95, 1.0); }
  return c;
}
/** How far something here has opened that wakes at t: by the beacon, or because someone is near. */
float opened(vec3 p, float t) { return max(smoothstep(t - 0.12, t + 0.08, awake * 1.15), smoothstep(78.0, 34.0, distance(p, feet.xyz) + 14.0 * t)); }
/** A flower of five leaves in the square q, open so far: how much of it is there, and its colour. */
vec4 blossom(vec2 q, float open, float seed) {
  float r = length(q) / max(open, 0.02), a = atan(q.y, q.x) + seed * 6.28, leaf = 0.52 + 0.46 * pow(abs(cos(a * 2.5)), 0.7), v = r / leaf;
  vec3 c = mix(vec3(1.0, 0.86, 0.72), mix(CORAL, vec3(0.93, 0.27, 0.30), seed), smoothstep(0.10, 0.62, r)); c = mix(c, vec3(1.0, 0.80, 0.42), smoothstep(0.20, 0.12, r)); c *= 0.92 + 0.08 * cos(a * 5.0);
  return vec4(c, 1.0 - v);
}`;

const sky = 'vec3 sky(vec3 d) { return night(normalize(vec3(d.x, max(d.y, 0.0), d.z)), 1.0); }';

const floor = `vec3 shallows(vec3 p, vec3 n, vec3 d, float t) {
  // Black water: it gives back the moon, and stirs a little.
  float calm = 1.0 / (1.0 + t * 0.012); vec2 u = p.xz * 0.16 + time * vec2(0.05, 0.03), e = vec2(0.35, 0.0);
  float a = noise(u) + 0.5 * noise(u * 2.7 - time * 0.09), b = noise(u + e) + 0.5 * noise((u + e) * 2.7 - time * 0.09), g = noise(u + e.yx) + 0.5 * noise((u + e.yx) * 2.7 - time * 0.09);
  vec3 m = normalize(n + vec3(a - b, 0.0, a - g) * 0.22 * calm), r = reflect(d, m); r.y = abs(r.y);
  float f = 0.05 + 0.95 * pow(1.0 - clamp(-dot(d, m), 0.0, 1.0), 4.0);
  vec3 c = mix(mix(vec3(0.012, 0.022, 0.05), vec3(0.06, 0.02, 0.055), awake), night(r, 0.0), f * 0.86);
  // What has fallen from the blossoms drifts on it.
  if (t < 130.0) { vec2 q = p.xz * 0.33 + vec2(time * 0.03, 0.0), i = floor(q); float k = hash(i + 7.0), open = opened(p, 0.7); vec2 o = fract(q) - 0.5 + 0.28 * vec2(cos(k * 40.0), sin(k * 57.0)); if (k > 0.72 && open > 0.02) { float s = length(o * mat2(cos(k * 9.0), sin(k * 9.0), -sin(k * 9.0), cos(k * 9.0)) * vec2(1.0, 1.9)); c = mix(c, mix(CORAL, IVORY, fract(k * 31.0) * 0.6) * 0.85, edge(0.075 * open - s) * (1.0 - smoothstep(60.0, 130.0, t))); } }
  return c;
}`;

const pad = `vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) {
  if (rim < 0.0) return mix(vec3(0.30, 0.42, 0.50), vec3(0.03, 0.06, 0.11), smoothstep(0.0, -0.8, rim)) + CORAL * lit * 0.4 * smoothstep(-1.4, 0.0, rim);
  float r = length(q), R = r + rim, a = atan(q.y, q.x) + seed * 6.28, k = r / R;
  // A leaf: veins that fork, and fork again, the farther out they run.
  vec3 leaf = mix(vec3(0.36, 0.56, 0.60), vec3(0.45, 0.62, 0.58), seed) * (0.84 + 0.20 * k); float veins = 0.0;
  for (int i = 0; i < 3; i++) { float m = (size > 1.5 ? 10.0 : 7.0) * exp2(float(i)), from = float(i) * 0.29; veins = max(veins, step(from, k) * edge(0.034 - 0.006 * float(i) - abs(fract(a / 6.2832 * m + 0.5) - 0.5) / m * 6.2832 * r) * (1.0 - 0.22 * float(i))); }
  float fine = 1.0 - smoothstep(35.0, 120.0, t);
  vec3 c = mix(leaf, vec3(0.13, 0.27, 0.35), veins * fine * 0.85);
  if (size > 0.5) c = mix(c, vec3(0.17, 0.33, 0.40), edge(0.05 - abs(rim - 0.62)) * 0.9);
  // What it bears: closed in the middle, open under a hop, and for good when all is awake.
  float since = 1.0 - lit, open = max(lit > 0.004 ? smoothstep(0.0, 0.22, since) * smoothstep(0.0, 0.3, lit) : 0.0, awake * 0.62), S = min(R * 0.93, 1.1 + 2.1 * size + 1.6);
  if (open > 0.01) for (int i = 0; i < 2; i++) { vec4 b = blossom(q / S * (i == 0 ? 1.0 : 1.75), open, fract(seed * 7.0 + 0.43 * float(i))); c = mix(c, b.rgb * (i == 0 ? 0.94 : 1.06), edge(b.a) * smoothstep(0.0, 0.10, open)); }
  else if (size > 1.5) { vec4 b = blossom(q / 2.2, 0.9, seed); c = mix(c, vec3(0.20, 0.36, 0.43), edge(b.a)); }
  c += CORAL * lit * 0.7 * smoothstep(0.55, 0.0, abs(r - since * 7.0)) + CORAL * 0.18 * lit;
  // The rim is the moon's.
  return mix(c, mix(IVORY, CORAL + 0.1, lit * 0.7), edge(0.16 + 0.05 * size - rim) * (0.95 - 0.15 * seed));
}`;

const ramp = `vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
  float moonlit = max(dot(n, sun), 0.0), skim = pow(1.0 - abs(dot(n, d)), 3.0), wide = across + lip, x = across / max(wide, 1.0), near = 1.0 - smoothstep(60.0, 260.0, t);
  vec3 c = mix(vec3(0.17, 0.225, 0.325), vec3(0.42, 0.44, 0.48), moonlit * 0.75) + vec3(0.09, 0.12, 0.17) * skim; c = mix(c, c + vec3(0.20, 0.05, 0.06), awake * 0.7);
  float five = lines(s, 6.0, 0.10), far = lines(s, 30.0, 0.34), rim = edge(0.16 + t * 0.0016 - lip), mid = edge(0.13 + t * 0.0012 - across);
  if (under > 0.5) return mix(mix(c * 0.62, CORAL * 0.55, rises * 0.35 * smoothstep(0.5, 1.0, fract((s - time * 62.0) / 64.0))), IVORY * 0.72, max(rim, max(0.30 * far, 0.10 * five)));
  if (near > 0.0) {
    // Ink that runs down it in veins, with buds that open round one's feet.
    float L = max(smoothstep(52.0, 12.0, distance(p, feet.xyz)), awake * 0.75), vein = 0.0, bud = 0.0, heart = 0.0, aa = fwidth(across) + 0.012;
    for (int i = 0; i < 3; i++) {
      float k = float(i), m = (k + 0.5) / 3.0 + 0.055 * sin(s * 0.105 + k * 2.1) + 0.022 * sin(s * 0.41 + k * 4.0), q = s / 7.0 + k * 0.37, u = fract(q), g = mod(floor(q), 2.0) < 0.5 ? 1.0 : -1.0, e = x - m;
      vein = max(vein, smoothstep(aa, 0.0, abs(e) * wide - 0.10 - 0.05 * sin(s * 0.8 + k))); vein = max(vein, smoothstep(aa, 0.0, abs(e - g * u * u * 0.12) * wide - 0.055 * (1.4 - u)) * step(u, 0.93));
      vec2 b = vec2((u - 0.93) * 7.0, (e - g * 0.104) * wide); float r = length(b), open = 0.24 + 0.66 * L * (0.72 + 0.28 * cos(atan(b.y, b.x) * 5.0)); bud = max(bud, smoothstep(aa, 0.0, r - open)); heart = max(heart, smoothstep(aa, 0.0, r - 0.17));
    }
    c = mix(c, vec3(0.085, 0.12, 0.20) + CORAL * 0.30 * L, vein * near * 0.75); c = mix(c, mix(vec3(0.10, 0.14, 0.22), CORAL * 0.86, L), bud * near); c = mix(c, IVORY, heart * L * near);
  }
  c = mix(c, IVORY, max(0.42 * five, 0.80 * far));
  // Light that carries one up it, in arrows.
  if (rises > 0.5) { float w = (s - across * 0.8 - time * 62.0) / 64.0, f = fract(w); c = mix(c, CORAL + vec3(0.0, 0.14, 0.12), 0.88 * smoothstep(0.55, 0.98, f) * edge(1.0 - f - 0.004)); c += CORAL * 0.10; }
  return mix(c, IVORY, max(rim, mid * 0.95));
}`;

const solid = `vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) {
  float open = opened(p, paint.x), moonlit = max(dot(n, sun), 0.0), skim = pow(1.0 - abs(dot(n, d)), 2.5);
  if (paint.y < 0.5) {
    // Wood: dead and silver, the moon along its edge; awake it is warm, and light goes up it.
    float bark = t < 90.0 ? 0.75 + 0.5 * noise(vec2(atan(n.z, n.x) * 5.0, p.y * 0.35)) : 1.0;
    vec3 c = vec3(0.105, 0.135, 0.215) * bark + vec3(0.46, 0.46, 0.46) * moonlit * bark + vec3(0.16, 0.20, 0.28) * skim;
    float front = step(0.001, awake) * smoothstep(paint.x - 0.16, paint.x, awake * 1.15) * (1.0 - smoothstep(paint.x, paint.x + 0.22, awake * 1.15));
    return mix(c, vec3(0.36, 0.17, 0.20) * bark + vec3(0.42, 0.28, 0.24) * moonlit + vec3(0.22, 0.10, 0.12) * skim, 0.85 * max(smoothstep(paint.x - 0.1, paint.x + 0.1, awake * 1.15), 0.6 * open)) + IVORY * front * 0.8;
  }
  if (paint.y > 2.9) { float k = fract(paint.y); if (paint.z > 0.45 + 0.55 * open) discard; vec3 c = mix(IVORY, mix(CORAL, vec3(0.90, 0.25, 0.32), k), smoothstep(0.05, 0.8, paint.z)); return mix(vec3(0.12, 0.17, 0.26) + 0.12 * skim, c * (0.78 + 0.22 * abs(dot(n, sun))), open); }
  if (open < 0.03) discard;
  float w = fwidth(paint.z) + fwidth(paint.w); vec4 b = blossom(paint.zw, open, fract(paint.y));
  // Far away it is a speck of its colour, and no more cut out.
  if (b.a < 0.0 && (w < 0.35 || length(paint.zw) > 0.8 * open)) discard;
  vec3 c = w < 0.35 ? b.rgb : mix(CORAL, IVORY, 0.35);
  return c * (0.88 + 0.16 * abs(dot(n, sun)) + 0.10 * noise(p.xz * 0.1));
}`;

export default {
  id: 'ribbon', name: 'Night Garden',
  start: [60, 45, 540, -0.08, 0.10],
  haze: [0.235, 0.335, 0.52], dawn: [0.45, 0.31, 0.44], sun: [0.34, 0.30, -1],
  inks: [[1, 0.52, 0.44], [0.015, 0.025, 0.055], [0.045, 0.075, 0.185], [0.40, 0.58, 0.60], [0.08, 0.13, 0.19], [0.30, 0.36, 0.46], [1, 0.94, 0.83], [1, 0.96, 0.88]],
  sides: [8, 9, 12], clear: 48,
  glsl, sky, floor, pad, ramp, solid,

  async build() {
    let last = performance.now();
    const breathe = async () => { if (performance.now() - last > 4) { await new Promise((on) => { setTimeout(on); }); last = performance.now(); } };
    const tracks = []; for (const make of rides) { tracks.push(make()); await breathe(); }
    const t = await tree({ ways: [{ points: climb.points, wide: 17 }, { points: trunk.points, wide: 25 }, { points: bough.points, wide: 21 }], under: bough.points, nest: BEACON }, breathe);
    await breathe();
    const r = die(29), meshes = { tree: t.mesh, vines: vines(tracks).mesh }; await breathe();
    for (const [k, make] of Object.entries({ fern, umbel, crystal, reed, lotus })) { meshes[k] = make(r).mesh; await breathe(); }
    return { meshes, landmark: ['tree', 'vines'].map((mesh) => ({ mesh, x: 0, y: 0, z: 0 })), tracks, near: solids(t.trunk), reach: 419, beacon: BEACON };
  },
  strew: (r, x, z, side) => {
    const out = [], put = (mesh, n, low, high, up = 0) => { for (let i = 0; i < n; i++) { const a = x + r() * side, b = z + r() * side; out.push({ mesh, x: a, y: depth(a, b) + up, z: b, yaw: r() * 6.283, scale: low + (high - low) * r() * r(), seed: r() }); } };
    put('reed', 2, 0.6, 1.5); put('umbel', 3, 0.55, 1.5); put('fern', 2, 0.6, 1.4); put('crystal', 1, 0.6, 1.3); put('lotus', 6, 0.6, 1.5, 0.05);
    return out;
  },
  voice,
};
