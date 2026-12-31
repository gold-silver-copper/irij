// Spires: a city of spires in fog, printed in two inks, with red for whatever is
// light. One hops over its flagstones and roofs, over the dark; in the middle the
// spire that all the others are small ones of.

import { CHUNK, depth, middle, platforms, region } from '../map.js';
import { met } from './hook-met.js';
import { HEART, STONE, Works, build, rides } from './hook-spire.js';
import { voice } from './hook-voice.js';

const { hypot, floor } = Math;

const GLSL = `
const vec3 PAPER = vec3(0.925, 0.885, 0.800), INK = vec3(0.070, 0.125, 0.205), SEA = vec3(0.235, 0.500, 0.500), RED = vec3(0.945, 0.255, 0.130);
/** Lines of ink across, more of them the darker, gone before they could shimmer: a tone as an engraver has it. */
float hatch(float y, float tone, float gap) { float w = fwidth(y) / gap, h = abs(fract(y / gap) * 2.0 - 1.0), fine = smoothstep(0.55, 0.12, w); return mix(smoothstep(0.12, 0.62, tone), smoothstep(-0.12, 0.12, tone * 1.7 - 0.22 - h), fine * 0.85); }
/** A lancet window about 0, half as wide as w and 1 high: its opening, and its bars. */
vec2 lancet(vec2 f, float w) { float top = 0.72 - 1.6 * f.x * f.x / w, in_ = edge(w - abs(f.x)) * edge(f.y) * edge(top - f.y); return vec2(in_, in_ * edge(abs(f.x) - 0.022) * edge(abs(fract(f.y * 6.0) - 0.5) - 0.06)); }
/** The rose: circles in a ring, each with a ring of its own. How far from the nearest line. */
float rose(vec2 q, float n) { float d = abs(length(q) - 1.0), k = 1.0; for (int i = 0; i < 3; i++) { float s = 6.2831853 / n, a = atan(q.y, q.x); a = mod(a + s * 0.5, s) - s * 0.5; float l = length(q), c = 1.0 / (1.0 + sin(s * 0.5)), r = 1.0 - c; q = vec2(cos(a), sin(a)) * l - vec2(c, 0.0); d = min(d, min(abs(length(q) - r), abs(l - (c - r) * 0.98)) * k); q /= r; k *= r; } return d; }`;

const SKY = `vec3 sky(vec3 d) {
  float h = d.y; vec3 c = mix(haze, mix(haze, SEA, 0.55), smoothstep(0.03, 0.9, h)); vec3 s = normalize(sun); float a = acos(clamp(dot(d, s), -1.0, 1.0));
  c = mix(c, mix(haze, RED, 0.5), 0.35 * exp(-a * 3.4) * (0.35 + 0.65 * awake));
  // A pale disc with lines across it; red once the city is awake.
  float rule = smoothstep(0.35, 0.65, abs(fract(h * 58.0 + 0.5) * 2.0 - 1.0) + smoothstep(0.10, 0.24, h) * 0.9); c = mix(c, mix(vec3(0.985, 0.965, 0.90), RED, awake), edge(0.155 - a) * mix(0.55, 1.0, rule) * 0.95);
  // Behind the spires spires, sheet behind sheet.
  float t = atan(d.x, -d.z) / 6.2831853, up = d.y / length(d.xz);
  for (int i = 2; i >= 0; i--) { float k = float(i), q = t * (150.0 + 61.0 * k), id = floor(q), r = hash(vec2(mod(id, 150.0 + 61.0 * k), k + 3.0)), x = abs(fract(q) - 0.5) * 2.0, tall = (0.07 + 0.25 * r * r) * (1.15 - 0.25 * k) * (1.0 - x * (0.55 + r)) + 0.06 * step(x, 0.35) * (1.0 - x * 2.8); c = mix(c, mix(c, SEA, 0.30 - 0.07 * k), edge(tall - up)); }
  return c;
}`;

const FLOOR = `vec3 shallows(vec3 p, vec3 n, vec3 d, float t) {
  // The dark: ink that breathes, with thin bright lines where it folds.
  vec2 w = p.xz; float a = noise(w * 0.045 + time * 0.03), b = noise(w * 0.13 - time * 0.05 + a * 1.5), v = (a * 0.65 + b * 0.35) * 8.0 + time * 0.10, fw = fwidth(v), l = smoothstep(fw * 1.4 + 0.02, 0.0, abs(fract(v) - 0.5) - 0.022 * b) * smoothstep(0.9, 0.2, fw);
  vec3 c = mix(INK * 0.62, mix(INK, SEA, 0.72), l * (0.30 + 0.60 * b)); c = mix(c, mix(INK, SEA, 0.35), smoothstep(200.0, 1200.0, t) * 0.6);
  // Awake, the light of its windows lies in it.
  return awake > 0.0 ? c + RED * awake * smoothstep(0.60, 0.95, noise(vec2(w.x * 0.22, w.y * 0.05 + time * 0.2)) * (0.5 + 0.5 * a) * 1.6) * 0.30 : c;
}`;

const PAD = `vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) {
  float fine = t * 0.0011;
  if (rim < 0.0) { float y = rim, tone = 0.42 + 0.30 * n.x + 0.10 * n.z; vec3 c = mix(INK, mix(INK, SEA, 0.9), hatch(y + 0.2 * (q.x + q.y), tone, 0.16)); return mix(c, INK * 0.7, clamp(-rim / 2.2, 0.0, 1.0) * 0.7) + RED * lit * 0.6 * exp(rim * 1.2); }
  float R = rim + length(q), l = length(q), front = (1.0 - lit) * R * 2.6, ink = 0.0, g = noise(q * 3.1 + seed * 50.0); vec3 c = PAPER * (0.955 + 0.06 * g);
  // A step is a flagstone, a stone a roof of tiles, a plate a square with the whole rose in it.
  if (size < 0.5) { c = mix(c, mix(PAPER, SEA, 0.42), step(0.5, fract(seed * 7.0)) * 0.35); vec2 u = mat2(0.866, 0.5, -0.5, 0.866) * q; ink = max(lines(u.x, R * 0.62, 0.035), lines(u.y, R * 0.62, 0.035)) * 0.45; }
  else if (size < 1.5) { c = mix(PAPER, SEA, 0.30 + 0.10 * g); float a = atan(q.y, q.x) * 9.5493 / 3.0, row = l / 0.62, z = fract(a * max(1.0, floor(row * 0.5)) + 0.5 * mod(floor(row), 2.0)); ink = max(smoothstep(0.10 + fwidth(row), 0.04, fract(row)), smoothstep(0.08, 0.02, abs(z - 0.5)) * 0.8 * step(1.0, row)) * smoothstep(0.7, 0.15, fwidth(row)) * 0.55; }
  else { float k = rose(q / (R * 0.80), 8.0) * R * 0.80; ink = smoothstep(0.085 + fine * 2.0, 0.045, k) * smoothstep(0.5, 0.08, fine * 3.0) * 0.85; c = mix(c, mix(PAPER, SEA, 0.35), step(R * 0.80, l) * 0.8); }
  c = mix(c, INK, ink);
  // The rim: ink, a red thread, and bare paper outermost.
  c = mix(c, INK, edge(0.52 - rim)); c = mix(c, RED, edge(0.055 - abs(rim - 0.40)) * 0.9); c = mix(c, vec3(1.0, 0.975, 0.90), edge(0.29 - rim));
  // Hopped on, what is drawn on it runs red from the middle out, and glows.
  float on = lit * smoothstep(front + 0.5, front - 0.5, l); c = mix(c, RED, on * max(ink, max(edge(0.52 - rim) * 0.8, 0.22))); return mix(c, RED, lit * exp(-abs(l - front) * 2.6) * 0.75);
}`;

const RAMP = `vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
  float whole = across + lip;
  if (under > 0.5 || (kind < 1.5 && n.y < -0.03)) { float h = hatch(across * 0.8 + s * 0.25, 0.44 + 0.25 * n.x, 1.1); vec3 c = mix(INK, mix(INK, SEA, 0.95), h * 0.85 + 0.12); 
    // The walls of what goes round the spire are a viaduct's: arch beside arch, and a row of small ones under the edge.
    if (under < 0.5) { float far = smoothstep(4.0, 1.2, fwidth(s)); vec2 a = lancet(vec2(fract(s / 9.0) - 0.5, (whole - lip - 1.5) / max(whole - 7.0, 1.0)), 0.30), b = lancet(vec2(fract(s / 3.0) - 0.5, (5.2 - lip) / 3.6), 0.26); float hole = max(a.x, b.x); c = mix(c, mix(SEA, PAPER, 0.35), 0.5 * edge(0.30 - abs(lip - 6.2)) + 0.5 * edge(0.18 - abs(lip - 1.2))); c = mix(c, mix(INK * 0.75, mix(RED, PAPER, 0.35), awake * b.x), hole * far); }
    c = mix(c, PAPER, edge(0.28 - lip) * 0.8); return mix(c, RED, rises * 0.45 * lines(s - time * 45.0, 24.0, 5.0)); }
  // Bare paper, the lightest thing there is, ruled across in ink; the side from the light is the second ink's.
  float side = 0.5 + 0.5 * dot(n, vec3(0.75, 0.35, 0.45)), k = across / max(whole, 0.1); vec3 c = mix(PAPER * 1.04, mix(PAPER, SEA, 0.45), smoothstep(0.75, 0.2, side) * 0.75 + k * 0.16);
  if (kind > 1.5) { float row = across / 1.5, f = fract(row), z = fract(s / 1.9 + 0.5 * mod(floor(row), 2.0)); float tile = max(smoothstep(0.14, 0.05, f), smoothstep(0.07, 0.02, abs(z - 0.5)) * step(0.1, f)) * smoothstep(0.6, 0.12, max(fwidth(row), fwidth(s / 1.9))); c = mix(mix(c, SEA, 0.22), INK, tile * 0.45); }
  else c = mix(c, SEA, lines(across + s * 0.25, 1.5, 0.16) * smoothstep(0.55, 0.15, side) * 0.35 * smoothstep(120.0, 20.0, t));
  c = mix(c, INK, max(max(0.60 * lines(s, 5.0, 0.09), 0.95 * lines(s, 25.0, 0.26)), 0.25 * lines(across, 3.6, 0.06)));
  // Red arrows run the way it carries one.
  if (rises > 0.5) { float q = (s + across * 1.1) / 26.0 - time * 2.0, w = fwidth(q); c = mix(c, RED, smoothstep(0.17 + w, 0.17 - w, abs(fract(q) - 0.5)) * smoothstep(0.9, 0.3, w) * mix(0.62, 0.9, smoothstep(6.0, 60.0, t)) * smoothstep(0.6, 1.6, lip)); }
  c = mix(c, INK, max(edge(0.62 - lip), edge(0.14 - across))); return mix(c, RED, edge(0.16 - abs(lip - 0.42)) * 0.95);
}`;

const SOLID = `vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) {
  float kind = floor(paint.w + 0.01), own = fract(paint.w + 0.01) * 2.0;
  if (kind > 0.5 && kind < 1.5) { float ribs = smoothstep(0.35, 0.5, abs(fract(paint.x * 0.77) - 0.5)); return mix(RED * 1.05, vec3(1.0, 0.78, 0.55), 0.55 * pow(abs(dot(n, d)), 2.0) * (0.75 + 0.25 * beat)) * (1.0 - 0.35 * ribs); }
  float g = noise(vec2(p.x + p.z, p.y) * 0.4), tone = 0.40 + 0.46 * dot(n, vec3(0.70, 0.36, 0.62)) + 0.14 * n.y + (g - 0.5) * 0.26, rim = pow(1.0 - abs(dot(n, d)), 3.0) * smoothstep(-0.2, 0.7, dot(d, normalize(sun)));
  // Windows, a storey each, in every wall one could live behind; the wide ones in pairs with a rose over them.
  if (kind < 0.5) {
    float big = step(24.0, paint.z), high = mix(5.2, 14.5, big), glass = 0.0, pane = 0.0; vec2 q = vec2(paint.x + 0.5, paint.y / high), id = floor(q), f = fract(q) - vec2(0.5, 0.12), w = fwidth(q); float far = smoothstep(0.9, 0.25, w.x), on = max(step(0.68, hash(id + own * 31.0)) * (1.0 - awake), awake * smoothstep(0.0, 0.15, awake - 0.8 * hash(id + 7.0 + own * 13.0)));
    if (far > 0.0) {
      float wide = big > 0.5 ? 0.11 : 0.20, x = big > 0.5 ? abs(f.x) - 0.17 : f.x, y = big > 0.5 ? f.y * 1.25 : f.y, wy = w.y * (big > 0.5 ? 1.25 : 1.0), top = 0.72 - 1.6 * x * x / wide;
      glass = clamp(0.5 + (wide - abs(x)) / w.x, 0.0, 1.0) * clamp(0.5 + y / wy, 0.0, 1.0) * clamp(0.5 + (top - y) / wy, 0.0, 1.0); pane = glass * clamp(0.5 + (abs(x) - 0.022) / w.x, 0.0, 1.0) * clamp(0.5 + (abs(fract(y * 6.0) - 0.5) - 0.06) / (wy * 6.0), 0.0, 1.0);
      if (big > 0.5) { vec2 e = vec2(f.x, (f.y - 0.68) * 0.75); float o = clamp(0.5 + (0.10 - length(e)) / w.x, 0.0, 1.0); if (o > 0.0) { glass = max(glass, o); pane = max(pane, o * clamp(0.5 + (rose(e / 0.10, 6.0) - 0.10) * 0.10 / w.x, 0.0, 1.0)); } }
      glass *= far; pane *= far;
    }
    tone += 0.20 * smoothstep(0.05, 0.0, abs(fract(q.y) - 0.03)) * far;
    vec3 c = mix(INK, mix(INK, SEA, 0.88), hatch(p.y + 0.15 * (p.x + p.z), clamp(tone, 0.0, 1.0), big > 0.5 ? 1.05 : 0.55)); c = mix(c, mix(SEA, PAPER, 0.42), smoothstep(0.74, 0.98, tone) * 0.8); c = mix(c, mix(SEA, PAPER, 0.6), rim * 0.75);
    // Far off a lit city is a glow.
    vec3 light = mix(PAPER, mix(RED, vec3(1.0, 0.86, 0.60), 0.45 + 0.35 * hash(id)), awake); c = mix(c, mix(INK * 0.7, light, on * pane / max(glass, 0.01)), glass); return mix(c, light, awake * 0.30 * (1.0 - far));
  }
  vec3 c = mix(INK, mix(INK, SEA, 0.92), hatch(p.y * 1.3 + 0.2 * (p.x - p.z), clamp(tone, 0.0, 1.0), 0.55)); c = mix(c, mix(SEA, PAPER, 0.45), smoothstep(0.72, 0.98, tone) * 0.8); return mix(c, mix(SEA, PAPER, 0.6), rim * 0.75);
}`;

/** What stands about between the flagstones: a spire's top that comes up out of the dark, a lamp on a post, a stair of chimneys. */
function about() {
  const make = (f) => { const w = new Works(); f(w); return w.mesh; };
  return {
    turret: make((w) => { w.drum([0, -2, 0], 0.62, [0, 1.6, 0], 0.54, 8, { bays: 6, ribs: 0.05, kind: STONE }); w.drum([0, 1.6, 0], 0.68, [0, 1.75, 0], 0.62, 8, { lid: true }); w.drum([0, 1.75, 0], 0.5, [0, 4.4, 0], 0.02, 8, {}); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4, x = Math.cos(a) * 0.7, z = Math.sin(a) * 0.7; w.drum([x, -2, z], 0.15, [x, 1.5, z], 0.12, 5, {}); w.drum([x, 1.5, z], 0.15, [x, 2.5, z], 0.01, 5, {}); } }),
    lamp: make((w) => { w.drum([0, -2, 0], 0.14, [0, 2.6, 0], 0.06, 6, {}); w.drum([0, 2.6, 0], 0.05, [0.7, 3.0, 0], 0.03, 5, {}); w.lantern(0.7, 2.35, 0, 0.32, 3.0); }),
    chimneys: make((w) => { for (const [x, z, h, r] of [[0, 0, 1.5, 0.30], [0.62, 0.2, 1.0, 0.24], [-0.35, 0.55, 0.7, 0.22]]) { w.drum([x, -2, z], r, [x, h, z], r * 0.9, 6, {}); w.drum([x, h, z], r * 1.2, [x, h + 0.14, z], r * 1.1, 6, { lid: true }); } }),
  };
}

export default {
  id: 'hook', name: 'Spires',
  start: [-250, 60, 520, 0.42, -0.02],
  haze: [0.865, 0.825, 0.745], dawn: [0.900, 0.745, 0.620], sun: [-0.50, 0.20, -0.84], sight: 1900,
  inks: [[0.945, 0.255, 0.130], [0.045, 0.080, 0.130], [0.235, 0.500, 0.500], [0.925, 0.885, 0.800], [0.070, 0.125, 0.205], [0.72, 0.76, 0.70], [0.945, 0.255, 0.130], [1.0, 0.975, 0.90]],
  sides: [6, 8, 8], clear: 414,
  glsl: GLSL, sky: SKY, floor: FLOOR, pad: PAD, ramp: RAMP, solid: SOLID,
  async build() {
    let from = performance.now();
    const rest = async () => { if (performance.now() - from > 5) { await new Promise((r) => { setTimeout(r); }); from = performance.now(); } };
    const ride = await rides(rest); await rest();
    const made = await build(ride, rest);
    return { meshes: { spire: made.mesh, ...about() }, landmark: [{ mesh: 'spire', x: 0, y: 0, z: 0 }], tracks: ride.tracks, near: await met(made.met, rest), reach: 419, beacon: HEART };
  },
  strew: (r, x, z, side) => {
    const out = [], put = (o) => out.push({ ...o, y: o.y + depth(o.x, o.z) });
    for (let i = 0; i < 80 && out.length < 34; i++) {
      const a = x + r() * side, b = z + r() * side, k = r();
      if (!platforms(floor(a / CHUNK), floor(b / CHUNK)).every((p) => hypot(p.x - a, p.z - b) > p.r + 0.9)) continue;
      put(k < 0.45 ? { mesh: 'turret', x: a, y: -0.5, z: b, scale: 1.3 + 1.6 * r(), yaw: r() * 6, seed: r() } : k < 0.75 ? { mesh: 'lamp', x: a, y: 0, z: b, scale: 1 + 0.5 * r(), yaw: r() * 6, seed: r() } : { mesh: 'chimneys', x: a, y: 0, z: b, scale: 1.2 + r(), yaw: r() * 6, seed: r() });
    }
    return out;
  },
  voice,
};
