// Ribbon. Counter-Strike surf in which some of the ramps are one's own: held,
// the button draws a ramp of light under one's flight, and one has to ride it.

import { METRE } from '../shared/body.js';
import { play } from '../shared/play.js';
import { add, along, cross, dot, length, lerp, mul, sub, unit } from '../shared/vec.js';
import { species } from './growth.js';
import { Ink, POINT, ROOM } from './ink.js';
import { leg, OWN, Pen, THROW, thrown } from './leg.js';
import { renderer } from './render.js';
import { camera, Rider } from './rider.js';
import { Sound } from './sound.js';
import { atOnce, Field, Ramp, right, smooth } from './surf.js';

const FOV = (74 * Math.PI) / 180;
/** The light: what a metre drawn takes; what a standing ramp gives a second, by speed; and what a flower, a blossoming and a clean landing give. */
const METRE_COSTS = 1 / 250, WIN = 0.0046, SLOW = 14, FLOWER = 0.07, BLOOM = 0.006, CLEAN = 0.16;
const HEART = 24, CALL = 17, TOUCH = 5, NEAR = 26, MOST = 400;
const NAMES = ['The tree', 'The cathedral', 'The great flower'];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** The turn that takes x, y, z to right, up and back. */
function quat(r, u, b) {
  const t = r[0] + u[1] + b[2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(u[2] - b[1]) / s, (b[0] - r[2]) / s, (r[1] - u[0]) / s, s / 4]; }
  if (r[0] > u[1] && r[0] > b[2]) { const s = Math.sqrt(1 + r[0] - u[1] - b[2]) * 2; return [s / 4, (u[0] + r[1]) / s, (b[0] + r[2]) / s, (u[2] - b[1]) / s]; }
  if (u[1] > b[2]) { const s = Math.sqrt(1 + u[1] - r[0] - b[2]) * 2; return [(u[0] + r[1]) / s, s / 4, (b[1] + u[2]) / s, (b[0] - r[2]) / s]; }
  const s = Math.sqrt(1 + b[2] - r[0] - u[1]) * 2; return [(b[0] + r[2]) / s, (b[1] + u[2]) / s, s / 4, (r[1] - u[0]) / s];
}
const times = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[i * 4 + j] += a[k * 4 + j] * b[i * 4 + k]; return o; };

/** Instances of one shape, written anew each frame. */
class Bed {
  constructor(mesh, room = 64) { this.mesh = mesh; this.data = new Float32Array(room * 12); this.n = 0; this.near = 0; }
  add(p, size, q, grown, lit, seed) {
    if ((this.n + 1) * 12 > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
    this.data.set([p[0], p[1], p[2], size, q[0], q[1], q[2], q[3], grown, lit, seed, 0], this.n++ * 12);
  }
}

async function setup(it) {
  const r = await renderer(it.canvas), beds = Object.fromEntries(Object.entries(species()).map(([k, d]) => [k, new Bed(r.mesh(d))]));
  const ink = new Ink(), paper = r.strip(ink.data.length), sound = new Sound(it), sparks = { data: new Float32Array(900 * 8), n: 0, all: [] };
  const note = (style) => { const e = Object.assign(document.createElement('div'), { style: `position:fixed;bottom:2.6vmin;font:italic 15px Georgia,serif;letter-spacing:.02em;color:#f3e6cfb0;pointer-events:none;white-space:pre;text-shadow:0 0 6px #050812,0 0 14px #050812;${style}` }); document.body.append(e); return e; };
  const line = note('left:3vmin'), pace = note('left:50%;translate:-50% 0;font-size:clamp(20px,3.4vmin,32px);color:#f3e6cfe0');
  let g, clock = 0;

  /** A leg takes its place in the world: its ramps are drawn, its flowers hung, its great plant stands. */
  function settle(l) {
    l.bed = new Bed(r.mesh(l.shape.data), 1);
    for (const [i, p] of l.ramps.entries()) { p.mesh = r.ramp(p.knots.length); r.grow(p.mesh, p, -99); stroke(p, 0, -99, 0); p.n = i; }
    for (const a of l.gaps) for (const p of a.marks) l.flowers.push({ p, home: p, got: 0, after: a.after });
    g.legs.push(l);
  }
  /** The ridge from knot `from` on, as a line in the sky. */
  function stroke(p, from, time, own) { for (let i = from; i < p.knots.length; i++) { const k = p.knots[i], end = i === 0; if (end) ink.put(k.p, right(k.yaw), 0, 0, time, own); ink.put(k.p, right(k.yaw), own ? 0.34 : 0.26, k.s, own ? clock : time, own); } }
  const close = (p, own) => { const k = p.knots[p.knots.length - 1]; ink.put(k.p, right(k.yaw), 0, k.s, own ? clock : -99, own); };

  function start() {
    if (g) { for (const l of [...g.legs, g.next].filter(Boolean)) { if (l.bed) r.drop(l.bed.mesh); l.ramps.forEach((p) => p.mesh && r.drop(p.mesh)); } g.own.forEach((o) => r.drop(o.mesh)); }
    const field = new Field(), rider = g?.rider ?? new Rider(it, field); rider.field = field; ink.clear(); sparks.all.length = 0;
    g = { field, rider, legs: [], own: [], tries: [], next: null, work: null, k: 0, pen: null, spent: false, light: 1, t: 0, blooms: 0, metres: 0, falls: 0, dead: 0, flash: 0, rings: [], lotuses: [], moon: unit([0, 0.19, -1]), said: '', until: 0, told: 0 };
    const first = atOnce(leg(field, 0, null, 0)); settle(first); first.ramps.forEach((p) => close(p, 0));
    rider.put(first.start.p, first.start.v, 0, -0.2); sound.tune(0);
    tell('hold D into the slope, and look along it', 5);
  }
  const tell = (text, long) => { g.said = text; g.until = clock + long; }, now = () => g.legs[g.legs.length - 1];

  function spray(p, n, v, speed, long, size, deep) {
    for (let i = 0; i < n; i++) {
      if (sparks.all.length > 880) sparks.all.shift();
      const a = Math.random() * 6.28, y = Math.random() * 2 - 1, s = Math.sqrt(1 - y * y), k = speed * (0.3 + Math.random());
      sparks.all.push({ p: [...p], v: [v[0] + s * Math.cos(a) * k, v[1] + y * k, v[2] + s * Math.sin(a) * k], t: 0, long: long * (0.5 + Math.random()), size: size * (0.5 + Math.random()), deep });
    }
  }
  const ring = (p, k) => { g.rings.push([p[0], p[2], clock, k]); if (g.rings.length > 6) g.rings.shift(); };
  /** What waits near a place blossoms: that is what one's own light is for, and what goes by a standing ramp sees less of it. */
  function wake(p, reach) {
    for (const l of g.legs) {
      for (const s of l.seeds) if (!s.on && Math.abs(s.p[0] - p[0]) < reach + 24 && length(sub(s.p, p)) < reach + s.size * 5) { s.on = true; g.blooms++; g.light = Math.min(1, g.light + BLOOM); sound.bloom(); spray(s.p, 5, [0, 1, 0], 5, 1.6, 0.25, 1); }
      for (const s of l.reeds) if (!s.on && Math.hypot(s.p[0] - p[0], s.p[2] - p[2]) < reach * 2 && p[1] < 80 * s.size) { s.on = true; g.blooms++; sound.bloom(); }
    }
  }

  /** The button: a ramp of light under the flight, for as long as it is held. */
  function pen(h) {
    const { rider } = g, holds = h.down.has('Mouse0') || h.down.has('ShiftLeft'), p = rider.p, v = rider.v;
    if (!holds) g.spent = false;
    if (holds && !g.pen && !g.spent && rider.air > 0.02 && g.light > 0.06) {
      const ramp = new Ramp(g.field, OWN); g.pen = new Pen(ramp, p, v, rider.yaw, h.axis('KeyD', 'KeyA')); g.pen.inked = 0;
      ramp.mesh = r.ramp(MOST / 4 + 8); g.own.push(ramp); g.tries.push(ramp); g.told = 2; sound.pluck(sound.note(7), 0.1);
    }
    if (!g.pen) return;
    const { ramp } = g.pen, w = ramp.where(p);
    if (holds && g.light > 0 && ramp.long < MOST && w.over > -18) {
      const drawn = g.pen.draw(rider.eye(), length(v), rider.yaw, rider.pitch);
      if (drawn) { g.light = Math.max(0, g.light - drawn * METRE_COSTS); g.metres += drawn; r.grow(ramp.mesh, ramp, clock); stroke(ramp, g.pen.inked, clock, 1); g.pen.inked = ramp.knots.length; wake(g.pen.p, NEAR); }
    } else { close(ramp, 1); if (g.light <= 0) tell('no light left', 1.2); g.spent = holds; g.pen = null; }
  }

  function step(dt, h) {
    clock += dt;
    if (h.hit.has('KeyT')) { start(); return; }
    const { rider } = g;
    if (g.dead > 0) { rider.look(h); g.dead -= dt; move(dt); if (g.dead <= 0) again(); return; }
    g.t += dt;
    const l = now(), told = rider.step(dt, h), p = rider.p, v = length(rider.v), on = rider.body.surf;
    l.clock += dt;
    if (on) {
      const n = l.ramps.findIndex((q) => { const w = q.where(p); return Math.abs(w.over) < 2 && w.s > -1 && w.s < q.long + 1 && Math.abs(w.x) < q.run + 1; });
      if (n >= 0) { if (n !== g.k) g.tries.length = 0; g.k = n; g.light = Math.min(1, g.light + WIN * Math.max(0, v - SLOW) * dt); }
      g.stands = n >= 0;
      if (told && told.landed > 0.4) {
        if (told.kept > 0.94) { g.light = Math.min(1, g.light + CLEAN); sound.flower(); spray(add(p, [0, 0.2, 0]), 10, mul(rider.v, 0.8), 5, 0.6, 0.14, 0); } else { sound.boom(120, 0.3, 0.3); g.jolt = 1 - told.kept; }
      }
      if ((g.t * 12 | 0) !== g.beat) { g.beat = g.t * 12 | 0; wake(p, 13); }
    }
    pen(h);
    meet(dt, l, p);
    move(dt);
    // What is told, once, when it is of use.
    if (l.n === 0 && g.k === 1 && g.told < 1 && l.ramps[1].where(p).s > l.ramps[1].long * 0.45) { g.told = 1; tell('too wide to jump: in the air hold the mouse button, and draw a ramp', 5); }
    const ahead = l.ramps[g.k + 1], low = ahead ? ahead.at(0).p[1] : l.heart[1];
    if (p[1] < 0.6) drown(p); else if (rider.idle > 0.45 || (p[1] < low - 50 && g.light < 0.06)) again();
  }
  function drown(p) {
    g.dead = 0.34; g.falls++; if (g.pen) { close(g.pen.ramp, 1); g.pen = null; }
    const at = along([p[0], 0.3, p[2]], [Math.sin(g.rider.yaw), 0, -Math.cos(g.rider.yaw)], 26);
    g.lotuses.push({ p: at, size: 2, grown: 0, seed: Math.random() }); if (g.lotuses.length > 40) g.lotuses.shift();
    ring(at, 0.7); spray(at, 50, [0, 14, 0], 13, 1.4, 0.3, 0); sound.splash();
  }
  /**
   * Back on the standing ramp one was last on, as fast as one should be there. The flowers have
   * grown again; what was drawn in vain is no ramp any more, only its line stays in the sky.
   */
  function again() {
    const l = now(), q = l.ramps[g.k]; g.dead = 0; g.spent = true;
    if (g.pen) { close(g.pen.ramp, 1); g.pen = null; }
    for (const o of g.tries) { o.clear(); r.drop(o.mesh); } g.own = g.own.filter((o) => !g.tries.includes(o)); g.tries.length = 0;
    g.rider.put(q.again.p, q.again.v, q.again.yaw, clamp(q.at(q.lead).pitch * 0.7, -0.5, 0.05)); g.light = Math.max(g.light, 0.55);
    for (const f of l.flowers) if (f.after >= g.k) { f.got = 0; f.p = f.home; }
  }

  function meet(dt, l, p) {
    for (const f of l.flowers) {
      if (f.got || Math.abs(f.p[1] - p[1]) > CALL) continue;
      const to = sub(add(p, [0, 1, 0]), f.p), far = length(to);
      if (far > CALL) continue;
      // One that is passed near comes along.
      f.p = along(f.p, to, Math.min(1, dt * (1 - far / CALL) * 12));
      if (far < TOUCH) { f.got = clock; g.light = Math.min(1, g.light + FLOWER); sound.flower(); spray(f.p, 12, mul(g.rider.v, 0.9), 8, 0.7, 0.18, 0); }
    }
    if (length(sub(l.heart, p)) < HEART) light(l, p);
    g.flash *= Math.exp(-dt * 3);
  }
  /** The great plant is lit, and throws whoever lit it on, over the sea to the next. */
  function light(l, p) {
    if (g.pen) { close(g.pen.ramp, 1); g.pen = null; }
    const key = `leg${l.n}`, best = it.store[key], took = l.clock; if (!best || took < best) it.store[key] = took;
    if (!g.next) g.next = atOnce(g.work ?? next());
    const n = g.next; g.next = g.work = null; l.lit = 1; g.flash = 0.35; g.light = 1; g.spent = true; sound.lit(); sound.tune(l.n + 1);
    for (let i = 0; i < 220; i++) { const a = Math.random() * 6.28, k = Math.random() * l.shape.wide * l.size; spray([l.foot[0] + Math.cos(a) * k, l.heart[1] - 40 + Math.random() * 90, l.foot[2] + Math.sin(a) * k], 1, [0, 12, 0], 8, 5, 0.7, i % 3 ? 1 : 0); }
    settle(n); n.ramps.forEach((q) => close(q, 0)); g.k = 0; g.tries.length = 0; g.rider.body.vel = mul(thrown(p, n.ramps[0].landing.p, THROW), METRE); g.rider.body.ground = null;
    tell(`${NAMES[l.n % 3]} is lit.  ${took.toFixed(1)} s${best ? (took < best ? `, before ${best.toFixed(1)}` : `, best ${best.toFixed(1)}`) : ''}`, 5);
    if (g.legs.length > 4) { const old = g.legs.shift(); r.drop(old.bed.mesh); old.ramps.forEach((q) => { q.clear(); r.drop(q.mesh); }); }
  }
  const next = () => { const l = now(); return leg(g.field, l.n + 1, { p: l.heart, v: [0, 0, 0] }, l.yaw); };

  /** What only follows: petals fall. */
  function move(dt) {
    for (const s of sparks.all) { s.t += dt; s.v[1] -= dt * 3; for (let k = 0; k < 3; k++) { s.v[k] *= 1 - dt * 1.4; s.p[k] += s.v[k] * dt; } if (s.p[1] < 0.1) s.p[1] = 0.1; }
    if (sparks.all.length && sparks.all[0].t > sparks.all[0].long) sparks.all = sparks.all.filter((s) => s.t < s.long);
  }

  function draw(dt) {
    const l = now(), { rider } = g, idle = !it.playing && !g.t;
    if (!it.playing) { clock += dt; move(dt); }
    // The next leg is laid while this one is ridden, a little a frame.
    if (!g.next) { g.work ??= next(); const until = performance.now() + 2; do { const { done, value } = g.work.next(); if (done) { g.next = value; g.work = null; break; } } while (performance.now() < until); }
    let eye = rider.eye(), { yaw, pitch } = rider;
    if (idle) { const t = clock * 0.06, q = l.ramps[0].at(70 + 26 * Math.sin(t)); eye = add(q.p, [-25 + 5 * Math.sin(t * 1.7), 9 + 3 * Math.sin(t * 2.3), 0]); yaw = 0.05 + 0.08 * Math.sin(t * 1.3); pitch = -0.10; }
    g.jolt = (g.jolt ?? 0) * Math.exp(-dt * 8);
    const v = length(rider.v), aspect = it.canvas.clientWidth / Math.max(1, it.canvas.clientHeight), fov = FOV * (1 + 0.07 * smooth((v - 35) / 45)), cam = camera(yaw, pitch - g.jolt * 0.06, fov, aspect), { R, U, F, rays } = cam;
    const view = times(cam.view, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1]));
    // A far point under each place of the picture, and the same turned over for the mirror.
    const back = new Float32Array([rays[0], rays[1], rays[2], 0, rays[3], rays[4], rays[5], 0, 0, 0, 0, 0, F[0] + eye[0], F[1] + eye[1], F[2] + eye[2], 1]), under = back.slice();
    for (let i = 0; i < 4; i++) under[i * 4 + 1] = (i === 3 ? 2 * eye[1] : 0) - back[i * 4 + 1];
    // The moon goes and stands behind what is to be reached.
    const flat = [l.foot[0] - eye[0], 0, l.foot[2] - eye[2]];
    if (length(flat) > 170) g.moon = unit(lerp(g.moon, unit(add(unit(flat), [0, 0.19, 0])), 1 - Math.exp(-dt * 0.9))) ?? g.moon;

    const seen = (p, size, reach) => { const o = sub(p, eye), z = dot(o, F); return z > -size && z < reach && Math.abs(dot(o, R)) < z * 1.9 + size * 2; };
    for (const b of Object.values(beds)) b.n = b.near = 0;
    const plant = (s, kind, size, reach) => { if (seen(s.p, size, reach)) beds[kind].add(s.p, s.size, s.q, s.grown, s.lit, s.seed); };
    const facing = (s) => { const a = add(mul(R, Math.cos(s)), mul(U, Math.sin(s))), b = mul(F, -1); return quat(a, cross(b, a), b); };
    for (const L of g.legs) {
      for (const s of L.seeds) if (s.on) { s.grown = Math.min(1, s.grown + dt * 0.9); s.lit = Math.min(1, s.lit + dt * 0.75); }
      for (const s of L.reeds) { if (s.on) s.lit = Math.min(1, s.lit + dt * 0.6); s.grown = 1; plant(s, 'reed', 70 * s.size, 1500); }
      if (L === l) for (const f of L.flowers) if (!f.got && seen(f.p, 4, 800)) beds.light.add(f.p, 1.3 * (1 + 0.12 * Math.sin(clock * 3 + f.p[2])), facing(f.p[0] * 0.3 + clock * 1.4), 1, 1, 0);
      const near = L === l ? 0.10 + 0.16 * g.k : 1;
      L.glow += ((L.lit ? 1 : near) - L.glow) * (1 - Math.exp(-dt * 1.1));
      L.bed.n = 0; L.bed.add(L.foot, L.size, [0, 0, 0, 1], 1, L.glow, 0.3 + L.n * 0.07); L.bed.near = 1;
    }
    // Those by the sea first: only they are drawn in the mirror.
    for (const low of [true, false]) { for (const L of g.legs) for (const s of L.seeds) if ((s.p[1] < 60) === low) plant(s, s.kind, 14 * s.size, 650); if (low) for (const b of Object.values(beds)) b.near = b.n; }
    beds.light.add(l.heart, 9 + Math.sin(clock * 2.2), facing(clock * 0.5), 1, 1, 0);
    for (const s of g.lotuses) { s.grown = Math.min(1, s.grown + dt * 1.4); if (seen(s.p, 12, 900)) beds.lotus.add(s.p, s.size, [0, 0, 0, 1], s.grown, s.grown, s.seed); }

    if (ink.to > ink.from) r.refresh(paper, ink.data, ink.from, Math.min(ink.to, ROOM));
    ink.from = ROOM; ink.to = 0;
    const strokes = ink.n <= ROOM ? [{ strip: paper, from: 0, n: ink.n }] : [{ strip: paper, from: 0, n: ink.n % ROOM }, { strip: paper, from: ink.n % ROOM, n: ROOM - (ink.n % ROOM) }];
    const near = (q) => length(sub(q.knots[0].p, eye)) < 1700, ramps = [...g.legs.flatMap((L) => L.ramps).filter(near).map((q) => ({ mesh: q.mesh, own: 0, long: q.long })), ...g.own.filter(near).map((q) => ({ mesh: q.mesh, own: 1, long: q.long }))];

    sparks.n = 0;
    const glow = [0.95, 0.80, 0.62], deep = [0.95, 0.26, 0.2], put = (p, size, col, a) => { if (sparks.n < 900) sparks.data.set([p[0], p[1], p[2], size, col[0], col[1], col[2], a], sparks.n++ * 8); };
    for (const s of sparks.all) { const k = 1 - s.t / s.long; if (k > 0) put(s.p, s.size * (0.4 + 0.6 * k), s.deep ? deep : glow, 2.2 * k); }
    put(l.heart, 30 + 4 * Math.sin(clock * 2.2), glow, 0.22);
    if (g.pen) put(add(g.pen.p, [0, 0.4, 0]), 3.2, glow, 1.6);

    const rings = new Float32Array(24); g.rings.forEach((x, i) => rings.set(x, i * 4));
    r.draw({ view, spin: cam.view, back, under, eye, moon: g.moon, mood: l.n, time: clock, dt, plants: [...Object.values(beds), ...g.legs.map((L) => L.bed)], strokes, ramps, sparks, rings, light: g.light, flash: g.flash, playing: it.playing ? 1 : 0, pace: it.playing ? v : 0, drift: it.playing ? rider.v : [0, 0, -4] });
    const own = rider.body.surf && !g.stands;
    sound.air(it.playing && g.dead <= 0 ? v : 0, !!g.pen, clamp(eye[1] / 260, 0, 1), own);
    it.say(it.playing && clock < g.until ? g.said : '');
    pace.textContent = it.playing ? String(Math.round(rider.speed)) : '';
    line.textContent = it.playing ? `${l.n} great plant${l.n === 1 ? '' : 's'} lit   ${g.blooms} in blossom   ${(g.metres / 1000).toFixed(1)} km drawn` : '';
  }

  start();
  // `?from=2` begins at the third great plant.
  const skip = Number(new URLSearchParams(location.search).get('from')) || 0;
  const begin = () => { for (let i = 0; i < skip; i++) { const n = atOnce(next()); settle(n); n.ramps.forEach((q) => close(q, 0)); g.legs[g.legs.length - 2].lit = 1; } if (skip) { sound.tune(skip); g.k = 0; again(); } };
  let begun = false;
  return { start: () => { if (begun) again(); else { begun = true; begin(); } }, step, draw, size: r.size, get state() { return g; } };
}

play({ name: 'Ribbon', idea: 'Surf the dark, draw the ramps that are missing, and set the dead things in bloom.', keys: [['A D', 'hold into the ramp'], ['Mouse', 'look along it, turn in the air'], ['Hold mouse', 'in the air: draw a ramp'], ['− =', 'mouse speed'], ['T', 'from the start']], setup });
