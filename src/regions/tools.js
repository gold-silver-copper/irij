// What the regions build their things with: triangles with a normal and four
// numbers of paint a corner, ten numbers in all, about a middle of their own.

import { METRE } from '../body.js';
import { triangle } from '../solid.js';
import { cross, sub, unit } from '../vec.js';

export class Shape {
  constructor() { this.v = []; }
  /** A triangle, its corners seen from outside against the clock; `paint` is four numbers for all of it or four for each corner. `normals` make it round. */
  tri(a, b, c, paint = [0, 0, 0, 0], normals = null) {
    const n = normals ?? (() => { const m = unit(cross(sub(b, a), sub(c, a))) ?? [0, 1, 0]; return [m, m, m]; })(), p = Array.isArray(paint[0]) ? paint : [paint, paint, paint];
    [a, b, c].forEach((q, i) => this.v.push(...q, ...n[i], ...p[i]));
    return this;
  }
  quad(a, b, c, d, paint) { const p = paint && Array.isArray(paint[0]) ? paint : null; return this.tri(a, b, c, p ? [p[0], p[1], p[2]] : paint).tri(a, c, d, p ? [p[0], p[2], p[3]] : paint); }
  /** A box about `at`, turned by `yaw`. */
  box([x, y, z], [w, h, l], paint, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw), p = (i, j, k) => { const a = (i * w) / 2, b = (k * l) / 2; return [x + a * c - b * s, y + (j * h) / 2, z + a * s + b * c]; };
    for (const [a, b, e, f] of [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]) this.quad(p(...a), p(...b), p(...e), p(...f), paint);
    return this;
  }
  /** Rings of points joined into a skin, each ring a list of as many; `paint(i, k)` for ring i and point k. Round if `soft`. */
  loft(rings, paint = () => [0, 0, 0, 0], soft = false) {
    const n = rings[0].length, normal = (i, k) => { const a = rings[Math.max(0, i - 1)][k], b = rings[Math.min(rings.length - 1, i + 1)][k], c = rings[i][(k + n - 1) % n], d = rings[i][(k + 1) % n]; return unit(cross(sub(d, c), sub(b, a))) ?? [0, 1, 0]; };
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) {
      const m = (k + 1) % n, q = [[i, k], [i, m], [i + 1, m], [i + 1, k]], p = q.map(([a, b]) => rings[a][b]), t = q.map(([a, b]) => paint(a, b)), u = soft ? q.map(([a, b]) => normal(a, b)) : null;
      this.tri(p[0], p[1], p[2], [t[0], t[1], t[2]], u && [u[0], u[1], u[2]]).tri(p[0], p[2], p[3], [t[0], t[2], t[3]], u && [u[0], u[2], u[3]]);
    }
    return this;
  }
  /** Another shape's triangles, moved, turned and made larger. */
  add(o, [x, y, z] = [0, 0, 0], yaw = 0, k = 1) { const c = Math.cos(yaw), s = Math.sin(yaw), { v } = o; for (let i = 0; i < v.length; i += 10) this.v.push(x + (v[i] * c - v[i + 2] * s) * k, y + v[i + 1] * k, z + (v[i] * s + v[i + 2] * c) * k, v[i + 3] * c - v[i + 5] * s, v[i + 4], v[i + 3] * s + v[i + 5] * c, v[i + 6], v[i + 7], v[i + 8], v[i + 9]); return this; }
  get mesh() { return new Float32Array(this.v); }
  /** The triangles alone, for `solids`. */
  get triangles() { const t = []; for (let i = 0; i < this.v.length; i += 30) t.push([0, 10, 20].map((k) => this.v.slice(i + k, i + k + 3))); return t; }
}
/** A circle of `n` points round an upright line. */
export const circle = (x, y, z, r, n, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn - (i / n) * 2 * Math.PI; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; });

/**
 * What can be bumped into: triangles in metres about a landmark's middle, seen from
 * outside against the clock. Gives `near(lo, hi, out)` as the world asks for it.
 * Keep them few and large: what is only looked at needs none.
 */
export function solids(triangles, box = 12) {
  const cells = new Map(), pieces = triangles.map((t) => triangle(...t.map((p) => p.map((v) => v * METRE)), true)).filter(Boolean), seen = new Uint32Array(pieces.length);
  let round = 0;
  const each = (lo, hi, f) => { const [a, b] = [lo, hi].map((p) => p.map((v) => Math.floor(v / box))); for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) f(`${x} ${y} ${z}`); };
  pieces.forEach((p, i) => each(p.min.map((v) => v / METRE), p.max.map((v) => v / METRE), (key) => { if (!cells.has(key)) cells.set(key, []); cells.get(key).push(i); }));
  return (lo, hi, out) => { round++; each(lo, hi, (key) => { for (const i of cells.get(key) ?? []) if (seen[i] !== round) { seen[i] = round; out.push(pieces[i]); } }); };
}
