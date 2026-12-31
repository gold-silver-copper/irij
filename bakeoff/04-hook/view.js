// Prints the city: cells of cones, the ramps, the rope, the marks, and then the paper.

import { bind, program, settled, upload } from '../shared/gl.js';
import { cell, CELL, forget, greats, STRIDE } from './city.js';
import { SHADERS } from './shaders.js';

const PIXELS = 2.0e6, FAR = 470, FINE = 105;

/** Sheets, as the print changes with every tower: paper, first ink, second ink; the red stays. */
const PRINTS = [
  [[0.925, 0.885, 0.800], [0.070, 0.125, 0.205], [0.235, 0.500, 0.500]],
  [[0.850, 0.845, 0.880], [0.165, 0.075, 0.215], [0.490, 0.395, 0.640]],
  [[0.060, 0.090, 0.150], [0.900, 0.880, 0.800], [0.330, 0.560, 0.590]],
  [[0.780, 0.850, 0.790], [0.045, 0.145, 0.140], [0.640, 0.540, 0.270]],
];
const RED = [0.945, 0.255, 0.130];
/** The inks of tower `k`, or between two of them. */
export function inks(k) { const i = Math.floor(k), t = k - i, a = PRINTS[i % PRINTS.length], b = PRINTS[(i + 1) % PRINTS.length], u = t * t * (3 - 2 * t); return a.map((c, j) => c.map((x, q) => x + (b[j][q] - x) * u)); }

function lens(rx, ry, rz, fov, wide) {
  const f = 1 / Math.tan(fov / 2), near = 0.15, far = 1500, a = (far + near) / (near - far), b = (2 * far * near) / (near - far);
  return new Float32Array([rx[0] * f / wide, ry[0] * f, rz[0] * a, -rz[0], rx[1] * f / wide, ry[1] * f, rz[1] * a, -rz[1], rx[2] * f / wide, ry[2] * f, rz[2] * a, -rz[2], 0, 0, b, 0]);
}

/** Tiles: r soft noise, b grains. */
function grain(gl) {
  const w = 256, px = new Uint8Array(w * w * 4), soft = new Float32Array(w * w); let seed = 7;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; }, fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let o = 4, amp = 0.5; o <= 128; o *= 2, amp *= 0.52) {
    const turns = Float32Array.from({ length: o * o }, () => random() * 6.2832);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const u = (x / w) * o, v = (y / w) * o, i = Math.floor(u), j = Math.floor(v), f = u - i, h = v - j, q = (a, b) => { const d = turns[((j + b) % o) * o + ((i + a) % o)]; return Math.cos(d) * (f - a) + Math.sin(d) * (h - b); };
      soft[y * w + x] += ((q(0, 0) * (1 - fade(f)) + q(1, 0) * fade(f)) * (1 - fade(h)) + (q(0, 1) * (1 - fade(f)) + q(1, 1) * fade(f)) * fade(h)) * amp;
    }
  }
  for (let i = 0; i < w * w; i++) { px[i * 4] = Math.max(0, Math.min(255, soft[i] * 280 + 128)); px[i * 4 + 2] = random() * 255; px[i * 4 + 3] = 255; }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, w, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return t;
}
/** The side of a cone: rings of [along, collar], and a lid. */
function drum(sides, rings) {
  const v = [], at = (i, k) => { const a = (i / sides) * 6.28318; return [Math.cos(a), Math.sin(a), rings[k][0], rings[k][1]]; };
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < sides; i++) v.push(...at(i, k), ...at(i + 1, k), ...at(i + 1, k + 1), ...at(i, k), ...at(i + 1, k + 1), ...at(i, k + 1));
  const top = rings.length - 1; for (let i = 0; i < sides; i++) v.push(...at(i, top), ...at(i + 1, top), 0.001, 0, rings[top][0], 0);
  return new Float32Array(v);
}
function ball() {
  const v = [], rings = 8, sides = 10, p = (i, j, e) => { const f = (i / rings) * Math.PI, a = (j / sides) * 6.28318; return [Math.sin(f) * Math.cos(a), Math.sin(f) * Math.sin(a), -Math.cos(f), e]; }, quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d), half = rings / 2;
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const e = i >= half ? 1 : 0; quad(p(i, j, e), p(i, j + 1, e), p(i + 1, j + 1, e), p(i + 1, j, e)); }
  for (let j = 0; j < sides; j++) quad(p(half, j, 0), p(half, j + 1, 0), p(half, j + 1, 1), p(half, j, 1));
  return new Float32Array(v);
}

export class View {
  static async make(canvas) { const v = new View(canvas); await settled(v.gl, Object.values(v.p)); return v; }
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This needs WebGL 2.');
    Object.assign(this, { canvas, gl, share: 1, slow: 0, p: Object.fromEntries(Object.entries(SHADERS).map(([k, [v, f, a]]) => [k, program(gl, v, f, a)])), grain: grain(gl), none: gl.createVertexArray() });
    this.drums = [drum(16, [[0, 1], [0.03, 1], [0.05, 0], [0.32, 0], [0.34, 1], [0.37, 1], [0.39, 0], [0.66, 0], [0.68, 1], [0.71, 1], [0.73, 0], [1, 0]]), drum(8, [[0, 0], [1, 0]]), drum(252, [[0, 1], [0.012, 1], [0.02, 0], [0.32, 0], [0.33, 1], [0.35, 1], [0.36, 0], [0.65, 0], [0.66, 1], [0.68, 1], [0.69, 0], [0.975, 0], [0.985, 1], [1, 1]])].map((v) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); return { b, n: v.length / 4 }; });
    this.limbs = this.many(ball(), [[3, 0], [1, 12]], 16, [4, 4, 4, 4], 700);
    this.marks = this.many(null, [], 0, [4, 4], 700);
  }
  many(corners, inside, stride, each, most) {
    const { gl } = this, vao = gl.createVertexArray(), b = gl.createBuffer(), size = each.reduce((a, x) => a + x, 0), data = new Float32Array(most * size); let i = 0;
    gl.bindVertexArray(vao);
    if (corners) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW); for (const [n, at] of inside) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i++, n, gl.FLOAT, false, stride, at); } }
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let at = 0, k = 0; k < each.length; at += each[k++]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, each[k], gl.FLOAT, false, size * 4, at * 4); gl.vertexAttribDivisor(i++, 1); }
    return { vao, b, data, size, most, corners: corners ? corners.length / (stride / 4) : 4 };
  }
  send(m, all, mode) {
    const { gl } = this, n = Math.min(all.length, m.most); if (!n) return;
    for (let i = 0; i < n; i++) m.data.set(all[i], i * m.size);
    gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.data, 0, n * m.size); gl.drawArraysInstanced(mode, 0, m.corners, n);
  }
  size(dt) {
    // Late frames make the print coarser, never the flight slower.
    if (dt > 0.0205) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * 0.5);
    if (this.slow > 0.7 && this.share > 0.5) { this.share *= 0.85; this.slow = 0; }
    const w = innerWidth * devicePixelRatio, h = innerHeight * devicePixelRatio, k = Math.min(1, Math.sqrt((PIXELS * this.share) / (w * h))), W = Math.round(w * k), H = Math.round(h * k);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    return W / H;
  }
  use(p) {
    const { gl } = this; gl.useProgram(p.p);
    for (const [k, v] of Object.entries(this.common)) { const at = p.at[k]; if (!at) continue; if (typeof v === 'number') gl.uniform1f(at, v); else if (v.length === 16) gl.uniformMatrix4fv(at, false, v); else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]); else gl.uniform2f(at, v[0], v[1]); }
    if (p.at.grain) bind(gl, p.at, { grain: this.grain });
    return p;
  }
  /** A cell on the card, its places from its own middle: a drum near and a drum far. */
  mesh(c) {
    const { gl } = this, v = c.v.slice(); for (let o = 0; o < v.length; o += STRIDE) { v[o] = c.v[o] - c.x; v[o + 4] = c.v[o + 4] - c.x; v[o + 2] = c.v[o + 2] - c.z; v[o + 6] = c.v[o + 6] - c.z; }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    c.mesh = { b, vaos: this.drums.map((d) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, d.b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const i of [1, 2, 3]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); } return vao; }) };
  }

  drop(it) { const { gl } = this; if (it.mesh) { gl.deleteBuffer(it.mesh.b); it.mesh.vaos?.forEach((v) => gl.deleteVertexArray(v)); if (it.mesh.vao) gl.deleteVertexArray(it.mesh.vao); it.mesh = null; } }

  /** One picture. `c` is the eye; `s` has stages, ramps, limbs, marks, over, time, dark, print, sun, gust, flash, near. */
  draw(c, s, dt) {
    const { gl } = this, wide = this.size(dt), e = c.pos, t = Math.tan(c.fov / 2), [paper, inkA, inkB] = inks(s.print), mod = (x) => x - Math.floor(x / 2000) * 2000;
    this.common = { vp: lens(c.rx, c.ry, c.rz, c.fov, wide), rx: c.rx, ry: c.ry, rz: c.rz, lens: [t * wide, t], eyeMod: e.map(mod), paper, inkA, inkB, red: RED, time: s.time % 3600, dark: s.dark - e[1], sun: s.sun, gust: s.gust, streak: 0.03, flash: s.flash, wide, near: s.near };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.use(this.p.limb); this.send(this.limbs, s.limbs, gl.TRIANGLES);
    const way = this.use(this.p.ramp);
    for (const q of s.ramps) { q.mesh ??= upload(gl, q.shape(0.5)); gl.uniform1f(way.at.lifts, q.lifts ? 1 : 0); gl.uniform3f(way.at.at, q.mesh.base[0] - e[0], q.mesh.base[1] - e[1], q.mesh.base[2] - e[2]); gl.bindVertexArray(q.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, q.mesh.n); }
    const p = this.use(this.p.city), reach = Math.ceil(FAR / CELL), ci = Math.floor(e[0] / CELL), cj = Math.floor(e[2] / CELL), seen = [], fx = -c.rz[0], fz = -c.rz[2], flat = Math.hypot(fx, fz), steep = flat < 0.75;
    for (const it of s.stages.flatMap(greats)) {
      if (Math.hypot(it.x - e[0], it.z - e[2]) - it.r > FAR) continue;
      if (!it.mesh) this.mesh(it);
      const kind = it.shell ? 2 : 0; gl.uniform3f(p.at.at, it.x - e[0], -e[1], it.z - e[2]); gl.bindVertexArray(it.mesh.vaos[kind]); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.drums[kind].n, it.n);
    }
    let fresh = 0;
    for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
      const x = (ci + i + 0.5) * CELL - e[0], z = (cj + j + 0.5) * CELL - e[2], d = Math.hypot(x, z); if (d > FAR) continue;
      if (!steep && d > 60) { const on = (x * fx + z * fz) / flat, off = Math.abs(x * fz - z * fx) / flat; if (on < -50 || off > (on + 40) * (t * wide * 1.25 / flat) + 60) continue; }
      seen.push([d, ci + i, cj + j]);
    }
    seen.sort((a, b) => a[0] - b[0]);
    for (const [d, i, j] of seen) {
      const it = cell(i, j); if (!it.n) continue;
      // Growing a cell costs a little: far ones wait their turn.
      if (!it.mesh) { if (d > 200 && s.time > 1 && fresh > 2) continue; fresh++; this.mesh(it); }
      const fine = d < FINE ? 0 : 1; gl.uniform3f(p.at.at, it.x - e[0], -e[1], it.z - e[2]); gl.bindVertexArray(it.mesh.vaos[fine]); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.drums[fine].n, it.n);
    }
    gl.bindVertexArray(this.none);
    this.use(this.p.pool); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.use(this.p.sky); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.depthMask(false);
    this.use(this.p.wind); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 260);
    this.use(this.p.mark); this.send(this.marks, s.marks, gl.TRIANGLE_STRIP);
    gl.disable(gl.DEPTH_TEST); this.send(this.marks, s.over, gl.TRIANGLE_STRIP);
    gl.bindVertexArray(this.none); this.use(this.p.press); gl.drawArrays(gl.TRIANGLES, 0, 3);
    forget(e[0], e[2], (it) => this.drop(it));
  }
}
