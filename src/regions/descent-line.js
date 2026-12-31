// A line through the air for a track, made as one would fly it: length after
// length, each with how far it turns and how steep it is at its end.

import { cross, unit } from '../vec.js';

const PULL = 20.3, STEP = 4, { sin, cos, max, min, atan, hypot } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const falls = (speed, y0, y) => Math.sqrt(max(100, speed * speed + 2 * PULL * (y0 - y)));

/** Points `{ p, yaw, pitch, v }`, evenly along, made a smooth line. */
function drawn(pts, long) {
  const n = pts.length - 1, D = long / n, way = (q) => [sin(q.yaw) * cos(q.pitch), sin(q.pitch), -cos(q.yaw) * cos(q.pitch)];
  const get = (s) => {
    const f = max(0, min(n - 1e-9, s / D)), i = Math.floor(f), t = f - i, a = pts[i], b = pts[i + 1], va = way(a), vb = way(b), u = t * t, c = u * t, L = hypot(...a.p.map((q, k) => b.p[k] - q));
    const h = [2 * c - 3 * u + 1, (c - 2 * u + t) * L, 3 * u - 2 * c, (c - u) * L], place = a.p.map((q, k) => q * h[0] + va[k] * h[1] + b.p[k] * h[2] + vb[k] * h[3]), mix = (k) => a[k] + (b[k] - a[k]) * t;
    const on = unit(va.map((q, k) => q + (vb[k] - q) * t));
    return { at: place, on, out: unit(cross(on, [0, 1, 0])), yaw: mix('yaw'), pitch: mix('pitch'), speed: mix('v') };
  };
  return { long, at: get, end: get(long), path: (t) => get(t * long) };
}
/**
 * `at` where it begins, `yaw` (0 looks along -z) and `pitch` (radians, up is
 * positive) the way it goes there, `speed` how fast one comes (m/s), the same
 * all along if `even`. `parts`: `{ long, turn, to }`, metres, radians to the
 * right in all, and the pitch it comes to. Gives `{ path, long, at(s), end }`:
 * `path` for a Track, `at(s)` `{ at, on, out, yaw, pitch, speed }` `s` metres on.
 */
export function line({ at, yaw = 0, pitch = 0, speed = 20, even = false, parts }) {
  const pts = [];
  let p = [...at], y = yaw, e = pitch, long = 0;
  const put = () => pts.push({ p, yaw: y, pitch: e, v: even ? speed : falls(speed, at[1], p[1]) });
  put();
  for (const { long: l, turn = 0, to = e } of parts) {
    const n = max(1, Math.round(l / STEP)), d = STEP, from = e, all = n * d, ease = min(60, all * 0.35), w = (q) => smooth(0, ease, q) * smooth(0, ease, all - q);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += w((i + 0.5) * d) * d;
    for (let i = 0; i < n; i++) {
      const bend = (turn * w((i + 0.5) * d)) / sum, half = y + (bend * d) / 2, mid = from + (to - from) * smooth(0, 1, (i + 0.5) / n);
      p = [p[0] + sin(half) * cos(mid) * d, p[1] + sin(mid) * d, p[2] - cos(half) * cos(mid) * d];
      y += bend * d; e = from + (to - from) * smooth(0, 1, (i + 1) / n);
      put();
    }
    long += all;
  }
  return drawn(pts, long);
}
/** The same for a line that is known by its places: `f(t)`, t 0 to 1. */
export function curve(f, speed = 20) {
  const fine = Array.from({ length: 4001 }, (_, i) => f(i / 4000)), far = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + hypot(...fine[i].map((v, k) => v - fine[i - 1][k])));
  const long = far.at(-1), n = Math.round(long / STEP), ps = [];
  for (let i = 0, k = 0; i <= n; i++) { const s = (i * long) / n; while (k < 3999 && far[k + 1] < s) k++; const t = (s - far[k]) / (far[k + 1] - far[k] || 1); ps.push(fine[k].map((v, c) => v + (fine[k + 1][c] - v) * t)); }
  const ways = ps.map((p, i) => { const a = ps[max(0, i - 1)], b = ps[min(n, i + 1)]; return b.map((v, k) => v - a[k]); }), yaws = [];
  ways.forEach((w, i) => { let y = Math.atan2(w[0], -w[2]); if (i) y += Math.round((yaws[i - 1] - y) / (2 * Math.PI)) * 2 * Math.PI; yaws.push(y); });
  return drawn(ps.map((p, i) => ({ p, yaw: yaws[i], pitch: atan(ways[i][1] / hypot(ways[i][0], ways[i][2])), v: falls(speed, ps[0][1], p[1]) })), long);
}
/** A smooth way through [[x, y], ...] that never goes past a knot. */
export function knots(k) {
  const n = k.length, d = k.slice(1).map((q, i) => (q[1] - k[i][1]) / (q[0] - k[i][0])), m = k.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => { let i = 0; while (i < n - 2 && x > k[i + 1][0]) i++; const [x0, y0] = k[i], [x1, y1] = k[i + 1], w = x1 - x0, t = max(0, min(1, (x - x0) / w)), u = t * t, c = u * t; return y0 * (2 * c - 3 * u + 1) + m[i] * w * (c - 2 * u + t) + y1 * (3 * u - 2 * c) + m[i + 1] * w * (c - u); };
}
/** How far the back of a `bank` goes down behind its lips (m): so much of `lip` a shader has to take off, on tracks of kind 2. */
export const BACK = 20;
/**
 * A gutter whose outer wall goes on, steeper and steeper, until it stands upright: who
 * comes fast rides up it and stays in. `hand` 1 has that wall on the right; `more` how
 * much wall there is. It has a back, as a track's under side runs straight from its last
 * points to its keel and would cut through a hollow wall.
 */
export const bank = (hand, inner, outer, more = 1) => {
  const w = [[outer, 1.35 * outer]], i = [[-inner, 1.35 * inner]];
  for (const a of [1.08, 1.22, 1.36, 1.5]) { const [x, y] = w.at(-1); w.push([x + cos(a) * 6 * more, y + sin(a) * 6 * more]); }
  for (const a of [1.05, 1.15, 1.25, 1.35]) { const [x, y] = i[0]; i.unshift([x - cos(a) * 1.5 * more, y + sin(a) * 1.5 * more]); }
  w.push([w.at(-1)[0] + 0.4, w.at(-1)[1] - BACK]); i.unshift([i[0][0] - 0.4, i[0][1] - BACK]);
  const all = [...i, [0, 0], ...w]; return hand > 0 ? all : all.map(([x, y]) => [-x, y]).reverse();
};
