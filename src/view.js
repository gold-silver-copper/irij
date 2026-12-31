// The picture. Everything is triangles, straight onto the canvas, each region's
// things by its own shaders; what is alike for all of them, the light through the
// air, the shadow under one's feet, the look of a region's border, is done here.
// Colours are as they are shown, no light is mapped. Metres from the eye.

import { METRE } from './body.js';
import { COVER, cover, program, settled } from './gl.js';
import { CELL, CHUNK, DEPTHS, KINDS, SKIRT, depth, dice, middle, platforms, region } from './map.js';
import { SIDES } from './world.js';
import { cross, sub, unit } from './vec.js';

const PIXELS = 2.3e6, NEAR = 0.35, FAR = 12000;
/** How far off steps, stones and plates are drawn, the net, the things strewn about, and landmarks. */
const SIGHT = [230, 560, 1500], NET = 1900, STREWN = 700, MARKS = 5200;
/** The net goes into the haze at this share of the way things do, that the ways about one stand out and the sky is not full of far ones. */
const THIN = 0.42;
/** Squares of the shallows: near ones fine, far ones coarse. */
const TILE = 240, WIDE = 1920;
const { floor, ceil, hypot, min, max, round, tan, sin, cos } = Math;

/** What a region's shaders can use. */
export const COMMON = `
uniform vec3 eye, haze, sun; uniform vec3 inks[8]; uniform float time, beat, awake, range_; uniform vec4 feet, own; uniform vec4 touched[12];
float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), u.x), u.y); }
float fbm(vec2 p) { float s = 0.0, w = 0.5; for (int i = 0; i < 4; i++) { s += w * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; w *= 0.5; } return s; }
/** 1 where d is above 0, with an edge one dot wide. */
float edge(float d) { float w = fwidth(d) + 1e-6; return clamp(0.5 + d / w, 0.0, 1.0); }
/** A line every gap along x, as wide as wide, that fades as it grows too fine. */
float lines(float x, float gap, float wide) { float f = max(fwidth(x), 1e-5), to = abs(fract(x / gap + 0.5) - 0.5) * gap; return (1.0 - smoothstep(wide * 0.5 - f * 0.5, wide * 0.5 + f, to)) * min(1.0, wide / f) * (1.0 - smoothstep(gap * 0.3, gap * 0.8, f)); }
`;
const END = `
/** Through the air, and with the shadow of who is above it. */
vec3 ended(vec3 c, vec3 p, float t, vec3 d) {
  float low = feet.y - p.y, away = distance(p.xz, feet.xz), r = 0.42 + max(low, 0.0) * 0.02;
  if (low > -0.3 && low < 60.0) c *= 1.0 - 0.5 * (1.0 - smoothstep(r * 0.6, r, away)) * (1.0 - low / 60.0);
  float f = 1.0 - exp(-pow(t / range_, 1.5));
  return mix(c, haze, f);
}`;
const ZONE = `${DEPTHS}
/** The kind of region here, the other it borders on, and how much of here is the other's. */
vec3 zone(vec2 p) {
  vec2 q = vec2(p.x + 90.0 * sin(p.y / 210.0) + 50.0 * sin(p.y / 77.0 + p.x / 300.0), p.y + 90.0 * sin(p.x / 230.0 + 2.0) + 50.0 * sin(p.x / 81.0 - p.y / 310.0)) / ${CELL}.0 + 0.5, i = floor(q), l = q - i - 0.5, j = i;
  bool side = abs(l.x) > abs(l.y); if (side) j.x += l.x > 0.0 ? 1.0 : -1.0; else j.y += l.y > 0.0 ? 1.0 : -1.0;
  float near = (0.5 - max(abs(l.x), abs(l.y))) * ${CELL}.0; return vec3(mod(i.x + 3.0 * i.y, ${KINDS}.0), mod(j.x + 3.0 * j.y, ${KINDS}.0), 0.5 * (1.0 - smoothstep(0.0, 130.0, near)));
}`;
const SKY_V = `uniform vec3 fx, fy, fz; out vec3 way; void main() { vec2 c = vec2(gl_VertexID == 1, gl_VertexID == 2) * 4.0 - 1.0; way = fz + fx * c.x + fy * c.y; gl_Position = vec4(c, 1.0, 1.0); }`;
const FLOOR_V = `${ZONE} uniform mat4 view; uniform vec3 eye; uniform vec4 tile; out vec3 at;
void main() { int q = gl_VertexID / 6, k = gl_VertexID % 6, n = int(tile.w); vec2 c = vec2(q % n, q / n) + vec2(k == 1 || k == 2 || k == 4 ? 1 : 0, k == 2 || k == 4 || k == 5 ? 1 : 0), p = tile.xy + c * tile.z / tile.w; at = vec3(p.x, depths(p), p.y); gl_Position = view * vec4(at - eye, 1.0); }`;
const PAD_V = `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 view; uniform vec3 base, eye; uniform float time; uniform ivec3 sides; uniform vec4 touched[12];
out vec3 at, normal; out vec2 q; out float rim; flat out vec3 what;
void main() {
  int n = sides[int(b.y)], s = gl_VertexID / 9, k = gl_VertexID % 9; float r = a.w, w = 6.2831853 / float(n), low = ${SKIRT.toFixed(2)} * 1.6;
  int side = s + (k == 1 || k == 4 || k == 5 || k == 7 ? 1 : 0), ring = k == 0 ? 0 : k < 3 ? 1 : k == 3 || k == 4 || k == 6 ? 1 : 2;
  float t = (float(side) + 0.5) * w, mid = (float(s) + 1.0) * w + b.x, far = ring == 0 ? 0.0 : ring == 1 ? r : r + low; vec2 c = vec2(cos(t), sin(t));
  q = c * far; rim = k < 3 ? (ring == 0 ? r * cos(w * 0.5) : 0.0) : ring == 1 ? -0.0001 : -2.2;
  normal = k < 3 ? vec3(0, 1, 0) : normalize(vec3(cos(mid) * 1.6, low * cos(w * 0.5), sin(mid) * 1.6));
  float a_ = b.x; vec3 p = vec3(a.x + cos(t + a_) * far, a.y - (ring == 2 ? 1.6 : 0.0), a.z + sin(t + a_) * far) + base;
  float lit = 0.0; for (int i = 0; i < 12; i++) if (distance(touched[i].xz, a.xz + base.xz) < 0.4) lit = max(lit, exp(-(time - touched[i].w) * 0.9));
  // Pressed down a little as one hops off it.
  p.y -= 0.16 * lit * lit * exp(-6.0 * (1.0 - lit));
  at = p; what = vec3(b.y, b.z, lit); gl_Position = view * vec4(p - eye, 1.0);
}`;
const RAMP_V = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 a; uniform mat4 view; uniform vec3 base, eye; out vec3 at, normal; out vec4 on;
void main() { at = p + base; normal = n; on = a; gl_Position = view * vec4(at - eye, 1.0); }`;
/** Things that move, though they are only seen to: a region's own `moved`. */
const STAY = 'vec3 moved(vec3 p, inout vec3 n, vec4 paint, float seed) { return p; }';
const SOLID_V = (r) => `uniform float time, beat, awake;
float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
${r.move ?? STAY}
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec4 where_; layout(location=4) in vec4 how; uniform mat4 view; uniform vec3 base, eye; out vec3 at, normal; out vec4 paint; flat out float seed;
void main() { float c = cos(how.x), s = sin(how.x); vec3 m = n, q = moved(p, m, a, how.y) * where_.w; at = vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c) + where_.xyz + base; normal = vec3(m.x * c - m.z * s, m.y, m.x * s + m.z * c); paint = a; seed = how.y; gl_Position = view * vec4(at - eye, 1.0); }`;
const head = `${COMMON}${END}`;
const FACE = { sky: (r) => `${head}${r.glsl ?? ''}${r.sky} in vec3 way; uniform float share; out vec4 o; void main() { vec3 d = normalize(way), c = sky(d); c = mix(c, haze, 1.0 - smoothstep(0.0, 0.09, abs(d.y + 0.01))); o = vec4(c, share); }`,
  floor: (r) => `${head}${ZONE}${r.glsl ?? ''}${r.floor} uniform float kind; in vec3 at; out vec4 o; void main() { vec3 z = zone(at.xz); float w = z.x == kind ? 1.0 - z.z : z.y == kind ? z.z : 0.0; if (w < 0.999 && w <= hash(floor(at.xz * 1.5) + 0.5) * 0.999 + 0.0005) discard; vec3 v = at - eye; float t = length(v), h = 1.5; vec3 n = normalize(vec3(depths(at.xz - vec2(h, 0)) - depths(at.xz + vec2(h, 0)), 2.0 * h, depths(at.xz - vec2(0, h)) - depths(at.xz + vec2(0, h)))); o = vec4(ended(shallows(at, n, v / t, t), at, t, v / t), 1.0); }`,
  pad: (r) => `${head}${r.glsl ?? ''}${r.pad} in vec3 at, normal; in vec2 q; in float rim; flat in vec3 what; out vec4 o; void main() { vec3 v = at - eye; float t = length(v); o = vec4(ended(pad(at, normalize(normal), v / t, q, rim, what.x, what.y, what.z, t), at, t, v / t), 1.0); }`,
  ramp: (r) => `${head}${r.glsl ?? ''}${r.ramp} in vec3 at, normal; in vec4 on; out vec4 o; void main() { vec3 v = at - eye; float t = length(v), rises = on.y < 0.0 ? 1.0 : 0.0, s = rises > 0.0 ? -1.0 - on.y : on.y, kind = floor(on.w + 0.01), under = fract(on.w + 0.01) > 0.3 ? 1.0 : 0.0; vec3 n = normalize(normal); if (dot(n, v) > 0.0) n = -n; o = vec4(ended(ramp(at, n, v / t, max(on.x, 0.0), s, max(on.z, 0.0), kind, under, rises, t), at, t, v / t), 1.0); }`,
  solid: (r) => `${head}${r.glsl ?? ''}${r.solid} in vec3 at, normal; in vec4 paint; flat in float seed; out vec4 o; void main() { vec3 v = at - eye; float t = length(v); vec3 n = normalize(normal); if (dot(n, v) > 0.0) n = -n; o = vec4(ended(solid(at, n, v / t, paint, seed, t), at, t, v / t), 1.0); }` };
const VERTEX = { sky: SKY_V, floor: FLOOR_V, pad: PAD_V, ramp: RAMP_V, solid: SOLID_V };
const LIGHT_V = 'layout(location=0) in vec3 p; layout(location=1) in vec4 c; uniform mat4 view; out vec4 dye; void main() { dye = c; gl_Position = view * vec4(p, 1.0); }', LIGHT_F = 'in vec4 dye; out vec4 o; void main() { o = dye; }';

const identity = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** Motes in the air, enough of them that speed is seen. */
const MOTES = identity(260, (i) => { const r = dice(i, 7, 7); return [r(), r(), r(), r()]; }), ROOM = 70;

export class View {
  constructor(canvas, regions) {
    const gl = (this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('This browser has no WebGL2.');
    Object.assign(this, { canvas, regions, kits: [], nets: new Map(), chunks: new Map(), strewn: new Map(), scale: 1, late: 0, early: 0, time: 0, touched: identity(12, () => [1e9, 0, 1e9, -99]), next: 0, drawn: 0 });
    this.light = program(gl, LIGHT_V, LIGHT_F);
    this.empty = gl.createVertexArray();
    this.strand = this.array(28, [[3, 0], [4, 12]]);
    this.pads = regions.map(() => ({ ...this.array(32, [[4, 0], [4, 16]], 1), n: 0 }));
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
  }
  array(stride, parts, each = 0) {
    const { gl } = this, vao = gl.createVertexArray(), b = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    parts.forEach(([size, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, at); if (each) gl.vertexAttribDivisor(i, each); });
    gl.bindVertexArray(null);
    return { vao, b };
  }
  async ready() { await settled(this.gl, [this.light]); }

  /** Makes ready what a region is drawn with; `built` is what its `build` gave. Until then nothing of it is seen. */
  async dress(kind, built) {
    const { gl } = this, r = this.regions[kind], made = {};
    for (const k of Object.keys(FACE)) { made[k] = program(gl, typeof VERTEX[k] === 'function' ? VERTEX[k](r) : VERTEX[k], FACE[k](r)); await new Promise((on) => { setTimeout(on); }); }
    try { await settled(gl, Object.values(made)); } catch (e) { throw new Error(`${r.id}: ${e.message}`); }
    const meshes = {};
    for (const [name, v] of Object.entries(built.meshes ?? {})) {
      const mesh = this.array(40, [[3, 0], [3, 12], [4, 24]]);
      gl.bindVertexArray(mesh.vao); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      mesh.many = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.many);
      for (const [i, at] of [[3, 0], [4, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, at); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null);
      meshes[name] = { ...mesh, n: v.length / 10, count: 0 };
      await new Promise((on) => { setTimeout(on); });
    }
    const track = (built.tracks ?? []).flatMap((t) => t.shape([0, 0, 0]));
    this.kits[kind] = { made, meshes, built, tracks: track.length ? this.mesh(new Float32Array(track)) : null };
    this.stale = true;
  }
  mesh(v) { const { gl } = this, m = this.array(40, [[3, 0], [3, 12], [4, 24]]); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); return { ...m, n: v.length / 10 }; }
  touch(p) { this.touched[this.next++ % 12] = [p.x, p.y, p.z, this.time]; }

  fit() {
    const { canvas } = this, w = canvas.clientWidth, h = canvas.clientHeight, k = min(devicePixelRatio || 1, Math.sqrt(PIXELS / max(1, w * h))) * this.scale, W = max(1, round(w * k)), H = max(1, round(h * k));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  }
  pace(dt) {
    this.time += dt;
    if (dt > 0.2) return;
    this.late = this.late * 0.95 + (dt > 0.0205 ? 0.05 : 0); this.early = dt < 0.0185 ? this.early + dt : 0;
    if (this.late > 0.35 && this.scale > 0.55) { this.scale *= 0.88; this.late = 0; this.early = -12; }
    if (this.early > 6 && this.scale < 1) { this.scale = min(1, this.scale * 1.08); this.early = 0; }
  }

  /** What stands about, gathered anew when one has gone some way: platforms and strewn things by their regions. A little in every frame, and what was gathered before stands until all of it is there. */
  gather(eye) {
    if (!this.moved) this.work = this.gathering(eye);
    else if (!this.work && (this.stale || hypot(eye[0] - this.moved[0], eye[2] - this.moved[2]) > 20)) { this.stale = false; this.work = this.gathering(eye); }
    if (!this.work) return;
    const from = performance.now(), all = !this.moved;
    while (all || performance.now() - from < 2) if (this.work.next().done) { this.work = null; break; }
  }
  *gathering(eye) {
    const { gl } = this, base = [round(eye[0]), 0, round(eye[2])], lists = this.pads.map(() => []), far = SIGHT[2], c = [0, 2].map((k) => floor(eye[k] / CHUNK)), n = ceil(far / CHUNK);
    for (let i = -n; i <= n; i++) {
      for (let j = -n; j <= n; j++) {
        const away = max(0, hypot(i, j) * CHUNK - CHUNK);
        if (away > far) continue;
        const most = away < SIGHT[0] ? 0 : away < SIGHT[1] ? 1 : 2;
        for (const p of platforms(c[0] + i, c[1] + j)) if (p.size >= most) lists[p.kind].push(p.x - base[0], p.y, p.z - base[2], p.r, p.turn, p.size, p.seed, 0);
        if (away < SIGHT[1]) yield;
      }
      yield;
    }
    // What the regions strew about, in squares of 240 m, and their landmarks.
    const things = new Map(), kits = this.kits.slice(), put = (kind, o, x, y, z) => { const m = kits[kind].meshes[o.mesh]; if (!m) return; if (!things.has(m)) things.set(m, []); things.get(m).push(o.x + x - base[0], o.y + y, o.z + z - base[2], o.scale ?? 1, o.yaw ?? 0, o.seed ?? 0, 0, 0); };
    const s = [0, 2].map((k) => floor(eye[k] / TILE)), e = ceil(STREWN / TILE);
    for (let i = s[0] - e; i <= s[0] + e; i++) for (let j = s[1] - e; j <= s[1] + e; j++) for (const kind of new Set([0.1, 0.5, 0.9].flatMap((u) => [0.1, 0.5, 0.9].map((v) => region((i + u) * TILE, (j + v) * TILE).kind)))) {
      if (!kits[kind] || !this.regions[kind].strew) continue;
      const key = `${kind} ${i} ${j}`;
      if (!this.strewn.has(key)) { if (this.strewn.size > 900) this.strewn.clear(); this.strewn.set(key, this.regions[kind].strew(dice(i, j, kind, 11), i * TILE, j * TILE, TILE).filter((o) => region(o.x, o.z).kind === kind)); }
      for (const o of this.strewn.get(key)) put(kind, o, 0, 0, 0);
      yield;
    }
    const marks = [], g = region(eye[0], eye[2]), w = ceil(MARKS / CELL);
    for (let i = g.i - w; i <= g.i + w; i++) for (let j = g.j - w; j <= g.j + w; j++) {
      const [x, z] = middle(i, j), kind = region(x, z).kind;
      if (!kits[kind] || hypot(x - eye[0], z - eye[2]) > MARKS) continue;
      const y = depth(x, z);
      marks.push({ kind, x, y, z });
      for (const o of kits[kind].built.landmark ?? []) put(kind, o, x, y, z);
    }
    yield;
    const pads = lists.map((l) => new Float32Array(l));
    yield;
    // All at once, for the places are from one middle.
    pads.forEach((l, k) => { const it = this.pads[k]; it.n = l.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, it.b); gl.bufferData(gl.ARRAY_BUFFER, l, gl.DYNAMIC_DRAW); });
    for (const k of kits) if (k) for (const m of Object.values(k.meshes)) { const l = things.get(m) ?? []; m.count = l.length / 8; if (m.count) { gl.bindBuffer(gl.ARRAY_BUFFER, m.many); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l), gl.DYNAMIC_DRAW); } }
    Object.assign(this, { marks, moved: base });
  }
  /** The parts of the net that are seen, a few made at a time. */
  weave(eye, net) {
    if (!this.looked || hypot(...sub(eye, this.looked)) > 50) {
      this.looked = eye;
      this.wanted = [...net.about(eye, NET)].map((p) => { const at = net.place(...p); return { key: p.join(' '), p, at, far: hypot(at.x - eye[0], at.y - eye[1], at.z - eye[2]) }; }).sort((a, b) => a.far - b.far);
      const keep = new Set(this.wanted.map((w) => w.key));
      for (const [key, m] of this.nets) if (!keep.has(key)) { if (m) { this.gl.deleteVertexArray(m.vao); this.gl.deleteBuffer(m.b); } this.nets.delete(key); }
    }
    const from = performance.now();
    do {
      this.loom ??= this.weaving(net);
      if (this.loom?.next().done) this.loom = null;
    } while (this.loom && performance.now() - from < 1.5);
  }
  /** One part of the net, the nearest that is still to be made, a track at a time; nothing if all are there. */
  weaving(net) {
    const w = this.wanted.find((q) => !this.nets.has(q.key));
    return w ? (function* (view) {
      const tracks = net.part(...w.p), base = [w.at.x, 0, w.at.z], v = [];
      yield;
      for (const t of tracks) { t.shape(base, v); yield; }
      const all = new Float32Array(v);
      yield;
      view.nets.set(w.key, tracks.length ? Object.assign(view.mesh(all), { base, kind: w.at.kind, mid: tracks.reduce((s, t) => s.map((c, k) => c + t.mid[k] / tracks.length), [0, 0, 0]), round: max(...tracks.map((t) => t.round)) + CELL * 0.4 }) : null);
    })(this) : null;
  }

  /** `eye` in metres, `feet` the place under one (m), `lines` strips of `{ points, wide, colour }` from the eye, `awake(kind)` how far a region's beacon has woken it, 0 to 1. */
  draw({ eye, yaw, pitch, roll = 0, fov, feet, lines = [], vel, net, beat = 0, awake = () => 0, beacons = [] }) {
    const { gl, canvas } = this;
    this.fit();
    const w = canvas.width, h = canvas.height, [sy, cy, sp, cp, sr, cr] = [sin(yaw), cos(yaw), sin(pitch), cos(pitch), sin(roll), cos(roll)];
    let r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp]; const f = [sy * cp, sp, -cy * cp];
    [r, u] = [r.map((v, i) => v * cr + u[i] * sr), u.map((v, i) => v * cr - r[i] * sr)];
    const tall = tan(fov / 2), wide = (tall * w) / h, z = (FAR + NEAR) / (FAR - NEAR), q = (-2 * FAR * NEAR) / (FAR - NEAR), view = [0, 1, 2].flatMap((i) => [r[i] / wide, u[i] / tall, f[i] * z, f[i]]).concat([0, 0, q, 0]);
    const sides = [[r, wide, 1], [r, wide, -1], [u, tall, 1], [u, tall, -1]].map(([a, k, way]) => unit(f.map((v, i) => v * k + a[i] * way))), seen = (m, far) => { const d = sub(m, eye); return sides.every((s) => s[0] * d[0] + s[1] * d[1] + s[2] * d[2] > -far); };
    this.gather(eye);
    if (!this.work) this.weave(eye, net);
    const g = region(eye[0], eye[2]), A = this.regions[g.kind], B = this.regions[g.other], mixed = (a, b) => a.map((v, i) => v + (b[i] - v) * g.share), air = (R, k) => (R.dawn ? R.haze.map((v, i) => v + (R.dawn[i] - v) * awake(k)) : R.haze), haze = mixed(air(A, g.kind), air(B, g.other)), touched = this.touched.flat(), range = (A.sight ?? 2600) + ((B.sight ?? 2600) - (A.sight ?? 2600)) * g.share;
    const use = (kind, what) => {
      const it = this.kits[kind].made[what], R = this.regions[kind], a = it.at;
      gl.useProgram(it.p);
      if (a.eye) gl.uniform3fv(a.eye, eye); if (a.haze) gl.uniform3fv(a.haze, haze); if (a.sun) gl.uniform3fv(a.sun, unit(R.sun ?? [0.3, 0.4, -1]));
      if (a.inks) gl.uniform3fv(a.inks, identity(8, (i) => R.inks[i] ?? [1, 1, 1]).flat());
      if (a.time) gl.uniform1f(a.time, this.time); if (a.beat) gl.uniform1f(a.beat, beat); if (a.awake) gl.uniform1f(a.awake, awake(kind)); if (a.range_) gl.uniform1f(a.range_, range);
      if (a.own) gl.uniform4fv(a.own, R.own ?? [0, 0, 0, 0]); if (a.feet) gl.uniform4f(a.feet, ...feet, 0); if (a.touched) gl.uniform4fv(a.touched, touched); if (a.view) gl.uniformMatrix4fv(a.view, false, view);
      return a;
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(...haze, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.drawn = 0;

    // The skies, one through the other near a border.
    gl.depthMask(false);
    gl.bindVertexArray(this.empty);
    [[g.kind, 1], [g.other, g.share]].forEach(([k, share], i) => {
      if (!this.kits[k] || share < 0.004) return;
      const a = use(k, 'sky');
      gl.uniform3fv(a.fx, r.map((v) => v * wide)); gl.uniform3fv(a.fy, u.map((v) => v * tall)); gl.uniform3fv(a.fz, f);
      if (a.share) gl.uniform1f(a.share, share);
      if (i) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    // Platforms, ramps and things by region, then the shallows under it all.
    const kinds = this.kits.map((k, i) => (k ? i : -1)).filter((k) => k >= 0), base = this.moved;
    for (const k of kinds) if (this.pads[k].n) {
      const a = use(k, 'pad'), s = SIDES[k];
      gl.uniform3fv(a.base, base); gl.uniform3iv(a.sides, s);
      gl.bindVertexArray(this.pads[k].vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 9 * max(...s), this.pads[k].n);
      this.drawn++;
    }
    for (const k of kinds) {
      const mine = [...this.nets.values()].filter((m) => m && m.kind === k && seen(m.mid, m.round)), marks = this.kits[k].tracks ? this.marks.filter((m) => m.kind === k && seen([m.x, m.y + 150, m.z], 420)) : [];
      if (!mine.length && !marks.length) continue;
      const a = use(k, 'ramp');
      gl.uniform1f(a.range_, range * THIN);
      for (const m of mine) { gl.uniform3fv(a.base, m.base); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); this.drawn++; }
      gl.uniform1f(a.range_, range);
      for (const m of marks) { gl.uniform3f(a.base, m.x, m.y, m.z); gl.bindVertexArray(this.kits[k].tracks.vao); gl.drawArrays(gl.TRIANGLES, 0, this.kits[k].tracks.n); this.drawn++; }
    }
    for (const k of kinds) {
      const all = Object.values(this.kits[k].meshes).filter((m) => m.count);
      if (!all.length) continue;
      const a = use(k, 'solid');
      gl.uniform3fv(a.base, base);
      for (const m of all) { gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, m.count); this.drawn++; }
    }
    gl.bindVertexArray(this.empty);
    const tiles = [], near = 4, s = [0, 2].map((i) => floor(eye[i] / TILE)), S = [0, 2].map((i) => floor(eye[i] / WIDE)), big = WIDE / TILE;
    for (let i = S[0] - 4; i <= S[0] + 4; i++) for (let j = S[1] - 4; j <= S[1] + 4; j++) {
      const apart = max(i * big - s[0] - near - 1, s[0] - near - (i + 1) * big + 1, j * big - s[1] - near - 1, s[1] - near - (j + 1) * big + 1);
      if (apart >= 0) tiles.push([i * WIDE, j * WIDE, WIDE, 40]);
      else for (let a = 0; a < big; a++) for (let b = 0; b < big; b++) { const x = i * big + a, y = j * big + b, fine = max(Math.abs(x - s[0]), Math.abs(y - s[1])) <= near; tiles.push([x * TILE, y * TILE, TILE, fine ? 40 : 10]); }
    }
    const by = kinds.map(() => []);
    for (const t of tiles) {
      if (!seen([t[0] + t[2] / 2, 0, t[1] + t[2] / 2], t[2] * 0.75)) continue;
      const on = new Set(), n = t[2] > TILE ? 5 : 2;
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) { const p = region(t[0] + (t[2] * a) / n, t[1] + (t[2] * b) / n); on.add(p.kind); if (p.share > 0) on.add(p.other); }
      for (const k of on) { const i = kinds.indexOf(k); if (i >= 0) by[i].push(t); }
    }
    by.forEach((list, i) => {
      if (!list.length) return;
      const a = use(kinds[i], 'floor');
      gl.uniform1f(a.kind, kinds[i]);
      for (const t of list) { gl.uniform4fv(a.tile, t); gl.drawArrays(gl.TRIANGLES, 0, 6 * t[3] * t[3]); this.drawn++; }
    });

    this.lights(eye, r, (tall * 1.3) / h, view, lines, vel, beacons, mixed(A.inks[0], B.inks[0]));
  }
  /** Bands of light: the rope, the beacons' pillars, and what drifts in the air, drawn out by the speed it goes past at. */
  lights(eye, r, thin, view, lines, vel, beacons, dye) {
    const { gl } = this, out = [], band = (points, wide, colour, a = 1) => {
      let last = null;
      points.forEach((p, i) => {
        const side = unit(cross(sub(points[min(i + 1, points.length - 1)], points[max(i - 1, 0)]), p)) ?? r, half = max(wide / 2, hypot(...p) * thin), l = p.map((v, k) => v + side[k] * half), m = p.map((v, k) => v - side[k] * half), c = [...colour, a];
        if (last) out.push(...last[0], ...c, ...last[1], ...c, ...l, ...c, ...last[1], ...c, ...m, ...c, ...l, ...c);
        last = [l, m];
      });
    };
    for (const l of lines) band(l.points, l.wide, l.colour);
    const solid = out.length / 7;
    for (const b of beacons) { const p = b.at.map((v, k) => v - eye[k]); for (const [wide, a] of [[1.4, 0.9], [5, 0.25]]) band([p, [p[0], p[1] + 420, p[2]], [p[0], p[1] + 900, p[2]]], wide, b.colour, a * (b.lit ? 0.35 : 1)); }
    const v = vel.map((k) => k * 0.018), fast = hypot(...v);
    if (fast > 0.02) for (const [a, b, c, d] of MOTES) {
      const p = [a, b, c].map((m, k) => { const q = (m * ROOM - eye[k]) % ROOM; return (q < 0 ? q + ROOM : q) - ROOM / 2; }), far = hypot(...p), s = min(1, max(0, (far - 3) / 6)) * min(1, (ROOM / 2 - far) / 12) * (0.2 + 0.5 * d) * min(1, fast * 2);
      if (s > 0.02) band([p.map((q, k) => q - v[k] / 2), p.map((q, k) => q + v[k] / 2)], 0.012, dye, s);
    }
    if (!out.length) return;
    gl.useProgram(this.light.p);
    gl.uniformMatrix4fv(this.light.at.view, false, view);
    gl.bindVertexArray(this.strand.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.strand.b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STREAM_DRAW);
    if (solid) gl.drawArrays(gl.TRIANGLES, 0, solid);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, solid, out.length / 7 - solid);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
}
