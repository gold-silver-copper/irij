// Pulse: cream paper, black ink and one red. A machine as great as a hill turns
// and beats to the music that one brings in by hopping; awake, black and cream
// change places.

import { depth } from '../map.js';
import { solids } from './tools.js';
import { FALL, cuts, disc, gates, hoop, meter, pillar, record, shaft } from './pulse-machine.js';
import { BEACON, plunge, rides } from './pulse-rides.js';
import { voice } from './pulse-voice.js';

const CREAM = [0.937, 0.902, 0.824], INK = [0.082, 0.071, 0.062], RED = [0.867, 0.227, 0.122];

const glsl = `
#define CREAM inks[7]
#define INK inks[1]
#define RED inks[6]
/** Whether black and cream have changed places as far off as t. */
float over_(float t) { return awake > 0.995 ? 1.0 : edge(awake * awake * 3200.0 - t - 0.5); }
/** The paper and the ink, and what lies k of the way between them. */
vec3 tint(float k, float o) { return mix(CREAM, INK, mix(k, 1.0 - k, o)); }
/** A record's face, q out to 1: grooves, the gaps between its pieces, the label. fine 0 leaves the grooves out. */
vec3 pressed(vec2 q, float fine, float o) {
  float r = length(q), a = atan(q.y, q.x), piece = 0.0;
  vec3 c = tint(0.97, o); float turns = r * 46.0;
  c = mix(c, tint(0.70, o), 0.75 * fine * lines(turns, 1.0, 0.30));
  // Where it is loud the light catches it.
  c = mix(c, tint(0.72, o), 0.55 * edge(sin(a * 2.0 + 6.0 * hash(vec2(floor(r * 9.0), 3.0))) - 0.72));
  for (int i = 0; i < 4; i++) { float k = 0.94 * pow(0.76, float(i)); piece = max(piece, edge(0.007 - abs(r - k))); }
  c = mix(c, tint(0.0, o), piece);
  float dots = edge(0.013 - length(vec2(r - 0.968, (fract(a * 72.0 / 6.2832) - 0.5) * 6.2832 / 72.0 * r))); c = mix(c, tint(0.0, o), dots);
  c = mix(c, RED, edge(0.275 - r)); c = mix(c, tint(0.0, o), edge(0.012 - abs(r - 0.255))); c = mix(c, tint(0.0, o), edge(0.15 - r) * step(0.0, sin(a * 3.0)));
  return c;
}`;

const sky = `vec3 sky(vec3 d) {
  float o = awake > 0.995 ? 1.0 : edge(awake * 1.3 - 0.15 - d.y); vec3 c = tint(0.0, o);
  // A rose window about a black disc, the same at every size, that grows for ever.
  vec3 s = normalize(sun), x = normalize(cross(s, vec3(0, 1, 0))), y = cross(x, s); float z = dot(d, s); vec2 p = vec2(dot(d, x), dot(d, y)) / max(0.25, 1.0 + z);
  float r = length(p), a = atan(p.y, p.x) + time * 0.015, w = 6.2831853 / 12.0, l = log(r + 0.0001) * 1.35 - time * 0.055, tone = 0.0; float ring = mod(floor(l), 2.0);
  a = abs(mod(a, w) - w * 0.5); vec2 q = vec2(fract(l), a / w * 2.0);
  for (int i = 0; i < 3; i++) { q = abs(q * 1.62 - vec2(0.72, 0.58)); q = q.x < q.y ? q.yx : q; q -= vec2(0.18, 0.05); tone += step(length(q), 0.40 + 0.05 * beat) * (i == 0 ? 1.0 : 0.55); }
  tone = mod(floor(tone + step(0.5, fract(a / w * 2.0 + ring * 0.5))), 2.0);
  c = mix(c, tint(1.0, o), tone * 0.085 * smoothstep(0.10, 0.3, r) * smoothstep(0.02, 0.2, d.y));
  float R = 0.105; if (z > 0.0) { c = mix(c, tint(1.0, o), edge(0.0022 - abs(r - R * (1.22 + 0.10 * beat)))); if (r < R * 1.05) { float t = time * 0.52; vec2 v = p / R; c = mix(c, pressed(mat2(cos(t), sin(t), -sin(t), cos(t)) * v, 1.0, o), edge(1.0 - r / R)); } }
  return c;
}`;

const floor = `vec3 shallows(vec3 p, vec3 n, vec3 d, float t) {
  // Ink, with the contours of a sound in it: fine ones, and broad ones that beat.
  float o = over_(t), v = noise(p.xz * 0.021 + time * 0.012) + 0.5 * noise(p.xz * 0.055 - time * 0.02); vec3 c = tint(1.0, o);
  c = mix(c, tint(0.55, o), 0.55 * lines(v, 0.035, 0.006) * (1.0 - smoothstep(60.0, 260.0, t)));
  c = mix(c, mix(tint(0.42, o), RED, 0.9 * beat), 0.75 * lines(v, 0.28, 0.011));
  return mix(c, tint(0.62, o), 0.5 * smoothstep(0.16, 0.0, abs(d.y)));
}`;

const pad = `vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) {
  float o = over_(t), since = lit > 0.004 ? -log(lit) / 0.9 : 9.0;
  if (rim < 0.0) return mix(mix(mix(tint(0.42, o), tint(0.58, o), step(0.0, dot(n, sun))), tint(1.0, o), smoothstep(-0.5, -1.9, rim)), RED, step(since, 0.35) * step(-1.1, rim));
  float fine = 1.0 - smoothstep(40.0, 130.0, t), r = length(q), A; vec3 c = tint(0.0, o), k = tint(1.0, o), half_ = tint(0.22, o); vec2 b = abs(q);
  if (size < 0.5) {
    // A tile: a line in from its edge, and a sign.
    A = rim + max(b.x, 0.5 * b.x + 0.8660254 * b.y); float m = floor(seed * 5.0), u = A * 0.34;
    c = mix(c, k, fine * edge(0.055 - abs(rim - 0.36)));
    float sign_ = m < 1.0 ? u - r : m < 2.0 ? 0.13 - abs(r - u) : m < 3.0 ? min(u * 1.3 - r, q.x) : m < 4.0 ? min(u * 1.1 - b.x, 0.13 - abs(abs(q.y) - 0.24)) : min(u * 1.2 - r, 0.17 - min(b.x, b.y));
    c = mix(c, seed > 0.93 ? RED : k, edge(sign_) * (0.35 + 0.65 * fine));
  } else if (size < 1.5) {
    // Keys: five white ones, and the black between them, as on a piano.
    A = rim + max(b.x, b.y); float x = (q.x / A * 0.5 + 0.5) * 5.0, i = floor(x + 0.5), wide = A * 0.4, e = abs(x - i) * wide; if (seed > 0.5) q.y = -q.y;
    if (i > 0.5 && i < 4.5) { c = mix(c, k, edge(0.045 - e) * fine); if (i != 3.0) c = mix(c, k, edge(min(wide * 0.31 - e, q.y + A * 0.02)) * step(0.42, rim)); }
    c = mix(c, half_, fine * edge(q.y * -1.0 - A * 0.86) * step(0.2, rim));
  } else {
    // A record, pressed in cream.
    A = rim + r; float a = atan(q.y, q.x) - time * 0.52 - seed * 6.0, v = r / A;
    c = mix(c, half_, 0.9 * step(0.33, v) * step(v, 0.93) * edge(sin(a * 2.0) - 0.55));
    c = mix(c, tint(0.62, o), fine * lines(r, 0.42, 0.07) * step(0.33, v) * step(v, 0.94));
    c = mix(c, k, edge(0.10 - abs(r - A * 0.62)) + edge(0.10 - abs(r - A * 0.80)));
    c = mix(c, seed > 0.5 ? RED : k, edge(A * 0.30 - r)); c = mix(c, tint(0.0, o), edge(A * 0.045 - r) + edge(0.09 - abs(r - A * 0.25)));
  }
  // Struck: it is red at once, and the red runs out over its edge in rings.
  if (since < 4.0) { float w = since * 15.0, gone = max(0.0, since - 0.16) * 9.0; c = mix(c, RED, edge(w - r) * edge(r - gone)); c = mix(c, RED, edge(0.16 - abs(r - gone * 0.62)) + edge(0.09 - abs(r - gone * 0.36))); }
  return c;
}`;

const ramp = `vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
  float o = over_(t), wide = max(across + lip, 0.5), side = step(0.0, n.x * 0.8 + n.z * 0.6), near = 1.0 - smoothstep(70.0, 260.0, t);
  vec3 paper = tint(0.0, o), c = tint(1.0 - 0.13 * side, o); float b = s / 24.0, rim = edge(0.30 + t * 0.0021 - lip), beats = lines(s, 24.0, 0.55 + t * 0.0012), bars = lines(s, 96.0, 1.5 + t * 0.003);
  if (under > 0.5) { c = tint(0.88 - 0.10 * side, o); c = mix(c, paper, 0.45 * beats); c = mix(c, RED, 0.8 * bars); return mix(c, paper, 0.8 * rim); }
  if (rises > 0.5) {
    // Arrows that run the way it carries one.
    float w = fract((s - across * 0.9 - time * 62.0) / 36.0), u = fwidth((s - across * 0.9) / 36.0); float arrow = smoothstep(0.0, u, w - 0.55) * smoothstep(0.0, u, 1.0 - w);
    c = mix(c, RED, mix(arrow, 0.45, smoothstep(0.25, 0.8, u))); c = mix(c, paper, 0.9 * smoothstep(0.0, u, w - 0.93) * smoothstep(0.0, u, 1.0 - w) * (1.0 - smoothstep(0.1, 0.4, u)));
  } else {
    if (near > 0.0) {
      // The score: a tune in bars over a bass, and a half sun at the foot of every beat. What one is over is sung.
      float y = (across / wide - 0.10) / 0.72 * 12.0, row = floor(y), in_ = abs(fract(y) - 0.5), col = floor(b * 4.0), two = floor(b * 2.0), part = step(6.0, row), g = part > 0.5 ? two : col, turn_ = floor(b / 16.0);
      float tune = part > 0.5 ? 6.0 + floor(6.0 * fract(hash(vec2(mod(two, 16.0), 5.0 + turn_)) * 0.5 + 0.5 * noise(vec2(two * 0.6, 2.0 + turn_)))) : floor(6.0 * hash(vec2(mod(col, 8.0), 11.0 + turn_)));
      float along_ = fract(part > 0.5 ? b * 2.0 : b * 4.0), note = step(0.0, y) * step(y, 12.0) * step(abs(row - tune), 0.1) * edge(0.34 - in_) * step(0.06, along_) * step(along_, 0.82) * step(0.22, hash(vec2(g, 7.0)));
      float r = length(vec2((fract(b + 0.5) - 0.5) * 24.0, lip)); note = max(note, max(edge(1.1 - r), edge(0.32 - abs(r - 2.1))));
      float sung = smoothstep(17.0, 13.0, distance(p, feet.xyz)); c = mix(c, mix(tint(0.52, o), RED, sung), note * near);
      c = mix(c, tint(0.60, o), 0.8 * near * lines(s, 6.0, 0.12));
    }
    c = mix(c, paper, 0.92 * beats); c = mix(c, RED, bars);
    c = mix(c, RED, edge(0.24 + t * 0.0015 + 0.16 * beat - across));
  }
  return mix(c, paper, rim);
}`;

const solid = `vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) {
  float o = over_(t), side = step(0.1, dot(n, sun)), fine = 1.0 - smoothstep(250.0, 900.0, t); vec3 paper = tint(0.0, o), ink = tint(1.0, o);
  if (paint.x < 0.5) { vec3 c = mix(ink, tint(0.80, o), side); c = mix(c, paper, lines(paint.z - 14.0, 24.0, 1.6)); return mix(c, RED, edge(paint.z - 240.0) * edge(250.0 - paint.z)); }
  if (paint.x < 1.5) { if (length(paint.zw) > 1.5) return paint.y > 0.5 && paint.y < 1.5 ? RED : paper; if (paint.y < 0.5) return n.y < 0.0 && eye.y < p.y ? mix(pressed(paint.zw, fine, o), paper, 0.10) : pressed(paint.zw, fine, o);
    // The small ones over it: a fan of wedges, finer the farther out.
    float r = length(paint.zw), a = atan(paint.w, paint.z) / 6.2832, k = floor(r * 3.0), w = step(0.5, fract(a * 6.0 * exp2(k))); vec3 c = mix(paper, paint.y > 1.5 && paint.y < 2.5 ? RED : ink, w); return mix(c, ink, edge(0.02 - abs(r - 0.97)) + edge(0.012 - abs(r - 0.6667)) + edge(0.012 - abs(r - 0.3333))); }
  if (paint.x < 3.5) { float y = p.y; vec3 c = mix(ink, tint(0.76, o), side); c = mix(c, paper, lines(y, 4.0, 0.7) * fine); return n.y > 0.5 ? RED : c; }
  if (paint.x < 4.5) { if (paint.w > 1.5) return tint(0.30, o); float u = paint.z * (paint.y < 0.5 ? 72.0 : paint.y < 1.5 ? 48.0 : 24.0), v = paint.w; vec3 c = mix(ink, paper, step(0.5, fract(u)) * edge(v - 0.55) * edge(0.86 - v)); return mix(c, paint.y > 0.5 && paint.y < 1.5 ? RED : paper, edge(0.10 - v)); }
  if (paint.x < 5.5) { if (paint.w > 1.5) return ink; return mix(RED, paper, step(0.5, fract(paint.z * 12.0)) * edge(paint.w - 0.35) * edge(0.72 - paint.w)); }
  return paint.z > 0.5 ? (seed > 0.86 ? ink : tint(0.35, o)) : seed > 0.86 ? RED : ink;
}`;

/** The record turns, the small discs against one another, the rings about their middles; pillars and cut shapes beat. */
const move = `vec3 moved(vec3 p, inout vec3 n, vec4 paint, float seed) {
  float a = 0.0, c, s;
  if (paint.x < 0.5) return p;
  if (paint.x < 1.5) { a = -time * (paint.y < 0.5 ? 0.52 : (mod(paint.y, 2.0) < 0.5 ? 0.3 : -0.3) * (1.0 + paint.y * 0.5)); c = cos(a); s = sin(a); p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz; if (paint.y > 0.5) p.xz *= 1.0 + 0.09 * beat; return p; }
  if (paint.x < 3.5) { p.y *= 26.0 + 34.0 * (0.5 + 0.5 * sin(time * (0.7 + seed) + seed * 40.0)) + (20.0 + 40.0 * awake) * beat * step(0.25, seed) + 24.0 * awake; return p; }
  if (paint.x < 4.5) { a = time * (0.5 + 0.27 * paint.y) + paint.y * 1.1; c = cos(a); s = sin(a); mat2 m = mat2(c, s, -s, c); if (paint.y < 0.5 || paint.y > 1.5) { p.yz = m * p.yz; n.yz = m * n.yz; } else { p.xz = m * p.xz; n.xz = m * n.xz; } a *= 0.61; c = cos(a); s = sin(a); m = mat2(c, s, -s, c); p.xz = m * p.xz; n.xz = m * n.xz; return p; }
  if (paint.x < 5.5) { a = time * 0.4; c = cos(a); s = sin(a); mat2 m = mat2(c, s, -s, c); p.xy = m * p.xy * (1.0 + 0.07 * beat); n.xy = m * n.xy; c = cos(seed); s = sin(seed); m = mat2(c, s, -s, c); p.yz = m * p.yz; n.yz = m * n.yz; return p; }
  return p * (1.0 + 0.12 * beat * step(0.4, seed));
}`;

export default {
  id: 'pulse', name: 'Pulse',
  start: [-150, 75, 395, 0.36, 0.10],
  haze: [0.90, 0.86, 0.775], dawn: [0.115, 0.100, 0.090], sun: [0.42, 0.34, -1],
  inks: [RED, INK, [0.45, 0.42, 0.38], CREAM, [0.35, 0.33, 0.29], [0.70, 0.67, 0.61], RED, CREAM],
  sides: [6, 4, 24], clear: 132,
  glsl, sky, floor, pad, ramp, solid, move,

  async build() {
    const breathe = () => new Promise((on) => { setTimeout(on); }), tracks = [];
    for (const make of rides) { tracks.push(make()); await breathe(); }
    const post = shaft(), meshes = { shaft: post.mesh, record: disc(190, 30, FALL, 1.2, 0).mesh, pillar: pillar().mesh, ring: hoop(44, 5, 1.5, 5, 0).mesh, goal: hoop(17, 2.6, 1, 5, 0, 48).mesh };
    await breathe();
    [[74, 0], [52, 1], [34, 2]].forEach(([r, k]) => { meshes[`gimbal${k}`] = hoop(r, 7 - k, 3, 4, k).mesh; });
    // Discs over the record, each two thirds of the one under it.
    const small = [82, 55, 37, 24, 16, 11]; small.forEach((r, k) => { meshes[`disc${k}`] = disc(r, 4, 0, 1.6, k + 1, 64).mesh; });
    await breathe();
    for (const [k, make] of Object.entries(cuts)) { meshes[k] = make().mesh; await breathe(); }
    const still = (mesh, y) => ({ mesh, x: 0, y, z: 0 });
    let y = 302; const stack = small.map((r, k) => { const at = y; y += r * 0.30; return still(`disc${k}`, at); });
    return {
      meshes, tracks, near: solids(post.triangles), reach: 415, beacon: BEACON,
      landmark: [still('shaft', 0), record(), ...stack, ...[0, 1, 2].map((k) => still(`gimbal${k}`, 98)), ...meter(tracks), ...gates(tracks), { mesh: 'goal', x: BEACON[0], y: BEACON[1], z: BEACON[2], yaw: plunge.yaw, seed: 0.35 }],
    };
  },
  strew: (r, x, z, side) => Array.from({ length: 9 }, () => {
    const a = x + r() * side, b = z + r() * side, k = r(), mesh = k < 0.5 ? 'sierpinski' : k < 0.8 ? 'carpet' : 'flake';
    return { mesh, x: a, y: depth(a, b) - 0.4, z: b, yaw: r() * 6.283, scale: 5 + 17 * r() * r(), seed: r() };
  }),
  voice,
};
