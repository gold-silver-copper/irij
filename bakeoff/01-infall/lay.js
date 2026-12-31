// A worker: finds the way for the ramps of the next place, over the thickest of
// the filaments, and lays them there while one still falls toward it. They
// start on the arc one is really on.

import { probe } from './deep.js';
import { basis } from '../shared/vec.js';
import { clamp, course, thrown } from './ramps.js';

const DEG = Math.PI / 180, { atan2, hypot, sign, abs, sin, cos, exp, min, max, sqrt } = Math;
/** The speed a place is left with (m/s), how hard a bend may pull (m/s²) before one who holds the key is carried over its top, and the slopes tried to get them. */
const SPEED = 64, HOLDS = 13.5, DIPS = [-15, -11, -8, -5, -2, 1, 4, 7];
/** How far a ramp's foot stays over the ground (m). */
const CLEAR = 13;
/** Places looked at, the farthest of them from the speck in units, and how many halvings the size may give way. */
const TRIES = 40, ROUND = 20, GIVE = [0, 0.6, -0.6];

/**
 * What each kind of place is made of. `ways`: the bends of its ramps in degrees, for one
 * who holds the key of the right-hand face; the key changes only where a bend does.
 */
const KINDS = {
  start: { air: 1.0, long: 150, wide: 18, end: 5, ways: [[0, 0, 0]] },
  spiral: { air: 1.1, long: 270, wide: 18, end: 7, ways: [[0, 30, 30, 30, 0], [0, 38, 38, 38, 0], [0, 46, 46, 46, 0]] },
  ridge: { air: 1.4, long: 185, wide: 15, end: 10, ways: [[0, 8, 8, -8, 0], [0, 0, 0, -10, 0], [0, 10, 10, -10, 0]] },
  bowl: { air: 1.15, long: 200, wide: 17, end: 8, ways: [[0, 32, -32, 32, 0], [0, 30, 30, -32, 0], [0, 32, -26, 28, 0]] },
};

let ref = null;

/** Where ramps bent so would go: places in metres from the landing, every forty or so. */
function guess(turns, k, yaw) {
  const out = []; let x = 0, z = 0, a = yaw;
  const go = (long, turn) => { const n = Math.ceil(long / 38), d = long / n; for (let i = 0; i < n; i++) { out.push([x, z, a]); a += turn / n / 2; x += sin(a) * d; z -= cos(a) * d; a += turn / n / 2; } };
  turns.forEach((t, i) => { go(i ? k.long : k.long * 0.8, t * DEG); go(k.air * 66, 0); });
  go(180, 0);
  return out;
}

/** The place near `spot` (units from the orbit's point) and the bends that keep to the filaments best. */
function search({ spot, deep, most, unit, fixed }, k, yaw, hand) {
  const ways = k.ways.map((w) => w.map((t) => t * hand)).map((turns) => ({ turns, path: guess(turns, k, yaw) })), seen = [];
  const cost = ({ sx, sy, path, more }, each, sides) => {
    const s = 2 ** more; let sum = 0, n = 0, thick = 0;
    for (let i = 0; i < path.length; i += each) for (const l of sides) {
      const [x, z, a] = path[i], f = probe(ref, spot[0] * s + sx + x / unit + cos(a) * l, spot[1] * s + sy - z / unit - sin(a) * l, deep + more, most);
      n++;
      if (f.inside) sum += 0.5; else { sum += min(f.far, 0.4) * 0.3 + clamp(f.far - 0.4, 0, 2); if (f.far < 0.03) thick++; }
    }
    // All gold is as plain as none.
    return sum / n + max(0, thick / n - 0.55);
  };
  for (let i = 0; i < TRIES; i++) {
    const r = ROUND * sqrt(i / TRIES), a = i * 2.39996, sx = r * cos(a), sy = r * sin(a);
    for (const w of ways) for (const more of fixed ? [0] : GIVE) { const c = { sx, sy, more, ...w }; c.cost = cost(c, 5, [-3, 0, 3]); seen.push(c); }
  }
  seen.sort((a, b) => a.cost - b.cost);
  const few = seen.slice(0, 9);
  for (const s of few) s.cost = cost(s, 1, [-6, -3, -1.2, 0, 1.2, 3, 6]);
  return few.sort((a, b) => a.cost - b.cost)[0];
}

/** `from`: where one is; `air`: seconds to the first ramp; `hand`: 1 if the last ramp was held on its right face. */
export function lay(ask) {
  const { from, kind, air, hand, spot, unit, deep, most, cap, rise } = ask, k = KINDS[kind], start = kind === 'start', fly = thrown(from, air), found = search(ask, k, atan2(fly.vel[0], -fly.vel[2]), hand), out = [];
  let state = from, side = hand;
  found.turns.forEach((want, i) => {
    const last = i === found.turns.length - 1, was = side;
    if (want) side = sign(want);
    // Where the key changes there is time to see it. Who comes fast gets the bend wider.
    const flight = i ? (last ? 1.1 : k.air) + (side === was ? 0 : 0.3) : air, long = last ? 205 : k.long;
    const fall = min(88, hypot(state.vel[0], state.vel[2], abs(state.vel[1]) + 20 * flight)), tight = (HOLDS * long) / (fall * fall) / DEG, turn = clamp(want, -tight, tight);
    const spec = { air: flight, long, wide: i ? k.wide : 22, side, turn: turn * DEG, end: (last ? 20 : k.end) * DEG, both: abs(turn) <= 12, line: abs(turn) > 12 ? 0.6 : 0.48, ...(i ? {} : start ? { line: 0.4, lead: 8, steep: -0.40 } : { lead: 55, bow: 1.5, long: long + 25 }) };
    const goal = start ? [47, 57, SPEED][i] : SPEED;
    let best = null, off = Infinity;
    for (const dip of DIPS) {
      const [r] = course(state, [{ ...spec, dip: dip * DEG }]), miss = abs(hypot(...r.out.vel) - goal) + (r.out.held ? 0 : 1000);
      if (miss < off) { off = miss; best = r; }
    }
    out.push({ stations: best.stations, side: best.side, spec: best.spec, from: best.from, air: best.air, out: { pos: best.out.pos, vel: best.out.vel, held: best.out.held } });
    state = best.out;
  });
  // The ground is raised until it all but touches the lowest ramp over it.
  const grow = 2 ** found.more; let foot = Infinity;
  for (const r of out) for (const q of r.stations) for (const l of [-14, 0, 14]) {
    const [, s] = basis(q.yaw), x = q.p[0] + s[0] * l - fly.pos[0], z = q.p[2] + s[2] * l - fly.pos[2], f = q.s % 20 < 5 ? probe(ref, spot[0] * grow + found.sx + x / unit, spot[1] * grow + found.sy - z / unit, deep + found.more, most) : null;
    if (f) foot = min(foot, q.p[1] - 1.35 * max(q.left, q.right) - CLEAR - unit * cap * (1 - exp((-rise * f.far) / cap)));
  }
  return { ramps: out, shift: [found.sx, found.sy], more: found.more, land: fly.pos, foot, cost: found.cost };
}
/** The orbit all is measured from. */
export const measure = (r) => { ref = r; };

if (!globalThis.document) onmessage = ({ data }) => { if (data.ref) measure(data.ref); else { const t = performance.now(), made = lay(data); postMessage({ id: data.id, ...made, took: performance.now() - t }); } };
