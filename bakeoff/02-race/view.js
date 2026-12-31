// How it is drawn: flat paper with a grain, engraved, in air that thickens
// with the distance. Everything is triangles; nothing is lit but by choice.

import { COVER, cover, program, settled } from '../shared/gl.js';
import { NAMES } from './art.js';
import { SHAPES } from './shapes.js';

const INKS = NAMES.map((n) => `uniform vec3 ${n};`).join(' ');
const AIR = `
${INKS} uniform vec3 sun; uniform float fever;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
vec3 paper(vec3 c, vec2 px) { return c * (0.97 + 0.045 * noise(px * vec2(0.9, 0.35)) + 0.045 * (hash(px) - 0.5)); }
/** The haze in a direction: warmer toward the sun. */
vec3 haze(vec3 d) { float s = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(sun.x, 0.0, sun.z))), 0.0); return mix(mix(far, top, 0.30), glow, 0.25 + 0.55 * s * s * s); }
`;
const SEE = 'uniform mat4 see; uniform vec3 eye;';

const SKY = `
uniform mat3 view; uniform vec2 lens, size; uniform float night, time; out vec4 o;
${AIR}
void main() {
  vec2 uv = gl_FragCoord.xy / size * 2.0 - 1.0;
  vec3 d = normalize(view * vec3(uv * lens, 1.0)), side = normalize(cross(vec3(0.0, 1.0, 0.0), sun)), up = cross(sun, side);
  float r = acos(clamp(dot(d, sun), -1.0, 1.0)), a = atan(dot(d, up), dot(d, side));
  // Rings cut round the sun, each a sheet nearer; the edge of each is a little coast.
  float edge = 0.0; for (int k = 0; k < 4; k++) { float f = pow(2.2, float(k)); edge += sin(a * floor(5.0 * f) + time * 0.04 * (k % 2 == 0 ? 1.0 : -1.0) + f) * 0.012 / f; }
  float rays = fever * 0.045 * smoothstep(-0.2, 0.2, sin(a * 14.0 + time * 0.5)) * smoothstep(0.1, 0.4, r);
  float x = (r + edge * (0.5 + r) - rays - 0.075) / 0.17, ring = clamp(floor(x), -1.0, 8.0), in_ = x - ring, off = clamp((ring + 1.0) / 9.0, 0.0, 1.0);
  vec3 c = mix(glow, top, pow(off, 0.75));
  c *= 1.0 - 0.13 * exp(-in_ * 7.0) * step(-0.5, ring) * step(ring, 7.5);
  float lines = smoothstep(0.7, 0.95, abs(fract(d.y * 70.0 + 0.9 * noise(vec2(a * 3.0, d.y * 24.0))) - 0.5) * 2.0) * smoothstep(0.5, 0.75, noise(vec2(atan(d.x, d.z) * 3.0, d.y * 26.0)));
  c = mix(c, mix(top, glow, 0.35) * 0.93, lines * 0.30);
  if (ring < 0.0) { c = disc; float bite = length(vec2(dot(d, side), dot(d, up)) - vec2(0.030, 0.018)) - 0.062; c = mix(c, mix(glow, top, 0.15), night * smoothstep(0.002, -0.002, bite)); }
  vec2 g = vec2(atan(d.x, d.z) * 9.0, d.y * 11.0), cell = floor(g), s = fract(g) - 0.5 - 0.35 * (vec2(hash(cell), hash(cell + 9.0)) * 2.0 - 1.0); float big = hash(cell + 3.0), star = abs(s.x) * abs(s.y) * 60.0 + dot(s, s) * 60.0;
  c = mix(c, disc, night * step(0.45, big) * smoothstep(0.55 * big, 0.2 * big, star) * step(0.0, ring) * smoothstep(0.0, 0.2, d.y));
  c = mix(haze(d), c, smoothstep(-0.02, 0.16, d.y));
  o = vec4(paper(c, gl_FragCoord.xy), 1.0);
}`;

/** One for sheets and rings (`kind` 0, 1), standing shapes (2) and what is cut from them (3), and flat light (4). */
const CARD = `
in vec4 v; in vec3 from; uniform float kind; out vec4 o;
${AIR}
void main() {
  float dist = length(from), air = 1.0 - exp(-pow(dist / 620.0, 1.25)); vec3 thick = haze(from), c; float side = v.z;
  vec3 base = mix(near, far, smoothstep(40.0, 520.0, dist) * 0.75), dark = mix(base, ink, 0.55);
  if (kind < 0.5) {
    // Lines that follow the cut edge, wider apart the deeper, thin where the light falls.
    float d = max(v.y, 0.0) / 5.0, k = pow(d, 0.62) * 2.3 + 0.5 * noise(vec2(v.x * 0.02, d * 0.25)), aa = fwidth(k) * 1.2, light = 0.5 + 0.5 * side;
    float wide = mix(0.62, 0.14, light) * smoothstep(0.0, 1.6, d) * (0.75 + 0.6 * noise(vec2(v.x * 0.09, floor(k) * 7.0)));
    c = mix(base, dark, smoothstep(aa, -aa, abs(fract(k) - 0.5) * 2.0 - wide) * (1.0 - smoothstep(0.3, 0.8, aa)));
    c = mix(c, mix(base, rim, 0.75), smoothstep(1.7 + fwidth(v.y), 1.5, v.y));
    air = max(air, smoothstep(40.0, 260.0, v.y));
  } else if (kind < 1.5) { c = mix(disc, vec3(1.0, 0.74, 0.28), 0.45) * mix(1.0, 0.8, smoothstep(0.75, 0.8, v.y)); air *= 0.4; }
  else if (kind < 2.5) { c = mix(base, dark, 0.35 + 0.3 * smoothstep(0.0, -0.9, side)); c = mix(c, mix(base, rim, 0.6), smoothstep(0.55, 1.0, side) * 0.55); }
  else { c = mix(glow, vec3(1.0, 0.78, 0.30), 0.45); air *= 0.75; }
  o = vec4(paper(mix(c, thick, air), gl_FragCoord.xy), 1.0);
}`;
const SHEET = `in vec3 at; in vec4 more; ${SEE} out vec4 v; out vec3 from; void main() { from = at - eye; v = more; gl_Position = see * vec4(from, 1.0); }`;
const STAND = `
in vec2 at; in vec3 more; in vec4 place; in float big; ${SEE} out vec4 v; out vec3 from;
void main() { float c = cos(place.w), s = sin(place.w); vec2 q = at * vec2(big, abs(big)); from = place.xyz + vec3(q.x * c, q.y, q.x * s) - eye; v = vec4(more, 0.0); gl_Position = see * vec4(from, 1.0); }`;

const RAMP = [`
in vec3 at, normal; in vec4 more; ${SEE} out vec4 v; out vec3 from, n;
void main() { from = at - eye; v = more; n = normal; gl_Position = see * vec4(from, 1.0); }`, `
in vec4 v; in vec3 from, n; out vec4 o;
${AIR}
float line(float x, float every, float wide) { float d = abs(fract(x / every + 0.5) - 0.5) * every, aa = fwidth(x); return smoothstep(wide * 0.5 + aa, wide * 0.5 - aa * 0.2, d) * clamp(wide * 1.6 / aa, 0.0, 1.0); }
void main() {
  float dist = length(from), air = (1.0 - exp(-pow(dist / 900.0, 1.4))) * 0.88, hand = v.w; vec3 c;
  if (hand == 0.0) c = mix(ink, near, 0.35);
  else if (hand == 2.0) { c = mix(rim, disc, 0.5); c = mix(c, near, max(line(v.x, 1.5, 0.05), line(v.y, 1.5, 0.05)) * 0.5); }
  else {
    float light = smoothstep(-0.15, 0.55, dot(n, sun)); vec3 mark = mix(rim, lit, 0.12);
    c = mix(mix(shade, lit, 0.25), lit, light);
    // Across it a line every five metres and a broad one every fifty, so that speed is seen.
    c = mix(c, mark, line(v.x, 5.0, 0.30) * smoothstep(0.0, 0.8, v.z) * 0.62);
    c = mix(c, mark, line(v.x, 50.0, 1.5) * 0.85);
    c = mix(c, shade * 0.75, line(v.y - 1.0, 2.6, 0.10) * 0.45);
    float aa = fwidth(v.y); c = mix(c, disc, max(smoothstep(0.42 + aa, 0.42, v.y), smoothstep(0.55 + aa, 0.55, v.z)));
  }
  o = vec4(paper(mix(c, haze(from), air), gl_FragCoord.xy), 1.0);
}`];

const LIGHT = [`in vec4 at; ${SEE} out float a; void main() { a = at.w; gl_Position = see * vec4(at.xyz - eye, 1.0); }`, 'in float a; uniform vec3 colour; out vec4 o; void main() { o = vec4(colour, a); }'];
/** Scraps of paper on the wind: a box of them goes with the eye, and none is ever put anywhere. */
const SCRAP = [`
${SEE} uniform float time; out float tone;
float h(float n) { return fract(sin(n * 91.17) * 43758.5453); }
void main() {
  float i = float(gl_InstanceID); vec3 box = vec3(70.0, 44.0, 70.0), p = vec3(h(i), h(i + 0.3), h(i + 0.7)) * box + vec3(1.5, -0.8, 0.6) * time * (0.6 + h(i + 0.5));
  p = mod(p - eye, box) - box * 0.5;
  float a = time * (1.0 + 3.0 * h(i + 0.1)) + i, b = a * 0.7 + i; vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) - 0.5;
  vec3 x = vec3(cos(a), sin(a) * 0.5, sin(a)), y = vec3(-sin(a) * sin(b), cos(b), cos(a) * sin(b)); float near_ = length(p);
  tone = h(i + 0.9); p += (x * q.x + y * q.y) * (0.10 + 0.16 * h(i + 0.2)) * smoothstep(3.0, 8.0, near_) * smoothstep(35.0, 22.0, near_);
  gl_Position = see * vec4(p, 1.0);
}`, `in float tone; uniform vec3 rim, lit, disc; out vec4 o; void main() { o = vec4(tone < 0.3 ? lit : tone < 0.7 ? rim : disc, 1.0); }`];

export class View {
  static async make(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This needs WebGL2.');
    const all = [program(gl, COVER, SKY), program(gl, SHEET, CARD, ['at', 'more']), program(gl, STAND, CARD, ['at', 'more', 'place', 'big']), program(gl, ...RAMP, ['at', 'normal', 'more']), program(gl, ...LIGHT, ['at']), program(gl, ...SCRAP)];
    await settled(gl, all);
    return new View(gl, all);
  }
  constructor(gl, [sky, sheet, stand, ramp, light, scrap]) {
    Object.assign(this, { gl, sky, sheet, stand, ramp, light, scrap, empty: gl.createVertexArray() });
    this.loose = new Float32Array(4 * 6000);
    this.glow = this.mesh(this.loose, [4], gl.DYNAMIC_DRAW);
  }
  mesh(data, sizes, use = this.gl.STATIC_DRAW) {
    const { gl } = this, vao = gl.createVertexArray(), b = gl.createBuffer(), stride = sizes.reduce((a, c) => a + c) * 4; let at = 0;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use);
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); at += n * 4; });
    gl.bindVertexArray(null);
    return { vao, b, n: data.length / (stride / 4) };
  }
  /** Takes the place in: `sheets`, `gates` and `ramps` as triangles, `stands` as a list. */
  build({ sheets, stands }, gates, ramps) {
    const { gl } = this;
    this.sheets = this.mesh(sheets, [3, 4]); this.gates = this.mesh(new Float32Array(gates), [3, 4]); this.ramps = this.mesh(new Float32Array(ramps), [3, 3, 4]);
    // Those of one shape together, in the order of the way, so that a part of them can be drawn.
    this.crowd = SHAPES.flatMap((kind, k) => kind.map((shape, i) => {
      const mine = stands.filter((s, j) => s.shape === k && j % 4 === i);
      if (!mine.length) return null;
      const where = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, where); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mine.flatMap((s) => [...s.at, s.size])), gl.STATIC_DRAW);
      const parts = [shape.body, shape.cut].map((data) => {
        if (!data.length) return null;
        const m = this.mesh(data, [2, 3]);
        gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, where);
        for (const [n, size, at] of [[2, 4, 0], [3, 1, 16]]) { gl.enableVertexAttribArray(n); gl.vertexAttribPointer(n, size, gl.FLOAT, false, 20, at); gl.vertexAttribDivisor(n, 1); }
        gl.bindVertexArray(null);
        return m;
      });
      return { parts, where, mine };
    })).filter(Boolean);
  }
  use({ p, at }, v) {
    const { gl } = this;
    gl.useProgram(p);
    for (const k in at) { const x = v[k]; if (x === undefined) continue; if (typeof x === 'number') gl.uniform1f(at[k], x); else if (x.length === 16) gl.uniformMatrix4fv(at[k], false, x); else if (x.length === 9) gl.uniformMatrix3fv(at[k], false, x); else gl[`uniform${x.length}fv`](at[k], x); }
    return at;
  }
  /** `v`: the inks and everything the programs name. `lights`: { colour, from, n } strips in `loose`. */
  draw(v, lights, used) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    this.use(this.sky, v); cover(gl);
    gl.enable(gl.DEPTH_TEST);
    const all = (m) => { gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); };
    this.use(this.ramp, v); all(this.ramps);
    this.use(this.sheet, { ...v, kind: 1 }); all(this.gates); gl.uniform1f(this.sheet.at.kind, 0); all(this.sheets);
    const { kind } = this.use(this.stand, v);
    for (const { parts, where, mine } of this.crowd) {
      const first = mine.findIndex((s) => s.stage >= v.stage - 1), end = mine.findIndex((s) => s.stage > v.stage + 1), n = (end < 0 ? mine.length : end) - first;
      if (first < 0 || n <= 0) continue;
      parts.forEach((m, i) => {
        if (!m) return;
        // What is cut out lies in the plane of the paper, and must win over it.
        if (i) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -8); } else gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.uniform1f(kind, 2 + i); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, where);
        gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 20, first * 20); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 20, first * 20 + 16);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, n);
      });
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    this.use(this.scrap, v); gl.bindVertexArray(this.empty); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 220);
    if (used) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.glow.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.loose, 0, used * 4);
      const at = this.use(this.light, v); gl.bindVertexArray(this.glow.vao);
      for (const l of lights) { gl.uniform3fv(at.colour, l.colour); gl.drawArrays(l.strip ? gl.TRIANGLE_STRIP : gl.TRIANGLES, l.from, l.n); }
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  }
}
