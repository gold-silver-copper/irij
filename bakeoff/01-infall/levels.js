// The ground, kept. The set is worked out once for every place and size, in
// tiles of nested pictures each twice as fine as the last; falling only adds
// finer ones. Exact at any depth: each tile is differences from a deep orbit.

import { COVER, cover } from '../shared/gl.js';
import { apart, ESCAPE, skip } from './deep.js';

/** Pictures, tiles along a side of one, and texels along a side of a tile. */
export const LEVELS = 16, TILES = 8, TEXELS = 128;
/** A picture is this many of its own units, 2^-level, wide. */
export const WIDE = 4;
const COARSEST = -3, WIDTH = 1024;
const FADE = 0.22;

const TILE = `
uniform sampler2D orbit;
uniform vec2 corner; uniform vec2 a; uniform int e0, start, end, most; uniform float T0, unit; uniform vec4 shallow;
out vec4 o;
vec2 mul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 Z(int m) { return texelFetch(orbit, ivec2(m % ${WIDTH}, m / ${WIDTH}), 0).xy; }
// The two biggest bodies are known without looking.
bool body(vec2 c) {
  float x = c.x - 0.25, q = x * x + c.y * c.y;
  return q * (q + x) < 0.25 * c.y * c.y || dot(c + vec2(1.0, 0.0), c + vec2(1.0, 0.0)) < 0.0625;
}
void main() {
  // One texel of rim all round, so that a tile can be smoothed by itself.
  vec2 at = (mod(gl_FragCoord.xy, ${TEXELS}.0) - 1.0) / ${TEXELS - 2}.0, d = corner + at * ${WIDE / TILES};
  float far = 0.0, wall = 0.0; bool inside = false;
  vec2 grad = vec2(0.0);
  if (shallow.w > 0.0 && body(shallow.xy + d * unit)) inside = true;
  int m = start, k = 0, e = e0;
  float S = exp2(float(e)), T = T0;
  vec2 w = mul(a, d), j = a, z = Z(m);
  // While the differences are too small for a float they are kept in units of 2^e.
  if (!inside) for (; e < -40 && k < most; k++) {
    vec2 zz = Z(m), full = zz + S * w;
    j = 2.0 * mul(full, j) + vec2(T, 0.0);
    w = mul(zz + full, w) + T * d;
    m++;
    z = Z(m);
    if (dot(z, z) < 1e-9 || m >= end) {
      vec2 s = z * exp2(float(-e / 2)) * exp2(float(-e - (-e / 2))) + w;
      if (dot(s, s) < dot(w, w) || m >= end) { w = s; m = 0; }
    }
    if (max(dot(w, w), dot(j, j)) > 1e12) { w *= exp2(-20.0); j *= exp2(-20.0); T *= exp2(-20.0); e += 20; S = exp2(float(e)); }
  }
  w *= S; j *= S;
  float j0 = max(length(j), unit), product = 1.0;
  vec2 dc = d * unit;
  z = Z(m) + w;
  bool out_ = false;
  if (!inside) for (; k < most; k++) {
    if (m > 0 || k > 0) product *= 2.0 * length(z);
    j = 2.0 * mul(z, j) + vec2(unit, 0.0);
    w = mul(Z(m) + z, w) + dc;
    m++;
    z = Z(m) + w;
    float zz = dot(z, z), jj = dot(j, j);
    if (zz > ${(ESCAPE * ESCAPE).toFixed(4)}) { out_ = true; break; }
    if (jj > 1e22) { out_ = true; break; }
    if (zz < dot(w, w) || m >= end) { w = z; m = 0; }
    if (k > 8 && product * j0 < 1e-9 * sqrt(jj)) break;
  }
  if (out_) {
    float l = log(max(length(z), 1.0));
    // Lines of equal potential and of the field across them: square cells, ever smaller toward the set.
    float turn = abs(atan(z.y, z.x));
    wall = min(min(abs(l - ${Math.PI.toFixed(5)}), abs(${(2 * Math.PI).toFixed(5)} - l)), min(turn, ${Math.PI.toFixed(5)} - turn));
    // Two steps further out the distance has no more jumps where the count of steps does.
    for (int i = 0; i < 2; i++) { j = 2.0 * mul(z, j) + vec2(unit, 0.0); z = mul(z, z) + shallow.xy + d * unit; }
    far = min(length(z) * log(max(length(z), 1.0)) / length(j), 60.0);
  }
  // Inside is a few texels below nothing, so that the shore lies between texels and is smooth.
  else far = -${(3 * WIDE / TILES / (TEXELS - 2)).toFixed(6)};
  grad = vec2(dFdx(far), dFdy(far)) * ${((TEXELS - 2) * TILES / WIDE).toFixed(1)};
  float steep = length(grad);
  if (steep > 1.6) grad *= 1.6 / steep;
  o = vec4(far, grad, wall);
}`;

const mod = (a, b) => ((a % b) + b) % b;

export class Levels {
  static programs = (program, gl) => [program(gl, COVER, TILE)];
  constructor(gl, [tile]) {
    this.gl = gl; this.tile = tile;
    this.at = Array.from({ length: LEVELS }, () => ({ level: null, x: 0n, y: 0n, tiles: new Array(TILES * TILES).fill(null), age: new Float32Array(TILES * TILES) }));
    this.pictures = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pictures);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA16F, TILES * TEXELS, TILES * TEXELS, LEVELS);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.LINEAR);
    this.frames = this.at.map((_, i) => {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.pictures, 0, i);
      gl.clearColor(1, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return f;
    });
    const flat = (inner, outer, type, w, h) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, inner, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      return t;
    };
    this.orbit = flat(gl.RG32F, gl.RG, gl.FLOAT, WIDTH, 64);
    this.table = flat(gl.R8, gl.RED, gl.UNSIGNED_BYTE, TILES, TILES * LEVELS);
    this.there = new Uint8Array(TILES * TILES * LEVELS);
    this.offset = new Float32Array(LEVELS * 2); this.scale = new Float32Array(LEVELS); this.least = new Int32Array(LEVELS * 2); this.layer = new Int32Array(LEVELS);
    this.ref = null; this.missing = 0; this.turn = 0;
  }

  /** A new orbit to measure from. */
  measure(ref) {
    const gl = this.gl, rows = Math.ceil((ref.n + 1) / WIDTH), data = new Float32Array(rows * WIDTH * 2);
    data.set(ref.z);
    gl.bindTexture(gl.TEXTURE_2D, this.orbit);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDTH, rows, gl.RG, gl.FLOAT, data);
    this.ref = ref;
  }

  /** How many steps a tile of this depth is spared. */
  from(deep) { return this.ref ? skip(this.ref, 1 - deep) : 0; }

  /** More digits, for every number that is kept. */
  shift(by) { for (const l of this.at) { l.x <<= by; l.y <<= by; } }

  /**
   * Makes what is missing round (x, y) for an eye of size 2^-deep that looks
   * along `ahead`, the coarse first, with about `steps` steps of work.
   */
  tend(x, y, bits, deep, ahead, finest, steps, cost, dt) {
    const { gl, ref } = this, want = [];
    const fine = Math.floor(deep + finest);
    for (let k = 0; k < LEVELS; k++) {
      const level = fine - k, i = mod(level, LEVELS), l = this.at[i];
      this.layer[k] = i;
      if (level < COARSEST) { this.scale[k] = 0; continue; }
      if (l.level !== level) { l.level = level; l.x = x; l.y = y; l.tiles.fill(null); }
      const px = apart(x, l.x, bits, level), py = apart(y, l.y, bits, level), scale = 2 ** (level - deep), lead = Math.min(0.32 * WIDE, 1.1 * scale);
      const cx = px + ahead[0] * lead, cy = py + ahead[1] * lead, i0 = Math.round((cx / WIDE) * TILES) - TILES / 2, j0 = Math.round((cy / WIDE) * TILES) - TILES / 2;
      this.offset[2 * k] = px; this.offset[2 * k + 1] = py; this.scale[k] = scale; this.least[2 * k] = i0; this.least[2 * k + 1] = j0;
      for (let v = j0; v < j0 + TILES; v++) for (let u = i0; u < i0 + TILES; u++) {
        const s = mod(u, TILES) + TILES * mod(v, TILES), key = u * 65536 + v;
        if (l.tiles[s] !== key) { want.push({ l, i, s, u, v, key, level, near: Math.hypot(((u + 0.5) * WIDE) / TILES - cx, ((v + 0.5) * WIDE) / TILES - cy) - k * 8 }); this.there[s + i * TILES * TILES] = 0; }
        else { l.age[s] = Math.min(1, l.age[s] + dt / FADE); this.there[s + i * TILES * TILES] = 255 * l.age[s]; }
      }
    }
    this.missing = want.length;
    // With nothing to do one tile is made anew each frame: now and then a card loses one, and it must not stay.
    if (!want.length) {
      const n = this.turn++ % (LEVELS * TILES * TILES), k = Math.floor(n / (TILES * TILES)), u = this.least[2 * k] + (n % TILES), v = this.least[2 * k + 1] + (Math.floor(n / TILES) % TILES), i = this.layer[k];
      if (this.scale[k]) want.push({ l: this.at[i], i, s: mod(u, TILES) + TILES * mod(v, TILES), u, v, key: u * 65536 + v, level: fine - k, near: 0 });
    }
    if (ref && want.length) {
      want.sort((p, q) => p.near - q.near);
      const { p, at } = this.tile;
      gl.useProgram(p);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.orbit); gl.uniform1i(at.orbit, 0);
      let left = steps;
      for (const w of want) {
        if (left <= 0) break;
        left -= TEXELS * TEXELS * cost;
        this.make(w, bits, at);
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, this.table);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TILES, TILES * LEVELS, gl.RED, gl.UNSIGNED_BYTE, this.there);
  }

  make({ l, i, s, u, v, key, level }, bits, at) {
    const { gl, ref } = this, side = WIDE / TILES;
    const x = apart(l.x, ref.cx, bits, level) + u * side, y = apart(l.y, ref.cy, bits, level) + v * side;
    const n = skip(ref, Math.log2(Math.max(Math.abs(x), Math.abs(x + side)) + Math.max(Math.abs(y), Math.abs(y + side))) - level);
    gl.uniform2f(at.corner, x, y);
    gl.uniform2f(at.a, ref.a[3 * n], ref.a[3 * n + 1]);
    gl.uniform1f(at.T0, 2 ** -ref.a[3 * n + 2]);
    gl.uniform1i(at.e0, ref.a[3 * n + 2] - level);
    gl.uniform1i(at.start, n); gl.uniform1i(at.end, ref.n); gl.uniform1i(at.most, 6000);
    gl.uniform1f(at.unit, 2 ** -level);
    gl.uniform4f(at.shallow, Number(ref.cx >> BigInt(bits - 40)) * 2 ** -40, Number(ref.cy >> BigInt(bits - 40)) * 2 ** -40, 0, level < 14 ? 1 : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames[i]);
    gl.viewport((s % TILES) * TEXELS, Math.floor(s / TILES) * TEXELS, TEXELS, TEXELS);
    cover(gl);
    if (l.tiles[s] !== key) { l.tiles[s] = key; l.age[s] = 0; }
  }
}
