// The picture. Near, the ground's own triangles; past them the same field
// marched a ray at a time, at a share of the window's size, each frame's rays
// between the last one's; behind both, the sky. Metres from the eye throughout.

import { METRE } from './body.js';
import { FIELD, PITCH } from './field.js';
import { COVER, bind, cover, picture, program, settled, target } from './gl.js';
import { GRAIN, VIEW } from './ground.js';
import { Moths } from './moths.js';
import { HORIZON, SKY, SKY_F, ZENITH } from './sky.js';
import { cross, sub, unit } from './vec.js';

/** How far the world is seen (m), and the nearest triangle drawn. */
const FAR = 15000, NEAR = 0.08;
/** Where the rays set out: a little short of where the chunks end. */
const START = VIEW * 0.85;
/** A distance as it is kept beside a colour. */
const DEEP = '0.0078125';

// The light and the air, shared by near and far so that no join shows.
const AIR = `
const vec3 SUNLIGHT = vec3(16.6, 14.1, 11.1), FILLIGHT = vec3(2.77, 3.87, 6.44), AMBIENT = vec3(0.455, 0.634, 1.053);
const vec3 FILL = normalize(vec3(-0.25, 1.0, -0.26)), HAZE = ${HORIZON}, ZENITH = ${ZENITH}, UNDER = vec3(0.126, 0.144, 0.342);
const float ALBEDO = 0.25;
vec3 lit(vec3 rgb, float glow, vec3 n, float sun) {
  vec3 sky = n.y < 0.0 ? mix(HAZE, UNDER, min(-n.y * 3.0, 1.0)) : mix(HAZE, ZENITH, pow(n.y, 0.6));
  return rgb / 3.14159 * (SUNLIGHT * max(dot(n, SUN), 0.0) * sun + FILLIGHT * max(dot(n, FILL), 0.0))
    + rgb * (AMBIENT + sky * 0.838) + rgb * glow * 4.6;
}
vec3 rim(vec3 n, vec3 dir, float open) {
  float edge = pow(1.0 - clamp(dot(n, -dir), 0.0, 1.0), 3.1);
  return (HAZE * 0.11 + SUNLIGHT * 0.045 * smoothstep(-0.15, 0.65, dot(dir, SUN))) * edge * open;
}
vec3 aired(vec3 c, vec3 dir, float t, float up) {
  float x = t * 1.73205 / ${FAR}.0 * mix(1.0, 0.74, smoothstep(120.0, 1600.0, up)), deep = 0.20 * smoothstep(800.0, 3800.0, -up);
  return mix(c, HAZE + SUNLIGHT * 0.05 * pow(max(dot(dir, SUN), 0.0), 8.0), mix(1.0 - exp(-x * x), 1.0, deep));
}
`;

const GROUND_V = `uniform mat4 view; uniform vec3 corner; uniform float grain;
in uvec4 at; in vec2 way; in vec4 dye;
out vec3 v, n; out vec4 colour; out float sun;
void main() {
  v = corner + vec3(at.xyz) * grain;
  n = vec3(way.x, 1.0 - abs(way.x) - abs(way.y), way.y);
  if (n.y < 0.0) n.xz = (1.0 - abs(n.zx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.z >= 0.0 ? 1.0 : -1.0);
  colour = vec4(dye.rgb * dye.rgb, dye.a);
  sun = float(at.w >> 8u) / 255.0;
  gl_Position = view * vec4(v, 1.0);
}`;
const GROUND_F = `const vec3 SUN = normalize(vec3(0.55, 0.60, 0.58));
${AIR}
uniform vec3 origin; uniform vec4 bite;
in vec3 v, n; in vec4 colour; in float sun; out vec4 ink;
float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** Noise that comes round every 'n' cells, as the origin does every 8192 m. */
float noise(vec2 p, float n) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  vec4 c = mod(vec4(i, i + 1.0), n);
  return mix(mix(hash(c.xy), hash(c.zy), u.x), mix(hash(c.xw), hash(c.zw), u.x), u.y);
}
/** Mother of pearl: nested octahedra sliced through the surface, an octave gone before it could crawl. */
vec2 nacre(vec3 p, float width) {
  p /= 32.0; width /= 32.0;
  vec2 ink = vec2(0.0);
  float strength = 1.0;
  for (int i = 0; i < 6 && width < 0.12; i++) {
    vec3 a = abs(fract(p) - 0.5);
    float line = abs(a.x + a.y + a.z - 0.7), show = 1.0 - smoothstep(0.025, 0.12, width);
    ink += vec2(1.0 - smoothstep(0.0, max(width, 0.038), line), smoothstep(0.0, 0.35, line) - 0.5) * (show * strength);
    p *= 2.0; width *= 2.0; strength *= 0.79;
  }
  return ink;
}
/** Fine lines that wander over the banks, each octave bent by the last. */
vec2 flux(vec3 p, float f) {
  vec3 phase = 6.2831853 * (p / 128.0);
  vec2 ink = vec2(0.0);
  f /= 128.0;
  for (int i = 0; i < 6 && f < 0.08; i++) {
    vec3 curl = sin(phase.zxy + 0.68 * sin(phase.yzx));
    float b = abs(abs(dot(curl, vec3(0.72, 0.47, 0.31))) - 0.46), fade = 1.0 - smoothstep(0.01, 0.08, f);
    ink += vec2(1.0 - smoothstep(0.0, 0.17 + f, b), (1.0 - smoothstep(0.0, 0.036 + f, abs(b - 0.08))) * 0.036 / (0.036 + f)) * fade;
    phase = 4.0 * phase.yzx + 1.7 * curl; f *= 4.0;
  }
  return ink;
}
/** A colour's opposite, as bright, leaned toward the sky's. */
vec3 accent(vec3 c) {
  float top = max(max(c.r, c.g), c.b), low = min(min(c.r, c.g), c.b);
  vec3 o = vec3(top + low) - c;
  return mix(o / max(max(max(o.r, o.g), o.b), 1e-3), HAZE / 0.139, 0.35) * (0.3 + 0.7 * top);
}
void main() {
  vec3 across = cross(dFdx(v), dFdy(v));
  float t = length(v), footprint = max(length(dFdx(v)), length(dFdy(v))), rise;
  vec3 dir = v / t, m = normalize(n), face = across / max(length(across), 1e-20), p = v + origin;
  if (dot(m, dir) > 0.0) m = -m;
  if (dot(face, dir) > 0.0) face = -face;
  rise = max(fwidth(p.y), 1e-4);
  vec3 rgb = colour.rgb * ALBEDO;
  float edgewise = 1.0 - clamp(-dot(dir, m), 0.0, 1.0), clear = 1.0 - smoothstep(160.0, 1300.0, t);
  rgb *= 0.84 + 0.32 * noise(p.xz / 64.0 + p.y / 256.0, 128.0);
  rgb *= 1.0 + (0.16 * noise(p.xz / 8.0 + p.y / 16.0, 1024.0) - 0.08) * clear;
  vec2 pearl = footprint < 4.0 ? nacre(p, footprint) : vec2(0.0), vein = flux(p, footprint);
  rgb *= (1.0 + 0.21 * pearl.y - 0.23 * pearl.x) * (1.0 - 0.2 * max(-m.y, 0.0));
  vec3 c = lit(rgb, colour.a, m, sun);
  c = c * (1.0 - 0.27 * clamp(vein.x, 0.0, 1.0)) + (rgb + vec3(0.017, 0.06, 0.088)) * (0.18 + 0.7 * edgewise) * vein.y;
  // What can be ridden: a level line every four metres on a face too steep to
  // stand on, judged by the triangle that is ridden.
  float ride = smoothstep(0.30, 0.36, face.y) * (1.0 - smoothstep(0.66, 0.70, face.y));
  float line = 1.0 - smoothstep(0.0, rise * 1.5, abs(fract(p.y / 4.0) - 0.5) * 4.0);
  c += accent(colour.rgb) * (ride * line * smoothstep(8.0, 20.0, 4.0 / rise) * 0.25 + pearl.x * (0.036 + 0.08 * edgewise * edgewise));
  // The claw's bite rings out over the faces round it.
  if (bite.w > 0.0) {
    float r = distance(v, bite.xyz), front = 28.0 * (1.0 - bite.w), width = 0.14 + 0.012 * front, wide = max(width, footprint);
    float ring = (1.0 - smoothstep(0.0, wide, min(abs(r - front), abs(r - 0.72 * front) * 2.0))) * width / wide;
    c += vec3(1.35, 0.90, 0.38) * bite.w * (ring + 0.32 * exp(-r * 0.45));
  }
  c += rim(m, dir, 1.0);
  ink = vec4(aired(c, dir, t, v.y), 1.0);
}`;

const FAR_F = `${FIELD}${AIR}
uniform sampler2D depth;
uniform ivec3 home; uniform vec3 eye, right, up, ahead; uniform vec2 size, jitter; uniform float start, pixel;
out vec4 ink;
void main() {
  ivec2 top = textureSize(depth, 0) - 1;
  bool hidden = true;
  for (int i = 0; i < 9 && hidden; i++) hidden = texelFetch(depth, clamp(ivec2((gl_FragCoord.xy + vec2(i % 3 - 1, i / 3 - 1)) / size * vec2(top + 1)), ivec2(0), top), 0).r < 1.0;
  ink = vec4(0.0);
  if (hidden) return;
  vec2 at = (gl_FragCoord.xy + jitter) / size * 2.0 - 1.0;
  vec3 dir = normalize(ahead + right * at.x + up * at.y), p = eye, n = vec3(0.0);
  float t = start, cell = 8.0, e = 1.0;
  vec2 taps = vec2(0.0);
  Skin met;
  int phase = 0;
  // One loop, that the field stand here once: the ray, then the slope's four taps and two for how open it is.
  for (int i = 0; i < 150; i++) {
    vec3 q = phase == 0 ? eye + dir * t : phase <= 4 ? p + TETRA[phase - 1] * e : p + n * cell * 0.6 * float(phase - 4);
    if (phase == 0) cell = mix(8.0, max(8.0, t * pixel * 2.5), smoothstep(${VIEW}.0, ${VIEW + 600}.0, t));
    Skin s = world(home, q);
    if (phase == 0) {
      if (s.d < cell * 0.06) { met = s; p = q; e = cell * 0.18; phase = 1; continue; }
      t += min(s.d, 1600.0);
      if (t >= ${FAR}.0 || i > 143) break;
    } else if (phase <= 4) {
      n += TETRA[phase - 1] * s.d;
      if (phase == 4) { n = dot(n, n) > 0.0 ? normalize(n) : -dir; if (dot(n, dir) > 0.0) n = -n; }
      phase++;
    } else { taps[phase - 5] = s.d; if (++phase > 6) break; }
  }
  // Sky: a sample of nothing, which is not the same as no sample.
  if (phase == 0) { ink.a = -${FAR}.0 * ${DEEP}; return; }
  float open = openness(met.d, taps, cell);
  vec3 rgb = paint(met.tone, open) * ALBEDO, c = lit(rgb, clamp(met.glow, 0.0, 1.0), n, smoothstep(0.25, 0.40, open)) + rim(n, dir, open);
  ink = vec4(aired(c, dir, t, p.y - eye.y), t * ${DEEP});
}`;

// This frame's rays joined to the last ones', wherever the same surface was seen.
const JOIN_F = `uniform sampler2D low, was, wasDeep;
uniform vec2 size, grid, jitter; uniform vec3 right, up, ahead, wasRight, wasUp, wasAhead, moved; uniform vec2 wasLens; uniform bool held;
layout(location = 0) out vec4 ink; layout(location = 1) out float deep;
void main() {
  vec2 uv = gl_FragCoord.xy / size, at = uv * grid - jitter, radius = max(0.55 * grid / size, vec2(0.22));
  ivec2 base = ivec2(floor(at)), top = ivec2(grid) - 1;
  vec4 soft = vec4(0.0), sharp = vec4(0.0), m1 = vec4(0.0), m2 = vec4(0.0);
  float weight = 0.0, sure = 0.0, n = 0.0, nearest = 1e30, depth = 0.0;
  for (int i = 0; i < 9; i++) {
    ivec2 q = base + ivec2(i % 3 - 1, i / 3 - 1);
    if (any(lessThan(q, ivec2(0))) || any(greaterThan(q, top))) continue;
    vec4 c = texelFetch(low, q, 0);
    if (c.a == 0.0) continue;
    vec4 s = c.a > 0.0 ? vec4(c.rgb, 1.0) : vec4(0.0);
    vec2 d = vec2(q) + 0.5 - at;
    float d2 = dot(d, d), w = exp(-2.5 * d2), f = exp(-0.5 * dot(d / radius, d / radius));
    soft += s * w; weight += w; sharp += s * f; sure += f; m1 += s; m2 += s * s; n++;
    if (d2 < nearest) { nearest = d2; depth = abs(c.a); }
  }
  ink = vec4(0.0); deep = 0.0;
  if (n == 0.0) return;
  ink = soft / weight; deep = depth;
  if (!held) return;
  vec2 lens = uv * 2.0 - 1.0;
  vec3 v = moved + normalize(ahead + right * lens.x + up * lens.y) * (depth / ${DEEP});
  float z = dot(v, wasAhead);
  if (z <= 0.025) return;
  vec2 from = 0.5 + 0.5 * vec2(dot(v, wasRight), dot(v, wasUp)) / (z * wasLens);
  if (any(lessThan(from, vec2(0.0))) || any(greaterThanEqual(from, vec2(1.0)))) return;
  float old = texelFetch(wasDeep, ivec2(from * size), 0).r, gone = length((from - uv) * size), want = length(v) * ${DEEP};
  if (old <= 0.0 || (gone >= 0.5 && abs(old - want) >= 0.05 * want + ${DEEP})) return;
  vec4 kept = textureLod(was, from, 0.0);
  if (gone >= 0.5) { vec4 mean = m1 / n, sd = sqrt(max(m2 / n - mean * mean, 0.0)); kept = clamp(kept, mean - sd * 2.0, mean + sd * 2.0); }
  ink = mix(kept, sure > 0.02 ? sharp / max(sure, 1e-5) : ink, clamp(0.38 * sure, gone >= 0.5 ? 0.08 : 0.03, 0.5));
}`;

// Everything in its place, and the camera's finish.
const FINISH_F = `const vec3 SUN = normalize(vec3(0.55, 0.60, 0.58));
uniform sampler2D near, far, sky; uniform vec2 size; uniform vec3 right, up, ahead; out vec4 ink;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec2 uv = gl_FragCoord.xy / size, c = uv - 0.5;
  vec3 d = normalize(ahead + right * c.x * 2.0 + up * c.y * 2.0);
  vec3 hdr = textureLod(sky, vec2(atan(d.x, d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5), 0.0).rgb;
  float s = max(dot(d, SUN), 0.0);
  hdr += vec3(1.0, 0.72, 0.45) * (0.10 * pow(s, 24.0) + 2.2 * smoothstep(0.9994, 0.9998, s));
  vec4 f = texture(far, uv), n = texelFetch(near, ivec2(gl_FragCoord.xy), 0);
  hdr = hdr * (1.0 - clamp(f.a, 0.0, 1.0)) + f.rgb;
  hdr = hdr * (1.0 - clamp(n.a, 0.0, 1.0)) + n.rgb;
  vec3 col = aces(hdr);
  float r2 = dot(c, c) * 2.0;
  col = pow(col * (1.0 - 0.22 * r2 * r2), vec3(1.0 / 2.2));
  float a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453), b = fract(sin(dot(gl_FragCoord.xy, vec2(39.3467, 11.135))) * 24634.6345);
  ink = vec4(col + (a + b - 1.0) / 255.0, 1.0);
}`;
const LINE_V = 'uniform mat4 view; in vec3 at; void main() { gl_Position = view * vec4(at, 1.0); }';
const LINE_F = 'uniform vec3 colour; out vec4 ink; void main() { ink = vec4(colour, 1.0); }';

const halton = (i, b) => { let f = 1, r = 0; for (; i; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const JITTERS = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL2.');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card cannot draw in half floats.');
    Object.assign(this, { canvas, gl, frame: 0, was: null, share: 0.5, slow: 0, quick: 0, sizes: '' });
    this.near = program(gl, GROUND_V, GROUND_F, ['at', 'way', 'dye']);
    this.far = program(gl, COVER, FAR_F);
    this.join = program(gl, COVER, JOIN_F);
    this.finish = program(gl, COVER, FINISH_F);
    this.line = program(gl, LINE_V, LINE_F, ['at']);
    this.dome = program(gl, COVER, SKY_F);
    this.moths = new Moths(gl);
    this.strand = { vao: gl.createVertexArray(), b: gl.createBuffer() };
    gl.bindVertexArray(this.strand.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.strand.b);
    gl.bufferData(gl.ARRAY_BUFFER, 4 * 3 * 2 * 64, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  /** Waits for every program, these and the ground's, and paints the sky. */
  async ready(programs) {
    const { gl } = this;
    await settled(gl, [this.near, this.far, this.join, this.finish, this.line, this.dome, this.moths.it, ...programs]);
    this.sky = picture(gl, gl.RGBA16F, ...SKY, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    const f = target(gl, [this.sky]);
    gl.viewport(0, 0, ...SKY);
    gl.useProgram(this.dome.p);
    cover(gl);
    gl.deleteFramebuffer(f);
  }

  fit(w, h) {
    const { gl } = this;
    if (this.sizes === `${w} ${h}`) return;
    this.sizes = `${w} ${h}`;
    Object.assign(this.canvas, { width: w, height: h });
    const t = this.t;
    if (t) { for (const x of [t.colour, t.depth, t.low, ...t.kept.flatMap((k) => [k.colour, k.deep])]) gl.deleteTexture(x); for (const x of [t.many, t.one, t.rays, ...t.kept.map((k) => k.f)]) gl.deleteFramebuffer(x); for (const x of t.buffers) gl.deleteRenderbuffer(x); }
    const many = gl.createFramebuffer(), buffers = [[gl.COLOR_ATTACHMENT0, gl.RGBA16F], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]].map(([where, kind]) => {
      const b = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, many);
      gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, ...[gl.getInternalformatParameter(gl.RENDERBUFFER, kind, gl.SAMPLES)[0] ?? 0]), kind, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, where, gl.RENDERBUFFER, b);
      return b;
    });
    const colour = picture(gl, gl.RGBA16F, w, h), depth = picture(gl, gl.DEPTH_COMPONENT24, w, h), low = picture(gl, gl.RGBA16F, w, h);
    const kept = [0, 1].map(() => { const c = picture(gl, gl.RGBA16F, w, h, gl.LINEAR), d = picture(gl, gl.R16F, w, h); return { colour: c, deep: d, f: target(gl, [c, d]) }; });
    this.t = { many, buffers, colour, depth, one: target(gl, [colour], depth), low, rays: target(gl, [low]), kept };
    this.was = null;
  }

  /** Fewer rays when frames come late; more, a little at a time, when they long have not. */
  pace(dt) {
    if (dt > 0.2) return;
    this.slow = this.slow * 0.9 + (dt > 0.0215 ? 0.1 : 0);
    this.quick = dt < 0.0185 ? this.quick + dt : 0;
    if (this.slow > 0.6 && this.share > 0.2) { this.share = Math.max(0.2, this.share * 0.85); this.slow = 0; this.quick = -8; }
    if (this.quick > 4 && this.share < 0.6) { this.share = Math.min(0.6, this.share * 1.08); this.quick = 0; }
  }

  /** `eye` in units; `lines` are strips of points from it, in units too, each with a width and a colour. */
  draw({ eye: units, yaw, pitch, fov, lines, ground, bite, now }) {
    const { gl, canvas } = this, k = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
    if (!w || !h) return;
    this.fit(w, h);
    const { t } = this, eye = units.map((v) => v / METRE), [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
    const r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp], f = [sy * cp, sp, -cy * cp], tall = Math.tan(fov / 2), wide = (tall * w) / h;
    const reach = 2000, z = (reach + NEAR) / (reach - NEAR), q = (-2 * reach * NEAR) / (reach - NEAR);
    const view = [0, 1, 2].flatMap((i) => [r[i] / wide, u[i] / tall, f[i] * z, f[i]]).concat([0, 0, q, 0]);
    const lens = (it) => { gl.uniform3fv(it.at.right, r.map((v) => v * wide)); gl.uniform3fv(it.at.up, u.map((v) => v * tall)); gl.uniform3fv(it.at.ahead, f); };

    // Near.
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.many);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.near.p);
    gl.uniformMatrix4fv(this.near.at.view, false, view);
    gl.uniform3fv(this.near.at.origin, eye.map((v) => v - Math.floor(v / 8192) * 8192));
    gl.uniform4fv(this.near.at.bite, bite ? [...bite.at.map((v, i) => v / METRE - eye[i]), bite.left] : [0, 0, 0, 0]);
    // The sides of what is seen, each a plane through the eye.
    const sides = [[r, wide, 1], [r, wide, -1], [u, tall, 1], [u, tall, -1]].map(([a, s, way]) => unit(f.map((v, i) => v * s + a[i] * way)));
    this.drawn = 0;
    for (const c of ground.shown) {
      const low = c.corner.map((v, i) => v - eye[i]), half = c.side / 2 + c.cell, mid = low.map((v) => v + c.side / 2);
      if (sides.some((s) => s[0] * mid[0] + s[1] * mid[1] + s[2] * mid[2] < -half * (Math.abs(s[0]) + Math.abs(s[1]) + Math.abs(s[2])))) continue;
      gl.uniform3fv(this.near.at.corner, low.map((v) => v - c.cell));
      gl.uniform1f(this.near.at.grain, c.cell / GRAIN);
      gl.bindVertexArray(c.mesh.vao);
      gl.drawElements(gl.TRIANGLES, c.mesh.n, gl.UNSIGNED_SHORT, 0);
      this.drawn++;
    }
    gl.useProgram(this.line.p);
    gl.uniformMatrix4fv(this.line.at.view, false, view);
    gl.bindVertexArray(this.strand.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.strand.b);
    for (const { points, wide: thick, colour } of lines) {
      const metres = points.map((p) => p.map((v) => v / METRE)), strip = metres.flatMap((p, i) => {
        const way = sub(metres[Math.min(i + 1, points.length - 1)], metres[Math.max(i - 1, 0)]), side = unit(cross(way, p)) ?? r;
        // Never thinner than a pixel or so.
        const half = Math.max(thick / METRE / 2, (Math.hypot(...p) * tall * 1.4) / h);
        return [...p.map((v, j) => v + side[j] * half), ...p.map((v, j) => v - side[j] * half)];
      });
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(strip));
      gl.uniform3fv(this.line.at.colour, colour);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, strip.length / 3);
    }
    this.moths.draw({ view, eye, right: r, up: u, now, fine: (2 * tall) / h });
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.many);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.one);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);

    // Far.
    const grid = [Math.max(1, Math.round(w * this.share)), Math.max(1, Math.round(h * this.share))], jitter = JITTERS[this.frame++ % 16], home = eye.map((v) => Math.floor(v / PITCH));
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.rays);
    gl.viewport(0, 0, ...grid);
    gl.useProgram(this.far.p);
    lens(this.far);
    gl.uniform3iv(this.far.at.home, home);
    gl.uniform3fv(this.far.at.eye, eye.map((v, i) => v - home[i] * PITCH));
    gl.uniform2fv(this.far.at.size, grid);
    gl.uniform2fv(this.far.at.jitter, jitter);
    gl.uniform1f(this.far.at.start, START);
    gl.uniform1f(this.far.at.pixel, (2 * tall) / h);
    bind(gl, this.far.at, { depth: t.depth });
    cover(gl);
    const [old, fresh] = [t.kept[this.frame & 1], t.kept[1 - (this.frame & 1)]], was = this.was ?? { eye, r, u, f, wide, tall };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fresh.f);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.join.p);
    lens(this.join);
    gl.uniform2f(this.join.at.size, w, h);
    gl.uniform2fv(this.join.at.grid, grid);
    gl.uniform2fv(this.join.at.jitter, jitter);
    gl.uniform3fv(this.join.at.wasRight, was.r);
    gl.uniform3fv(this.join.at.wasUp, was.u);
    gl.uniform3fv(this.join.at.wasAhead, was.f);
    gl.uniform2f(this.join.at.wasLens, was.wide, was.tall);
    gl.uniform3fv(this.join.at.moved, sub(eye, was.eye));
    gl.uniform1i(this.join.at.held, this.was ? 1 : 0);
    bind(gl, this.join.at, { low: t.low, was: old.colour, wasDeep: old.deep });
    cover(gl);
    this.was = { eye, r, u, f, wide, tall };

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.finish.p);
    lens(this.finish);
    gl.uniform2f(this.finish.at.size, w, h);
    bind(gl, this.finish.at, { near: t.colour, far: fresh.colour, sky: this.sky });
    cover(gl);
  }
}
