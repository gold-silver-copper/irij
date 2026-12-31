// What stands on the mountain, each made of smaller ones of itself. Corners are
// seven numbers: a place, a normal, and how much snow lies there. All are 1 high.

class Shape {
  constructor() { this.v = []; }
  tri(a, b, c, n, snow = [1, 1, 1]) { [a, b, c].forEach((p, i) => this.v.push(...p, ...(Array.isArray(n[0]) ? n[i] : n), snow[i])); }
  flat(a, b, c, snow) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
    this.tri(a, b, c, n.map((x) => x / l), snow);
  }
  /** A many-sided spike from `a` to its point `b`. */
  spike(a, b, r, sides, blunt = 0) {
    const z = b.map((x, i) => x - a[i]), l = Math.hypot(...z), d = z.map((x) => x / l), up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let x = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const k = Math.hypot(...x); x = x.map((q) => q / k);
    const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]];
    const ring = (at, s, i) => { const t = (i / sides) * 6.2832; return a.map((q, j) => q + z[j] * at + (x[j] * Math.cos(t) + y[j] * Math.sin(t)) * s); };
    for (let i = 0; i < sides; i++) {
      const p = ring(0, r, i), q = ring(0, r, i + 1);
      if (!blunt) { this.flat(p, q, b); continue; }
      const s = ring(blunt, r * 0.86, i), t = ring(blunt, r * 0.86, i + 1);
      this.flat(p, q, t); this.flat(p, t, s); this.flat(s, t, b);
    }
  }
  get done() { return new Float32Array(this.v); }
}

/** A frond: a leaf with leaves, that have leaves. */
function frond(m, from, yaw, droop, long, depth) {
  const c = Math.cos(yaw), s = Math.sin(yaw), w = long * (depth ? 0.085 : 0.21), at = (t, side) => [from[0] + c * long * t - s * side, from[1] - droop * long * t * (0.35 + 0.65 * t), from[2] + s * long * t + c * side];
  const n = [c * 0.45, 0.88, s * 0.45], tip = at(1, 0);
  m.tri(at(0, w), at(0, -w), tip, n, [0.25, 0.25, 1]);
  if (!depth) return;
  const pairs = depth > 1 ? 5 : 3;
  for (let i = 0; i < pairs; i++) { const t = 0.16 + (0.7 * i) / pairs, l = long * 0.5 * (1 - t * 0.72); for (const k of [-1, 1]) frond(m, at(t, 0), yaw + k * 0.85, droop * 0.8, l, depth - 1); }
}

export function pine(whorls, arms, depth) {
  const m = new Shape();
  m.spike([0, -0.06, 0], [0, 0.96, 0], 0.022, 5);
  for (let k = 0; k < whorls; k++) {
    const t = k / whorls, y = 0.13 + 0.80 * t, long = 0.29 * Math.pow(1 - t, 0.85) + 0.035;
    for (let i = 0; i < arms; i++) frond(m, [0, y + 0.05 * (1 - t), 0], (i / arms) * 6.2832 + k * 2.4, 0.5 + 0.25 * t, long * (0.88 + 0.24 * ((i * 7 + k * 3) % 5) / 5), depth);
  }
  m.spike([0, 0.9, 0], [0, 1, 0], 0.014, 4);
  return m.done;
}

/** From far away: skirts with a toothed hem. */
export function farPine() {
  const m = new Shape();
  for (let k = 0; k < 5; k++) {
    const y = 0.10 + k * 0.165, r = 0.29 * Math.pow(1 - k / 5.4, 0.9), top = [0, y + 0.30, 0], n = 9;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + k, b = ((i + 1) / n) * 6.2832 + k, c = (a + b) / 2, h = [Math.cos(c) * r, y - 0.03, Math.sin(c) * r], e = (q) => [Math.cos(q) * r * 0.62, y + 0.05, Math.sin(q) * r * 0.62], o = [Math.cos(c) * 0.6, 0.75, Math.sin(c) * 0.6]; m.tri(top, h, e(a), o, [1, 0.9, 0.2]); m.tri(top, e(b), h, o, [1, 0.2, 0.9]); }
  }
  return m.done;
}

/** An old tree carries small trees at the ends of its arms, as they do theirs. */
export function elder(leaf) {
  const m = new Shape(), put = (p, size) => { for (let i = 0; i < leaf.length; i += 7) m.v.push(p[0] + leaf[i] * size, p[1] + leaf[i + 1] * size, p[2] + leaf[i + 2] * size, leaf[i + 3], leaf[i + 4], leaf[i + 5], leaf[i + 6]); };
  m.spike([0, -0.05, 0], [0, 0.72, 0], 0.045, 7);
  for (let k = 0; k < 13; k++) {
    const t = k / 13, a = k * 2.39996, r = 0.33 * (1 - t * 0.72), y = 0.16 + 0.46 * t, e = [Math.cos(a) * r, y + 0.07, Math.sin(a) * r];
    m.spike([0, y - 0.03, 0], e, 0.017, 4); put(e, 0.33 * (1 - t * 0.35));
  }
  put([0, 0.56, 0], 0.46);
  return m.done;
}

export function serac(depth) {
  const m = new Shape();
  const grow = (p, d, long, r, deep, turn) => {
    m.spike(p, p.map((x, i) => x + d[i] * long), r, 6, 0.72);
    if (deep) for (let i = 0; i < 4; i++) { const a = turn + i * 1.7, k = 0.05 + 0.12 * i; const e = [d[0] + Math.cos(a) * 0.62, d[1] * 0.85, d[2] + Math.sin(a) * 0.62], l = Math.hypot(...e); grow(p.map((x, j) => x + d[j] * long * k), e.map((x) => x / l), long * (0.62 - 0.09 * i), r * 0.55, deep - 1, a * 1.9); }
  };
  grow([0, -0.12, 0], [0.05, 1, 0.03], 1.1, 0.15, depth, 0.4);
  return m.done;
}

/** An arch, 1 from its middle to its feet, with small arches along its back and ice hanging from it. */
export function arch() {
  const m = new Shape();
  const bow = (cx, cy, r, w, tilt, depth) => {
    const n = depth > 1 ? 18 : 9, sides = 6, at = (i, j) => { const t = Math.PI * (i / n), a = (j / sides) * 6.2832 + i * 0.35, k = w * (1 + 0.7 * Math.pow(Math.abs(Math.cos(t)), 6)) * (0.8 + 0.4 * ((i * 5 + j * 3) % 4) / 4), q = r + Math.cos(a) * k; const x = -Math.cos(t) * q, y = Math.sin(t) * q * 1.06 - (depth > 1 ? 0.1 * (1 - Math.sin(t)) : 0), c = Math.cos(tilt), s = Math.sin(tilt); return [cx + x * c - y * s, cy + x * s + y * c, Math.sin(a) * k * 1.35]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { m.flat(at(i, j), at(i + 1, j), at(i + 1, j + 1)); m.flat(at(i, j), at(i + 1, j + 1), at(i, j + 1)); }
    if (depth < 1) return;
    for (let i = 1; i < 6; i++) { const t = Math.PI * (0.14 + (0.72 * i) / 6), o = r + w * 0.7; bow(cx - Math.cos(t) * o, cy + Math.sin(t) * o * 1.06, r * (0.15 + 0.05 * Math.sin(t)), w * 0.42, Math.PI / 2 - t, depth - 1); }
  };
  bow(0, 0, 1, 0.105, 0, 2);
  for (let i = 0; i < 15; i++) { const t = Math.PI * (0.2 + (0.6 * i) / 14), x = -Math.cos(t) * 0.92, y = Math.sin(t) * 0.95; m.spike([x, y + 0.03, 0.03 * ((i % 3) - 1)], [x, y - 0.10 - 0.16 * ((i * 7) % 5) / 5, 0], 0.022, 4); }
  return m.done;
}
