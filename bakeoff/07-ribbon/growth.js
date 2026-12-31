// Everything that grows: branches and petals in one kind of triangle, each
// corner knowing when in its plant's life it appears, so that one number a
// plant makes it unfold on the card.

import { add, along, cross, lerp, mul, sub, unit } from '../shared/vec.js';

/** Floats a corner: where its branch begins, where it ends up, which way it is pushed out, how far, when, and what it is made of. */
export const CORNER = 12;
const WOOD = 0, PETAL = 1, LIGHT = 2;
const TAU = Math.PI * 2, GOLDEN = 2.39996323;

export function random(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const across = (d) => { const u = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); return [u, cross(u, d)]; };
/** `d` leaned by `lean` toward the side `round`. */
function leaned(d, lean, round) {
  const [u, v] = across(d), s = add(mul(u, Math.cos(round)), mul(v, Math.sin(round)));
  return unit(along(mul(d, Math.cos(lean)), s, Math.sin(lean)));
}

/** Whether what is made is to be seen from afar only: branches with two sides, and a flower one leaf. */
let coarse = false;
class Plant {
  constructor() { this.data = []; }
  corner(a, b, n, r, t, kind) { this.data.push(a[0], a[1], a[2], b[0], b[1], b[2], n[0], n[1], n[2], r, t, kind); }
  branch(a, b, r0, r1, t0, t1, sides = 3, kind = WOOD) {
    const d = unit(sub(b, a)); if (!d) return;
    if (coarse) sides = 2;
    const [u, v] = across(d), side = (i) => add(mul(u, Math.cos((i / sides) * TAU)), mul(v, Math.sin((i / sides) * TAU)));
    for (let i = 0; i < sides; i++) {
      const p = side(i), q = side(i + 1);
      this.corner(a, a, p, r0, t0, kind); this.corner(a, b, p, r1, t1, kind); this.corner(a, b, q, r1, t1, kind);
      this.corner(a, a, p, r0, t0, kind); this.corner(a, b, q, r1, t1, kind); this.corner(a, a, q, r0, t0, kind);
    }
  }
  flower(at, d, size, t, petals = 5, kind = PETAL, cup = 0.35) {
    const [u, v] = across(d);
    if (coarse && kind === PETAL) { for (const n of [mul(u, -0.62), mul(v, 0.9), mul(u, 0.62)]) this.corner(at, at, n, size, t, kind); return; }
    for (let i = 0; i < petals; i++) {
      const way = (k, out, up) => along(mul(add(mul(u, Math.cos(((i + k) / petals) * TAU)), mul(v, Math.sin(((i + k) / petals) * TAU))), out), d, up);
      const l = way(-0.3, 0.62, cup * 0.5), r = way(0.3, 0.62, cup * 0.5), tip = way(0, 1, cup);
      for (const n of [[0, 0, 0], l, tip, [0, 0, 0], tip, r]) this.corner(at, at, n, size, t, kind);
    }
  }
  done() { return new Float32Array(this.data); }
}

/** A frond that is made of fronds and curls as a fern does. */
function fern(r) {
  const m = new Plant(), curl = 0.16 + r() * 0.08;
  (function frond(p, d, side, len, depth, t, bend) {
    let at = p, dir = d;
    const n = depth ? 9 : 17, piece = len / n;
    for (let i = 0; i < n; i++) {
      const k = i / n, next = along(at, dir, piece * (1.4 - k)), out = (1 - k) * len * 0.42;
      m.branch(at, next, len * 0.018 * (1 - k) + 0.02, len * 0.018 * (1 - k) + 0.01, t + k * 0.3, t + (k + 1 / n) * 0.3);
      const up = cross(side, dir);
      if (depth < 1 && i > 1) for (const s of [-1, 1]) frond(next, unit(along(mul(side, s), dir, 0.7)), mul(up, s), out, depth + 1, t + k * 0.45 + 0.12, bend * 1.6);
      else if (i > 1 && i % 2) for (const s of [-1, 1]) m.flower(along(next, side, s * out * 0.35), up, 0.16 + 0.13 * (1 - k), t + 0.3 + k * 0.2, 3);
      dir = unit(along(dir, up, bend * (0.5 + 2.2 * k * k)));
      at = next;
    }
  })([0, -5, 0], [0, 1, 0], [1, 0, 0], 11, 0, 0, curl);
  return m.done();
}
/** An umbel of umbels: every ray ends in a smaller one of the same. */
function umbel(r, whole = true) {
  const m = new Plant();
  (function burst(p, d, len, depth, t) {
    const n = depth === 0 ? 22 : 9;
    for (let i = 0; i < n; i++) {
      const y = depth === 0 && whole ? 1 - (2 * (i + 0.5)) / n : 0.95 - 0.75 * (i / n), a = i * GOLDEN + r() * 0.3;
      const way = depth === 0 && whole ? [Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a)] : leaned(d, Math.acos(y), a);
      const end = along(p, way, len * (0.85 + r() * 0.3));
      m.branch(p, end, len * 0.016, len * 0.01, t, t + 0.3);
      if (depth < 1) burst(end, way, len * 0.42, depth + 1, t + 0.32);
      else m.flower(end, way, 0.42, t + 0.3 + r() * 0.12, 5);
    }
  })([0, 0, 0], [0, 1, 0], 5, 0, 0.05);
  return m.done();
}
/** A snow crystal: six arms, each with arms, each with arms. */
function crystal(r) {
  const m = new Plant(), split = 0.32 + r() * 0.14, up = [0, 0, 1];
  for (let i = 0; i < 6; i++) (function arm(p, a, len, depth, t) {
    const d = [Math.cos(a), Math.sin(a), depth * 0.05], end = along(p, d, len);
    m.branch(p, end, 0.04 + len * 0.012, 0.03, t, t + 0.25);
    if (depth < 2) for (const k of [split, split + 0.33]) for (const s of [-1, 1]) arm(along(p, d, len * k), a + s * TAU / 6, len * (0.66 - k * 0.45), depth + 1, t + 0.25 * k + 0.12);
    m.flower(end, up, 0.2 + len * 0.06, t + 0.32, 6, PETAL, 0.1);
  })([0, 0, 0], (i / 6) * TAU, 6.5, 0, 0.04);
  return m.done();
}
/** A small crooked tree whose roots are a second one, hanging. */
function islet(r) {
  const m = new Plant();
  const grow = (p, d, len, depth, t, up) => {
    const mid = along(p, d, len * 0.5), end = along(mid, leaned(d, 0.35, r() * TAU), len * 0.55), w = 0.02 + len * 0.045;
    m.branch(p, mid, w * 1.3, w, t, t + 0.08, 4); m.branch(mid, end, w, w * 0.7, t + 0.08, t + 0.16);
    if (depth === (up ? 5 : 3)) { if (up) m.flower(end, d, 0.5 + r() * 0.35, t + 0.2, 5); return; }
    const n = depth === 1 ? 3 : 2, a = r() * TAU;
    for (let i = 0; i < n; i++) grow(end, unit(add(leaned(d, 0.45 + r() * 0.35, a + (i / n) * TAU), [0, up ? 0.12 : -0.3, 0])), len * (0.72 + r() * 0.1), depth + 1, t + 0.14, up);
  };
  grow([0, -1, 0], [0, 1, 0], 2.7, 0, 0, true);
  for (let i = 0; i < 3; i++) grow([0, -1, 0], leaned([0, -1, 0], 0.5, (i / 3) * TAU), 2, 0, 0.05, false);
  return m.done();
}
/** A lotus, whorl in whorl by the golden angle: what is left where one fell. */
function lotus() {
  const m = new Plant();
  for (let i = 0; i < 60; i++) {
    const k = i / 60, a = i * GOLDEN, out = [Math.cos(a), 0, Math.sin(a)], side = [-out[2], 0, out[0]], long = 2 + 6 * k, rise = 1.25 - 1.05 * k;
    const tip = along(mul(out, Math.cos(rise) * long), [0, 1, 0], Math.sin(rise) * long), mid = add(mul(tip, 0.55), [0, -0.3, 0]), w = 0.5 + k * 1.1, o = [0, 0, 0];
    for (const n of [o, along(mid, side, w), tip, o, tip, along(mid, side, -w)]) m.corner(o, o, n, 1, 0.75 - k * 0.7, PETAL);
  }
  return m.done();
}
/** Reeds of the sea: a tall bare thing for scale, forking as it rises. */
function reed(r) {
  const m = new Plant();
  (function up(p, d, len, w, depth, t) {
    let at = p, dir = d;
    for (let i = 0; i < 4; i++) { const next = along(at, dir, len / 4); m.branch(at, next, w * (1 - i * 0.1), w * (0.9 - i * 0.1), t + i * 0.04, t + 0.04 + i * 0.04, 4); at = next; dir = leaned(dir, 0.1 + depth * 0.04, r() * TAU); }
    if (depth === 4) { m.flower(at, dir, 0.9, t + 0.2, 5); return; }
    const a = r() * TAU;
    for (let i = 0; i < 2; i++) up(at, leaned(dir, 0.3 + r() * 0.3, a + i * Math.PI), len * 0.64, w * 0.6, depth + 1, t + 0.16);
  })([0, -2, 0], [0, 1, 0], 26, 0.7, 0, 0);
  return m.done();
}

/** What is to be lit. Each is about 200 high and is asked for by its number, so that no two are the same. */
function greatTree(r) {
  const m = new Plant(), tips = [], lean = 0.42 + r() * 0.16, weep = 0.05 + r() * 0.1;
  (function bough(p, d, len, w, depth, t) {
    let at = p, dir = d;
    const n = depth < 2 ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const next = along(at, dir, len / n), k = i / n;
      m.branch(at, next, w * (1 - 0.35 * k), w * (1 - 0.35 * (k + 1 / n)), t + k * 0.1, t + (k + 1 / n) * 0.1, depth < 3 ? 7 : depth < 5 ? 4 : 3);
      at = next; dir = unit(add(leaned(dir, 0.14, r() * TAU), [0, depth > 4 ? -weep * 2 : 0.05, 0]));
    }
    if (depth > 4) m.flower(at, dir, 2.1 + r() * 1.7, t + 0.11, 5);
    if (depth === 7) return;
    const forks = depth === 0 ? 4 : depth < 3 ? 3 : 2, a = r() * TAU;
    for (let i = 0; i < forks; i++) bough(at, leaned(dir, lean * (depth === 0 ? 1.5 : 1) + r() * 0.25, a + (i / forks) * TAU), len * (depth === 0 ? 0.62 : 0.74 + r() * 0.08), w * 0.6, depth + 1, t + 0.115);
  })([0, -4, 0], [0, 1, 0], 74, 7.5, 0, 0);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r() * 0.4, e = [Math.cos(a) * 26, -4, Math.sin(a) * 26]; m.branch([0, 16, 0], mul(e, 0.45), 4, 3, 0, 0, 5); m.branch(mul(e, 0.45), e, 3, 0.5, 0, 0, 5); }
  return { data: m.done(), high: 205, wide: 78, name: 'tree' };
}
/** Arches in arches: a pointed window holds two of its own kind and a rose, and so on in. */
function cathedral(r) {
  const m = new Plant(), sides = 6 + 2 * Math.floor(r() * 2), R = 46;
  const window = (o, x, w, h, depth, t) => {
    const at = (u, y) => add(along(o, x, u), [0, y, 0]), spring = h - w * 1.1, thick = 0.35 + w * 0.045, steps = depth ? 5 : 8;
    for (const s of [-1, 1]) {
      m.branch(at(s * w, 0), at(s * w, spring), thick, thick, t, t + 0.15, 4);
      let was = at(s * w, spring);
      for (let i = 1; i <= steps; i++) { const a = (i / steps) * 1.0472, next = at(s * (2 * w * Math.cos(a) - w), spring + 2 * w * Math.sin(a) * 0.86); m.branch(was, next, thick, thick, t + 0.15 + i * 0.012, t + 0.162 + i * 0.012, 4); was = next; }
    }
    const c = at(0, spring + w * 0.45), q = cross(x, [0, 1, 0]);
    m.flower(c, q, w * 0.42, t + 0.3, depth ? 6 : 12, PETAL, 0.05);
    m.flower(c, q, w * 0.24, t + 0.32, 8, PETAL, 0.12);
    if (depth < 2) for (const s of [-1, 1]) window(at(s * w * 0.5, 0), x, w * 0.46, spring + w * 0.02, depth + 1, t + 0.14);
  };
  const spire = (p, h, w, t, depth) => {
    const top = add(p, [0, h, 0]), n = 6;
    for (let i = 0; i < n; i++) {
      const c = (k, i2) => add(along(p, [Math.cos((i2 / n) * TAU), 0, Math.sin((i2 / n) * TAU)], w * (1 - k)), [0, h * k, 0]);
      m.branch(c(0, i), top, 0.5 + w * 0.05, 0.12, t, t + 0.2, 3);
      for (const k of [0, 0.25, 0.45, 0.62, 0.76]) { m.branch(c(k, i), c(k, i + 1), 0.4, 0.4, t + k * 0.2, t + k * 0.2 + 0.03); m.flower(c(k, i), [Math.cos((i / n) * TAU), 0.4, Math.sin((i / n) * TAU)], 0.7 + (1 - k) * w * 0.13, t + k * 0.2 + 0.06, 4); }
      if (depth < 1 && i % 2 === 0) spire(c(0, i), h * 0.42, w * 0.3, t + 0.05, depth + 1);
    }
    m.flower(top, [0, 1, 0], 2 + w * 0.12, t + 0.24, 8);
  };
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU, b = ((i + 1) / sides) * TAU, p = [Math.cos(a) * R, -2, Math.sin(a) * R], q = [Math.cos(b) * R, -2, Math.sin(b) * R], w = Math.hypot(p[0] - q[0], p[2] - q[2]) / 2;
    window(lerp(p, q, 0.5), unit(sub(q, p)), w * 0.94, 92, 0, 0.02);
    spire([p[0], 88, p[2]], 46 + (i % 2) * 12, 7, 0.4, 1);
    m.branch(p, [p[0], 92, p[2]], 2.2, 1.7, 0, 0.3, 5);
    const far = [p[0] * 1.75, -2, p[2] * 1.75], knee = [p[0] * 1.6, 44, p[2] * 1.6];
    m.branch(far, knee, 1.8, 1.3, 0, 0.15, 4); m.branch(knee, [p[0], 80, p[2]], 1.2, 1, 0.15, 0.32, 4); spire(knee, 26, 3.4, 0.25, 1);
    m.branch([p[0], 88, p[2]], [0, 128, 0], 1.2, 1.2, 0.35, 0.5, 4);
  }
  spire([0, 104, 0], 106, 20, 0.55, 0);
  return { data: m.done(), high: 200, wide: 66, name: 'cathedral' };
}
/** A flower head as large as a hill, on a stalk; its florets in the order of a sunflower's. */
function greatUmbel(r) {
  const m = new Plant(), c = [0, 138, 0], n = 90;
  let at = [0, -4, 0];
  for (let i = 1; i <= 8; i++) { const next = [Math.sin(i * 0.7) * 7 * (1 - i / 8), (i / 8) * 138, Math.cos(i * 0.9) * 6 * (1 - i / 8)]; m.branch(at, next, 4.6 - i * 0.3, 4.3 - i * 0.3, (i - 1) * 0.03, i * 0.03, 7); at = next; }
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, a = i * GOLDEN, s = Math.sqrt(1 - y * y), way = [s * Math.cos(a), y, s * Math.sin(a)], t = 0.28 + (1 - y) * 0.16, end = along(c, way, 46 + r() * 7);
    m.branch(c, end, 0.9, 0.5, t, t + 0.18);
    for (let j = 0; j < 9; j++) { const w = leaned(way, 0.12 + j * 0.085, j * GOLDEN), e = along(end, w, 14); m.branch(end, e, 0.3, 0.18, t + 0.18, t + 0.26); m.flower(e, w, 2.6, t + 0.28 + j * 0.006, 5); }
  }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, o = [Math.cos(a), 0, Math.sin(a)], k = along(mul(o, 26), [0, 1, 0], 20 + r() * 26); m.branch([0, 2, 0], k, 2, 1.2, 0, 0.1, 5); m.branch(k, along(mul(o, 52), [0, 1, 0], 4), 1.2, 0.2, 0.1, 0.2, 5); }
  return { data: m.done(), high: 196, wide: 74, name: 'flower' };
}

export const goal = (seed) => { const r = random(seed * 7919 + 13); return [greatTree, cathedral, greatUmbel][seed % 3](r); };

function lightFlower() {
  const m = new Plant();
  m.flower([0, 0, 0], [0, 0, 1], 1, 0, 6, LIGHT, 0.45); m.flower([0, 0, 0], [0, 0, 1], 0.6, 0, 6, LIGHT, 0.9);
  return m.done();
}
export const SMALL = ['fern', 'umbel', 'crystal', 'islet'];
export function species() {
  coarse = true; const far = random(5), light = { fernFar: fern(far), umbelFar: umbel(far), crystalFar: crystal(far), isletFar: islet(far) };
  coarse = false; const r = random(5);
  return { ...light, fern: fern(r), umbel: umbel(r), crystal: crystal(r), islet: islet(r), lotus: lotus(), reed: reed(r), light: lightFlower() };
}
