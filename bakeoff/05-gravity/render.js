// Toys against black: flat colours, one hard edge between light and dark, and
// what sleeps shown only by its contour lines.
import { program, settled, COVER, cover } from '../shared/gl.js';
import { globe, tube, ridge } from './mesh.js';
import { PALETTES } from './relief.js';
import { random } from './route.js';

const BODY_V = `
in vec3 a_p, a_n; in float a_h;
uniform mat4 view; uniform vec3 c; uniform float R;
out vec3 at, own, n; out float h;
void main() { own = a_p; n = a_n; h = a_h; at = c + a_p * R; gl_Position = view * vec4(at, 1.0); }`;
const COMMON = `
uniform vec3 eye, sun, rider, up, c, ca, cb, cc, pale, touch; uniform float time, wave, flame, first, R; uniform int kind;
float line(float x, float w) { float f = fwidth(x), d = abs(fract(x - 0.5) - 0.5); return (1.0 - smoothstep(w * f, (w + 1.0) * f, d)) * (1.0 - smoothstep(0.25, 0.6, f)); }
float over(float x) { float f = fwidth(x) + 1e-5; return smoothstep(-f, f, x); }
vec3 ember(float x) { return mix(vec3(1.0, 0.25, 0.05), vec3(1.0, 0.85, 0.4), x); }`;
const BODY_F = `${COMMON}
in vec3 at, own, n; in float h; out vec4 o;
void main() {
  vec3 N = normalize(n), V = normalize(eye - at), L = normalize(sun - at);
  if (kind > 0 && dot(N, V) < 0.0) N = -N;
  float lit = over(dot(N, L) + 0.05), edge = 1.0 - max(dot(N, V), 0.0);
  vec3 col, lines;
  if (kind == 0) {
    col = mix(ca, cb, over(-0.3 - h)); col = mix(col, pale, over(h - 0.92));
    float rung = line(h * 2.2, 1.0); lines = vec3(rung);
    col *= 1.0 - 0.16 * over(fract(h * 1.1) - 0.5) * (1.0 - over(h - 0.92));
    if (R > 200.0) {
      // On a giant one is so near that its lines need lines of their own between them.
      float q = h + 0.20 * sin(own.x * 61.0 + 3.0 * sin(own.y * 37.0)) + 0.14 * sin(own.z * 83.0 + 2.0 * sin(own.x * 51.0)), thin = line(q * 7.0, 0.7), step_ = over(fract(q * 3.5) - 0.5);
      lines = max(lines, vec3(thin * 0.45)); col *= 1.0 - 0.10 * step_; col = mix(col, cb * 0.5, thin * 0.35);
    }
  } else { float s = over(sin(h * 3.14159)); col = mix(ca, pale, s); lines = vec3(line(h, 1.0)); }
  vec3 shade = col * mix(vec3(0.20, 0.13, 0.42), vec3(0.34, 0.2, 0.5), max(0.0, dot(N, V)));
  vec3 awake = mix(shade, col, lit);
  // Gloss, as on a lacquered toy.
  float gl = over(dot(reflect(-L, N), V) - (kind == 0 ? 0.965 : 0.9));
  awake = mix(awake, vec3(1.0), gl * lit * 0.55);
  awake += pale * pow(edge, 4.0) * (0.12 + 0.4 * lit);
  vec3 asleep = ca * 0.035 + vec3(0.012, 0.012, 0.03) + ca * (0.05 * lit + 0.55 * lines + 0.5 * pow(edge, 3.0));
  float a = kind == 0 ? acos(clamp(dot(normalize(own), touch), -1.0, 1.0)) : 0.0;
  float wake = kind == 0 ? over(wave - a) : step(0.5, wave);
  vec3 r = mix(asleep, awake, wake);
  if (kind == 0) r = mix(r, vec3(1.0, 0.95, 0.75), (1.0 - smoothstep(0.0, 0.14, abs(wave - a))) * step(wave, 3.3) * step(0.001, wave));
  // The rider's own light, and the shadow straight below.
  vec3 d = at - rider; float far = length(d);
  r += (col * 0.7 + 0.1) * ember(0.6) * flame * 9.0 / (9.0 + far * far * 0.06) * max(0.15, dot(N, -d / max(far, 0.01)));
  if (first > 0.5) { float side = length(d - up * dot(d, up)), high = max(0.0, -dot(d, up)); r *= 1.0 - 0.75 * step(0.0, -dot(d, up)) * (1.0 - smoothstep(2.0 + high * 0.02, 2.5 + high * 0.05, side)); }
  o = vec4(r, 1.0);
}`;
const SUN_F = `${COMMON}
in vec3 at, own, n; in float h; out vec4 o;
float grain(vec3 p) { float s = 0.0, k = 1.0; for (int i = 0; i < (R > 200.0 ? 7 : 4); i++) { p = p.yzx * 2.0 + sin(p.zxy * 1.7 + time * 0.25) * 0.6; s += k * abs(sin(p.x) * cos(p.y)); k *= 0.55; } return s; }
void main() {
  vec3 N = normalize(n), V = normalize(eye - at); float g = grain(own * 2.1), a = acos(clamp(dot(N, touch), -1.0, 1.0)), wake = over(wave - a), face = max(dot(N, V), 0.0);
  vec3 hot = mix(vec3(1.0, 0.36, 0.04), vec3(1.0, 0.68, 0.08), over(g - 0.62)); hot = mix(hot, vec3(1.0, 0.93, 0.62), over(g - 1.02)); hot = mix(vec3(1.0, 0.93, 0.7), hot, over(face - 0.24));
  float crack = 1.0 - smoothstep(0.0, 0.05, abs(g - 0.72));
  vec3 cold = vec3(0.045, 0.04, 0.08) + vec3(0.09, 0.08, 0.16) * over(g - 0.9) + ca * crack * (0.35 + 0.25 * sin(time * 2.0)) + pale * pow(1.0 - face, 3.0) * 0.35;
  vec3 r = mix(cold, hot, wake) + vec3(1.0, 0.8, 0.4) * (1.0 - smoothstep(0.0, 0.2, abs(wave - a))) * step(wave, 3.3) * step(0.001, wave);
  if (first > 0.5) { vec3 d = at - rider; r *= 1.0 - 0.5 * step(0.0, -dot(d, up)) * (1.0 - smoothstep(2.0, 2.6, length(d - up * dot(d, up)))); }
  o = vec4(r, 1.0);
}`;
// A flat thing that always faces the eye: a sun's rays, or the ring round the next one.
const CARD_V = `
uniform mat4 view; uniform vec3 c, right, high; uniform float R; out vec2 q;
void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; gl_Position = view * vec4(c + (right * q.x + high * q.y) * R, 1.0); }`;
const CARD_F = `
in vec2 q; out vec4 o; uniform float time, on; uniform int kind; uniform vec3 ca;
float saw(float x) { return abs(fract(x) - 0.5) * 2.0; }
void main() {
  float r = length(q), a = atan(q.y, q.x) / 6.28318;
  if (kind == 0) {
    // Rays with rays on them, three deep.
    float t = time * 0.012, e = 0.56 + 0.20 * saw(a * 9.0 + t) + 0.10 * saw(a * 27.0 - t * 3.0) + 0.05 * saw(a * 81.0 + t * 9.0); e = mix(0.45, e, on);
    float f = fwidth(r) * 1.2; vec3 c = mix(vec3(1.0, 0.30, 0.05), vec3(1.0, 0.62, 0.06), smoothstep(-f, f, e * 0.84 - r));
    float glow = pow(max(0.0, 1.0 - r), 2.5) * 0.5; float in_ = smoothstep(-f, f, e - r);
    o = vec4(mix(vec3(1.0, 0.35, 0.1) * glow, c, in_) * on, in_ * on);
  } else if (kind == 1) {
    float f = fwidth(r), d = abs(r - 0.86 - 0.04 * sin(time * 3.0)), ring = 1.0 - smoothstep(f, f * 2.0, d - 0.025);
    float gap = step(0.3, fract(a * 8.0 + time * 0.1)); o = vec4(mix(ca, vec3(1.0), 0.35) * ring * gap * on, 0.0);
  } else { float g = pow(max(0.0, 1.0 - r), 2.2); o = vec4(ca * g * on, 0.0); }
}`;
const DOT_V = 'in vec4 a_p; in vec4 a_c; uniform mat4 view; uniform float high; out vec4 col; void main() { gl_Position = view * vec4(a_p.xyz, 1.0); gl_PointSize = clamp(a_p.w * high / max(gl_Position.w, 1.0), 1.5, 60.0); col = a_c; }';
const DOT_F = 'in vec4 col; out vec4 o; void main() { vec2 q = abs(gl_PointCoord * 2.0 - 1.0); if (q.x + q.y > 1.0) discard; o = col; }';
const SKY_V = 'in vec4 a_p; in vec4 a_c; uniform mat4 view; uniform vec3 eye; uniform float scale; out vec4 col; void main() { gl_Position = view * vec4(eye + a_p.xyz * 9000.0, 1.0); gl_PointSize = a_p.w * scale; col = a_c; }';
const SKY_F = 'in vec4 col; out vec4 o; void main() { vec2 q = abs(gl_PointCoord * 2.0 - 1.0); float d = sqrt(q.x) + sqrt(q.y); o = col * (1.0 - smoothstep(0.8, 1.1, d)); }';
// Far behind it all a spiral that is the same at every size, its arms made of
// arms: dim, in one hue a system, but enough to see oneself turn.
const DEEP_F = `
uniform vec2 size; uniform vec3 fx, fy, fz, hue; uniform float time; out vec4 o;
float arm(float s) { return acos(clamp(cos(s), -1.0, 1.0)) / 3.14159; }
void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - size) / size.y; vec3 d = normalize(fz + fx * p.x + fy * p.y), n = normalize(vec3(0.62, 0.42, -0.66)), u = normalize(cross(n, vec3(0.0, 1.0, 0.0))), v = cross(n, u);
  float c = clamp(dot(d, n), -0.9995, 0.9995), l = 0.5 * log((1.0 - c) / (1.0 + c)), a = atan(dot(d, v), dot(d, u)), h = 0.0, k = 0.5;
  for (int i = 0; i < 5; i++) { float m = float(i + 1); h += k * arm(a * (m * 2.0 - 1.0) + l * (2.6 + m * 2.2) * (i == 1 ? -1.0 : 1.0) + h * 3.0 + time * 0.006 * m); k *= 0.55; }
  float f = fwidth(h) + 0.002, t = 0.35 * smoothstep(-f, f, h - 0.47) + 0.3 * smoothstep(-f, f, h - 0.63) + 0.35 * smoothstep(-f, f, h - 0.80);
  o = vec4(vec3(0.008, 0.007, 0.018) + hue * (0.026 + 0.19 * t), 1.0);
}`;
// The ridges, always the plainest thing in sight: bands ten metres long, a line
// between them, a bright crest. Asleep they are dark with all their lines alight.
const RIDGE_V = `
in vec3 a_p, a_n; in vec4 a_e; uniform mat4 view; uniform vec3 c; out vec3 at, n; out vec4 e;
void main() { at = c + a_p; n = a_n; e = a_e; gl_Position = view * vec4(at, 1.0); }`;
const RIDGE_F = `
uniform vec3 eye, sun, ca, cb, pale; uniform float wave, from, time, next; in vec3 at, n; in vec4 e; out vec4 o;
float over(float x) { float f = fwidth(x) + 1e-5; return smoothstep(-f, f, x); }
float line(float d, float w) { float f = fwidth(d) + 1e-5; return 1.0 - smoothstep(max(w, f * 0.7), max(w, f * 0.7) + f, d); }
// The worlds' own lines of height, laid along the faces, and the same again, smaller.
float land(vec2 p) { return sin(p.y * 0.17 + 1.3 * sin(p.x * 0.31 + p.y * 0.043)) + 0.42 * sin(p.y * 0.39 - 1.7 * sin(p.x * 0.63 + 1.0) + 2.0); }
float contour(float h, float px) { float f = fwidth(h), d = abs(fract(h - 0.5) - 0.5); return (1.0 - smoothstep(px * f, (px + 1.0) * f, d)) * (1.0 - smoothstep(0.18, 0.45, f)); }
void main() {
  vec3 N = normalize(n), V = normalize(eye - at), L = normalize(sun - at); float far = length(eye - at), band = over(abs(fract(e.y / 20.0) - 0.5) - 0.25), rung = line(abs(fract(e.y / 10.0 + 0.5) - 0.5) * 10.0, 0.16), half_ = line(abs(fract(e.y / 5.0 + 0.5) - 0.5) * 5.0, 0.05);
  float crest = line(e.x, 0.30), hem = line(e.z, 0.34), side = abs(e.w) < 0.5 ? 0.0 : 1.0;
  vec3 col = mix(ca, pale, band); col = mix(col, cb, over(e.x - (e.x + e.z) * 0.80) * side); col = mix(col, ca * 0.35, half_ * 0.35 * side);
  float px = clamp(26.0 / far, 0.6, 3.2), h1 = land(e.xy * side), h2 = land(e.yx * vec2(0.9, 3.1) + vec2(3.0, e.x * 2.2)), big_ = contour(h1 * 2.4, px), fine = contour(h2 * 2.0 + h1, px * 0.6) * (1.0 - smoothstep(18.0, 60.0, far));
  col *= 1.0 - 0.13 * over(fract(h1 * 1.2) - 0.5) * side; col = mix(col, mix(ca, cb, 0.5) * 0.42, (big_ * 0.55 + fine * 0.30) * side);
  float lit = over(dot(N, L) - 0.12), edge = pow(1.0 - abs(dot(N, V)), 3.0);
  vec3 awake = mix(col * 0.60 + vec3(0.07, 0.02, 0.17), col, lit) + pale * edge * 0.18; awake = mix(awake, awake * vec3(0.25, 0.2, 0.42), 1.0 - side);
  awake = mix(awake, ca * 0.25, rung * 0.7 * side);
  vec3 asleep = ca * (0.20 + 0.10 * band + 0.10 * lit) * mix(0.45, 1.0, side) + mix(ca, pale, 0.35) * (rung * 0.85 + half_ * 0.25 + big_ * 0.30 + fine * 0.12) * mix(0.35, 1.0, side);
  float off = abs(e.y - from); vec3 r = mix(asleep, awake, over(wave - off));
  r = mix(r, vec3(1.0, 0.95, 0.8), (1.0 - smoothstep(0.0, 9.0, abs(wave - off))) * step(0.01, wave) * 0.9);
  r = mix(r, mix(vec3(1.0, 0.98, 0.9), vec3(1.0, 0.82, 0.3), next * (0.5 + 0.5 * sin(time * 5.0 - e.y * 0.12))), max(crest, hem * 0.85) * max(side, hem));
  o = vec4(r, 1.0);
}`;

export async function renderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This game needs WebGL2.');
  const P = {
    deep: program(gl, COVER, DEEP_F), body: program(gl, BODY_V, BODY_F, ['a_p', 'a_n', 'a_h']), sun: program(gl, BODY_V, SUN_F, ['a_p', 'a_n', 'a_h']), card: program(gl, CARD_V, CARD_F),
    ridge: program(gl, RIDGE_V, RIDGE_F, ['a_p', 'a_n', 'a_e']), dot: program(gl, DOT_V, DOT_F, ['a_p', 'a_c']), sky: program(gl, SKY_V, SKY_F, ['a_p', 'a_c']),
  };
  await settled(gl, Object.values(P));
  const layout = (vao, buffer, sizes) => { const all = sizes.reduce((a, b) => a + b) * 4; let at = 0; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, all, at); at += s * 4; }); };
  const still = ({ data, faces }) => { const m = { vao: gl.createVertexArray(), v: gl.createBuffer(), i: gl.createBuffer(), n: faces.length }; layout(m.vao, m.v, [3, 3, 1]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW); gl.bindVertexArray(null); return m; };
  const moving = (sizes) => { const m = { vao: gl.createVertexArray(), v: gl.createBuffer() }; layout(m.vao, m.v, sizes); gl.bindVertexArray(null); return m; };
  const plain = still(globe({ R: 105, rough: 0 })), small = still(globe({ R: 9, rough: 0 }));
  const dots = moving([4, 4]), heaven = moving([4, 4]);
  const r = random(5), stars = [];
  for (let i = 0; i < 520; i++) { const z = r() * 2 - 1, a = r() * 6.283, k = Math.sqrt(1 - z * z), big = r() ** 7, l = 0.35 + 0.65 * r(); stars.push(k * Math.cos(a), z, k * Math.sin(a), 2.5 + 13 * big, l, l * 0.95, l * 0.85, 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, heaven.v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(stars), gl.STATIC_DRAW);

  const view = new Float32Array(16), queue = [];
  let w = 1, h = 1, size = 2e6, slow = 0, now, hue = null;
  const use = (p) => { gl.useProgram(p.p); now = p.at; gl.uniformMatrix4fv(now.view, false, view); };
  const f1 = (n, x) => gl.uniform1f(now[n], x), f3 = (n, v) => gl.uniform3f(now[n], v[0], v[1], v[2]);
  const colours = (b) => { const p = PALETTES[b.level % 5], t = [p.a, p.b, p.c], k = b.tone % 3; f3('ca', t[k]); f3('cb', t[(k + 1) % 3]); f3('cc', t[(k + 2) % 3]); f3('pale', p.pale); };

  return {
    /** Meshes are made one or two a frame, so that no frame waits for a system. */
    bring(...things) { queue.push(...things); },
    drop(o) { o.gone = true; for (const m of [o.mesh]) if (m && m !== plain && m !== small) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.v); if (m.i) gl.deleteBuffer(m.i); } },
    build(most, route) {
      for (let left = most; queue.length && left > 0;) {
        const o = queue.shift(); if (o.gone) continue;
        if (o.ring) { o.mesh = still(tube(o.line, o.r)); left--; } else if (o.line) {
          const data = ridge(route, o), m = moving([3, 3, 4]); gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); m.n = data.length / 10; o.mesh = m; left--;
        } else { o.mesh = o.rough ? still(globe(o)) : o.R > 40 ? plain : small; left -= o.R > 45 ? 3 : 1; }
      }
    },
    begin(cam, dt, level, time) {
      // Late frames give up pixels, not smoothness.
      slow += ((dt > 0.021 ? 1 : 0) - slow) * 0.03;
      if (slow > 0.6 && size > 7e5) { size *= 0.8; slow = 0; }
      const k = Math.min(devicePixelRatio, Math.sqrt(size / (innerWidth * innerHeight))), W = Math.max(1, Math.round(innerWidth * k)), H = Math.max(1, Math.round(innerHeight * k));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      w = W; h = H;
      const { f, u, eye: e } = cam, s = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], y = 1 / Math.tan(cam.wide / 2) * Math.max(1, Math.min(1, w / h) ** 0.5), x = y * h / w, near = 0.7, far = 20000, a = -(far + near) / (far - near), b = -2 * far * near / (far - near), d = (v) => v[0] * e[0] + v[1] * e[1] + v[2] * e[2];
      view.set([s[0] * x, u[0] * y, -f[0] * a, f[0], s[1] * x, u[1] * y, -f[1] * a, f[1], s[2] * x, u[2] * y, -f[2] * a, f[2], -d(s) * x, -d(u) * y, d(f) * a + b, -d(f)]);
      this.s = s;
      gl.viewport(0, 0, w, h); gl.clearColor(0.008, 0.007, 0.018, 1); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const next = PALETTES[level % 5].c.map((v, i) => 0.75 * v + 0.25 * PALETTES[level % 5].a[i]); hue = hue ? hue.map((v, i) => v + (next[i] - v) * Math.min(1, dt * 0.8)) : next;
      gl.disable(gl.DEPTH_TEST); use(P.deep); gl.uniform2f(now.size, w, h); f1('time', time); f3('hue', hue); f3('fx', s.map((v) => v / y)); f3('fy', u.map((v) => v / y)); f3('fz', f); cover(gl); gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      use(P.sky); f3('eye', e); f1('scale', h / 800); gl.bindVertexArray(heaven.vao); gl.drawArrays(gl.POINTS, 0, stars.length / 8);
      gl.disable(gl.BLEND); gl.depthMask(true);
    },
    worlds(list, cam, sun, time) {
      for (const which of ['body', 'sun']) {
        use(P[which]); f3('eye', cam.eye); f3('sun', sun); f3('rider', cam.eye); f3('up', cam.u); f1('time', time); f1('flame', 0); f1('first', 0);
        for (const b of list) {
          const m = b.mesh, c = b.c;
          if (!m || (b.kind === 'sun') !== (which === 'sun')) continue;
          if (!b.ring && (c[0] - cam.eye[0]) * cam.f[0] + (c[1] - cam.eye[1]) * cam.f[1] + (c[2] - cam.eye[2]) * cam.f[2] < -b.R * 1.3 - 20) continue;
          colours(b); f3('c', c); f3('touch', b.touch ?? [0, 1, 0]); f1('R', b.ring ? 1 : b.R); f1('wave', b.ring ? b.of.lit * 3 : b.lit); gl.uniform1i(now.kind, b.ring ? 1 : 0);
          gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
        }
      }
    },
    ridges(list, cam, sun, time, next) {
      use(P.ridge); f3('eye', cam.eye); f3('sun', sun); f1('time', time);
      for (const o of list) { if (!o.mesh) continue; colours({ level: o.level, tone: o.id }); f3('c', o.line[0].p); f1('wave', o.wave); f1('from', o.touched ?? 0); f1('next', o === next ? 1 : 0); gl.bindVertexArray(o.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, o.mesh.n); }
    },
    /** kind 0: a sun's rays, 1: the sign round the next sun, 2: a glow. */
    card(cam, kind, c, R, on, colour, time) {
      use(P.card); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); if (kind === 1) gl.disable(gl.DEPTH_TEST);
      f3('c', c); f1('R', R); f3('right', this.s); f3('high', cam.u); f1('time', time); f1('on', on); gl.uniform1i(now.kind, kind); f3('ca', colour);
      gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
    },
    dots(data, n) {
      if (!n) return;
      use(P.dot); f1('high', h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.bindVertexArray(dots.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dots.v); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 8), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, n);
      gl.disable(gl.BLEND); gl.depthMask(true);
    },
  };
}
