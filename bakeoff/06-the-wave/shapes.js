// What the swells and the great wave look like, and what stands about them: the
// ridden faces, the water that falls from them to the sea, a nose and a tail that
// no one rides, the scrolls of foam, the torches, the palms and the heads.
import { add, along, cross, sub, unit } from '../shared/vec.js';
import { BACK, FACE, HIGH, ROOF, STEEP, STEP, random, seaAt } from './route.js';
import { KIND } from './cutouts.js';

const UP = [0, 1, 0], ENDS = 5;

/** A ramp's stations with those before and after it, where it only rises from the sea and sinks into it. */
function whole(ramp) {
  const end = (s, way) => Array.from({ length: ENDS }, (_, i) => { const t = (i + 1) / ENDS, p = along(s.p, s.f, way * (i + 1) * 4.5), y = seaAt(p[2]) - 2; return { ...s, p: [p[0], s.p[1] + (y + STEEP * s.w * (1 - t) - s.p[1]) * t ** 1.5, p[2]], w: s.w * (1 - 0.55 * t), rows: null, x: way < 0 ? -(i + 1) * 4.5 : ramp.long + (i + 1) * 4.5 }; });
  return [...end(ramp.line[0], -1).reverse(), ...ramp.line.map((s, i) => ({ ...s, x: i * STEP })), ...end(ramp.line.at(-1), 1)];
}

/** Places from the first station, and for each: metres along, up from the hem, to the crest or lip, and what it is: under a roof (0 to 0.9), skirt (1), back (2). */
export function water(route, ramp) {
  const data = [], faces = [], base = ramp.line[0].p, all = whole(ramp);
  const sheet = (rows) => {
    const n = rows[0].length, first = data.length / 7;
    rows.forEach((row, i) => row.forEach(([p, ...e], k) => { data.push(...sub(p, base), ...e); if (i + 1 < rows.length && k + 1 < n) { const a = first + i * n + k; faces.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } }));
  };
  for (const hand of [1, -1]) {
    const out = (s, x, y) => { const side = cross(s.f, UP); return [s.p[0] + side[0] * x * hand, s.p[1] + y, s.p[2] + side[2] * x * hand]; };
    const edge = (s) => (s.rows ? s.rows[0] : [s.w, -STEEP * s.w]);
    if (!ramp.barrel) sheet(all.map((s) => [0, 0.34, 0.67, 1].map((t) => [out(s, s.w * (1 - t), -STEEP * s.w * (1 - t)), s.x, s.w * 1.68 * t, s.w * 1.68 * (1 - t), 0])));
    else {
      const top = FACE + ROOF, height = (s) => s.rows ?? Array.from({ length: top + BACK }, (_, i) => { const t = Math.min(1, i / (top - 1)); return [s.w * (1 - t), -STEEP * s.w * (1 - t), 0.93, s.w * 1.68 * (1 - t)]; });
      sheet(all.map((s) => { const rows = height(s); return rows.slice(0, top).map((q) => [out(s, q[0], q[1]), s.x, rows[0][3] - q[3], q[3], 0.9 * Math.min(1, Math.max(0, (q[2] - 1.35) / 1.1))]); }));
      sheet(all.map((s) => height(s).slice(top - 1).map((q) => [out(s, q[0], q[1]), s.x, 20, q[3], 2])));
    }
    sheet(all.map((s) => { const [x, y] = edge(s), down = seaAt(s.p[2]) - 1.5 - s.p[1] - y; return [[0, 0], [2.6, -3.2], [7, -7], [14, -10.5], [26, -13]].map(([a, b]) => [out(s, x + a, y + (down < 0 ? b / 13 * -down : b * 0.1)), s.x, -Math.hypot(a, b), 60, 1]); }));
  }
  return { data, faces };
}

/** One scroll of foam: its root, the way it reaches and the way it bends, each as long as it is, and which it is. */
export function scrolls(route, ramp) {
  const list = [], r = random(ramp.id * 77 + 5), base = ramp.line[0].p;
  const put = (p, t, n, big) => list.push(...sub(p, base), ...t.map((v) => v * big), ...n.map((v) => v * big), r());
  for (let i = 0; i + 1 < ramp.line.length; i++) {
    const a = ramp.line[i], b = ramp.line[i + 1], side = cross(a.f, UP), open = a.open ?? 0;
    if (open > 0.12) {
      // Along the rim in order of size, great, small, small, great: a carved border, not a thicket.
      const tip = FACE + ROOF - 1;
      for (const hand of [1, -1]) for (let k = 0; k < 6; k++) {
        const g = (k + 0.5) / 6, p = add(route.spot(a, tip, hand), sub(route.spot(b, tip, hand), route.spot(a, tip, hand)).map((v) => v * g)), t = a.rows[tip][2], big = [4.6, 1.3, 2.3, 1.3, 3.2, 1.3][(i * 6 + k) % 6];
        const way = add(side.map((v) => -v * Math.cos(t) * hand), UP.map((v) => v * Math.sin(t))), bend = add(side.map((v) => v * Math.sin(t) * hand), UP.map((v) => v * Math.cos(t)));
        put(p, unit(along(way, a.f, 0.12)), bend, big * (0.9 + 0.2 * r()) * Math.min(1, open * 1.5));
      }
    } else if (i % 2) { const hand = i % 4 === 1 ? 1 : -1, p = along(a.p, sub(b.p, a.p), r()); put(p, unit(add(side.map((v) => v * hand * 0.8), UP.map((v) => v * 0.5))), unit(add(side.map((v) => v * hand * -0.5), UP.map((v) => v * 0.8))), 1.2 + r() * 0.8); }
  }
  return list;
}

/** What stands about a ramp. Flat things, seven numbers each: foot, width (less than nothing: the other way round), which, a chance, and how far it sways. And the heads: { p, right, wide, high, which }. */
export function about(route, ramp) {
  const flat = [], heads = [], r = random(ramp.id * 131 + 11), base = ramp.line[0].p, L = ramp.line, put = (p, wide, kind, sway = 0) => flat.push(...sub(p, base), wide, kind, r(), sway);
  const free = (p, room) => route.all.every((s) => Math.hypot(s.p[0] - p[0], s.p[2] - p[2]) > room), sea = (p) => [p[0], seaAt(p[2]), p[2]];

  // Torches along both hems, a taller pair at the head; lanterns hang between them at night.
  const every = 5;
  if (!ramp.barrel) for (let i = 1; i < L.length; i += every) for (const hand of [1, -1]) {
    const s = L[i], side = cross(s.f, UP), high = i === 1 ? 11 : 7.5, foot = along(along(s.p, side, hand * (s.w + 3.4)), UP, -STEEP * s.w - 3.5), top = along(foot, UP, high * 0.93);
    put(foot, high, KIND.torch); put(top, high * 0.44, KIND.flame); put(along(top, UP, -high * 0.42), high * 1.15, KIND.halo);
    if (i + every < L.length) { const n = L[i + 2]; put(along(along(n.p, cross(n.f, UP), hand * (n.w + 4)), UP, -STEEP * n.w + 1.2), 3.4, KIND.lantern, 0.12); }
  }

  // Heads as tall as towers on either hand, and palms and a canoe between them.
  const long = ramp.barrel ? 5 : Math.max(2, Math.round(ramp.long / 95));
  for (let n = 0; n < long; n++) for (const hand of [1, -1]) {
    const s = L[Math.floor((n + 0.35 + r() * 0.4) / long * (L.length - 1))], side = cross(s.f, UP), high = 88 + r() * 58, wide = high * (0.25 + r() * 0.06), p = sea(along(s.p, side, hand * (wide + 44 + r() * 46)));
    if (!free(p, wide + 38) || heads.some((h) => Math.hypot(h.p[0] - p[0], h.p[2] - p[2]) < h.wide + wide + 16)) continue;
    // Turned to the one who comes, and a little to the way.
    const look = unit(add(s.f.map((v) => -v), side.map((v) => v * -hand * 0.42)));
    heads.push({ p: along(p, UP, -6), right: unit(cross(UP, [look[0], 0, look[2]])), wide, high, which: Math.floor(r() * 3) });
  }
  for (let n = 0; n < (ramp.barrel ? 9 : 5); n++) {
    const s = L[Math.floor(r() * (L.length - 1))], side = cross(s.f, UP), hand = r() < 0.5 ? 1 : -1, wide = 74 + r() * 46, p = sea(along(s.p, side, hand * (74 + r() * 190)));
    if (free(p, 60) && heads.every((h) => Math.hypot(h.p[0] - p[0], h.p[2] - p[2]) > h.wide + 22)) put(along(p, UP, -3), wide * (hand > 0 ? -1 : 1), r() < 0.45 ? KIND.palm2 : KIND.palm, 0.025);
  }
  for (let n = 0; n < 2; n++) { const s = L[Math.floor(r() * (L.length - 1))], p = sea(along(s.p, cross(s.f, UP), (r() < 0.5 ? 1 : -1) * (62 + r() * 120))); if (free(p, 50)) put(along(p, UP, -2.5), 26 * (r() < 0.5 ? 1 : -1), KIND.canoe, 0.06); }
  for (let n = 0; n < 5; n++) { const s = L[Math.floor(r() * (L.length - 1))]; put(along(along(s.p, cross(s.f, UP), (r() - 0.5) * 120), UP, 12 + r() * 40), 5 + r() * 5, KIND.bird); }

  if (ramp.barrel) {
    // The greatest of all stands where the wave ends, and the way out is its mouth.
    const s = L.at(-1), p = along(s.p, s.f, 31), high = (HIGH + 6 + 2) / 0.2775;
    heads.push({ p: [p[0], s.p[1] - HIGH - 6, p[2]], right: cross(UP, s.f.map((v) => -v)), wide: 88, high, which: 3 });
  }
  return { flat, heads };
}
