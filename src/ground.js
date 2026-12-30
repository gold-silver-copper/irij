// The ground round the player: chunks of triangles cut from the field, drawn
// and ridden alike. The graphics card asks the field at every corner of every
// cell, then finds each cell's vertex (dual contouring: on the surface, sharp
// at a crease, painted and lit); what comes back is joined into triangles here.
//
// An octree over all of space: cells of 2 m near, 4 and then 8 m farther off.

import { METRE } from './body.js';
import { FIELD, PITCH } from './field.js';
import { COVER, bind, cover, picture, program, target } from './gl.js';
import { add } from './vec.js';
import { sweep, triangle } from './solid.js';

const CELL = 2, CELLS = 16, COARSEST = 2;
/** How far chunks stand (m): past the hook's reach. */
export const VIEW = 500;
/** A chunk splits while it is nearer than this many of its sides. */
const REFINE = 2;
const SIDE = CELL * CELLS;
/** Corners and cells along a chunk with a cell more all round, so that no crack shows between coarse and fine. */
const CORNERS = CELLS + 3, ACROSS = CELLS + 2;
const BATCH = 32, BATCHES = 3;
/** A cell in the steps a vertex is kept in. */
export const GRAIN = 3640;

const CHUNKS = `uniform ivec3 homes[${BATCH}]; uniform vec4 corners[${BATCH}];`;
const CORNER = `${FIELD}${CHUNKS} out uint far;
void main() {
  ivec2 f = ivec2(gl_FragCoord.xy);
  int n = f.y / ${CORNERS};
  vec4 c = corners[n];
  far = floatBitsToUint(world(homes[n], c.xyz + vec3(ivec3(f.x % ${CORNERS}, f.y % ${CORNERS}, f.x / ${CORNERS}) - 1) * c.w).d);
}`;
// The field is long, so it is asked in one place, by a loop that goes through
// all there is to know: each crossed edge (four steps of false position, four
// taps for the slope there), then the vertex (its slope, its paint, how open
// it is, and the way to the sun).
const VERTEX = `${FIELD}${CHUNKS} uniform usampler2D corner; out uvec4 made;
const int EDGE = 0, SLOPE = 1, PAINT = 2, HERE = 3, TAPS = 4, SUNWARD = 5;
void main() {
  ivec2 f = ivec2(gl_FragCoord.xy);
  int n = f.y / ${ACROSS}, mask = 0;
  ivec3 g = ivec3(f.x % ${ACROSS}, f.y % ${ACROSS}, f.x / ${ACROSS}), home = homes[n];
  float v[8], cell = corners[n].w;
  for (int c = 0; c < 8; c++) {
    ivec3 h = g + ivec3(c & 1, (c >> 1) & 1, c >> 2);
    v[c] = uintBitsToFloat(texelFetch(corner, ivec2(h.x + ${CORNERS} * h.z, h.y + ${CORNERS} * n), 0).r);
    if (v[c] < 0.0) mask |= 1 << c;
  }
  made = uvec4(0u);
  if (mask == 0 || mask == 255) return;
  vec3 low = corners[n].xyz + vec3(g - 1) * cell;
  vec3 a, b, x, slope = vec3(0.0), mass = vec3(0.0), face = vec3(0.0), right = vec3(0.0), at, normal;
  mat3 planes = mat3(0.0);
  float da, db, crossings = 0.0, here = 0.0, lit = 1.0, t = 0.0;
  vec2 taps = vec2(0.0);
  Skin skin = Skin(0.0, 0.5, 0.0);
  int stage = EDGE, k = 0, e = -1;
  bool next = true;
  for (int i = 0; i < 150; i++) {
    if (next) {
      next = false; k = 0; slope = vec3(0.0);
      for (e++; e < 12; e++) {
        int axis = e >> 2, u = e & 1, w = (e >> 1) & 1;
        int from = axis == 0 ? (u << 1) | (w << 2) : axis == 1 ? u | (w << 2) : u | (w << 1), to = from | (1 << axis);
        if (((mask >> from) & 1) == ((mask >> to) & 1)) continue;
        a = vec3(from & 1, (from >> 1) & 1, from >> 2) * cell; b = vec3(to & 1, (to >> 1) & 1, to >> 2) * cell;
        da = v[from]; db = v[to];
        x = a + (b - a) * (da / (da - db));
        break;
      }
      if (e == 12) {
        // Least squares against every plane, drawn a little to the crossings' middle.
        mass /= crossings;
        at = mass + inverse(planes + mat3(0.05)) * (right - planes * mass);
        if (!(dot(at, at) < 1e12)) at = mass;
        at = clamp(at, vec3(0.0), vec3(cell));
        stage = SLOPE;
      }
    }
    vec3 q = stage == EDGE ? (k < 4 ? x : x + TETRA[k - 4] * cell * 0.1)
      : stage == SLOPE ? at + TETRA[k] * cell * 0.5
      : stage == PAINT ? at - normal * cell * 0.2
      : stage == HERE ? at
      : stage == TAPS ? at + normal * cell * 0.6 * float(k + 1)
      : at + normal * cell * 0.4 + SUN * t;
    Skin s = world(home, low + q);
    if (stage == EDGE) {
      if (k < 4) {
        if ((s.d < 0.0) == (da < 0.0)) { a = x; da = s.d; } else { b = x; db = s.d; }
        x = a + (b - a) * clamp(da / (da - db), 0.0, 1.0);
      } else slope += TETRA[k - 4] * s.d;
      if (++k == 8) {
        vec3 m = dot(slope, slope) > 0.0 ? normalize(slope) : vec3(0.0);
        mass += x; face += m; right += m * dot(m, x); planes += outerProduct(m, m); crossings++;
        next = true;
      }
    } else if (stage == SLOPE) {
      slope += TETRA[k] * s.d;
      if (++k == 4) { normal = dot(slope, slope) > 1e-12 ? normalize(slope) : normalize(face + vec3(0.0, 1e-4, 0.0)); stage = PAINT; }
    } else if (stage == PAINT) { skin = s; stage = HERE; }
    else if (stage == HERE) { here = s.d; k = 0; stage = TAPS; }
    else if (stage == TAPS) {
      taps[k] = s.d;
      if (++k == 2) {
        if (dot(normal, SUN) <= 0.0) { lit = 0.0; break; }
        stage = SUNWARD; k = 0; t = cell * 0.5;
      }
    } else {
      lit = min(lit, 0.5 + 9.0 * s.d / t);
      t += max(s.d * 1.3, cell * 0.5);
      if (lit <= 0.0 || t > 1200.0 || ++k == 28) break;
    }
  }
  uvec3 p = uvec3((at / cell + vec3(g)) * ${GRAIN}.0 + 0.5);
  vec3 o = normal / (abs(normal.x) + abs(normal.y) + abs(normal.z));
  vec2 fold = o.y >= 0.0 ? o.xz : (1.0 - abs(o.zx)) * vec2(o.x >= 0.0 ? 1.0 : -1.0, o.z >= 0.0 ? 1.0 : -1.0);
  uvec4 dye = uvec4(clamp(vec4(sqrt(paint(skin.tone, openness(here, taps, cell))), skin.glow), 0.0, 1.0) * 255.0 + 0.5) << uvec4(0u, 8u, 16u, 24u);
  made = uvec4(p.x | (p.y << 16u), p.z | (uint(mask) << 16u) | (uint(clamp(lit, 0.0, 1.0) * 255.0 + 0.5) << 24u),
    packSnorm2x16(fold), dye.x | dye.y | dye.z | dye.w);
}`;

const span = (x) => x + 32768;
/** One number for a chunk: 65536 either way of the middle, more than anyone rides. */
const keyOf = (level, x, y, z) => ((level * 65536 + span(x)) * 65536 + span(y)) * 65536 + span(z);
const SHAPES = ACROSS ** 3;

/** A chunk's triangles from what the card made of its cells: `owned` of its own, and those that overlap the next chunks'. */
function join(words, first, stride, vertexOf) {
  const rows = [], own = [], lap = [], at = (i, j, k) => (k * ACROSS + j) * ACROSS + i;
  let count = 0;
  for (let k = 0; k < ACROSS; k++) for (let j = 0; j < ACROSS; j++) for (let i = 0; i < ACROSS; i++) {
    const w = first + (j * stride + k * ACROSS + i) * 4, mask = (words[w + 1] >>> 16) & 255;
    if (!mask) continue;
    vertexOf[at(i, j, k)] = count++;
    rows.push(words[w], words[w + 1], words[w + 2], words[w + 3]);
    if (!i || !j || !k) continue;
    const into = i > CELLS || j > CELLS || k > CELLS ? lap : own, solid = mask & 1;
    for (let axis = 0; axis < 3; axis++) {
      if (((mask >> (1 << axis)) & 1) === solid) continue;
      const a = vertexOf[at(i - (axis !== 0), j - (axis !== 1), k - (axis !== 2))], c = vertexOf[at(i, j, k)];
      let b = axis === 0 ? vertexOf[at(i, j, k - 1)] : vertexOf[at(i, j - (axis === 2), k - (axis === 1))];
      let d = axis === 0 ? vertexOf[at(i, j - 1, k)] : vertexOf[at(i - 1, j, k)];
      if ((axis === 1) === Boolean(solid)) [b, d] = [d, b];
      into.push(a, b, c, a, c, d);
    }
  }
  return count ? { vertices: new Uint32Array(rows), indices: new Uint16Array(own.concat(lap)), owned: own.length } : null;
}

/** A chunk's triangles as pieces to be swept through, made when first come near. */
class Solid {
  constructor(corner, cell, { vertices, indices, owned }, level) {
    const at = new Uint16Array(vertices.buffer), k = (cell * METRE) / GRAIN, n = level ? indices.length : owned;
    this.low = corner.map((v) => (v - cell) * METRE);
    this.bin = 4 * cell * METRE;
    this.bins = new Map();
    this.point = (i) => this.low.map((v, a) => v + at[i * 8 + a] * k);
    this.indices = indices;
    this.pieces = new Map();
    for (let t = 0; t < n; t += 3) {
      const b = [0, 1, 2].map((a) => { const c = [0, 1, 2].map((j) => at[indices[t + j] * 8 + a] / (GRAIN * 4)); return [Math.floor(Math.min(...c)), Math.floor(Math.max(...c))]; });
      for (let x = b[0][0]; x <= b[0][1]; x++) for (let y = b[1][0]; y <= b[1][1]; y++) for (let z = b[2][0]; z <= b[2][1]; z++) {
        const key = (x * 8 + y) * 8 + z, held = this.bins.get(key);
        if (held) held.push(t); else this.bins.set(key, [t]);
      }
    }
  }
  near(lo, hi, out) {
    const f = (v, a) => Math.floor((v - this.low[a]) / this.bin), seen = new Set();
    for (let x = f(lo[0], 0); x <= f(hi[0], 0); x++) for (let y = f(lo[1], 1); y <= f(hi[1], 1); y++) for (let z = f(lo[2], 2); z <= f(hi[2], 2); z++) {
      if (x < 0 || y < 0 || z < 0 || x > 7 || y > 7 || z > 7) continue;
      for (const t of this.bins.get((x * 8 + y) * 8 + z) ?? []) {
        if (seen.has(t)) continue;
        seen.add(t);
        let p = this.pieces.get(t);
        if (p === undefined) this.pieces.set(t, p = triangle(...[0, 1, 2].map((j) => this.point(this.indices[t + j])), true));
        if (p) out.push(p);
      }
    }
  }
}

export class Ground {
  constructor(gl) {
    this.gl = gl;
    this.corner = program(gl, COVER, CORNER);
    this.vertex = program(gl, COVER, VERTEX);
    this.programs = [this.corner, this.vertex];
    this.across = ACROSS * ACROSS;
    this.batches = Array.from({ length: BATCHES }, () => {
      const corners = picture(gl, gl.R32UI, CORNERS * CORNERS, CORNERS * BATCH), cells = picture(gl, gl.RGBA32UI, this.across, ACROSS * BATCH), back = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, back);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, this.across * ACROSS * BATCH * 16, gl.STREAM_READ);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      return { corners, back, first: target(gl, [corners]), second: target(gl, [cells]), fence: null, chunks: [] };
    });
    this.words = new Uint32Array(this.across * ACROSS * BATCH * 4);
    this.vertexOf = new Uint16Array(SHAPES);
    /** By key: a chunk, its `mesh` null where there is no surface. */
    this.built = new Map();
    this.wanted = new Map();
    this.asked = new Set();
    this.queue = [];
    this.made = 0;
  }

  /** What should stand round a place (m), the nearest to where it is going first. */
  survey(eye, ahead) {
    const root = COARSEST, side = SIDE << root, r = Math.ceil(VIEW / side) + 1, wanted = new Map(), stack = [];
    const away = (level, x, y, z, p) => { const s = SIDE << level, f = (i, k) => Math.max(i * s - p[k], p[k] - (i + 1) * s, 0); return Math.hypot(f(x, 0), f(y, 1), f(z, 2)); };
    const home = eye.map((v) => Math.floor(v / side));
    for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) if (away(root, home[0] + x, home[1] + y, home[2] + z, eye) <= VIEW) stack.push([root, home[0] + x, home[1] + y, home[2] + z]);
    while (stack.length) {
      const [level, x, y, z] = stack.pop();
      if (level && away(level, x, y, z, eye) < REFINE * (SIDE << level)) for (let i = 0; i < 8; i++) stack.push([level - 1, x * 2 + (i & 1), y * 2 + ((i >> 1) & 1), z * 2 + (i >> 2)]);
      else wanted.set(keyOf(level, x, y, z), { level, at: [x, y, z], due: Math.min(away(level, x, y, z, ahead), away(level, x, y, z, eye)) });
    }
    this.wanted = wanted;
    this.queue = [...wanted].filter(([key]) => !this.built.has(key) && !this.asked.has(key)).sort((a, b) => b[1].due - a[1].due);
    this.seen = eye;
    this.tidy();
  }

  /** What is no longer wanted goes, once all that takes its place stands. */
  tidy() {
    const missing = new Set(), holds = new Set(), above = (level, [x, y, z], f) => { for (let l = level + 1; l <= COARSEST; l++) f(keyOf(l, x >> (l - level), y >> (l - level), z >> (l - level))); };
    for (const [key, c] of this.wanted) if (!this.built.has(key)) { missing.add(key); above(c.level, c.at, (k) => holds.add(k)); }
    for (const [key, c] of this.built) {
      if (this.wanted.has(key) || holds.has(key)) continue;
      let kept = false;
      above(c.level, c.at, (k) => { kept ||= missing.has(k); });
      if (kept) continue;
      if (c.mesh) { this.gl.deleteVertexArray(c.mesh.vao); this.gl.deleteBuffer(c.mesh.vertex); this.gl.deleteBuffer(c.mesh.index); }
      this.built.delete(key);
    }
    this.shown = [...this.built.values()].filter((c) => c.mesh);
  }

  /** Once a frame: takes in what the card has made and asks for more. `pos` and `vel` are the body's. */
  tend(pos, vel) {
    const { gl } = this, eye = pos.map((v) => v / METRE);
    let news = false;
    for (const b of this.batches) {
      if (!b.fence || gl.getSyncParameter(b.fence, gl.SYNC_STATUS) !== gl.SIGNALED) continue;
      gl.deleteSync(b.fence);
      b.fence = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b.back);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.words, 0, b.chunks.length * this.across * ACROSS * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      b.chunks.forEach(([key, c], n) => this.take(key, c, join(this.words, n * this.across * ACROSS * 4, this.across, this.vertexOf)));
      news = true;
    }
    if (!this.seen || Math.hypot(...eye.map((v, k) => v - this.seen[k])) > CELL * 4) this.survey(eye, eye.map((v, k) => v + (vel[k] / METRE) * 0.7));
    else if (news) this.tidy();
    for (const b of this.batches) if (!b.fence && this.queue.length) this.ask(b, this.queue.splice(-BATCH).reverse());
  }

  ask(b, chunks) {
    const { gl } = this, homes = new Int32Array(BATCH * 3), corners = new Float32Array(BATCH * 4);
    b.chunks = chunks;
    chunks.forEach(([key, { level, at }], n) => {
      this.asked.add(key);
      const low = at.map((v) => v * (SIDE << level)), home = low.map((v) => Math.floor(v / PITCH));
      homes.set(home, n * 3);
      corners.set([...low.map((v, k) => v - home[k] * PITCH), CELL << level], n * 4);
    });
    gl.disable(gl.DEPTH_TEST);
    for (const [it, f, w, h] of [[this.corner, b.first, CORNERS * CORNERS, CORNERS], [this.vertex, b.second, this.across, ACROSS]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.viewport(0, 0, w, h * chunks.length);
      gl.useProgram(it.p);
      gl.uniform3iv(it.at.homes, homes);
      gl.uniform4fv(it.at.corners, corners);
      if (it === this.vertex) bind(gl, it.at, { corner: b.corners });
      cover(gl);
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b.back);
    gl.readPixels(0, 0, this.across, ACROSS * chunks.length, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    b.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }

  take(key, { level, at }, shape) {
    const { gl } = this, cell = CELL << level, corner = at.map((v) => v * (SIDE << level));
    let mesh = null;
    if (shape) {
      mesh = { vao: gl.createVertexArray(), vertex: gl.createBuffer(), index: gl.createBuffer(), n: shape.indices.length };
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertex);
      gl.bufferData(gl.ARRAY_BUFFER, shape.vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shape.indices, gl.STATIC_DRAW);
      for (const i of [0, 1, 2]) gl.enableVertexAttribArray(i);
      gl.vertexAttribIPointer(0, 4, gl.UNSIGNED_SHORT, 16, 0);
      gl.vertexAttribPointer(1, 2, gl.SHORT, true, 16, 8);
      gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 16, 12);
      gl.bindVertexArray(null);
    }
    this.asked.delete(key);
    this.built.set(key, { level, at, cell, corner, side: SIDE << level, mesh, shape, solid: null });
    this.made++;
  }

  /** The finest chunk that stands over one of the finest cells, if any does. */
  standing(x, y, z) {
    for (let l = 0; l <= COARSEST; l++) { const c = this.built.get(keyOf(l, x >> l, y >> l, z >> l)); if (c) return c; }
    return null;
  }

  /** Whether all the ground a body could touch in the next moment is there, and at its finest. */
  ready(pos, vel) {
    const f = (v) => Math.floor(v / (SIDE * METRE));
    for (const t of [0, 0.05]) for (let i = 0; i < 8; i++) {
      const at = [0, 1, 2].map((k) => f(pos[k] + vel[k] * t + ((i >> k) & 1 ? 130 : -90)));
      if (this.standing(...at)?.level !== 0) return false;
    }
    return true;
  }

  trace(a, delta, mins, maxs) {
    const b = add(a, delta), lo = a.map((v, k) => Math.min(v, b[k]) + mins[k] - 1), hi = a.map((v, k) => Math.max(v, b[k]) + maxs[k] + 1), near = [], met = new Set(), side = SIDE * METRE;
    // A chunk's triangles start a cell short of its corner.
    const from = lo.map((v) => Math.floor(v / side)), to = hi.map((v) => Math.floor((v + CELL * METRE) / side));
    for (let x = from[0]; x <= to[0]; x++) for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) {
      const c = this.standing(x, y, z);
      if (!c?.shape || met.has(c)) continue;
      met.add(c);
      (c.solid ??= new Solid(c.corner, c.cell, c.shape, c.level)).near(lo, hi, near);
    }
    return sweep(near, a, delta, mins, maxs);
  }
}
