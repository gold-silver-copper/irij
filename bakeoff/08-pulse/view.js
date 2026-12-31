// The picture: flat paper colours, three at a time, in hard steps. The ramps
// are the darkest and sharpest things in it, and carry the beats as lines.

import { bind, cover, COVER, program, settled } from '../shared/gl.js';
import { normal, right, STEEP } from './surf.js';

const MOST = 2.6e6, TAU = Math.PI * 2;
/** Ground, ink and accent. */
const hex = (s) => s.split(' ').map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
export const PALETTES = ['#efe6d2 #15120f #dd3a1f', '#0f3a34 #f1e7cb #f2a31b', '#1c36b8 #f3efe4 #ff8d5c', '#f0cfc4 #3a0f2c #d8274a', '#17171a #e9e4d8 #6fc3b2'].map(hex);

const PAPER = `uniform mat4 view; uniform vec3 eye, pal[3]; uniform float kick;
// Far things are cut from paler paper, in nine sheets.
vec3 sheet(vec3 c, float far, float reach, float most) { return mix(c, pal[0], floor(clamp(far / reach, 0.0, 1.0) * 9.0) / 9.0 * most); }
vec3 tint(float t) { return t < 0.5 ? pal[0] : t < 1.5 ? pal[1] : t < 2.5 ? pal[2] : mix(pal[0], pal[1], t < 3.5 ? 0.20 : 0.44); }`;
const RAMP_V = `${PAPER} uniform vec3 base; in vec4 at; in float x; in vec3 n; out float s, across, over; out vec3 p; void main() { p = at.xyz + base; s = at.w; across = x; over = -dot(p, n); gl_Position = view * vec4(p, 1); }`;
/**
 * `beats`: the first beat, how many a second, the speed one comes with and what is gained a second.
 * So a place on the ramp is a time, a line across it is a beat, and one is over it on that beat.
 */
const RAMP_F = `${PAPER} uniform vec4 beats; uniform float now, lead, whole, on, wide; uniform sampler2D notes; in float s, across, over; in vec3 p; out vec4 o;
void main() {
  float far = length(p), d = max(0.0, s - lead), a = beats.w, t = abs(a) < 0.05 ? d / beats.z : (sqrt(max(1.0, beats.z * beats.z + 2.0 * a * d)) - beats.z) / a;
  float b = t * beats.y, w = fwidth(b), x = abs(across), xw = fwidth(across);
  bool top = over > 0.0;
  vec3 ink = across > 0.0 ? pal[1] : mix(pal[1], pal[0], 0.20); if (!top) ink = mix(pal[1], pal[0], 0.36);
  vec3 c = ink, line = pal[0]; float hold = s < lead ? 0.0 : 1.0;
  // The score is printed on it: kicks as half suns at the foot, bass and melody as bars, a wave under the ridge. What sounds just now lights up.
  float clear = hold * smoothstep(0.055, 0.02, w) * (top ? 1.0 : 0.0), t16 = b * 16.0, stride = sqrt(max(1.0, beats.z * beats.z + 2.0 * a * d)) / beats.y, print = 0.0, sung = 0.0;
  if (clear > 0.0 && b < 8.0) {
    float y = (0.90 - x) / 0.74 * 13.0, row = floor(y), in_ = abs(fract(y) - 0.5);
    if (y > 0.0 && y < 13.0) { float v = texelFetch(notes, ivec2(int(t16), int(row) + 3), 0).r; print = v * step(in_, row < 4.0 ? 0.42 : 0.36); sung = print * smoothstep(0.30, 0.05, abs(b + beats.x - now)); }
    for (int i = -1; i < 2; i++) { float k = floor(b * 2.0 + 0.5) * 0.5 + float(i) * 0.5; if (k < 0.0 || k > 7.9) continue; float v = texelFetch(notes, ivec2(int(k * 16.0 + 0.5), 0), 0).r, r = length(vec2((b - k) * stride, (0.97 - x) * wide)); print = max(print, v * step(r, 2.7) * step(1.3, r) + v * step(r, 0.8)); }
    float f = fract(b), wave = 0.055 * exp(-f * 2.6) * abs(sin(b * 44.0)) + 0.004; print = max(print, step(abs(x - 0.105), wave));
  }
  c = mix(c, line, 0.23 * clear * print); c = mix(c, pal[2], 0.80 * clear * sung * on);
  // Quarters fine, beats plain, downbeats broad.
  float q = abs(fract(b * 4.0 + 0.5) - 0.5) / 4.0, one = abs(fract(b + 0.5) - 0.5), bar = abs(fract(b / 4.0 + 0.5) - 0.5) * 4.0, show = smoothstep(0.35, 0.10, w);
  c = mix(c, line, 0.26 * hold * smoothstep(w, 0.0, q - 0.008) * smoothstep(0.12, 0.03, w));
  float hit = on * step(abs(b + beats.x - now), 0.5), passed = beats.x + b < now - 0.5 ? 1.0 : 0.0;
  c = mix(c, mix(line, pal[2], hit * step(0.3, kick)), hold * show * smoothstep(w, 0.0, one - 0.022) * (passed > 0.5 ? 0.45 : 1.0));
  c = mix(c, pal[2], hold * smoothstep(w, 0.0, bar - 0.055));
  // The lit edges: they swell on the kick.
  float ridge = (0.030 + 0.030 * kick * on), foot = 0.970 - 0.012 * kick * on;
  c = mix(c, pal[2], smoothstep(xw, 0.0, x - ridge)); c = mix(c, line, smoothstep(-xw, 0.0, x - foot));
  c = mix(c, line, smoothstep(0.35, 0.0, s) + smoothstep(whole - 0.6, whole - 0.3, s));
  o = vec4(sheet(c, far, 900.0, 0.72), 1);
}`;
// Cut shapes that stand about. where: middle and layer. turn: a quaternion. how: size, tone, and when it sounds.
const CUT_V = `${PAPER} uniform float lev[8], env[8], now; in vec4 mesh, where, turn, how; out float far; flat out float tone;
vec3 rot(vec3 v) { return v + 2.0 * cross(turn.xyz, cross(turn.xyz, v) + turn.w * v); }
void main() { int l = int(where.w); float s = clamp(lev[l], 0.0, 1.0), wave = env[l] * smoothstep(9.0, 0.0, abs(how.w - now - 2.0));
  vec3 p = where.xyz - eye + rot(vec3(mesh.xy * how.xy * s * (1.0 + 0.16 * wave), mesh.z)); far = length(p); gl_Position = view * vec4(p, 1); if (s < 0.01) gl_Position = vec4(2, 2, 2, 1);
  tone = mesh.w > 0.5 ? mesh.w - 1.0 : (wave > 0.55 && how.z < 5.0 ? 2.0 : how.z); }`;
const CUT_F = `${PAPER} in float far; flat in float tone; out vec4 o; void main() { o = vec4(sheet(tint(tone), far, 620.0, 0.96), 1); }`;
// Behind everything: a rose window that is the same at every size, and grows for ever.
const BACK = `uniform vec3 pal[3]; uniform vec2 centre, size; uniform float fold, zoom, level, kick, spin; out vec4 o;
void main() { vec2 p = (gl_FragCoord.xy * 2.0 - size) / size.y - centre; float r = length(p), a = atan(p.y, p.x) + spin, w = 6.2831853 / fold;
  a = abs(mod(a, w) - w * 0.5); float l = log(r + 1e-4) * 1.35 - zoom, tone = 0.0;
  vec2 q = vec2(fract(l), a / w * 2.0); float ring = mod(floor(l), 2.0);
  for (int i = 0; i < 4; i++) { q = abs(q * 1.62 - vec2(0.72, 0.58)); q = q.x < q.y ? q.yx : q; q -= vec2(0.18, 0.05); tone += step(length(q), 0.40 + 0.05 * kick) * (i == 0 ? 1.0 : 0.55); }
  float ray = step(0.5, fract(a / w * 2.0 + ring * 0.5)); tone = mod(floor(tone + ray), 2.0);
  o = vec4(mix(pal[0], pal[1], tone * 0.075 * level * smoothstep(0.03, 0.22, r)), 1); }`;

/** Plane shapes made of themselves: corners by threes, the tip toward -y. */
const SHAPES = {
  sierpinski(depth = 3) { const out = [], go = (a, b, c, d) => { if (!d) { out.push(a, b, c); return; } const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a); go(a, ab, ca, d - 1); go(ab, b, bc, d - 1); go(ca, bc, c, d - 1); }; go([0, -1], [-0.9, 0.7], [0.9, 0.7], depth); return out; },
  carpet(depth = 2) { const out = [], go = (x, y, s, d) => { if (!d) { const h = s * 0.5; out.push([x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y - h], [x + h, y + h], [x - h, y + h]); return; } for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j) go(x + i * s / 3, y + j * s / 3, s / 3, d - 1); }; go(0, 0, 1.7, depth); return out; },
  star(depth = 3) { // Koch's flake as a ring: outside and inside alike.
    let e = [0, 1, 2].map((i) => [Math.sin(i / 3 * TAU), -Math.cos(i / 3 * TAU)]);
    for (let d = 0; d < depth; d++) e = e.flatMap((p, i) => { const q = e[(i + 1) % e.length], x = (q[0] - p[0]) / 3, y = (q[1] - p[1]) / 3, a = [p[0] + x, p[1] + y], c = [p[0] + 2 * x, p[1] + 2 * y]; return [p, a, [a[0] + x / 2 + y * 0.866, a[1] + y / 2 - x * 0.866], c]; });
    return e.flatMap((p, i) => { const q = e[(i + 1) % e.length], c = p.map((v) => v * 0.56), d = q.map((v) => v * 0.56); return [p, q, d, p, d, c]; });
  },
};
function meshes() {
  // Two sheets: the shape, and its shadow a little behind.
  const m = Object.fromEntries(Object.entries(SHAPES).map(([k, f]) => { const t = f(); return [k, [[-2.6, 4], [0, 0]].flatMap(([z, tone]) => t.flatMap(([x, y]) => [x, y, z, tone]))]; }));
  m.needle = [0, -1, 0, 0, -0.5, 1, 0, 0, 0.5, 1, 0, 0];
  const quad = (a, b, c, d, t) => [a, b, c, a, c, d].flatMap((v) => [...v, t]);
  m.post = [...quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, 1, 0], [-0.5, 1, 0], 0), ...quad([-0.5, 0, 0], [-0.5, 0, -5], [-0.5, 1, -5], [-0.5, 1, 0], 5), ...quad([0.5, 0, 0], [0.5, 0, -5], [0.5, 1, -5], [0.5, 1, 0], 5), ...quad([-0.5, 1, 0], [0.5, 1, 0], [0.5, 1, -5], [-0.5, 1, -5], 5)];
  m.ring = Array.from({ length: 48 }, (_, i) => { const at = (k, r) => [Math.cos(k / 48 * TAU) * r, Math.sin(k / 48 * TAU) * r, 0]; return quad(at(i, 1), at(i + 1, 1), at(i + 1, 0.9), at(i, 0.9), 0); }).flat();
  return m;
}

export async function viewer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This needs WebGL2.');
  const P = { ramp: program(gl, RAMP_V, RAMP_F, ['at', 'x', 'n']), cut: program(gl, CUT_V, CUT_F, ['mesh', 'where', 'turn', 'how']), back: program(gl, COVER, BACK) };
  await settled(gl, Object.values(P));
  const cuts = {};
  for (const [name, data] of Object.entries(meshes())) {
    const vao = gl.createVertexArray(), b = gl.createBuffer(), each = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, each); for (const i of [1, 2, 3]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
    cuts[name] = { vao, each, n: data.length / 4 };
  }
  gl.bindVertexArray(null);
  let scale = 1, late = 0, calm = 0;
  return {
    size: () => [canvas.width, canvas.height],
    /** A ramp on the card, its corners told from its first knot, and the `roll` that is printed on it. */
    ramp(r, roll) {
      const v = [], base = r.knots[0].p, put = (k, x, side) => { const o = right(k.yaw), w = r.run * x; v.push(k.p[0] - base[0] + o[0] * w, k.p[1] - base[1] - Math.abs(w) * STEEP, k.p[2] - base[2] + o[2] * w, k.s, x, ...normal(k.yaw, k.pitch, side)); };
      for (let i = 1; i < r.knots.length; i++) for (const side of [1, -1]) { const a = r.knots[i - 1], b = r.knots[i], t = [[a, 0], [b, 0], [b, side], [a, 0], [b, side], [a, side]]; t.forEach(([k, x]) => put(k, x, side)); }
      const m = { vao: gl.createVertexArray(), b: gl.createBuffer(), n: v.length / 8, base };
      gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 32, 16); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 32, 20);
      m.wide = r.wide; m.notes = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, m.notes); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 16, 0, gl.RED, gl.UNSIGNED_BYTE, roll);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindVertexArray(null);
      return m;
    },
    drop(m) { gl.deleteTexture(m.notes); gl.deleteBuffer(m.b); gl.deleteVertexArray(m.vao); },
    /** `s`: view, eye, dt, now (beat), pal, lev, env, kick, ramps [{ mesh, beats, lead, long, on }], cuts { name: [Float32Array, n] }, and what the backdrop is asked. */
    draw(s) {
      late = s.dt > 0.0205 ? late + 1 : Math.max(0, late - 0.25); calm = s.dt < 0.0175 ? calm + 1 : 0;
      if (late > 24 && scale > 0.55) { scale *= 0.88; late = calm = 0; } else if (calm > 200 && scale < 1) { scale = Math.min(1, scale * 1.13); calm = 0; }
      const w = canvas.clientWidth * devicePixelRatio, h = canvas.clientHeight * devicePixelRatio, k = Math.min(1, Math.sqrt(MOST / (w * h))) * scale, W = Math.max(16, Math.round(w * k)), H = Math.max(16, Math.round(h * k));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
      const pal = s.pal.flat(), use = (p) => { gl.useProgram(p.p); const a = p.at; gl.uniform3fv(a.pal, pal); if (a.view) gl.uniformMatrix4fv(a.view, false, s.view); gl.uniform3fv(a.eye ?? null, s.eye); gl.uniform1f(a.now ?? null, s.now); gl.uniform1f(a.kick ?? null, s.kick); return a; };
      const a = use(P.back); gl.uniform2f(a.centre, ...s.centre); gl.uniform2f(a.size, W, H); for (const n of ['fold', 'zoom', 'level', 'spin']) gl.uniform1f(a[n], s[n]); cover(gl);
      gl.enable(gl.DEPTH_TEST);
      const c = use(P.cut); gl.uniform1fv(c.lev, s.lev); gl.uniform1fv(c.env, s.env);
      for (const [name, [data, n]] of Object.entries(s.cuts)) { if (!n) continue; const m = cuts[name]; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.each); if (s.fresh) gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, n); }
      const r = use(P.ramp);
      for (const it of s.ramps) { gl.uniform3f(r.base, it.mesh.base[0] - s.eye[0], it.mesh.base[1] - s.eye[1], it.mesh.base[2] - s.eye[2]); gl.uniform4f(r.beats, ...it.beats); gl.uniform1f(r.lead, it.lead); gl.uniform1f(r.whole, it.long); gl.uniform1f(r.on, it.on); gl.uniform1f(r.wide, it.mesh.wide); bind(gl, r, { notes: it.mesh.notes }); gl.bindVertexArray(it.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, it.mesh.n); }
      gl.bindVertexArray(null);
    },
  };
}
