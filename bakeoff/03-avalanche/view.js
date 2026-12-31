// Draws the mountain. The ground is rings of a grid, each twice as coarse as the
// one inside it, whose heights lie in pictures that roll along with the rider.

import { bind, program, settled, upload } from '../shared/gl.js';
import { middle } from './course.js';
import { ARCH, BLOCK, ELDER, height, ice, SERAC, standing } from './mountain.js';
import { LEVELS, N, SHADERS } from './shaders.js';
import { arch, elder, farPine, pine, serac } from './shapes.js';

const PIXELS = 2.0e6, FAR = 760;

/** Column by column, for the card. */
export function lens(rx, ry, rz, fov, wide) {
  const f = 1 / Math.tan(fov / 2), near = 0.12, far = 5200, a = (far + near) / (near - far), b = (2 * far * near) / (near - far);
  return new Float32Array([rx[0] * f / wide, ry[0] * f, rz[0] * a, -rz[0], rx[1] * f / wide, ry[1] * f, rz[1] * a, -rz[1], rx[2] * f / wide, ry[2] * f, rz[2] * a, -rz[2], 0, 0, b, 0]);
}

/** Tiles: r soft noise, g billows, b grains. */
function grain(gl) {
  const w = 256, px = new Uint8Array(w * w * 4);
  let seed = 1;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
  const soft = new Float32Array(w * w), puff = new Float32Array(w * w), fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let o = 4, amp = 0.5; o <= 128; o *= 2, amp *= 0.55) {
    const turns = Float32Array.from({ length: o * o * 2 }, () => random() * 6.2832);
    const at = (u, v, k) => {
      const i = Math.floor(u), j = Math.floor(v), f = u - i, h = v - j, s = fade(f), t = fade(h);
      const q = (a, b) => { const d = turns[(((j + b) % o) * o + ((i + a) % o)) * 2 + k]; return Math.cos(d) * (f - a) + Math.sin(d) * (h - b); };
      return (q(0, 0) * (1 - s) + q(1, 0) * s) * (1 - t) + (q(0, 1) * (1 - s) + q(1, 1) * s) * t;
    };
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = (x / w) * o, v = (y / w) * o; soft[y * w + x] += at(u, v, 0) * amp; puff[y * w + x] += (0.32 - Math.abs(at(u, v, 1)) * 2) * amp; }
  }
  for (let i = 0; i < w * w; i++) { px[i * 4] = Math.max(0, Math.min(255, soft[i] * 270 + 128)); px[i * 4 + 1] = Math.max(0, Math.min(255, puff[i] * 230 + 128)); px[i * 4 + 2] = random() * 255; px[i * 4 + 3] = 255; }
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, w, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const far = gl.getExtension('EXT_texture_filter_anisotropic');
  if (far) gl.texParameterf(gl.TEXTURE_2D, far.TEXTURE_MAX_ANISOTROPY_EXT, 16);
  return t;
}

export class View {
  static async make(canvas) { const v = new View(canvas); await settled(v.gl, Object.values(v.p)); return v; }

  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This needs WebGL 2.');
    this.canvas = canvas; this.gl = gl; this.share = 1; this.slow = 0;
    this.p = Object.fromEntries(Object.entries(SHADERS).map(([k, [v, f, a]]) => [k, program(gl, v, f, a)]));
    this.grain = grain(gl);
    this.land = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.land);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RG32F, N, N, LEVELS);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.NEAREST);
    this.levels = Array.from({ length: LEVELS }, (_, l) => ({ cell: 0.5 * 2 ** l, x: null, z: null, data: new Float32Array(N * N * 2) }));
    this.kept = new Map();
    this.row = new Float32Array(N * 2);
    this.bases = new Int32Array(LEVELS * 2); this.origins = new Float32Array(LEVELS * 2);
    this.rings = [this.ring(0), this.ring(N / 4 - 4)];
    const far = farPine();
    this.shapes = { near: this.shape(pine(9, 7, 2), 700), mid: this.shape(pine(8, 7, 1), 2600), far: this.shape(far, 6000), elder: this.shape(elder(far), 900), serac: this.shape(serac(2), 1500), arch: this.shape(arch(), 60) };
    this.sprites = this.many(null, [], 0, [4, 4], 2600);
    this.shadows = this.many(null, [], 0, [4], 900);
    this.none = gl.createVertexArray();
  }

  ring(hole) {
    const { gl } = this, v = [], e = [], id = new Map(), at = (i, j) => { const k = i * N + j; if (!id.has(k)) { id.set(k, v.length / 2); v.push(i, j); } return id.get(k); };
    for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) {
      if (hole && i >= N / 2 - hole && i < N / 2 + hole && j >= N / 2 - hole && j < N / 2 + hole) continue;
      e.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
    }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(e), gl.STATIC_DRAW);
    return { vao, n: e.length };
  }
  /** A shape that is drawn many times: what differs is written anew each frame. */
  many(corners, inside, stride, each, most) {
    const { gl } = this, vao = gl.createVertexArray(), b = gl.createBuffer(), size = each.reduce((a, x) => a + x, 0), data = new Float32Array(most * size);
    gl.bindVertexArray(vao);
    let i = 0;
    if (corners) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW); for (const [n, at] of inside) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i++, n, gl.FLOAT, false, stride, at); } }
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let at = 0, k = 0; k < each.length; at += each[k++]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, each[k], gl.FLOAT, false, size * 4, at * 4); gl.vertexAttribDivisor(i++, 1); }
    return { vao, b, data, size, n: 0, most, corners: corners ? corners.length / (stride / 4) : 4 };
  }
  shape(v, most) { return this.many(v, [[3, 0], [3, 12], [1, 24]], 28, [4, 2], most); }
  put(m, ...v) { if (m.n < m.most) m.data.set(v, m.n++ * m.size); }
  send(m, mode) {
    const { gl } = this;
    if (m.n) { gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.data, 0, m.n * m.size); gl.drawArraysInstanced(mode, 0, m.corners, m.n); }
    m.n = 0;
  }

  /** Remembers the ground as it lies now, by a name: to come back to it at once instead of asking for every height again. */
  keep(name) {
    if (!this.kept.has(name) && this.kept.size > 3) this.kept.delete([...this.kept.keys()].find((k) => k !== 'start'));
    this.kept.set(name, this.levels.map(({ x, z, data }) => ({ x, z, data: data.slice() })));
  }
  recall(name) {
    const { gl } = this, was = this.kept.get(name); if (!was) return;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.land);
    was.forEach((k, l) => { const it = this.levels[l]; it.x = k.x; it.z = k.z; it.data.set(k.data); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, l, N, N, 1, gl.RG, gl.FLOAT, it.data); });
  }

  /** Heights for wherever the rings now lie: only the rows and columns that are new. */
  roll(x, z) {
    const { gl, row } = this;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.land);
    this.levels.forEach((it, l) => {
      const bx = 2 * Math.round(x / it.cell / 2) - N / 2, bz = 2 * Math.round(z / it.cell / 2) - N / 2, wrap = (i) => ((i % N) + N) % N;
      const all = it.x === null || Math.abs(bx - it.x) >= N || Math.abs(bz - it.z) >= N;
      const line = (j) => { for (let i = bx; i < bx + N; i++) { const k = wrap(i) * 2; row[k] = height(i * it.cell, j * it.cell); row[k + 1] = ice; } it.data.set(row, wrap(j) * N * 2); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, wrap(j), l, N, 1, 1, gl.RG, gl.FLOAT, row); };
      const column = (i) => { for (let j = bz; j < bz + N; j++) { const k = wrap(j) * 2, d = (wrap(j) * N + wrap(i)) * 2; it.data[d] = row[k] = height(i * it.cell, j * it.cell); it.data[d + 1] = row[k + 1] = ice; } gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, wrap(i), 0, l, 1, N, 1, gl.RG, gl.FLOAT, row); };
      if (all) for (let j = bz; j < bz + N; j++) line(j);
      else {
        for (let j = bz; j < bz + N; j++) if (j < it.z || j >= it.z + N) line(j);
        for (let i = bx; i < bx + N; i++) if (i < it.x || i >= it.x + N) column(i);
      }
      it.x = bx; it.z = bz;
    });
  }

  size(dt) {
    // Late frames make the picture coarser, never the ride slower.
    if (dt > 0.0205) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * 0.5);
    if (this.slow > 0.7 && this.share > 0.5) { this.share *= 0.85; this.slow = 0; }
    const w = innerWidth * devicePixelRatio, h = innerHeight * devicePixelRatio, k = Math.min(1, Math.sqrt((PIXELS * this.share) / (w * h))), W = Math.round(w * k), H = Math.round(h * k);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    return W / H;
  }

  use(p, more = {}) {
    const { gl } = this, all = { ...this.common, ...more };
    gl.useProgram(p.p);
    for (const [k, v] of Object.entries(all)) {
      const at = p.at[k]; if (!at) continue;
      if (typeof v === 'number') gl.uniform1f(at, v); else if (v.length === 16) gl.uniformMatrix4fv(at, false, v); else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]); else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
    }
    if (p.at.grain) bind(gl, p.at, { grain: this.grain });
    if (p.at.land) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.land); gl.uniform1i(p.at.land, 1); gl.uniform2iv(p.at.bases, this.bases); gl.uniform2fv(p.at.origins, this.origins); }
    return p;
  }

  /**
   * One picture. `c` is the eye (`pos`, `rx`, `ry`, `rz`, `fov`), `s` what is in it:
   * centre, lamp, way (metres on), ramps, sprites (as arrays of numbers), time, late, wall (the avalanche, metres on), high (the way's height there), near, white, buried, gust, dive, dread (whether there is an avalanche yet).
   */
  draw(c, s, dt) {
    const { gl } = this, wide = this.size(dt), e = c.pos, vp = lens(c.rx, c.ry, c.rz, c.fov, wide), t = Math.tan(c.fov / 2);
    this.roll(s.centre[0], s.centre[2]);
    this.levels.forEach((it, l) => { this.bases[l * 2] = it.x; this.bases[l * 2 + 1] = it.z; this.origins[l * 2] = it.x * it.cell - e[0]; this.origins[l * 2 + 1] = it.z * it.cell - e[2]; });
    const mod = (x) => x - Math.floor(x / 4096) * 4096;
    this.common = { vp, eye: e, eyeMod: e.map(mod), eyeY: e[1], rx: c.rx, ry: c.ry, rz: c.rz, lens: [t * wide, t], lamp: s.lamp.map((x, i) => x - e[i]), time: s.time % 3600, late: s.late, wall: -s.wall - e[2], glare: s.glare, near: s.near, dread: s.dread, white: s.white, buried: s.buried, wide, gust: s.gust, streak: 0.026 };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.disable(gl.CULL_FACE);
    const ramp = this.use(this.p.ramp, { front: s.wall, dive: s.dive });
    let built = 0;
    for (const q of s.ramps) {
      // One new ramp a frame, unless it is needed now.
      if (!q.mesh) { if (built && q.from - s.way > 260) continue; built++; q.mesh = upload(gl, q.shape()); }
      gl.uniform3f(ramp.at.at, q.mesh.base[0] - e[0], q.mesh.base[1] - e[1], q.mesh.base[2] - e[2]); gl.uniform1f(ramp.at.from, q.from); gl.bindVertexArray(q.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, q.mesh.n);
    }
    this.stand(c, s, t * wide);
    const land = this.use(this.p.land, { centre: [s.centre[0] - e[0], s.centre[2] - e[2]] });
    for (let l = 0; l < LEVELS; l++) { const r = this.rings[l ? 1 : 0]; gl.uniform1i(land.at.level, l); gl.bindVertexArray(r.vao); gl.drawElements(gl.TRIANGLES, r.n, gl.UNSIGNED_INT, 0); }
    gl.disable(gl.CULL_FACE);
    this.use(this.p.sky); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND); gl.depthMask(false);
    this.use(this.p.shade); this.shadows.corners = 16; this.send(this.shadows, gl.TRIANGLE_STRIP);
    gl.bindVertexArray(this.none);
    const f = -s.wall, slope = (middle(s.wall + 30) - middle(s.wall - 30)) / 60, puffs = 460;
    if (Math.abs(this.common.wall) < 420) { this.use(this.p.cloud, { front: [middle(s.wall) - e[0], slope, f], count: puffs, high: s.high - e[1] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, puffs); }
    this.use(this.p.flakes); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 420);
    this.use(this.p.sprite); for (const q of s.sprites) this.put(this.sprites, q[0] - e[0], q[1] - e[1], q[2] - e[2], q[3], q[4], q[5], q[6], 0); this.send(this.sprites, gl.TRIANGLE_STRIP);
    gl.disable(gl.DEPTH_TEST);
    this.use(this.p.edge); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Trees and ice, as fine as they are near. */
  stand(c, s, half) {
    const { gl, shapes, shadows } = this, e = c.pos, reach = Math.ceil(FAR / BLOCK), bx = Math.floor(e[0] / BLOCK), bz = Math.floor(e[2] / BLOCK), fx = -c.rz[0], fz = -c.rz[2], flat = Math.hypot(fx, fz) || 1;
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
      const mx = (bx + i + 0.5) * BLOCK - e[0], mz = (bz + j + 0.5) * BLOCK - e[2], on = (mx * fx + mz * fz) / flat, off = Math.abs(mx * fz - mz * fx) / flat;
      if (on < -70 || Math.hypot(mx, mz) > FAR || off > (on + 60) * half * 1.15 + 60 || Math.abs(mx + e[0] - middle(-(mz + e[2]))) > 420) continue;
      for (const it of standing(bx + i, bz + j)) {
        const x = it.x - e[0], y = it.y - e[1], z = it.z - e[2], d = Math.hypot(x, z);
        if (d > FAR || (x * fx + z * fz) / flat < -it.size) continue;
        const size = it.size * Math.min(1, (FAR - d) / 60), m = it.kind === ARCH ? shapes.arch : it.kind === SERAC ? shapes.serac : it.kind === ELDER ? (d < 260 ? shapes.elder : shapes.far) : d < 40 ? shapes.near : d < 140 ? shapes.mid : shapes.far;
        this.put(m, x, y, z, size, it.turn, it.kind < SERAC ? 1 : 0);
        if (d < 170 && it.kind !== ARCH) this.put(shadows, x, y, z, it.size);
      }
    }
    gl.disable(gl.CULL_FACE);
    this.use(this.p.thing, { kind: 0 }); for (const k of ['near', 'mid', 'far', 'elder']) this.send(shapes[k], gl.TRIANGLES);
    this.use(this.p.thing, { kind: 1 }); for (const k of ['serac', 'arch']) this.send(shapes[k], gl.TRIANGLES);
    gl.enable(gl.CULL_FACE);
  }
}
