// The great spire and what stands about it: tiers with smaller spires on every
// ledge, as those have; two lifts up its flank, the bank that goes round it all
// the way down and faces it, and a flight of roofs from tower to tower.

import { STEEP, Track, ridge } from '../ramps.js';
import { cross, sub, unit } from '../vec.js';

const { sin, cos, PI, hypot, max, min, floor, exp, round } = Math;
export const STONE = 0, LANTERN = 1, PLAIN = 2;
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A track without an under side, whose walls may grow steeper than a face. */
class Shell extends Track { faces(n) { return super.faces(n).filter((f) => !f.under); } }
const trough = (i, o, wall, back = wall) => [[-i - back * 0.28, STEEP * i + back], [-i, STEEP * i], [0, 0], [o, STEEP * o], [o + wall * 0.28, STEEP * o + wall]];
const about = (a, turn, r, y) => (t) => { const q = a + turn * t; return { at: [cos(q) * r(t), y(t), sin(q) * r(t)], out: [cos(q), 0, sin(q)] }; };
/** The same with its profile square to the way, for a line that also comes in or goes out fast. */
const square = (path) => (t) => { const h = t < 0.5 ? 1e-4 : -1e-4, p = path(t), d = sub(path(t + h).at, p.at).map((c) => c * Math.sign(h)), out = unit([d[2], 0, -d[0]]); return { at: p.at, out: out[0] * p.out[0] + out[2] * p.out[2] < 0 ? out.map((c) => -c) : out }; };

/** The tiers: from, to, how wide below and above. On the last stands the belfry, and on that the point. */
export const TIERS = [[-26, 92, 126, 116], [92, 176, 90, 84], [176, 246, 62, 57], [246, 300, 39, 36]], BELFRY = [300, 340, 27], POINT = 380;
export const HEART = [0, 321, 0];

const TOP = 152, LEAP = 92, FAR = hypot(TOP, LEAP), ASIDE = Math.atan(LEAP / TOP), HIGH = 238;
export async function rides(rest) {
  const from = 0.35;
  const eased = (u) => { const k = 0.22, q = 1 / (1 - k); return u < k ? (q * u * u) / (2 * k) : u < 1 - k ? q * (u - k / 2) : 1 - (q * (1 - u) ** 2) / (2 * k); };
  // In low from the ground through a plain gutter; only where it goes up round the wall does it need a high side, that would fling a slow one out.
  const lift = (a) => new Shell({ rises: true, path: square(about(a - ASIDE - 7.1, 7.1, (t) => TOP + 244 * max(0, 1 - t / 0.40) ** 1.8, (t) => 3 + 20 * smooth(0, 0.4, t) + (HIGH - 23) * eased(clamp((t - 0.24) / 0.76)))), profile: (s) => { const k = smooth(380, 560, s); return trough(mix(12, 5, k), mix(15, 12.5, k), 9 * k + 0.5, 0.4); } });
  const off = (a, far, tau) => FAR + (FAR * LEAP / TOP) * tau * (1 - exp(-a / tau)) + far * a, turn = 1.16 * PI;
  await rest();
  const bank = new Shell({ kind: 1, path: about(from, turn, (t) => off(t * turn, 42, 0.6), (t) => 5 + 192 * (1 - t) ** 1.18), profile: (s, left) => { const k = 1 + 0.8 * (1 - smooth(20, 170, s)); return trough(6 * k, 18 * k, 13 * smooth(30, 150, s) + 0.5, 0.5); } });
  // Roofs along the same kind of line, begun on the other side: each lies where the leap off the last comes down.
  const roofs = [], place = about(from + PI, 1, (t) => off(t, 27, 0.6), () => 0);
  let a = 0.02, y = 199, v = 50;
  for (let n = 0; n < 6 && y > 14; n++) {
    await rest();
    const long = 92, a0 = a, y0 = y; let s = 0; while (s < long) { const p = place(a).at, q = place(a + 0.004).at; s += hypot(q[0] - p[0], q[2] - p[2]); a += 0.004; }
    const a1 = a, fall = 12, path = (t) => { const p = place(mix(a0, a1, t)); p.at[1] = y0 - fall * (1.16 * t - 0.16 * t ** 4); return p; };
    roofs.push(new Track({ kind: 2, path, keel: 1.5, profile: (q, left) => ridge(17 * clamp((min(q, left) + 3) / 14) ** 0.6) }));
    // On through the air for so long, and a little lower than one comes, that nobody meets its end.
    v = min(74, Math.sqrt(v * v * 0.93 + 2 * 20.32 * fall)); const air = 0.72; s = 0; while (s < v * air) { const p = place(a).at, q = place(a + 0.004).at; s += hypot(q[0] - p[0], q[2] - p[2]); a += 0.004; }
    y = y0 - fall - 0.5 * 20.32 * air * air - v * air * 0.10 - 5;
    if (hypot(...place(a + 0.3).at) > 394) break;
  }
  await rest();
  const up = lift(from); await rest();
  return { tracks: [up, lift(from + PI), bank, ...roofs], bank, roofs };
}

const dice = (n) => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
/** Triangles about an upright or leaning line, as a mesh and, if asked, to be met. */
export class Works {
  constructor() { this.v = new Float32Array(1 << 16); this.n = 0; this.met = []; }
  put(...c) { if (this.n + 10 > this.v.length) { const v = new Float32Array(this.v.length * 2); v.set(this.v); this.v = v; } this.v.set(c, this.n); this.n += 10; }
  /** Two rings joined: `bays` how many windows go round, `ribs` how deep the wall stands back between its buttresses. */
  drum(a, ra, b, rb, sides, { bays = 0, ribs = 0, kind = PLAIN, solid = 0, seed = 0, lid = false } = {}) {
    const d = unit(sub(b, a)), up = Math.abs(d[1]) > 0.97 ? [1, 0, 0] : [0, 1, 0], x = unit(cross(up, d)), y = cross(d, x), long = hypot(...sub(b, a)), at = (e, r, i, n, deep = 0) => { const q = (i / n) * 2 * PI, k = r - deep; return e.map((c, j) => c + (x[j] * cos(q) + y[j] * sin(q)) * k); };
    const deep = (i) => (ribs && i % 4 > 1 ? ribs : 0), P = (i, h, r) => [bays ? (i / sides) * bays : i * 1.3, h, r, kind + seed * 0.5];
    for (let i = 0; i < sides; i++) {
      const p = at(a, ra, i, sides, deep(i)), q = at(a, ra, i + 1, sides, deep(i + 1)), s = at(b, rb, i + 1, sides, deep(i + 1)), t = at(b, rb, i, sides, deep(i)); this.tri(p, s, q, [P(i, a[1], ra), P(i + 1, b[1], rb), P(i + 1, a[1], ra)], a, b); this.tri(p, t, s, [P(i, a[1], ra), P(i, b[1], rb), P(i + 1, b[1], rb)], a, b);
      if (lid) this.tri(b, s, t, [P(i, b[1], 0), P(i + 1, b[1], 0), P(i, b[1], 0)], a, b);
    }
    for (let i = 0; i < solid; i++) { const p = at(a, ra, i, solid), q = at(a, ra, i + 1, solid), s = at(b, rb, i + 1, solid), t = at(b, rb, i, solid); this.meet(p, s, q, a, b); this.meet(p, t, s, a, b); if (rb > 0.5) this.meet(b, s, t, a, b, d); if (ra > 0.5 && a[1] > 30) this.meet(a, p, q, a, b, d.map((c) => -c)); }
    return long;
  }
  /** A triangle that faces away from the line from a to b. */
  tri(p, q, r, paint, a, b) { let n = unit(cross(sub(q, p), sub(r, p))); if (!n) return; if (this.turned([p, q, r], n, a, b)) { [q, r] = [r, q]; paint = [paint[0], paint[2], paint[1]]; n = n.map((c) => -c); } [p, q, r].forEach((c, i) => this.put(...c, ...n, ...paint[i])); }
  meet(p, q, r, a, b, way = null) { const n = unit(cross(sub(q, p), sub(r, p))); if (!n) return; const back = way ? n[0] * way[0] + n[1] * way[1] + n[2] * way[2] < 0 : this.turned([p, q, r], n, a, b); this.met.push(back ? [p, r, q] : [p, q, r]); }
  turned(t, n, a, b) { const m = [0, 1, 2].map((i) => (t[0][i] + t[1][i] + t[2][i]) / 3), d = sub(b, a), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, k = ((m[0] - a[0]) * d[0] + (m[1] - a[1]) * d[1] + (m[2] - a[2]) * d[2]) / l, o = m.map((c, i) => c - a[i] - d[i] * k); return hypot(...o) > 0.3 ? n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 : (n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) * (k - 0.5) < 0; }

  /** A spire in steps, with smaller ones of itself about it. */
  spire(x, z, foot, top, r, deep, seed, solid = 0) {
    const high = top - foot, steps = deep ? [0, 0.56, 0.76, 0.9, 1] : [0, 0.78, 1], widths = deep ? [1, 0.74, 0.5, 0.28] : [1, 0.55], sides = deep > 1 ? 16 : deep ? 8 : 5;
    widths.forEach((w, i) => {
      const last = i === widths.length - 1, y0 = foot + high * steps[i], y1 = foot + high * steps[i + 1], a = r * w, b = last ? 0.05 : a * 0.86;
      this.drum([x, y0, z], a, [x, y1, z], b, sides, { bays: a > 1.4 ? max(6, round(a * 1.6)) : 0, ribs: deep > 1 ? a * 0.09 : 0, kind: a > 1.4 ? STONE : PLAIN, seed: dice(seed + i) * 0.9, solid: solid ? 8 : 0 });
      if (deep > 1 && !last) { this.drum([x, y1 - high * 0.012, z], b * 1.02, [x, y1, z], b * 1.13, sides, { seed: 0.3 }); this.drum([x, y1, z], b * 1.13, [x, y1 + 0.4, z], b * 0.9, sides, { seed: 0.3 }); }
    });
    if (!deep) return;
    const n = deep > 1 ? 5 + floor(dice(seed + 9) * 2) : 4, turn = dice(seed + 5) * 6;
    for (let i = 0; i < n; i++) { const a = turn + (i / n) * 2 * PI, d = r * 1.22, t = foot + high * (0.58 + 0.2 * dice(seed + i * 3)), cx = x + cos(a) * d, cz = z + sin(a) * d; this.spire(cx, cz, foot, t, r * 0.28, deep - 1, seed * 7 + i, 0); if (r > 3) this.drum([cx, t - high * 0.1, cz], r * 0.09, [mix(cx, x, 0.7), t - high * 0.03, mix(cz, z, 0.7)], r * 0.08, 5); }
  }
  /** The same from far away: its steps, each with a sill, and four plain ones about it. The windows are the shader's. */
  lesser(x, z, foot, top, r, seed) {
    const high = top - foot, steps = [0, 0.56, 0.76, 0.9, 1], widths = [1, 0.74, 0.5, 0.28];
    widths.forEach((w, i) => { const last = i === 3, y1 = foot + high * steps[i + 1], a = r * w, b = last ? 0.05 : a * 0.86; this.drum([x, foot + high * steps[i], z], a, [x, y1, z], b, 8, { bays: a > 1.4 ? max(8, 8 * round(a * 0.2)) : 0, kind: a > 1.4 ? STONE : PLAIN, seed: dice(seed + i) * 0.9, solid: 8 }); if (!last) this.drum([x, y1 - high * 0.014, z], b * 1.03, [x, y1, z], b * 1.16, 8, { seed: 0.3, lid: true }); });
    const turn = dice(seed + 5) * 6;
    for (let i = 0; i < 4; i++) { const a = turn + i * 1.571, d = r * 1.16, t = foot + high * (0.60 + 0.2 * dice(seed + i * 3)), cx = x + cos(a) * d, cz = z + sin(a) * d; this.drum([cx, foot, cz], r * 0.26, [cx, t - high * 0.14, cz], r * 0.22, 5, {}); this.drum([cx, t - high * 0.14, cz], r * 0.24, [cx, t, cz], 0.05, 5, {}); }
  }
  /** A lantern that hangs from `y1`, to be thrown at. */
  lantern(x, y, z, r, y1) { this.drum([x, y - r * 0.75, z], r * 0.72, [x, y + r * 0.45, z], r, 10, { kind: LANTERN, solid: 8, lid: true }); this.drum([x, y + r * 0.45, z], r * 1.15, [x, y + r * 1.25, z], r * 0.1, 10, {}); this.drum([x, y - r * 1.2, z], r * 0.05, [x, y - r * 0.75, z], r * 0.75, 10, {}); if (y1) this.drum([x, y + r, z], 0.12, [x, y1, z], 0.12, 4, {}); }
  get mesh() { return this.v.slice(0, this.n); }
}

/** All of it: the great spire, those about it, the lanterns; and what can be met. */
export async function build(ride, rest) {
  const w = new Works(), away = (x, z) => { let least = 1e9, low = 1e9; for (const t of ride.tracks) for (let n = 0; n < t.rings.length; n += 2) { const q = t.rings[n]; if (Math.abs(q.at[0] - x) > 60) continue; const d = hypot(q.at[0] - x, q.at[2] - z) - q.w; if (d < least) least = d; if (d < 14) low = min(low, ...q.ring.map((c) => c[1])); } return { least, low }; };
  for (const [i, [y0, y1, r0, r1]] of TIERS.entries()) {
    await rest();
    const n = 2 * round(r0 * 0.42) * 2, cut = i === 0 ? 4 : 3;
    for (let k = 0; k < cut; k++) { const a = mix(y0, y1, k / cut), b = mix(y0, y1, (k + 1) / cut), p = mix(r0, r1, k / cut), q = mix(r0, r1, (k + 1) / cut); w.drum([0, a, 0], p, [0, b, 0], q, n, { bays: n / 2, ribs: 1.7, kind: STONE, seed: 0.1 + 0.2 * k }); await rest(); w.drum([0, b - 2.4, 0], q + 0.1, [0, b - 0.6, 0], q + 2, 56, {}); w.drum([0, b - 0.6, 0], q + 2, [0, b, 0], q - 0.5, 56, {}); }
    w.drum([0, y0, 0], r0, [0, y1, 0], r1, 0, { solid: 30 }); w.drum([0, y1 - 0.3, 0], r1, [0, y1, 0], r1, 48, { lid: true });
    await rest();
    // On every ledge smaller ones of the same.
    const next = TIERS[i + 1]?.[2] ?? BELFRY[2] + 3, ring = (r1 + next) / 2, room = (r1 - next) / 2, many = max(6, round((2 * PI * ring) / (room * 2.7)));
    if (room > 3.2) for (let k = 0; k < many; k++) { const a = (k / many) * 2 * PI + i * 0.3, tall = (y1 - y0) * (k % 2 ? 0.42 : 0.60) * (i === 0 ? 0.62 : 0.8); w.spire(cos(a) * ring, sin(a) * ring, y1 - 1, y1 + tall, room * 0.5, 1, k + i * 40, 1); await rest(); }
  }
  // The belfry: eight pillars, a roof, and in the middle the great lantern.
  const [b0, b1, br] = BELFRY;
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * 2 * PI, x = cos(a) * br, z = sin(a) * br; w.drum([x, b0 - 1, z], 1.5, [x, b1, z], 1.3, 8, { solid: 6 }); w.spire(x * 1.12, z * 1.12, b1 - 2, b1 + 17, 1.5, 0, k); }
  w.drum([0, b1, 0], br + 3.5, [0, b1 + 3, 0], br + 1, 40, { solid: 16, lid: true }); w.drum([0, b1, 0], br + 3.4, [0, b1 - 0.1, 0], 1, 40, {}); w.drum([0, b1 + 3, 0], br - 2, [0, POINT, 0], 0.1, 32, { bays: 24, ribs: 0.8, kind: STONE, solid: 12, seed: 0.4 });
  w.lantern(...HEART, 4.4, b1);
  // Lanterns on arms, higher and higher round it.
  const lamps = [];
  for (const [n, y, r, wall, turn] of [[7, 268, 96, 57, 0], [6, 226, 118, 60, 0.4], [5, 312, 66, 38, 0.2]]) for (let k = 0; k < n; k++) { const a = (k / n) * 2 * PI + turn, x = cos(a) * r, z = sin(a) * r, size = 3.4; lamps.push([x, y, z]); w.lantern(x, y, z, size, y + 13); w.drum([cos(a) * (wall - 3), y + 4 - (y > 300 ? 12 : 0), sin(a) * (wall - 3)], 1.5, [x, y + 13, z], 0.5, 6, {}); w.drum([x, y + 13, z], 0.5, [cos(a) * (r + 5), y + 17, sin(a) * (r + 5)], 0.1, 6, {}); }
  await rest();
  // The lesser ones, as high as what goes over them lets them be, and one under the middle of every roof.
  const stood = [], stand = async (x, z, r, tall, seed) => { stood.push([x, z, r]); w.lesser(x, z, -26, tall, r, seed); await rest(); };
  for (const t of ride.roofs) { const q = t.rings[t.count >> 1]; await stand(q.at[0], q.at[2], 7, q.at[1] - 15, stood.length * 3 + 1); }
  for (let i = 0; i < 400 && stood.length < 52; i++) {
    const a = i * 2.39996, r = 176 + 226 * ((i * 0.618034) % 1), x = cos(a) * r, z = sin(a) * r, wide = 5 + 5 * dice(i), { least, low } = away(x, z); await rest();
    if (stood.some(([p, q, k]) => hypot(p - x, q - z) < k + wide + 20) || (least < wide * 1.6 + 5 && low < 34)) continue;
    await stand(x, z, wide, min(least < wide * 1.6 + 6 ? low - 9 : 1e9, 55 + 150 * dice(i + 50) ** 1.3 * (1.15 - r / 640)), i);
  }
  // Brackets that bear the lifts on the great wall.
  for (const t of ride.tracks.slice(0, 2)) for (let i = 8; i < t.count; i += 9) { const q = t.rings[i], r = hypot(q.at[0], q.at[2]); if (r > 175 || q.at[1] < 12) continue; const k = (TIERS.find((e) => q.at[1] - 16 < e[1])?.[3] ?? 40) - 2, u = [q.at[0] / r, q.at[2] / r]; w.drum([u[0] * k, q.at[1] - 24, u[1] * k], 2.2, [u[0] * r, q.at[1] - 1, u[1] * r], 0.8, 6, {}); }
  return { mesh: w.mesh, met: w.met, lamps };
}
