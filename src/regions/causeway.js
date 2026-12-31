// Causeway: black basalt columns with the dawn on their rims, in a sea that
// shines and breathes. Hexagons made of hexagons, as far as one sees.

import { depth } from '../map.js';
import { FOOT, KIND, organs, strewn } from './causeway-organ.js';
import { voice } from './causeway-voice.js';

/** Where one begins, and the foot of the stair: a row of brighter stones leads from the one to the other. */
const START = [470, 46, -110], TO = [Math.cos(FOOT) * 136, Math.sin(FOOT) * 136], vec = (x, z) => `vec2(${x.toFixed(1)}, ${z.toFixed(1)})`;

const glsl = `
/** The honeycomb with cells one wide, flat to flat: where in its cell a place is, and which. */
vec4 comb(vec2 p) { const vec2 s = vec2(1.0, 1.7320508); vec4 c = floor(vec4(p, p - vec2(0.5, 0.8660254)) / s.xyxy + 0.5), h = vec4(p - c.xy * s, p - vec2(0.5, 0.8660254) - c.zw * s); return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, c.xy) : vec4(h.zw, c.zw + 0.5); }
/** How far in from a cell's edge, 0 to a half. */
float into(vec2 p) { p = abs(p); return 0.5 - max(dot(p, vec2(0.5, 0.8660254)), p.x); }
/** The same with the corners where a platform has them. */
vec2 swung(vec2 p) { return vec2(p.x * 0.8660254 - p.y * 0.5, p.x * 0.5 + p.y * 0.8660254); }
/** Waves of light from the middle of the region outward, once it is awake. */
float wave(vec2 p) { if (awake <= 0.0) return 0.0; vec2 m = p - 1400.0 * floor(p / 1400.0 + 0.5); float a = fract(length(m) / 260.0 - time * 0.16); return awake * smoothstep(0.55, 0.97, a) * smoothstep(1.0, 0.97, a); }
/** How near a place is to the way to the stair, with a light that runs along it. */
float led(vec2 p) { vec2 m = p - 1400.0 * floor(p / 1400.0 + 0.5) - ${vec(START[0], START[2])}, on = ${vec(TO[0] - START[0], TO[1] - START[2])}; float l = length(on), s = dot(m, on) / l, off = abs(m.x * on.y - m.y * on.x) / l; return smoothstep(12.0, 6.0, off) * smoothstep(-20.0, 20.0, s) * smoothstep(l + 6.0, l - 2.0, s) * (0.45 + 0.55 * exp(-5.0 * fract(time * 0.45 - s / 90.0))); }
/** A line as wide as wide at 0 of x, that stays a dot wide far off and pales instead. */
float rimmed(float x, float wide) { float f = fwidth(x) + 1e-5; return (1.0 - smoothstep(max(wide, f) - f * 0.5, max(wide, f) + f * 0.5, x)) * mix(1.0, clamp(wide / f, 0.0, 1.0), 0.75); }
/** The air low over the sea, which hides the feet of what is far. */
vec3 misted(vec3 c, vec3 p, float t) { return mix(c, mix(haze, inks[0], 0.12), 0.62 * exp(-max(p.y + 6.0, 0.0) / 26.0) * smoothstep(60.0, 900.0, t)); }
`;

const sky = `
vec3 sky(vec3 d) {
  float up = max(d.y, 0.0), s = dot(d, sun);
  vec3 c = mix(inks[5], mix(inks[5], inks[2], 0.55), smoothstep(0.02, 0.26, up)); c = mix(c, inks[2], smoothstep(0.2, 0.75, up));
  // Bars of thin cloud, cut flat, lit from beneath.
  vec2 q = d.xz / (up + 0.16); float bar = fbm(vec2(q.x * 0.55 + time * 0.004, q.y * 2.2)), cut = smoothstep(0.50, 0.53, bar) * smoothstep(0.03, 0.16, up);
  c = mix(c, mix(inks[2] * 0.86, inks[5], 0.35 + 0.5 * smoothstep(0.4, 1.0, s)), cut * 0.55);
  c = mix(c, inks[7], smoothstep(0.50, 0.485, bar) * smoothstep(0.465, 0.48, bar) * smoothstep(0.03, 0.16, up) * smoothstep(0.2, 0.95, s) * 0.5);
  // The sun is pale, and the ice in the air makes a hexagon about it.
  vec3 side = normalize(cross(vec3(0, 1, 0), sun)), top = cross(sun, side); vec2 h = vec2(dot(d, side), dot(d, top)); float r = s > 0.0 ? max(dot(abs(h), vec2(0.8660254, 0.5)), abs(h.y)) : 9.0;
  c += (inks[7] - c) * (0.75 * exp(-r * 5.0) + 0.22 * smoothstep(0.012, 0.0, abs(r - 0.30)) + 0.10 * smoothstep(0.30, 0.36, r) * exp(-(r - 0.30) * 9.0));
  c = mix(c, vec3(1.0, 1.0, 0.95), smoothstep(0.036, 0.033, r));
  // The light of the woken sea on the sky.
  return mix(c, inks[0], awake * (0.10 + 0.12 * exp(-up * 6.0)));
}`;

const floor = `
vec3 shallows(vec3 p, vec3 n, vec3 d, float t) {
  float down = clamp(-d.y, 0.0, 1.0), foot = t / max(down, 0.05) * 0.0012, breath = 0.5 + 0.5 * sin(time * 0.55 - noise(p.xz / 70.0) * 7.0);
  vec2 warp = p.xz + 1.6 * vec2(noise(p.xz * 0.21 + time * 0.12), noise(p.zx * 0.21 - time * 0.1));
  float swell = noise(p.xz / 23.0 + vec2(time * 0.10, -time * 0.07)), fine = 1.0 - smoothstep(0.25, 1.3, foot), wide = 1.0 - smoothstep(1.5, 9.0, foot);
  vec3 c = mix(inks[1], inks[6], 0.25 + 0.5 * swell + 0.25 * breath);
  // What lives in it shines along the edges of its cells, large ones and in them small.
  float a = into(comb(warp / 9.0).xy), b = fine > 0.0 ? into(comb(warp / 3.0 + 0.3).xy) : 0.0, glow = (0.35 + 0.65 * breath) * (0.35 + 0.9 * swell);
  c += inks[0] * glow * (0.70 * exp(-a * 24.0) * wide + 0.34 * exp(-b * 17.0) * fine + 0.16 * (1.0 - wide) + 0.07);
  // Rings go out from where one hopped.
  for (int i = 0; i < 12; i++) { float age = time - touched[i].w; if (age > 5.0) continue; float r = distance(p.xz, touched[i].xz) - 3.0 - 15.0 * age, w = 0.6 + age * 0.8; c += inks[0] * exp(-r * r / (w * w)) * exp(-age * 0.8) * (0.55 + 0.9 * exp(-a * 9.0)); }
  float lit = wave(p.xz); c += inks[0] * led(p.xz) * (0.22 + 0.5 * exp(-a * 9.0)); c += inks[0] * (0.30 * awake * (0.3 + exp(-a * 9.0)) + 0.55 * lit);
  // Low over it one sees the sky in it, broken by the swell, and the sun's road.
  vec3 r = reflect(d, n); float f = pow(1.0 - down, 5.0), road = pow(max(dot(normalize(vec3(r.x, abs(r.y) * 0.4, r.z)), normalize(vec3(sun.x, sun.y * 0.4, sun.z))), 0.0), 90.0);
  c = mix(c, mix(inks[5], inks[2], smoothstep(0.0, 0.5, abs(r.y))), 0.72 * f * (0.75 + 0.25 * swell));
  vec4 k = comb(warp / vec2(1.5, 0.5)); float glint = step(0.72, hash(k.zw + 0.5) + 0.25 * sin(time * 1.7 + 40.0 * hash(k.zw))) * smoothstep(0.05, 0.2, into(k.xy));
  return mix(c, inks[7], road * (0.30 + 0.6 * glint * fine));
}`;

const pad = `
vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) {
  float w = wave(p.xz), way = led(p.xz), live = max(lit, max(0.8 * w, way));
  if (rim < 0.0) { float joint = lines(-rim + 0.2 * seed, 0.55, 0.05); vec3 c = inks[4] * (0.8 + 1.1 * max(dot(n, sun), 0.0)) * (1.0 - 0.5 * joint); return c + inks[0] * (0.16 + 0.5 * live) * smoothstep(0.3, 2.0, -rim); }
  // In a large hexagon small ones, and in a plate's again smaller.
  float cell = size > 1.5 ? 2.9 : size > 0.5 ? 1.9 : 1.6, far = length(q); vec4 h = comb(swung(q) / cell); float in_ = into(h.xy) * cell, tone = hash(h.zw + seed * 91.0);
  vec3 c = inks[4] * (0.85 + 0.75 * tone) + 0.10 * inks[2] * pow(1.0 - abs(d.y), 4.0);
  float show = 1.0 - smoothstep(cell * 0.12, cell * 0.5, fwidth(in_));
  c = mix(c, inks[4] * 0.35, rimmed(in_, 0.045) * show);
  if (size > 1.5 && show > 0.0) { vec4 k = comb(q / 0.97 + 0.2); c *= 1.0 - 0.35 * rimmed(into(k.xy) * 0.97, 0.02) * show * step(0.5, tone); }
  c = mix(c, inks[2] * (0.22 + 0.12 * tone), 0.8 * smoothstep(50.0, 260.0, t));
  // The rim: gold, broad, and on the larger ones a second within.
  float wide = size > 1.5 ? 0.34 : size > 0.5 ? 0.24 : 0.17, bright = rimmed(rim, wide), second = size > 0.5 ? rimmed(abs(rim - wide * 2.6), wide * 0.22) : 0.0;
  vec3 gold = mix(inks[3], inks[0] * 1.05, clamp(live * 1.4, 0.0, 1.0));
  c = mix(c, gold, max(bright, second * 0.8));
  // Hopped on, the light runs out through its cells to the rim and stays there a while.
  float run = smoothstep(0.0, 0.8, (1.0 - lit) * 34.0 - far + 1.0) * lit;
  c += inks[0] * (run * (0.16 + 0.55 * tone * tone + 0.8 * exp(-in_ * 9.0) * show) + 0.35 * w * tone + way * (0.34 + 0.30 * tone));
  return c;
}`;

const ramp = `
vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
  float light = 0.5 + 0.5 * dot(n, normalize(vec3(sun.x, 0.35, sun.z))), w = wave(p.xz);
  if (under > 0.5) {
    // Beneath hang columns, close together, some longer than others.
    float x = s / 2.6, i = floor(x), own = hash(vec2(i, 3.0)), show = 1.0 - smoothstep(0.25, 0.9, fwidth(x)), side = abs(fract(x) - 0.5) * 2.0, hem = lip - 1.0 - 5.0 * own * own;
    vec3 c = inks[4] * mix(1.35, 0.8 + 1.1 * own, show) + inks[2] * (0.05 + 0.16 * light + 0.10 * show * smoothstep(0.35, 0.0, fract(x)));
    c = mix(c, inks[4] * 0.4, show * smoothstep(0.80, 0.98, side)); c *= 1.0 - 0.3 * show * step(hem, 0.0); c = mix(c, inks[3] * 0.8, 0.6 * show * rimmed(abs(hem), 0.12));
    c += inks[0] * (0.14 * smoothstep(90.0, 0.0, p.y) + 0.35 * w * (0.4 + own)); return misted(mix(c, mix(inks[3], inks[0], w), rimmed(lip, 0.45)), p, t);
  }
  // The ends of columns laid side by side: dark, a pale half toward the dawn.
  vec3 c = mix(inks[4] * 1.7, mix(inks[2], inks[5], 0.45) * 0.86, smoothstep(0.38, 0.72, light));
  vec4 h = comb(vec2(s, across) / 2.5); float in_ = into(h.xy) * 2.5, show = 1.0 - smoothstep(0.3, 1.2, fwidth(in_)), tone = hash(h.zw);
  c *= 1.0 + show * (0.22 * (tone - 0.5) - 0.30 * rimmed(in_, 0.05));
  // Cross-lines every ten metres and broad ones every fifty: that is how speed is seen.
  vec3 line = mix(inks[3], inks[7], 0.4); c = mix(c, mix(line, inks[4], smoothstep(0.46, 0.62, light)), max(0.62 * lines(s, 10.0, 0.22), 0.9 * lines(s, 50.0, 0.8)));
  c = mix(c, mix(line, inks[0], max(w, rises)), max(rimmed(lip, 0.42), 0.9 * rimmed(across, 0.26)));
  if (rises > 0.5) {
    // Arrows of light that run the way it carries.
    float v = fract((s - across * 0.9 - time * 46.0) / 26.0), g = smoothstep(0.35, 0.95, v) * (1.0 - smoothstep(0.95, 1.0, v));
    c = mix(c, inks[0], 0.22 + 0.7 * g);
  }
  return misted(c + inks[0] * (0.4 * w + 0.12 * awake), p, t);
}`;

const solid = `
vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) {
  float kind = floor(paint.z), own = fract(paint.z), w = wave(p.xz), R = paint.w;
  if (kind == 4.0) { float shine = pow(max(dot(reflect(d, n), sun), 0.0), 8.0); return mix(mix(inks[2], inks[0], 0.35 + 0.65 * paint.y), inks[7], 0.25 + 0.75 * shine) * (0.8 + 0.3 * sin(time * 2.0 + paint.y * 20.0)) + inks[0] * 0.25; }
  if (kind == 3.0) return mix(inks[7], inks[2] * 0.7, 0.75 * step(0.8, paint.x) + 0.25 * step(0.0, d.y));
  float lit = 0.0;
  if (kind > 0.5) for (int i = 0; i < 12; i++) { vec3 o = p - touched[i].xyz; float age = time - touched[i].w; if (age < 6.0 && dot(o.xz, o.xz) < 1.1 * R * R && abs(o.y + (paint.x > 1.5 ? 0.0 : paint.y)) < 0.3) lit = max(lit, exp(-age * 0.7)); }
  // The first steps light one after another, upward.
  float next = kind > 4.5 ? 0.85 * exp(-6.0 * fract(time * 0.28 - own)) + 0.10 : 0.0, live = clamp(max(max(lit * 1.4, w), next), 0.0, 1.0); vec3 gold = mix(inks[3], inks[0] * 1.05, live);
  if (paint.x > 1.5) {
    vec3 c = inks[4] * (0.9 + 0.8 * own) + 0.12 * inks[2] * pow(1.0 - abs(d.y), 4.0);
    if (n.y < 0.0) return misted(mix(c + inks[0] * 0.10, gold, 0.8 * rimmed(paint.y, 0.14)), p, t);
    if (kind > 0.5) {
      // The stair: its tops are pale, and nothing else is.
      float cell = kind == 2.0 ? R * 0.30 : R * 0.42; vec4 h = comb(p.xz / cell); float in_ = into(h.xy) * cell, show = 1.0 - smoothstep(cell * 0.12, cell * 0.5, fwidth(in_));
      c = mix(mix(inks[2], inks[5], 0.55 + 0.3 * own), inks[0], 0.75 * live); c *= 1.0 - show * (0.16 * hash(h.zw) + 0.4 * rimmed(in_, 0.05));
      c = mix(c, inks[4] * 1.3, rimmed(abs(paint.y - 0.55), 0.09));
      return misted(mix(c, mix(inks[7], inks[0], live), rimmed(paint.y, 0.3)), p, t);
    }
    return misted(mix(c, gold, rimmed(paint.y, 0.13) * (R < 2.0 ? 1.0 : 0.6)), p, t);
  }
  // A side: flat, one tone to a face, joints across it, and the edge the dawn finds.
  float face = dot(n, normalize(vec3(sun.x, 0.0, sun.z))), edge_ = (1.0 - abs(paint.x)) * R * 0.5, y = paint.y;
  vec3 c = inks[4] * (0.75 + 0.35 * own) + inks[2] * (0.07 + 0.05 * smoothstep(0.2, 1.0, -n.x)) + mix(inks[2], inks[3], 0.5) * 0.50 * smoothstep(-0.15, 0.95, face) * (0.8 + 0.4 * own);
  float joint = floor(y / (R * 1.5) + own * 7.0); c *= 1.0 - 0.45 * lines(y + own * 7.0 * R * 1.5 + 0.3 * R * hash(vec2(joint, own)), R * 1.5, 0.10) - 0.10 * hash(vec2(joint, own * 31.0));
  c = mix(c, mix(inks[2], inks[3], 0.45), rimmed(edge_, 0.09) * (0.18 + 0.5 * smoothstep(-0.2, 0.8, face)));
  if (kind > 0.5) c = mix(c, mix(inks[2], inks[5], 0.6) * (0.72 + 0.28 * smoothstep(-0.4, 0.8, face)), rimmed(y, 1.6));
  c = mix(c, gold, kind > 0.5 ? rimmed(y, mix(0.13, 0.4, smoothstep(15.0, 160.0, t))) : rimmed(y, 0.2) * (0.35 + 0.45 * smoothstep(-0.3, 0.7, face)) * (1.0 - 0.5 * smoothstep(150.0, 700.0, t)));
  // The sea's light at its foot, and the wave's down from its top.
  c += inks[0] * (0.22 * exp(-max(p.y + 8.0, 0.0) / 13.0) * (0.7 + 0.3 * sin(time * 0.55)) + max(max(lit, w), 0.7 * next) * 0.75 * exp(-y / 7.0) + awake * 0.05);
  return misted(c, p, t);
}`;

const move = `
vec3 moved(vec3 p, inout vec3 n, vec4 paint, float seed) {
  if (paint.z < ${KIND.gull}.0 || paint.z > ${KIND.first}.0) return p;
  if (paint.z > ${KIND.crystal}.0) { float s = sin(time * 0.6), k = cos(time * 0.6); n = vec3(n.x * k - n.z * s, n.y, n.x * s + n.z * k); return vec3(p.x * k - p.z * s, p.y + 0.35 * sin(time * 1.1), p.x * s + p.z * k); }
  float a = hash(vec2(seed, 1.0)), b = hash(vec2(seed, 2.0)), c = hash(vec2(seed, 3.0)), far = 40.0 + 90.0 * a, on = time * (9.0 + 5.0 * b) / far + 40.0 * c, beat_ = sin(time * (5.0 + 2.0 * a) + 30.0 * b) * smoothstep(-0.3, 0.5, sin(time * 0.6 + 20.0 * c));
  // Wings go up and down, then are held; and it leans into the ring it flies.
  p.y += paint.x * paint.x * (1.0 * beat_ + 0.25); p.x *= 1.0 - 0.12 * paint.x * abs(beat_);
  p = vec3(p.x * 0.92 - p.y * 0.38, p.y * 0.92 + p.x * 0.38, p.z);
  float s = sin(on), k = cos(on); n = vec3(0, 1, 0);
  return vec3(k * (far - p.x) + s * p.z, p.y + 9.0 * sin(on * 0.7 + 9.0 * b), s * (far - p.x) - k * p.z);
}`;

export default {
  id: 'causeway', name: 'Causeway',
  start: [...START, -1.8, 0.17],
  haze: [0.80, 0.87, 0.71], dawn: [0.66, 0.90, 0.76], sun: [0.72, 0.21, -0.78], sight: 3000,
  // Its light; the deep; the high sky; the rims; basalt; the low sky; the sea; the sun.
  inks: [[0.42, 1.0, 0.76], [0.015, 0.12, 0.13], [0.42, 0.66, 0.62], [1.0, 0.90, 0.56], [0.045, 0.068, 0.076], [0.92, 0.93, 0.71], [0.07, 0.47, 0.43], [1.0, 0.98, 0.84]],
  sides: [6, 6, 6], clear: 141,
  glsl, sky, floor, pad, ramp, solid, move,
  async build() {
    const built = await organs();
    Object.assign(built.meshes, await strewn());
    return built;
  },
  strew(r, x, z, side) {
    const out = [];
    for (let i = 0; i < 9; i++) { const p = [x + r() * side, z + r() * side]; out.push({ mesh: 'low', x: p[0], y: depth(...p), z: p[1], yaw: r() * 6.283, scale: 0.7 + 0.5 * r(), seed: r() }); }
    // Gulls keep together.
    const at = [x + r() * side, 14 + 50 * r(), z + r() * side], own = r();
    for (let i = 0; i < 7; i++) out.push({ mesh: 'gull', x: at[0] + 14 * r(), y: at[1] + 6 * r(), z: at[2] + 14 * r(), yaw: 0.35 * i, scale: 1, seed: own });
    return out;
  },
  voice,
};
