// The picture: flat colour and clean edges, straight onto the canvas. No light
// is computed; a face has the colour of its side, and that is what one reads.

import { COVER, cover, program, settled } from '../shared/gl.js';

const PIXELS = 2e6;
const COMMON = `uniform vec3 eye, cSky, cForm, cLeft, cRight, cEdge, cLight, cStone; uniform vec2 size; uniform float light, time, night, invert, seen;
float edge(float d) { float w = fwidth(d); return smoothstep(-w, w, d); }
/** The light that is left: as it dies, the dark comes in from the corners. */
vec3 dusk(vec3 c) {
  vec2 u = (gl_FragCoord.xy - 0.5 * size) / size.y; float low = 1.0 - smoothstep(0.0, 0.42, light);
  c = mix(c, c * 0.06, low * smoothstep(0.75 - 0.55 * low, 1.05 - 0.4 * low, length(u) + 0.03 * low * sin(time * 9.0)));
  return mix(c, 1.0 - c, invert);
}`;
const SKY_F = `${COMMON} uniform vec3 fx, fy, fz, toward; uniform float figure; out vec4 o;
const float TAU = 6.2831853;
void main() {
  vec2 u = (gl_FragCoord.xy - 0.5 * size) / size.y * 2.0; vec3 d = normalize(fz + fx * u.x + fy * u.y), side = normalize(cross(toward, vec3(0.0, 1.0, 0.0)));
  float ahead = dot(d, toward); vec2 p = vec2(dot(d, side), d.y) / max(abs(ahead), 0.02) - vec2(0.0, 0.10); float r = length(p), f = 0.0; int k = int(figure + 0.5);
  if (k == 0) { f = edge(0.55 - r) * (p.y < 0.12 ? edge(fract(p.y * 9.0) - 0.30 + p.y * 0.9) : 1.0); }
  else if (k == 1) { f = edge(abs(fract(r * 3.4 - time * 0.04) - 0.5) - 0.25) * edge(1.9 - r); }
  else if (k == 2) { vec2 q = vec2(p.x, p.y + 0.35) / 1.1; f = edge(q.y) * edge(1.0 - q.y - abs(q.x) * 1.732) ; for (int i = 0; i < 6; i++) { q *= 2.0; if (q.y > 1.0) q.y -= 1.0; else q.x = abs(q.x) - 0.57735; float hole = edge(1.0 - q.y - abs(q.x) * 1.732); f *= hole; } }
  else if (k == 3) { f = edge(sin(atan(p.y, p.x) * 14.0 + time * 0.12)) * edge(r - 0.16); f = max(f, edge(0.13 - r)); }
  else if (k == 4) { vec2 q = p / 0.62; float a = atan(q.x, q.y), w = TAU / 6.0; a = mod(a + w * 0.5, w) - w * 0.5; q = length(q) * vec2(sin(abs(a)), cos(a)); float g = 0.0; for (int i = 0; i < 5; i++) { g = max(g, edge(0.055 - abs(q.x)) * edge(q.y) * edge(0.9 - q.y)); q.y -= 0.42; q = vec2(abs(q.x), q.y); float c = 0.5, e = 0.866; q = vec2(abs(q.x * c - q.y * e), q.x * e + q.y * c); q *= 1.9; } f = g; }
  else if (k == 5) { vec2 q = abs(p) * 1.05; f = edge(1.0 - max(q.x, q.y)); vec2 s = p * 1.05 * 0.5 + 0.5; for (int i = 0; i < 4; i++) { s = fract(s * 3.0) ; vec2 m = abs(s - 0.5); f *= 1.0 - edge(0.1667 - max(m.x, m.y)); } }
  else if (k == 6) { f = edge(0.6 - r) * edge(length(p - vec2(0.22, 0.14)) - 0.52); vec2 g = fract(p * 7.0) - 0.5; f = max(f, edge(0.07 - length(g)) * edge(r - 0.7)); }
  else if (k == 7) { f = edge(sin(log(max(r, 0.01)) * 5.0 - atan(p.y, p.x) * 3.0 + time * 0.15)); }
  else { vec2 q = p; f = edge(0.95 - r); for (int i = 0; i < 5; i++) { q = vec2(abs(q.x), q.y) - vec2(0.475, 0.0); q *= 2.0; float l = length(q); f = abs(f - edge(0.95 - l)); } }
  f *= edge(abs(ahead) - 0.09); if (ahead < 0.0) f *= 0.5;
  vec3 c = mix(cSky, cForm, f);
  // Below, three broad bands, darker and darker: down is always known.
  for (int i = 0; i < 3; i++) c = mix(c, cStone, 0.34 * edge(-0.16 - float(i) * 0.24 - d.y));
  c = mix(c, vec3(0.02, 0.02, 0.04) + cForm * 0.10 * f, night);
  o = vec4(dusk(c), 1.0);
}`;
const FACE_V = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec2 b;
uniform mat4 view; uniform float front; out vec3 at, normal; out vec4 skin; flat out float seg;
void main() {
  // Behind the front a ramp is broken: every piece of it falls its own way.
  float gone = max(0.0, front - b.x), k = b.x > 1e5 ? 0.0 : gone; vec3 q = p;
  q.y -= k * k * (14.0 + 30.0 * b.y); q += (vec3(fract(b.y * 7.3), fract(b.y * 13.7), fract(b.y * 29.1)) - 0.5) * k * 60.0;
  at = q; normal = n; skin = a; seg = b.x; gl_Position = view * vec4(q, 1.0);
}`;
const FACE_F = `${COMMON} uniform float figure;
/** The stage's own pattern on a face w wide, u across it and v along: a few shapes as large as a house, 0 or 1. */
float pattern(float u, float v, float w) {
  int k = int(figure + 0.5); vec2 q = vec2(u - w * 0.5, v);
  if (k == 0) { vec2 c = vec2(q.x + (mod(floor(v / 640.0), 2.0) - 0.5) * w * 0.5, mod(v, 640.0) - 320.0); float r = length(c); return edge(250.0 - r) * edge(sin(c.y * 0.034 - 0.6) + 0.55 - c.y * 0.0016); }
  if (k == 1) { float r = length(vec2(u, mod(v, 900.0) - 450.0)); return edge(abs(fract(r / 170.0) - 0.5) - 0.27); }
  if (k == 2) { float y = fract(v / 520.0), f = edge(1.0 - y - abs(q.x) / 330.0); vec2 h = vec2(abs(q.x) / 330.0, y); return f * (1.0 - edge(h.y - h.x) * edge(0.5 - h.y)); }
  if (k == 3) { return edge(sin(atan(q.x + w * 0.5, mod(v, 1000.0) - 500.0) * 13.0)); }
  if (k == 4) { vec2 c = vec2(q.x, mod(v, 560.0) - 280.0); float a = atan(c.y, c.x), r = length(c); return edge(90.0 + 170.0 * pow(abs(cos(a * 3.0)), 5.0) - r); }
  if (k == 5) { vec2 s = vec2(u, v) * 1.5 / w, a = abs(fract(s) - 0.5), b = abs(fract(s * 3.0) - 0.5); return max(edge(0.1667 - max(a.x, a.y)), edge(0.1667 - max(b.x, b.y))); }
  if (k == 6) { float row = floor(v / 400.0); vec2 c = vec2(q.x - (mod(row, 2.0) - 0.5) * w * 0.42, mod(v, 400.0) - 200.0); return edge(165.0 - length(c)) * edge(length(c - vec2(60.0, 45.0)) - 130.0); }
  if (k == 7) { return edge(sin(v * 0.013 + 1.6 * sin(u * 0.0075))); }
  vec2 c = vec2(q.x, mod(v, 640.0) - 320.0); return abs(edge(280.0 - length(c)) - edge(150.0 - length(c - vec2(0.0, 110.0))));
}
in vec3 at, normal; in vec4 skin; flat in float seg; out vec4 o;
void main() {
  int kind = int(skin.w + 0.5); float far = distance(eye, at); vec3 n = normalize(normal), c;
  float mist = 1.0 - exp(-max(0.0, far - 1500.0) / (seen * (1.0 + 2.0 * night)));
  if (kind == 3 && skin.z == 0.0) {
    float d = min(min(skin.x, 1.0 - skin.x), min(skin.y, 1.0 - skin.y));
    c = mix(cStone, cForm, 0.5 + 0.5 * dot(n, vec3(0.36, 0.48, 0.8))); c = mix(c, mix(cForm, cEdge, 0.35), edge(0.018 - d) * 0.8);
    mist = 1.0 - exp(-far / (seen * 1.3));
  } else if (kind == 4) { c = (skin.z > 0.5 ? mix(cLeft, cLight, night) : mix(cLight, vec3(1.0), 0.35)) * (0.94 + 0.06 * sin(time * 6.0)); mist *= 0.2; }
  else {
    float u = skin.x * skin.z, w = skin.z, v = skin.y;
    c = kind == 0 ? cLeft : kind == 1 ? cRight : kind == 2 ? mix(cLeft, cRight, 0.5) : kind == 5 ? cRight : cEdge;
    c = kind < 2 ? mix(c, kind == 0 ? cRight : cLeft, 0.05 + 0.13 * dot(n, vec3(0.5, 0.0, 0.8))) : c;
    // Quieter than an edge, and gone where it would only shimmer.
    if (kind < 2) c = mix(c, mix(kind == 0 ? cRight : cLeft, cLight, 0.20), 0.72 * pattern(u, v, w) * (1.0 - smoothstep(60.0, 260.0, fwidth(v))));
    float line = kind == 3 ? 0.0 : edge(max(15.0, fwidth(u) * 1.1) - min(u, w - u));
    line = max(line, kind < 3 ? edge(max(6.0, fwidth(v) * 0.6) - abs(mod(v, 400.0) - 200.0)) * 0.85 * clamp(70.0 / fwidth(v), 0.0, 1.0) : 0.0);
    c = mix(c, kind == 5 ? cLight : cEdge, line);
    if (kind == 3) c = mix(cEdge, cLight, edge(0.5 - fract(v / 420.0)));
    if (kind == 5) c = mix(c, cLight, edge(0.5 - fract(v / 300.0 + skin.x * 2.0)) * edge(0.30 - skin.x));
    if (!gl_FrontFacing && kind < 3) c *= 0.82;
    c = mix(c, (kind == 5 ? cLight : mix(cLight, vec3(1.0), 0.45)) * line + vec3(0.03, 0.03, 0.05), night);
  }
  if (kind == 3 && skin.z == 0.0) c = mix(c, vec3(0.05), night);
  c = mix(c, mix(cSky, vec3(0.02, 0.02, 0.04), night), mist);
  o = vec4(dusk(c), 1.0);
}`;
// Motes, dust and the doors' signs, all of them flat things turned to the eye.
const MOTE_V = `layout(location=0) in vec4 p; uniform mat4 view; uniform vec3 fx, fy; uniform float time; out vec2 u;
void main() { vec2 c = vec2((gl_VertexID & 1) * 2 - 1, (gl_VertexID >> 1) * 2 - 1), q = c; float a = time * 2.0 + p.x; u = c; gl_Position = view * vec4(p.xyz + (fx * q.x * abs(cos(a)) * 0.8 + fy * q.y) * p.w, 1.0); }`;
const MOTE_F = `${COMMON} in vec2 u; out vec4 o; void main() { float d = 1.0 - abs(u.x) - abs(u.y); if (d < 0.0) discard; o = vec4(dusk(mix(cLight, vec3(1.0), edge(d - 0.45))), 1.0); }`;
const DUST_V = `uniform mat4 view; uniform vec3 eye, vel; void main() { int i = gl_VertexID / 2; vec3 h = fract(sin(vec3(i, i + 311, i + 713) * vec3(12.9898, 78.233, 37.719)) * 43758.5453) * 3000.0; vec3 q = mod(h - eye, 3000.0) - 1500.0; gl_Position = view * vec4(eye + q - vel * 0.022 * float(gl_VertexID & 1), 1.0); }`;
const DUST_F = `${COMMON} out vec4 o; void main() { o = vec4(dusk(mix(cEdge, cLight, 0.3)), 0.55); }`;
const SIGN_V = `uniform mat4 view; uniform vec3 at, right; uniform vec2 half_; out vec2 u; void main() { vec2 c = vec2((gl_VertexID & 1) * 2 - 1, (gl_VertexID >> 1) * 2 - 1); u = c * 0.5 + 0.5; gl_Position = view * vec4(at + right * c.x * half_.x + vec3(0.0, c.y * half_.y, 0.0), 1.0); }`;
const SIGN_F = `${COMMON} uniform sampler2D sign; in vec2 u; out vec4 o; void main() { float t = texture(sign, vec2(u.x, 1.0 - u.y)).a; o = vec4(dusk(mix(cLight, cSky, t)), mix(0.95, 1.0, t)); }`;

const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const NEAR = 6, FAR = 60000;

export class View {
  constructor(canvas) {
    const gl = (this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('This needs WebGL2.');
    this.canvas = canvas;
    this.make = { sky: program(gl, COVER, SKY_F), face: program(gl, FACE_V, FACE_F), mote: program(gl, MOTE_V, MOTE_F), dust: program(gl, DUST_V, DUST_F), sign: program(gl, SIGN_V, SIGN_F) };
    this.b = gl.createBuffer(); this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
    [[3, 0], [3, 12], [4, 24], [2, 40]].forEach(([size, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 48, at); });
    this.m = gl.createBuffer(); this.motes = gl.createVertexArray();
    gl.bindVertexArray(this.motes);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.m);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
    this.signs = [];
    this.scale = 1; this.late = 0;
  }
  ready() { return settled(this.gl, Object.values(this.make)); }

  show(course, look, draw) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
    gl.bufferData(gl.ARRAY_BUFFER, course.vertices, gl.STATIC_DRAW);
    this.n = course.vertices.length / 12;
    this.look = look; this.course = course;
    for (const s of this.signs) gl.deleteTexture(s.t);
    // What is behind a door is written on it, large.
    this.signs = (course.doors ?? []).map((d) => {
      const c = Object.assign(document.createElement('canvas'), { width: 512, height: 680 }), t = gl.createTexture();
      draw(c.getContext('2d'), d.boon);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      return { t, d };
    });
  }

  fit(dt) {
    this.late = dt > 0.0215 ? this.late + 1 : Math.max(0, this.late - 0.34);
    if (this.late > 24 && this.scale > 0.6) { this.scale *= 0.88; this.late = 0; }
    const r = globalThis.devicePixelRatio || 1, W = innerWidth * r, H = innerHeight * r, k = Math.min(1, Math.sqrt(PIXELS / (W * H))) * this.scale, w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
    if (w !== this.canvas.width || h !== this.canvas.height) { this.canvas.width = w; this.canvas.height = h; }
  }

  /** `at`: { eye, x, y, z }; `s`: fov, time, light, vel, front, night, invert, flip, seen. */
  draw(at, s) {
    const { gl, make, look, canvas: { width: w, height: h } } = this, f = 1 / Math.tan(s.fov / 2), { eye: e, y, z } = at, x = at.x, way = s.flip ? -1 : 1;
    const lens = [(f / (w / h)) * way, 0, 0, 0, 0, f, 0, 0, 0, 0, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0], dot = (a) => -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]);
    const view = times(lens, [x[0], y[0], -z[0], 0, x[1], y[1], -z[1], 0, x[2], y[2], -z[2], 0, dot(x), dot(y), -dot(z), 1]);
    const use = (p) => {
      gl.useProgram(p.p);
      const u = p.at, set = (k, v) => { if (u[k]) typeof v === 'number' ? gl.uniform1f(u[k], v) : gl[`uniform${v.length}fv`](u[k], v); };
      for (const [k, v] of [['eye', e], ['cSky', look.sky], ['cForm', look.form], ['cLeft', look.left], ['cRight', look.right], ['cEdge', look.edge], ['cLight', look.light], ['cStone', look.stone], ['size', [w, h]], ['light', s.light], ['time', s.time], ['night', s.night], ['invert', s.invert], ['seen', s.seen], ['front', s.front], ['vel', s.vel], ['toward', this.course.toward], ['figure', look.figure], ['fx', x.map((c) => (c * way) / f)], ['fy', y.map((c) => c / f)], ['fz', z]]) set(k, v);
      if (u.view) gl.uniformMatrix4fv(u.view, false, view);
      return set;
    };
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.frontFace(s.flip ? gl.CW : gl.CCW);
    use(make.sky); cover(gl);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    use(make.face); gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, this.n);
    const lit = this.course.motes.filter((m) => m.there);
    if (lit.length) {
      let set = use(make.mote);
      set('fx', x); set('fy', y);
      gl.bindVertexArray(this.motes); gl.bindBuffer(gl.ARRAY_BUFFER, this.m);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lit.flatMap((m) => [...m.p, m.big ? 90 : 46])), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lit.length);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindVertexArray(null);
    use(make.dust); gl.drawArrays(gl.LINES, 0, 520);
    if (this.signs.length) {
      const set = use(make.sign), v = this.course.line[0].yaw;
      gl.uniform1i(make.sign.at.sign, 0); gl.activeTexture(gl.TEXTURE0);
      for (const { t, d } of this.signs) { gl.bindTexture(gl.TEXTURE_2D, t); set('at', d.p); set('right', [Math.cos(v), 0, Math.sin(v)]); set('half_', [d.w / 2 - 30, d.h / 2 - 30]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    }
    gl.depthMask(true);
  }
}
