// Carving. A face is cut out of flat shapes, each standing out of the wood by
// its own height, painted and with a dark line round it; in its forehead and
// between its teeth sits a smaller face, and in that one another.

import { Shape } from './tools.js';

/** What a thing is made of: the first number of its paint. The second is how much it glows, the others its own place on it (m). */
export const OF = { wood: 0, ink: 1, cream: 2, hot: 3, eye: 4, water: 5, foam: 6, fire: 7, leaf: 8, fall: 9, gullet: 10, side: 11, sand: 12 };
const { abs, sin, cos, sign, PI, max, min, hypot } = Math;

const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
/** A flat shape in triangles, its corners against the clock. */
function cutUp(p) {
  const left = p.map((_, i) => i), out = [], turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let guard = 0; left.length > 3 && guard < 4000; guard++) {
    let done = false;
    for (let i = 0; i < left.length && !done; i++) {
      const [a, b, c] = [left[(i + left.length - 1) % left.length], left[i], left[(i + 1) % left.length]].map((k) => p[k]);
      if (turn(a, b, c) <= 1e-9) continue;
      if (left.some((k) => { const q = p[k]; return q !== a && q !== b && q !== c && !(q[0] === a[0] && q[1] === a[1]) && !(q[0] === c[0] && q[1] === c[1]) && turn(a, b, q) > 0 && turn(b, c, q) > 0 && turn(c, a, q) > 0; })) continue;
      out.push([a, b, c]); left.splice(i, 1); done = true;
    }
    if (!done) left.splice(left.findIndex((k, i) => abs(turn(p[left[(i + left.length - 1) % left.length]], p[k], p[left[(i + 1) % left.length]])) <= 1e-9), 1);
  }
  if (left.length === 3) out.push(left.map((k) => p[k]));
  return out;
}
/** What of a flat shape lies between two upright lines. */
function between(p, x0, x1) {
  for (const [x, s] of [[x0, 1], [x1, -1]]) {
    const out = [];
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], u = (a[0] - x) * s, v = (b[0] - x) * s; if (u >= 0) out.push(a); if (u * v < 0) out.push([x, a[1] + ((b[1] - a[1]) * u) / (u - v)]); });
    p = out;
    if (p.length < 3) return [];
  }
  return p;
}

/** Something to carve on: `front(x)` how far out the wood stands there, bent only at every `strip` metres; `deep` how far the highest cut stands out of it. */
export class Block {
  constructor({ front = () => 0, strip = 1e9, deep = 1, shape = new Shape() }) { Object.assign(this, { front, strip, deep, shape, lift: 0 }); }
  place([x, y], h) { const { strip, front } = this; let z = front(x); if (strip < 1e8) { const i = Math.floor(x / strip), f = x / strip - i; z = front(i * strip) * (1 - f) + front((i + 1) * strip) * f; } return [x, y, z + (this.lift + h) * this.deep]; }
  strips(p) { const { strip } = this; if (strip > 1e8) return [p]; const xs = p.map((q) => q[0]), out = []; for (let i = Math.floor(min(...xs) / strip); i * strip < max(...xs); i++) { const q = between(p, i * strip, (i + 1) * strip); if (q.length > 2) out.push(q); } return out; }
  /** A shape `high` out of the wood, its sides going down to `low`. */
  cut(points, high, of, low = 0, glow = 0) {
    const p = area(points) < 0 ? [...points].reverse() : points, { shape } = this, paint = ([x, y], m = of, g = glow) => [m, g, x, y];
    for (const t of cutUp(p)) for (const q of this.strips(t)) for (let i = 2; i < q.length; i++) shape.tri(this.place(q[0], high), this.place(q[i - 1], high), this.place(q[i], high), [paint(q[0]), paint(q[i - 1]), paint(q[i])]);
    if (high - low > 0.02) p.forEach((a, i) => { const b = p[(i + 1) % p.length], m = of === OF.eye || of === OF.ink ? OF.ink : OF.wood; if (a[0] === b[0] && a[1] === b[1]) return; shape.quad(this.place(a, low), this.place(b, low), this.place(b, high), this.place(a, high), [paint(a, m, 0), paint(b, m, 0), paint(b, m, 0), paint(a, m, 0)]); });
  }
  /** The same with a dark line `line` wide about it. */
  lined(points, high, of, line, low = 0, glow = 0) { this.cut(grown(points, line), max(low + 0.03, high - 0.07), OF.ink, low); this.cut(points, high, of, high - 0.07, glow); }
}
/** A shape with its edge `d` further out. */
function grown(p, d) {
  const s = sign(area(p)), n = p.length;
  return p.map((b, i) => { const a = p[(i + n - 1) % n], c = p[(i + 1) % n], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], l = hypot(...u) || 1, m = hypot(...v) || 1, k = [u[1] / l + v[1] / m, -u[0] / l - v[0] / m], q = max(0.45, (k[0] * k[0] + k[1] * k[1]) / 2); return [b[0] + (s * k[0] * d) / q, b[1] + (s * k[1] * d) / q]; });
}
export const round = (x, y, a, b, n = 24, power = 2) => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * 2 * PI, c = cos(t), s = sin(t); return [x + a * sign(c) * abs(c) ** (2 / power), y + b * sign(s) * abs(s) ** (2 / power)]; });

/**
 * A face on a block, `w` wide and `h` high from its foot at `y0`, about `x0`. `deep`
 * faces lie in one another; `style` 0 to 2 its eyes and teeth; `fine` how round
 * the round is; `gape`, if there is a way through its mouth, that hole:
 * `{ half, low, top }` in metres. Stops now and then to let others work.
 */
export function* face(block, x0, y0, w, h, { deep = 1, style = 0, fine = 24, gape = null, base = true } = {}) {
  const X = (u) => x0 + (u * w) / 2, Y = (v) => y0 + v * h, L = w * 0.0065, at = (p) => p.map(([u, v]) => [X(u), Y(v)]), pair = (p, ...rest) => { for (const s of [1, -1]) block.lined(p.map(([u, v]) => [X(u * s), Y(v)]), ...rest); };
  const teeth = (u0, u1, v0, v1, n, high, of, low, square = 0) => { const d = (u1 - u0) / n; for (let i = 0; i < n; i++) { const a = u0 + i * d; block.cut(at(square ? [[a + d * 0.07, v0], [a + d * 0.93, v0], [a + d * (0.93 - square), v1], [a + d * (0.07 + square), v1]] : [[a + d * 0.04, v0], [a + d * 0.96, v0], [a + d / 2, v1]]), high, of, low); } };
  if (base) block.cut(at([[-1, 0], [1, 0], [1, 0.86], [-1, 0.86]]), 0.02, OF.wood);
  // The crown: planks, the middle ones the highest, and a band of teeth under them.
  const n = 9;
  for (let i = 0; i < n; i++) { const a = -0.98 + (1.96 * i) / n, b = a + 1.96 / n, m = (a + b) / 2, up = gape && abs(m) > 0.36 ? 0.955 : 1.0 - 0.05 * abs(m) * 2; block.lined(at([[a + 0.012, 0.86], [b - 0.012, 0.86], [b - 0.012, up - 0.03], [m, up], [a + 0.012, up - 0.03]]), i % 2 ? 0.52 : 0.74, i % 2 ? OF.hot : OF.wood, L); }
  block.lined(at([[-1, 0.80], [1, 0.80], [1, 0.856], [-1, 0.856]]), 0.86, OF.ink, L * 0.4); teeth(-0.99, 0.99, 0.853, 0.808, n * 2, 0.92, OF.cream, 0.86);
  yield;
  // Cheeks, cut with lines that follow the jaw.
  for (let i = 0; i < 4; i++) { const v = 0.505 - i * 0.03, u = 0.62 + i * 0.086; if (!gape || u > gape.half / (w / 2) + 0.17) for (const s of [1, -1]) block.cut(at([[u, v], [u + 0.034, v], [u + 0.045, 0.10 + i * 0.03], [u + 0.012, 0.10 + i * 0.03]].map(([p, q]) => [p * s, q])), 0.04, OF.ink, 0.02); }
  // The forehead's own face, and a plate on either side of it.
  if (deep > 0) { const was = [block.lift, block.deep]; block.lift += 0.5 * (block.deep / (block.deep * 0.45)); block.deep *= 0.45; yield* face(block, X(0), Y(0.638), w * 0.27, h * 0.155, { deep: deep - 1, style: (style + 1) % 3, fine: max(10, fine * 0.6 | 0) }); [block.lift, block.deep] = was; }
  pair([[0.33, 0.715], [0.95, 0.74], [0.95, 0.788], [0.33, 0.785]], 0.5, OF.hot, L); for (const s of [1, -1]) teeth(0.35 * s, 0.93 * s, 0.783, 0.735, 7, 0.58, OF.cream, 0.5);
  yield;
  // Brows: a heavy bird's wing over each eye, and the same again on it, and again.
  for (let k = 0; k < 3; k++) { const a = k * 0.019, z = 1 - k * 0.2; pair([[0.07 + k * 0.03, 0.592 - a * 0.2], [0.31 * z + 0.05, 0.688 - a], [0.97 - k * 0.1, 0.712 - a], [0.90 - k * 0.12, 0.652 + a * 0.2], [0.43 * z + 0.05, 0.622 + a * 0.2], [0.14 + k * 0.03, 0.556 + a]], 0.80 + k * 0.10, [OF.wood, OF.cream, OF.hot][k], L * (1 - k * 0.2), k ? 0.7 + k * 0.1 : 0); }
  // Eyes: rings in rings, the innermost alight.
  for (const s of [1, -1]) {
    const x = X(0.47 * s), y = Y(0.552), a = w * 0.158, b = h * [0.060, 0.056, 0.042][style], power = [2.6, 1.05, 1.5][style];
    block.cut(round(x, y, a * 1.2, b * 1.24, fine, power), 0.05, OF.ink, 0.02); block.cut(round(x, y, a, b, fine, power), 0.34, OF.cream, 0.05); block.cut(round(x, y, a * 0.74, b * 0.76, fine, power), 0.42, OF.ink, 0.34); block.cut(round(x, y, a * 0.58, b * 0.62, fine, power), 0.52, OF.eye, 0.42, 1); block.cut(round(x, y, a * 0.19, b * 0.25, max(8, fine >> 1), power), 0.60, OF.ink, 0.52);
  }
  yield;
  // The nose: a wedge that widens, with a comb down its ridge.
  block.lined(at([[-0.075, 0.612], [0.075, 0.612], [0.165, 0.472], [0.265, 0.444], [0.19, gape ? 0.446 - 0.012 : 0.405], [-0.19, gape ? 0.446 - 0.012 : 0.405], [-0.265, 0.444], [-0.165, 0.472]]), 1, OF.wood, L);
  for (let k = 0; k < 4; k++) { const v = 0.585 - k * 0.034, u = 0.045 + k * 0.022; block.cut(at([[-u, v], [0, v - 0.018], [u, v], [u, v - 0.012], [0, v - 0.030], [-u, v - 0.012]]), 1.05, OF.cream, 1); }
  // The mouth.
  if (gape) {
    const y = (gape.low + gape.top) / 2, b = (gape.top - gape.low) / 2, hole = (k) => round(X(0), y, gape.half + k, b + k, 48, 5), ringed = (o, i, high, of, low) => { const p = hole(o), q = hole(i); p.forEach((_, k) => { const m = (k + 1) % p.length; block.cut([p[k], p[m], q[m], q[k]], high, of, low); }); };
    ringed(13, 7.5, 0.62, OF.hot, 0); ringed(7.5, 5.5, 0.60, OF.ink, 0); ringed(5.5, -0.5, 0.86, OF.cream, 0);
  } else {
    const wide = [0.80, 0.86, 0.72][style], top = 0.368, low = 0.135, y = Y((top + low) / 2), b = (h * (top - low)) / 2;
    block.lined(round(X(0), y, (w / 2) * (wide + 0.10), b + h * 0.026, fine, 4), 0.46, OF.hot, L); block.cut(round(X(0), y, (w / 2) * wide, b, fine, 4), 0.48, OF.ink, 0.46);
    const m = [6, 8, 5][style], sq = style === 1 ? 0 : 0.10, e = wide * 0.90;
    teeth(-e, e, top - 0.014, top - 0.088, m, 0.66, OF.cream, 0.48, sq); teeth(-e, e, low + 0.014, low + 0.080, m, 0.62, OF.cream, 0.48, sq);
    if (deep > 0) { const was = [block.lift, block.deep]; block.lift += 0.52 / 0.4; block.deep *= 0.4; yield* face(block, X(0), Y(low + 0.052), w * 0.25, h * 0.13, { deep: deep - 1, style: (style + 2) % 3, fine: max(10, fine * 0.6 | 0) }); [block.lift, block.deep] = was; }
  }
  // The chin: two rows of teeth that meet.
  const a = gape ? 0.058 : 0.095;
  block.lined(at([[-1, 0.004], [1, 0.004], [1, a], [-1, a]]), 0.56, OF.wood, L * 0.5); teeth(-0.99, 0.99, a - 0.006, a * 0.52, 14, 0.66, OF.cream, 0.56); teeth(-0.99, 0.99, 0.008, a * 0.50, 14, 0.62, OF.hot, 0.56);
  yield;
}
