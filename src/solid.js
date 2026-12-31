// What a box can be swept through: convex pieces, each a list of planes. A
// triangle is one too, its planes every axis that could part it from a box,
// so a sweep stops on the true shape of the two together.

import { add, along, cross, dot, sub, unit } from './vec.js';

/** A sweep stops this far short of a face (Source's DIST_EPSILON). */
export const SKIN = 1 / 32;
/** A sweep leaning toward a face by less than this (radians) goes along it. */
const GRAZE = 2e-3;
/** How far behind a triangle's face a hull may be and still be held by the face, not its edges. */
const SHAVE = 1;
/** Rounding, as a share of the move's length. */
const SLACK = 4e-6;
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

function piece(corners, normals, face) {
  const kept = [];
  for (const m of normals) {
    const n = unit(m);
    if (n && !kept.some((p) => dot(p, n) > 0.9999)) kept.push(n);
  }
  const planes = new Float64Array(kept.length * 4);
  kept.forEach((n, i) => planes.set([...n, Math.max(...corners.map((c) => dot(n, c)))], i * 4));
  const bound = (f) => [0, 1, 2].map((k) => f(...corners.map((c) => c[k])));
  return { planes, min: bound(Math.min), max: bound(Math.max), face, shell: false };
}
const both = (n) => [n, n.map((x) => -x)];

export function box(min, max) {
  return piece([min, max, [min[0], max[1], min[2]]], AXES.flatMap(both), false);
}

/** A triangle, or nothing if it has no area. One of a `shell` round something solid stops only what comes at its front. */
export function triangle(a, b, c, shell = false) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  if (!n) return null;
  const edges = [sub(b, a), sub(c, b), sub(a, c)];
  return Object.assign(piece([a, b, c], [n, ...AXES, ...edges.flatMap((e) => AXES.map((x) => cross(e, x)))].flatMap(both), true), { shell });
}

const NONE = [0, 0, 0];
const clear = (end) => ({ fraction: 1, end, normal: NONE, startSolid: false, allSolid: false });
export const met = (t) => t.fraction < 1 || t.startSolid;

/**
 * The box `mins..maxs` swept from `a` by `delta` through `pieces`. The move is
 * a displacement and not an end point, which would be rounded into a face.
 */
export function sweep(pieces, a, delta, mins, maxs) {
  const t = clear(add(a, delta));
  for (const p of pieces) {
    let near = true;
    for (let k = 0; k < 3 && near; k++) {
      near = p.max[k] >= Math.min(a[k], t.end[k]) + mins[k] - 1 && p.min[k] <= Math.max(a[k], t.end[k]) + maxs[k] + 1;
    }
    if (near) clip(p, a, delta, mins, maxs, t);
    if (t.allSolid) break;
  }
  t.end = along(a, delta, t.fraction);
  return t;
}

/** Source's CM_ClipBoxToBrush, with what a surface of many small facets needs. */
function clip({ planes, face, shell }, a, delta, mins, maxs, t) {
  const far = Math.sqrt(dot(delta, delta)), slack = SLACK * far, graze = GRAZE * far;
  // Who goes off a shell's face or along it does not meet it, nor its edges: those would hold them for good.
  if (shell && far && delta[0] * planes[0] + delta[1] * planes[1] + delta[2] * planes[2] >= -slack) return;
  let enter = -1, leave = 1, last = -1, hit = -1, startOut = false, endOut = false;
  // The face the hull is a hair behind, and the one it comes at from in front.
  let shallow = -1, shallowOff = 0, shallowToward = 0, front = -1, frontOff = 0, frontToward = 0;
  for (let i = 0; i < planes.length; i += 4) {
    const x = planes[i], y = planes[i + 1], z = planes[i + 2];
    const d1 = (a[0] + (x < 0 ? maxs[0] : mins[0])) * x + (a[1] + (y < 0 ? maxs[1] : mins[1])) * y + (a[2] + (z < 0 ? maxs[2] : mins[2])) * z - planes[i + 3];
    const toward = delta[0] * x + delta[1] * y + delta[2] * z, d2 = d1 + toward;
    const isFace = face && i < 8;
    // A hull a hair behind a facet and level or rising is leaving it: the edge
    // it could still touch is the seam to the next facet, not a wall. One
    // going deeper is held by the face, as if it stood on it.
    if (isFace && d1 <= 0 && d1 > -SHAVE) {
      if (toward >= -slack) return;
      shallow = i; shallowOff = d1; shallowToward = toward;
    }
    if (d2 > 0) endOut = true;
    if (d1 > 0) startOut = true;
    // In front of this plane all the way, or as good as along it.
    if (d1 > 0 && (d2 >= SKIN || toward >= -slack || (toward >= -graze && d2 >= SKIN / 4))) return;
    if (d1 <= 0 && d2 <= 0) continue;
    if (d1 > d2) {
      if (isFace) { front = i; frontOff = d1; frontToward = toward; }
      enter = Math.max(enter, (d1 - SKIN) / (d1 - d2), 0);
      // The plane met is the one truly crossed last, the skin left out.
      const crossed = d1 / (d1 - d2);
      if (crossed > last) { last = crossed; hit = i; }
    } else leave = Math.min(leave, (d1 + SKIN) / (d1 - d2));
  }
  const normal = (i) => [planes[i], planes[i + 1], planes[i + 2]];
  if (shallow >= 0) {
    const at = startOut ? Math.max(enter, 0) : 0;
    if ((!startOut || (enter < leave && enter > -1)) && shallowOff + shallowToward * at > -SHAVE) {
      if (at < t.fraction) { t.fraction = at; t.normal = normal(shallow); }
      return;
    }
  }
  // A shell has no inside to be in: who is through it is held by its front, and not stopped dead.
  if (!startOut && shell) {
    if (t.fraction > 0 && delta[0] * planes[0] + delta[1] * planes[1] + delta[2] * planes[2] < 0) { t.fraction = 0; t.normal = normal(0); }
    return;
  }
  if (!startOut) {
    t.startSolid = true;
    if (!endOut) { t.allSolid = true; t.fraction = 0; }
    return;
  }
  if (enter < leave && enter > -1 && enter < t.fraction) {
    t.fraction = enter;
    // Within a hair of the face where it meets the triangle, it met the face. A shell's edges are
    // seams, and no walls: who meets one is turned aside by its face, which they are coming at.
    t.normal = normal(shell ? 0 : front >= 0 && frontOff + frontToward * enter > -SHAVE ? front : hit);
  }
}

/** Triangles filed by the cells they reach, so that a sweep meets only those near it. */
export class Mesh {
  constructor(triangles, cell = 256) {
    this.cell = cell;
    this.cells = new Map();
    this.pieces = triangles.map((t) => triangle(...t)).filter(Boolean);
    this.seen = new Uint32Array(this.pieces.length);
    this.round = 0;
    this.pieces.forEach((p, i) => this.reach(p.min, p.max, (key) => {
      const held = this.cells.get(key);
      if (held) held.push(i); else this.cells.set(key, [i]);
    }));
  }

  reach(lo, hi, f) {
    const at = (v) => Math.floor(v / this.cell);
    for (let x = at(lo[0]); x <= at(hi[0]); x++) for (let y = at(lo[1]); y <= at(hi[1]); y++) for (let z = at(lo[2]); z <= at(hi[2]); z++) f(`${x},${y},${z}`);
  }

  trace(a, delta, mins, maxs) {
    const b = add(a, delta), near = [];
    this.round++;
    this.reach(a.map((v, k) => Math.min(v, b[k]) + mins[k] - 1), a.map((v, k) => Math.max(v, b[k]) + maxs[k] + 1), (key) => {
      for (const i of this.cells.get(key) ?? []) if (this.seen[i] !== this.round) { this.seen[i] = this.round; near.push(this.pieces[i]); }
    });
    return sweep(near, a, delta, mins, maxs);
  }
}

/** A few pieces, all of them asked every time. */
export const solid = (pieces) => ({ trace: (a, delta, mins, maxs) => sweep(pieces, a, delta, mins, maxs) });
