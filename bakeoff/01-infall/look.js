// Glazed relief whose height is the distance to the set, with the set itself
// as its gold seams, and the ivory ramps over it. A ray cannot pass through a ground whose
// steepness is known, so few steps find it.

import { bind, COVER, cover, program } from '../shared/gl.js';
import { LEVELS, TEXELS, TILES, WIDE } from './levels.js';

/** Height of the ground for each unit away from the set, and what it never rises over. */
export const RISE = 0.62, CAP = 1.5;
/** How many times deeper a colour lasts, in halvings, and how many colours there are. */
export const LASTS = 7, GLAZES = 8;

const GROUND = `
precision highp sampler2DArray;
uniform sampler2DArray pictures; uniform sampler2D table;
uniform vec2 offset[${LEVELS}]; uniform float scale[${LEVELS}]; uniform ivec2 least[${LEVELS}]; uniform int layer[${LEVELS}];
const float K = ${RISE}, CAP = ${CAP.toFixed(2)};
float rise(float x) { return CAP * (1.0 - exp(-K * max(x, 0.0) / CAP)); }
// Distance to the set, the way out of it, and the walls of its cells, in eye sizes.
vec4 level(vec2 p, int k, out float here) {
  vec2 q = (p * scale[k] + offset[k]) * ${(TILES / WIDE).toFixed(1)}, cell = floor(q);
  ivec2 c = ivec2(cell), in_ = c - least[k];
  here = 0.0;
  if (scale[k] == 0.0 || any(lessThan(in_, ivec2(0))) || any(greaterThanEqual(in_, ivec2(${TILES})))) return vec4(0.0);
  ivec2 s = ((c % ${TILES}) + ${TILES}) % ${TILES};
  here = texelFetch(table, ivec2(s.x, s.y + ${TILES} * layer[k]), 0).r;
  if (here == 0.0) return vec4(0.0);
  vec4 v = textureLod(pictures, vec3((vec2(s) + (1.0 + ${TEXELS - 2}.0 * (q - cell)) / ${TEXELS}.0) / ${TILES}.0, float(layer[k])), 0.0);
  v.x /= scale[k];
  return v;
}
int first(float size) { return clamp(int(floor(log2(size * ${((TEXELS - 2) * TILES / WIDE).toFixed(1)} * scale[0]))), 0, ${LEVELS - 1}); }
float away(vec2 p, float size) {
  float here;
  for (int k = first(size); k < ${LEVELS}; k++) { vec4 v = level(p, k, here); if (here > 0.0) return v.x; }
  return length(p) * 0.4;
}
vec4 ground(vec2 p, float size) {
  vec4 sum = vec4(0.0); float left = 1.0, here;
  for (int k = first(size); k < ${LEVELS} && left > 0.01; k++) { vec4 v = level(p, k, here); sum += v * here * left; left *= 1.0 - here; }
  return left < 0.99 ? sum / (1.0 - left) : vec4(length(p) * 0.4, p / (length(p) + 1e-6) * 0.4, 1.0);
}
// Lines of equal distance to the set, four to a halving, and none where they would crowd.
float rings(float x, float slope, float foot) {
  float l = log2(max(x, 1e-9)) * 4.0, w = 4.0 * 1.443 * slope * foot / max(x, 1e-9);
  return smoothstep(1.1 * w + 0.05, 0.4 * w + 0.01, abs(fract(l) - 0.5)) * smoothstep(0.32, 0.12, w);
}`;

const LOOK = `
${GROUND}
uniform vec2 size; uniform mat3 view; uniform vec3 eye, sun; uniform float zoom, deep, light, time, veil;
out vec4 o;
const vec3 GOLD = vec3(1.0, 0.56, 0.15);
const vec3 GLAZE[${GLAZES}] = vec3[](
  vec3(0.040, 0.080, 0.30), vec3(0.36, 0.028, 0.035), vec3(0.030, 0.19, 0.16), vec3(0.17, 0.035, 0.20),
  vec3(0.035, 0.030, 0.050), vec3(0.42, 0.13, 0.045), vec3(0.012, 0.18, 0.27), vec3(0.25, 0.020, 0.11));
vec3 glaze(float x) {
  x /= ${LASTS}.0;
  float i = floor(x), f = smoothstep(0.40, 0.60, x - i);
  int k = int(mod(i, ${GLAZES}.0));
  return mix(GLAZE[k], GLAZE[(k + 1) % ${GLAZES}], f);
}
vec3 sky(vec3 d, vec3 far) {
  float up = max(d.z, 0.0), s = max(dot(d, sun), 0.0);
  vec3 low = far * 0.16 + vec3(0.075, 0.13, 0.20), high = far * 0.02 + vec3(0.004, 0.008, 0.024);
  return mix(low, high, 1.0 - exp(-up * 5.5)) + vec3(1.0, 0.62, 0.28) * (pow(s, 7.0) * 0.42 + pow(s, 90.0) * 0.6);
}
void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - size) / size.y;
  vec3 d = normalize(view * vec3(uv * zoom, 1.0));
  float pixel = 2.0 * zoom / size.y, t = 0.12, y = 0.0; bool hit = false;
  float flat_ = length(d.xy);
  for (int k = 0; k < 56; k++) {
    vec3 p = eye + d * t;
    y = p.z - rise(away(p.xy, t * pixel * 2.0));
    if (y < 0.0007 * t) { hit = true; break; }
    t += y / max(-d.z + 1.25 * K * flat_, 0.05);
    if (t > 6000.0) break;
  }
  hit = hit || (t < 6000.0 && y < 0.03 * t);
  vec3 farther = glaze(deep - 10.0), air = sky(d, farther), c = air;
  if (hit) {
    vec3 p = eye + d * t; float foot = t * pixel;
    // Seen flat a pixel covers a long strip of ground: what is gold and what is hole is counted along it.
    float reach = foot / max(-d.z, 0.012), size_ = max(foot, reach / 7.0), wide = size_ * 1.1 + 0.0012 * min(t, 3.0), vein = 0.0, hole = 0.0, leaf = 0.0;
    int n_ = reach > 1.6 * foot ? 6 : 1; vec2 way = normalize(d.xy); vec4 g = vec4(0.0);
    for (int i = 0; i < n_; i++) {
      vec4 q = ground(p.xy + way * reach * ((float(i) + 0.5) / float(n_) - 0.5), size_ * (n_ == 1 ? 0.9 : 1.25));
      float h = smoothstep(0.0, -0.8, q.x / size_), v = smoothstep(wide, wide * 0.25, q.x) * (1.0 - h);
      g += q; hole += h; vein += v; leaf += v * exp(-max(q.x, 0.0) / (wide * 0.22));
    }
    leaf /= max(vein, 0.01); g /= float(n_); hole /= float(n_); vein /= float(n_);
    float x = max(g.x, foot * 0.5);
    vec3 n = normalize(vec3(-K * exp(-K * x / CAP) * g.yz, 1.0));
    float age = deep - log2(x);
    vec3 base = glaze(age + 0.5 * g.w);
    // The cells of the field, scratched into the glaze where they are bigger than a pixel.
    float cell = x * 0.32, line = smoothstep(1.6 * foot, 0.3 * foot, abs(g.w * x * 0.21) - 0.004 * x) * smoothstep(2.0, 9.0, cell / foot);
    float sunny = max(dot(n, sun), 0.0), hollow = mix(0.38, 1.0, smoothstep(0.0, 0.14, x / t));
    vec3 r = reflect(d, n); r.z = abs(r.z);
    float shine = 0.02 + 0.40 * pow(1.0 - max(dot(-d, n), 0.0), 4.0);
    c = base * (0.30 * mix(vec3(0.55, 0.65, 1.0), vec3(1.0), n.z) + 1.15 * sunny * vec3(1.0, 0.90, 0.74)) * hollow;
    c = mix(c, c * 0.35 + GOLD * 0.10, line * 0.7);
    c = mix(c, c * 0.5 + GOLD * 0.12, rings(x, length(g.yz), reach) * 0.75);
    c += shine * sky(r, farther) * hollow + pow(max(dot(r, sun), 0.0), 160.0) * vec3(1.0, 0.9, 0.7) * 0.10;
    // The seams: never thinner than the eye can see, so far thickets are all gold.
    float glow = exp(-x / (foot * 3.0 + 0.006)) * (1.0 - hole);
    float pulse = 0.75 + 0.25 * sin(age * 2.0 - time * 5.0);
    // Thickets are leaf: bright where a branch is, dark and brown between.
    c = mix(c, GOLD * mix(vec3(0.22, 0.12, 0.10), vec3(0.34 + 0.34 * light * pulse), leaf) + (GOLD + 0.12) * 1.1 * pow(max(dot(reflect(d, normalize(vec3(-1.5 * g.yz, 1.0))), sun), 0.0), 5.0), vein);
    c += GOLD * glow * (0.06 + 0.20 * light);
    c = mix(c, vec3(0.003, 0.003, 0.009) + 0.07 * pow(1.0 - max(-d.z, 0.0), 6.0) * air, hole);
    float mist = 1.0 - exp(-pow(max(log2(t) , 0.0) * 0.105, 2.2));
    c = mix(c, air + GOLD * vein * 0.35 * (1.0 - mist), mist);
  }
  c *= mix(0.30, 1.0, smoothstep(0.0, 0.5, light));
  c *= 1.0 - 0.28 * dot(uv, uv) * 0.45;
  c = mix(c, vec3(0.01, 0.008, 0.015), veil);
  c = c * (1.0 + c * 0.12) / (1.0 + c * 0.55);
  c = pow(c * 1.18, vec3(1.0 / 2.2)) + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9, 78.2))) * 43758.5) - 0.5) / 255.0;
  o = vec4(c, 1.0);
  gl_FragDepth = t / (t + 1.0);
}`;

const NEAR = 'uniform mat3 view; uniform vec3 eye, sun; uniform vec2 lens; uniform float unit;';
/** Metres about the eye to the picture; the depth is the ground's own, in its units. */
const PUT = 'vec3 q = vec3(from.x, -from.z, from.y) * view; gl_Position = vec4(q.xy * lens, 0.0, q.z);';
const RAMP = [`
in vec3 at, normal; in vec4 more; ${NEAR} uniform vec3 was, now; uniform float grown; out vec4 v; out vec3 from, n;
void main() { from = now + (at - was) * grown - eye; v = more; n = normal; ${PUT} }`, `
${GROUND}
in vec4 v; in vec3 from, n; uniform float unit, light, veil, pixel; uniform vec3 sun; uniform vec3 air; out vec4 o;
float line(float x, float every, float wide) { float d = abs(fract(x / every + 0.5) - 0.5) * every, aa = fwidth(x); return smoothstep(wide * 0.5 + aa, wide * 0.5 - aa * 0.2, d) * clamp(wide * 1.6 / aa, 0.0, 1.0); }
void main() {
  float t = length(from), hand = v.w; vec3 c;
  if (hand == 0.0) c = vec3(0.035, 0.022, 0.03);
  else {
    float lit = 0.62 + 0.38 * max(dot(n, vec3(sun.x, sun.z, -sun.y)), 0.0);
    c = vec3(0.93, 0.87, 0.74) * lit;
    // The ground under it shows through the ivory, as through a lit screen, and streams by.
    float foot = t * pixel / unit; vec4 g = ground(vec2(from.x, -from.z) / unit, foot * 1.2);
    float vein = smoothstep(foot * 1.5 + 0.012, foot * 0.3, abs(g.x)), far = smoothstep(1100.0, 250.0, t);
    c = mix(c, c * vec3(0.86, 0.70, 0.52), rings(max(g.x, foot), length(g.yz), foot * 1.6) * 0.75 * far);
    c = mix(c, vec3(0.80, 0.50, 0.17) * lit, vein * 0.55 * far);
    c = mix(c, vec3(0.42, 0.07, 0.05), line(v.x, 5.0, 0.26) * 0.75);
    c = mix(c, vec3(0.62, 0.05, 0.03), line(v.x, 50.0, 1.3));
    c = mix(c, vec3(0.55, 0.42, 0.28), line(v.y - 1.0, 2.6, 0.08) * 0.5);
    float aa = fwidth(v.y), edge = max(smoothstep(0.5 + aa, 0.5, v.y), smoothstep(0.7 + aa, 0.7, v.z));
    c = mix(c, vec3(1.0, 0.56, 0.12) * (0.9 + 0.5 * light), edge);
  }
  c = mix(c, air, 1.0 - exp(-pow(t / 1500.0, 1.5)));
  c = pow(c * (1.0 - 0.85 * veil), vec3(1.0 / 2.2));
  o = vec4(c, 1.0); t /= unit; gl_FragDepth = t / (t + 1.0);
}`];
/** Lights: a place in metres, a corner, how large, and how bright. */
const STAR = [`
in vec3 at; in vec4 more; ${NEAR} out vec2 v; out float a;
void main() { vec3 from = at - eye; ${PUT} gl_Position.xy += more.xy * more.z * lens; v = more.xy; a = more.w; }`, `
in vec2 v; in float a; out vec4 o;
void main() {
  float r = length(v), ring = 0.7 * smoothstep(0.05, 0.0, abs(r - 0.7)) * step(1.0, a), core = exp(-r * r * 26.0), ray = exp(-abs(v.x) * 34.0) * exp(-abs(v.y) * 3.0) + exp(-abs(v.y) * 34.0) * exp(-abs(v.x) * 3.0);
  o = vec4(vec3(1.0, 0.66, 0.24) * (core * 1.4 + ray * 0.7 + ring) * smoothstep(1.0, 0.7, r) * min(a, 1.0), 0.0);
}`];

export class Look {
  static programs = (gl) => [program(gl, COVER, LOOK), program(gl, ...RAMP, ['at', 'normal', 'more']), program(gl, ...STAR, ['at', 'more'])];
  constructor(gl, [look, ramp, star], levels) {
    Object.assign(this, { gl, look, ramp, star, levels });
    this.stars = this.mesh(new Float32Array(7 * 6 * 32), [3, 4]);
  }
  mesh(data, sizes) {
    const { gl } = this, vao = gl.createVertexArray(), b = gl.createBuffer(), stride = sizes.reduce((x, y) => x + y) * 4; let at = 0;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); at += n * 4; });
    gl.bindVertexArray(null);
    return { vao, b, n: data.length / (stride / 4) };
  }
  drop(m) { this.gl.deleteVertexArray(m.vao); this.gl.deleteBuffer(m.b); }

  /** `v`: by the names above, `eye` in the ground's units and `stood` in metres. `ramps`: { mesh, was, now, grown }. `stars`: seven numbers a corner. */
  draw(v, ramps, stars) {
    const { gl, levels: l } = this, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, { p, at } = this.look;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.useProgram(p);
    const map = (u) => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, l.pictures); gl.uniform1i(u.pictures, 1); bind(gl, u, { table: l.table }); gl.uniform2fv(u.offset, l.offset); gl.uniform1fv(u.scale, l.scale); gl.uniform2iv(u.least, l.least); gl.uniform1iv(u.layer, l.layer); };
    map(at);
    gl.uniform2f(at.size, w, h); gl.uniformMatrix3fv(at.view, false, v.view);
    for (const k of ['eye', 'sun']) gl.uniform3fv(at[k], v[k]);
    for (const k of ['zoom', 'deep', 'light', 'time', 'veil']) gl.uniform1f(at[k], v[k]);
    cover(gl);
    gl.depthFunc(gl.LESS);
    const near = ({ p: q, at: a }) => { gl.useProgram(q); gl.uniformMatrix3fv(a.view, false, v.view); gl.uniform3fv(a.eye, v.stood); gl.uniform2f(a.lens, h / w / v.zoom, 1 / v.zoom); gl.uniform1f(a.unit, v.unit); return a; };
    const a = near(this.ramp);
    map(a); gl.uniform1f(a.pixel, 2 * v.zoom / h);
    gl.uniform3fv(a.sun, v.sun); gl.uniform1f(a.light, v.light); gl.uniform1f(a.veil, v.veil); gl.uniform3fv(a.air, v.air);
    for (const r of ramps) { gl.uniform3fv(a.was, r.was); gl.uniform3fv(a.now, r.now); gl.uniform1f(a.grown, r.grown); gl.bindVertexArray(r.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, r.mesh.n); }
    if (stars.length) {
      near(this.star); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      // They are what one steers by, so nothing hides them.
      gl.disable(gl.DEPTH_TEST);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.stars.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(stars));
      gl.bindVertexArray(this.stars.vao); gl.drawArrays(gl.TRIANGLES, 0, stars.length / 7);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }
}
