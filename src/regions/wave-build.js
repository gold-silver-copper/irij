// The Tiki Sea's things: the greatest head with the way through it, the mountain
// of water under the great wave, scrolls of foam along its lip, and what is
// strewn over the sea: heads, palms, torches, canoes.

import { sub } from '../vec.js';
import { HEAD, TIP, mix, open, smooth, tracks } from './wave-lines.js';
import { Block, OF, face, round } from './wave-tiki.js';
import { Shape, solids } from './tools.js';

const { sin, cos, PI, max, min, abs, atan2, hypot } = Math;
export const pause = () => new Promise((on) => { setTimeout(on); });
/** Goes on with work that stops now and then, and lets the page breathe between. */
async function bit(work) { let from = performance.now(); for (const _ of work) if (performance.now() - from > 5) { await pause(); from = performance.now(); } }

const { wide: W, deep: D, crown: C, low: LOW, top: TOP, half: HALF } = HEAD, FOOT = -6;
const front = (x) => D - 9 * (abs(x) / W) ** 2.4;
const hole = (n = 48) => round(0, (LOW + TOP) / 2, HALF, (TOP - LOW) / 2, n, 5);

/** The greatest head. */
function* great(shape) {
  const block = new Block({ shape, front, strip: W / 4, deep: 13 }), h = hole();
  yield* face(block, 0, 0, W * 2, HEAD.high, { deep: 2, style: 0, fine: 30, gape: { half: HALF, low: LOW, top: TOP }, base: false });
  // The wood of its front and back, out from the hole to the edges.
  const out = h.map(([x, y]) => { const c = (LOW + TOP) / 2, dx = x, dy = y - c, k = min(W / max(1e-6, abs(dx)), dy > 0 ? (C - c) / dy : (FOOT - c) / min(-1e-6, dy)); return [dx * k, c + dy * k]; }), corners = [[W, C], [-W, C], [-W, FOOT], [W, FOOT]];
  const frame = (put) => h.forEach((p, i) => { const m = (i + 1) % h.length, a = out[i], b = out[m], c = corners.find(([x, y]) => (abs(a[0] - x) < 1e-3 && abs(b[1] - y) < 1e-3) || (abs(b[0] - x) < 1e-3 && abs(a[1] - y) < 1e-3)); put(c && !(abs(a[0] - b[0]) < 1e-3) && !(abs(a[1] - b[1]) < 1e-3) ? [p, a, c, b, h[m]] : [p, a, b, h[m]]); });
  frame((q) => block.cut(q, 0, OF.wood));
  yield;
  const rear = new Block({ shape: new Shape(), front: () => D });
  frame((q) => rear.cut(q, 0, OF.side));
  shape.add(rear.shape, [0, 0, 0], PI);
  // The sides, bowed a little, and the flat of the crown.
  const ring = (y) => { const l = []; for (let i = 0; i <= 8; i++) { const t = i / 8, z = mix(front(W), -D, t); l.push([W + 5 * sin(PI * t), y, z]); } return l; };
  for (const s of [1, -1]) for (let j = 0; j < 8; j++) { const a = ring(mix(FOOT, C, j / 8)), b = ring(mix(FOOT, C, (j + 1) / 8)); for (let i = 0; i < 8; i++) { const q = [a[i], a[i + 1], b[i + 1], b[i]].map(([x, y, z]) => [x * s, y, z]), pt = q.map((p) => [OF.side, 0, p[2], p[1]]); if (s > 0) shape.quad(...q, pt); else shape.quad(q[1], q[0], q[3], q[2], [pt[1], pt[0], pt[3], pt[2]]); } }
  for (let i = 0; i < 8; i++) { const a = -W + (i * W) / 4, b = a + W / 4; shape.quad([a, C, front(a)], [b, C, front(b)], [b, C, -D], [a, C, -D], [[OF.side, 0, a, front(a)], [OF.side, 0, b, front(b)], [OF.side, 0, b, -D], [OF.side, 0, a, -D]]); }
  yield;
  // Its gullet, and three rows of teeth in it, each the one before again, smaller.
  const N = h.length; for (let k = 0; k < 6; k++) { const z = (t) => mix(D + 6, -D - 1, t); for (let i = 0; i < N; i++) { const p = h[i], q = h[(i + 1) % N], a = z(k / 6), b = z((k + 1) / 6), u = (j) => (j / N) * 24; shape.quad([p[0], p[1], a], [p[0], p[1], b], [q[0], q[1], b], [q[0], q[1], a], [[OF.gullet, k / 6, u(i), a], [OF.gullet, (k + 1) / 6, u(i), b], [OF.gullet, (k + 1) / 6, u(i + 1), b], [OF.gullet, k / 6, u(i + 1), a]]); } }
  for (const [n, long, z, deep] of [[7, 21, D + 5, 9], [10, 13, D - 24, 6], [14, 8, D - 48, 4]]) for (const s of [1, -1]) { const b = new Block({ shape: new Shape(), front: () => 0, deep }), w = (2 * HALF * 0.92) / n; for (let i = 0; i < n; i++) { const x = -HALF * 0.92 + (i + 0.5) * w, l = long * (1 - 0.30 * (x / HALF) ** 2), y0 = s > 0 ? TOP + 1 : LOW - 1; b.lined([[x - w * 0.45, y0], [x + w * 0.45, y0], [x + w * 0.33, y0 - s * l], [x - w * 0.33, y0 - s * l]], 1, OF.cream, 0.5, 0); } shape.add(b.shape, [0, 0, z - deep]); yield; }
  // Plugs in its ears.
  for (const s of [1, -1]) { const b = new Block({ shape: new Shape(), front: () => 0, deep: 8 }); [[30, 0.5, OF.wood], [23, 0.8, OF.cream], [16, 1.0, OF.hot], [9, 1.25, OF.cream]].forEach(([r, high, of]) => b.lined(round(0, 0, r * 0.8, r, 24, 2.4), high, of, 1)); shape.add(b.shape, [s * (W + 3.5), 172, 0], s > 0 ? -PI / 2 : PI / 2); }
}
/** What of it can be bumped into. */
function bones() {
  const t = [], quad = (a, b, c, d) => t.push([a, b, c], [a, c, d]), F = D + 1;
  for (const [z, s] of [[F, 1], [-D, -1]]) for (const [x0, x1, y0, y1] of [[-W, -HALF, FOOT, C], [HALF, W, FOOT, C], [-HALF, HALF, FOOT, LOW], [-HALF, HALF, TOP, C]]) { const q = [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]; quad(...(s > 0 ? q : q.reverse())); }
  quad([W + 3, FOOT, F], [W + 3, FOOT, -D], [W + 3, C, -D], [W + 3, C, F]); quad([-W - 3, FOOT, -D], [-W - 3, FOOT, F], [-W - 3, C, F], [-W - 3, C, -D]);
  quad([-W, C, F], [W, C, F], [W, C, -D], [-W, C, -D]);
  quad([-HALF, LOW, F], [HALF, LOW, F], [HALF, LOW, -D], [-HALF, LOW, -D]); quad([-HALF, TOP, -D], [HALF, TOP, -D], [HALF, TOP, F], [-HALF, TOP, F]);
  quad([-HALF, LOW, F], [-HALF, LOW, -D], [-HALF, TOP, -D], [-HALF, TOP, F]); quad([HALF, LOW, -D], [HALF, LOW, F], [HALF, TOP, F], [HALF, TOP, -D]);
  return t;
}

/** The water that carries the great wave: from its lip down its back to the sea, and from its inner bank. `step` rings and `rows` of it, begun `off` metres off the lips. */
function* mountain(track, step, rows, shape, off = 0) {
  const at = (r, x, y) => [r.at[0] + r.out[0] * x, r.at[1] + y, r.at[2] + r.out[2] * x], from = track.rings.findIndex((r) => r.s > 128), lines = [], last = track.rings.findIndex((r) => track.long - r.s < 268);
  for (let i = from; i <= last; i += step) {
    const r = track.rings[i], here = (p) => sub(p, r.at), loc = (p) => { const d = here(p); return [d[0] * r.out[0] + d[2] * r.out[2], d[1]]; }, rear = smooth(128, 215, r.s) * (1 - 0.6 * smooth(330, 268, track.long - r.s)), sea = -3 - r.at[1], [tx, ty] = loc(r.ring[TIP + 1]).map((v, k) => v + (k ? -off : off)), [ix, iy] = loc(r.ring[0]).map((v) => v - off), down = (y) => mix(y - 9, sea, smooth(0, 0.6, rear));
    // Over the bulge of the barrel first, and only then down and out.
    const [bx, by] = loc(r.ring[TIP + 2]).map((v, k) => v + (k ? 0 : off + 1)), span = (24 + 0.16 * r.at[1]) * rear + 2, back = [], inner = [], bend = Math.ceil(rows / 3);
    for (let k = 0; k <= rows; k++) {
      const t = k / rows, u = min(1, k / bend), w = max(0, (k - bend) / (rows - bend)), a = (u * PI) / 2;
      back.push([...(k <= bend ? at(r, tx + (bx - tx) * sin(a), by + (ty - by) * cos(a)) : at(r, bx + span * (0.40 * w + 0.60 * w ** 3), mix(by, min(by - 2, down(by)), w ** 0.95))), t]);
      inner.push([...at(r, ix - 1 - (5 + 12 * rear) * t ** 2.2, mix(iy, down(iy), t)), t]);
    }
    lines.push({ s: r.s, back, inner });
    if (i % 12 === 0) yield;
  }
  for (let i = 0; i + 1 < lines.length; i++) {
    const a = lines[i], b = lines[i + 1];
    for (const side of ['back', 'inner']) for (let k = 0; k < rows; k++) { const q = [a[side][k], a[side][k + 1], b[side][k + 1], b[side][k]], p = q.map((v) => v.slice(0, 3)), t = q.map((v, n) => [OF.water, v[3] ** 3 * (side === 'back' ? 1 : 0.8), n < 2 ? a.s : b.s, v[3] * 90 + (side === 'back' ? 0 : 200)]); if (side === 'inner') shape.quad(p[0], p[1], p[2], p[3], t); else shape.quad(p[3], p[2], p[1], p[0], [t[3], t[2], t[1], t[0]]); }
    if (i % 10 === 0) yield;
  }
}

/** A curl of foam: a band that rolls up at its end, with a smaller one or two on its back; flat, seen from both sides. It reaches along -x and bends down, or first `rises` and then does. */
function scroll(rises = 0, thick = 0.10) {
  const shape = new Shape(), curls = [];
  const curl = (x, y, way, long, wide, deep) => { const line = [], n = 13; for (let i = 0; i <= n; i++) { const t = i / n; line.push([x, y, wide * (1 - 0.72 * t)]); if (deep && (i === 3 || i === 6)) curl(x + sin(way) * wide * 0.7, y - cos(way) * wide * 0.7, way - 0.8, long * (0.55 - 0.2 * t), wide * 0.6, deep - 1); way += 0.05 + 1.05 * t ** 2.1; const d = (long / n) * (1.4 - 0.9 * t); x += cos(way) * d; y += sin(way) * d; } curls.push(line); };
  curl(0, 0, -0.1 - rises, 1.05, thick, 1);
  const flat = (line, more, z, of) => { const e = line.map(([x, y, w], i) => { const [a, b] = line[min(i + 1, line.length - 1)], [c, d] = line[max(i - 1, 0)], l = hypot(a - c, b - d) || 1, q = w + more; return [[x - ((b - d) / l) * q, y + ((a - c) / l) * q], [x + ((b - d) / l) * q, y - ((a - c) / l) * q]]; }); for (let i = 0; i + 1 < e.length; i++) shape.quad(...[e[i][1], e[i + 1][1], e[i + 1][0], e[i][0]].map(([x, y]) => [-x, -y, z]), [of, of === OF.foam ? 1 : 0, i, more]); };
  for (const l of curls) flat(l, 0.024, 0, OF.ink); for (const l of curls) for (const z of [0.012, -0.012]) { flat(l, 0, z, OF.foam); flat(l.slice(1, -3).map(([x, y, w]) => [x, y, w * 0.3]), 0, z * 1.6, OF.water); }
  return shape;
}

function torch() {
  const s = new Shape(), ring = (y, r, n = 5) => Array.from({ length: n }, (_, i) => { const a = -(i / n) * 2 * PI; return [cos(a) * r, y, sin(a) * r]; });
  s.loft([ring(-3, 0.16), ring(6, 0.13)], () => [OF.wood, 0, 0, 0]).loft([ring(5.7, 0.2), ring(6.2, 0.55), ring(6.8, 0.62), ring(6.7, 0.1)], (i) => [i === 1 ? OF.cream : OF.hot, 0, 0, 0]);
  for (const [r, h, g] of [[0.62, 2.6, 0], [0.34, 1.6, 1]]) s.loft([ring(6.7, r * 0.7), ring(7.1, r), ring(6.7 + h * 0.5, r * 0.72), ring(6.7 + h, 0.02)], (i) => [OF.fire, g, i / 3, 0]);
  return s;
}
function palm() {
  const s = new Shape(), n = 7, trunk = (t) => [2.2 * t ** 1.7 - 0.6, 11.5 * t ** 0.93, 0.3 * t], rings = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), [x, y, z] = trunk(t), r = 0.42 * (1 - 0.5 * t) * (i % 2 ? 1.12 : 0.94); return Array.from({ length: 6 }, (_, k) => { const a = -(k / 6) * 2 * PI; return [x + cos(a) * r, y, z + sin(a) * r]; }); });
  s.loft(rings, (i) => [i % 2 ? OF.wood : OF.ink, 0, 0, i]);
  const [tx, ty, tz] = trunk(1);
  for (let f = 0; f < 9; f++) { const a = (f / 9) * 2 * PI + 0.3, long = 5.2 + (f % 3) * 0.5, m = 7, spine = []; let x = 0, y = 0, w = 0.62 - (f % 2) * 0.35; for (let i = 0; i <= m; i++) { spine.push([x, y]); x += (cos(w) * long) / m; y += (sin(w) * long) / m; w -= 0.34; }
    const p = (i, o, d) => { const [u, v] = spine[i]; return [tx + cos(a) * u - sin(a) * o, ty + v - d, tz + sin(a) * u + cos(a) * o]; };
    for (let i = 0; i < m; i++) for (const o of [1, -1]) { const t = (i + 0.5) / m, b = 1.05 * sin(PI * min(1, t * 0.85 + 0.15)), tone = [OF.leaf, i / m, f / 9, o]; s.tri(p(i, 0, 0), p(i + 1, 0, 0), p(min(m, i + 1), o * b, 0.55 * b + 0.2), tone); } }
  for (const [u, v] of [[0.4, 0], [-0.3, 0.35], [-0.2, -0.4]]) s.box([tx + u, ty - 0.35, tz + v], [0.5, 0.55, 0.5], [OF.wood, 0, 0, 0], u);
  s.loft([[4.2, -0.6], [3.4, 0.55], [1.6, 1.05], [0.02, 1.15]].map(([r, y]) => Array.from({ length: 9 }, (_, k) => { const a = -(k / 9) * 2 * PI; return [cos(a) * r * 1.15, y, sin(a) * r]; })), (i) => [OF.sand, i / 3, 0, 0]);
  return s;
}
function canoe() {
  const s = new Shape(), n = 8, hull = (z0, long, wide, high) => { const rings = Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1, w = wide * (1 - t * t) + 0.03, y = high * t * t * t * t * 1.5; return [[w, 0.55 + y], [w * 0.6, -0.1 + y * 0.7], [-w * 0.6, -0.1 + y * 0.7], [-w, 0.55 + y]].map(([a, b]) => [t * long, b, z0 + a]); }); s.loft(rings, (i) => [i % 2 ? OF.hot : OF.wood, 0, i, 0]); };
  hull(0, 4.6, 0.55, 1.5); hull(2.3, 2.6, 0.22, 0.5);
  for (const x of [-1.3, 1.3]) s.box([x, 0.75, 1.15], [0.12, 0.1, 2.6], [OF.wood, 0, 0, 0]);
  s.box([0.3, 3, 0], [0.12, 6, 0.12], [OF.wood, 0, 0, 0]);
  const b = new Block({ shape: new Shape(), deep: 0.1 }); b.lined([[0.2, 0.9], [2.6, 4.6], [2.1, 6.3], [-0.6, 5.9]], 1, OF.cream, 0.12); for (let i = 0; i < 3; i++) { const y = 2.6 + i * 1.05, k = 0.35 + i * 0.28; for (let j = 0; j < 3; j++) b.cut([[0.2 + j * k * 0.55 + i * 0.1, y + 0.7], [0.2 + (j + 0.9) * k * 0.55 + i * 0.1, y + 0.7], [0.2 + (j + 0.45) * k * 0.55 + i * 0.1, y]], 1.4, i % 2 ? OF.hot : OF.wood, 1); }
  s.add(b.shape); s.add(b.shape, [0, 0, 0.02]);
  return s;
}
/** A head as it stands about by the dozen: twenty wide and forty high. */
function* small(shape, style) {
  const f = (x) => 5.5 - 1.6 * (abs(x) / 10) ** 2.4, b = new Block({ shape, front: f, strip: 5, deep: 1.9 });
  yield* face(b, 0, 0, 20, 40, { deep: 1, style, fine: 14 });
  // It looks both ways.
  const other = new Block({ shape: new Shape(), front: (x) => f(x) + 3, strip: 5, deep: 1.9 }); yield* face(other, 0, 0, 20, 40, { deep: 0, style: style + 1, fine: 12 }); shape.add(other.shape, [0, 0, 0], PI); yield;
  const ring = (y, k = 1) => [[-10, f(10)], [-11, 0], [-10, -6], [-4, -8.5], [4, -8.5], [10, -6], [11, 0], [10, f(10)]].map(([x, z]) => [x * k, y, z * k]);
  const rings = [ring(-4, 1.04), ring(0), ring(12), ring(24), ring(34.4), ring(34.4, 0.02)];
  shape.loft(rings.map((r) => [...r].reverse()), (i, k) => [OF.side, 0, k * 6, [-4, 0, 12, 24, 34.4, 34.4][i]]);
}

export async function build() {
  const T = tracks(); await pause();
  const head = new Shape(), swell = new Shape(), hull = new Shape(), lip = new Shape(), marks = [];
  await bit(great(head));
  await bit(mountain(T.wave, 2, 9, swell)); await bit(mountain(T.wave, 6, 3, hull, 5));
  // A roll of foam along the lip from end to end, and the scrolls that hang from it.
  const R = T.wave.rings, rolls = R.filter((_, i) => i % 2 === 0).map((r) => { const p = r.ring[TIP], o = open(r.s, T.wave.long - r.s), k = 0.35 + 1.25 * o; return Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 2 * PI; return [p[0] + r.out[0] * cos(a) * k, p[1] + sin(a) * k, p[2] + r.out[2] * cos(a) * k]; }); });
  lip.loft(rolls, (i, k) => [OF.foam, 0, i * 10, k]); await pause();
  R.forEach((r, i) => { const o = open(r.s, T.wave.long - r.s); if (o < 0.2 || i % 2) return; const p = r.ring[TIP]; marks.push({ mesh: 'scroll', x: p[0], y: p[1], z: p[2], yaw: atan2(r.out[2], r.out[0]), scale: [15, 7, 10, 6, 12][(i / 2) % 5] * o, seed: (i * 0.618) % 1 });
    // And on the crest, thrown back over it, what makes a wave of it from afar.
    if (i % 6) return;
    const c = r.ring[TIP + 1], way = atan2(r.out[2], r.out[0]); marks.push({ mesh: 'finger', x: c[0] + r.out[0] * 5, y: c[1] - 5, z: c[2] + r.out[2] * 5, yaw: way + (i % 12 ? PI : 0), scale: [80, 52, 66][(i / 6) % 3] * o, seed: (i * 0.381) % 1 }); });
  // The water that falls out of the mouth.
  const fall = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return Array.from({ length: 13 }, (_, k) => { const x = mix(-HALF + 3, HALF - 3, k / 12); return [x * (1 + 0.25 * t), mix(LOW + 1.2, -3, t ** 1.8), D + 4 + 40 * t + 2 * cos(x * 0.2)]; }); });
  for (let i = 0; i < 8; i++) for (let k = 0; k < 12; k++) { const q = [fall[i][k], fall[i + 1][k], fall[i + 1][k + 1], fall[i][k + 1]]; swell.quad(...q, [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([a, b]) => [OF.fall, a / 8, b * 6, a * 7])); }
  // Torches along the slide and the riser, and a ring of them on the crown.
  for (const t of [T.slide, T.rise]) t.rings.forEach((r, i) => { if (i % 8 !== 4) return; for (const p of [r.ring[0], r.ring[r.ring.length - 2]]) marks.push({ mesh: 'torch', x: p[0], y: p[1], z: p[2], yaw: i, scale: 1.25, seed: (i * 0.37) % 1 }); });
  for (const [x, z] of [[-78, -46], [78, -46], [-30, 44], [30, 44], [-78, 34], [78, 34], [0, -46]]) marks.push({ mesh: 'torch', x, y: C, z, scale: 2.4, seed: abs(x) / 90 });
  const heads = [new Shape(), new Shape()];
  for (const [i, s] of heads.entries()) await bit(small(s, i));
  const meshes = { great: head.mesh }; await pause();
  Object.assign(meshes, { swell: swell.mesh, lip: lip.mesh, scroll: scroll().mesh, finger: scroll(0.8, 0.15).mesh }); await pause();
  Object.assign(meshes, { head0: heads[0].mesh, head1: heads[1].mesh, palm: palm().mesh, torch: torch().mesh, canoe: canoe().mesh }); await pause();
  const near = solids([...bones(), ...hull.triangles], 16);
  return { meshes, landmark: [{ mesh: 'great', x: 0, y: 0, z: 0 }, { mesh: 'swell', x: 0, y: 0, z: 0 }, { mesh: 'lip', x: 0, y: 0, z: 0 }, ...marks], tracks: [T.wave, T.slide, T.rise], near, reach: 400, beacon: [0, 64, 46], barrel: T.wave };
}
