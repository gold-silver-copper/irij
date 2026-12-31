// Pulse. Counter-Strike surf laid out in time: every landing is a downbeat,
// every line across a ramp a beat. How well one surfs is how much music there is.

import { play } from '../shared/play.js';
import { add, along, dot, length } from '../shared/vec.js';
import { Conductor, LAYERS } from './conductor.js';
import { Course } from './course.js';
import { camera, faceOf, keyFor, Rider } from './rider.js';
import { MOVEMENTS, Score } from './score.js';
import { sheet } from './sheet.js';
import { FALL, Field, flight, right, smooth, STEEP, way } from './surf.js';
import { PALETTES, viewer } from './view.js';

const FOV = (74 * Math.PI) / 180, TAU = Math.PI * 2;
/** How long one is lost before one is back (s). */
const LOST = 0.12;
const SHAPE = ['sierpinski', 'carpet', 'star'];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** The turn that looks along a yaw and a pitch, rolled. */
function turned(yaw, pitch, roll) {
  const [a, b, c] = [-yaw / 2, pitch / 2, roll / 2], q = (p, r) => [p[3] * r[0] + p[0] * r[3] + p[1] * r[2] - p[2] * r[1], p[3] * r[1] - p[0] * r[2] + p[1] * r[3] + p[2] * r[0], p[3] * r[2] + p[0] * r[1] - p[1] * r[0] + p[2] * r[3], p[3] * r[3] - p[0] * r[0] - p[1] * r[1] - p[2] * r[2]];
  return q(q([0, Math.sin(a), 0, Math.cos(a)], [Math.sin(b), 0, 0, Math.cos(b)]), [0, 0, Math.sin(c), Math.cos(c)]);
}

async function setup(it) {
  const view = await viewer(it.canvas), ask = new URLSearchParams(location.search), FACE = '"Helvetica Neue",Arial,sans-serif';
  const tag = (style) => { const e = Object.assign(document.createElement('div'), { style: `position:fixed;padding:.4em .65em;font:800 clamp(13px,2vmin,19px)/1.2 ${FACE};pointer-events:none;white-space:pre;font-variant-numeric:tabular-nums;${style}` }); document.body.append(e); return e; };
  const last = sheet(FACE), foot = tag('left:3vmin;bottom:3vmin'), pace = tag('left:50%;bottom:3vmin;translate:-50% 0;font-size:clamp(17px,3vmin,30px)');
  let g, seed = Number(ask.get('seed')) || Date.now() % 1e6;

  /** A song from its beginning: this one, or another. */
  function start(other = false) {
    if (other) seed = (seed * 48271 + 11) % 2147483647;
    g?.course.list.forEach((r) => r.mesh && view.drop(r.mesh));
    const field = new Field(), score = new Score(seed), course = new Course(field, score, seed), rider = g?.rider ?? new Rider(it, field);
    rider.field = field; last.hide();
    const band = g?.music.band;
    g = { field, score, course, rider, music: new Conductor(it, score), k: -1, clean: 0, said: '', until: 0, t: 0, lost: 0, face: 1, keyed: 0, wrong: 0, fresh: 0, falls: 0, over: 0, marks: [], sec: score.section(0), zoom: 0, spin: 0, shake: 0, seen: -1, cuts: {}, fresh: false, heading: 0 };
    if (band) { band.hush(); band.begin(); g.music.band = band; }
    rider.put([0, 0, 0], [0, -3, -27], 0, -0.2);
    g.music.begin(0, 3.6); g.music.left = 0.8;
    // The way to the first ramp is an upbeat of two.
    g.music.beat = -1.6; g.music.told = -2; g.music.next = 0; g.music.from = -2; g.music.count = 2;
  }
  const say = (text, long = 1) => { g.said = text; g.until = g.t + long; };

  /** Seconds until the next landing, as one flies or rides now, and how many of them in the air. */
  function until() {
    const { rider: r, course } = g, p = r.p, v = r.v, here = course.list[g.k], next = course.list[g.k + 1];
    if (!next) { const w = here?.where(p); return [here ? Math.max(0, here.long - w.s) / Math.max(20, length(v)) + 1 : 1, 1]; }
    const w = here?.where(p);
    if (here && w.s < here.long && Math.abs(w.over) < 3 && r.air < 0.3) {
      const u = length(v), at = here.at(w.s).p[1], out = Math.sqrt(Math.max(100, u * u + 2 * FALL * (at - here.at(here.long).p[1]))), ride = 2 * Math.max(0, here.long - w.s) / (u + out);
      return [ride + next.air, next.air];
    }
    for (let t = 0; t < 4; t += 0.03) { const f = flight(p, v, t), q = next.where(f.p); if (q.s > -1 && q.over < 0.6) return Math.abs(q.x) < next.run + 1 && q.over > -4 ? [Math.max(0.021, t), t] : [0, 1]; }
    return [0, 1];
  }
  function landed(k, told) {
    const { course, music } = g, r = course.list[k], first = k !== g.k; g.k = k;
    if (first) {
      const kept = told?.kept ?? 1, fair = clamp((length(g.rider.v) / r.u - 0.6) / 0.35, 0, 1);
      if (kept > 0.93) { g.clean++; music.full = Math.min(1, music.full + 0.04 + 0.10 * fair); if (k > 1) say(g.clean > 2 ? `clean  ${g.clean}` : 'clean', 0.8); }
      else { g.clean = 0; music.full = kept > 0.8 ? Math.min(1, music.full + 0.04) : Math.max(0.05, music.full - 0.14); if (kept <= 0.8) { music.dull = 0.7; say('hard landing', 0.8); } }
      g.marks[k] = Math.max(g.marks[k] ?? 0, music.full); g.shake = 1 - kept + 0.1;
      const sec = g.score.section(k * 2); if (sec !== g.sec) { g.sec = sec; }
      const [left] = until(); music.begin(k, Math.max(1.5, left));
    }
  }
  /** Back on the ramp one was last on, on the face where the key that is held works. */
  function again(face = 0) {
    const r = g.course.list[Math.max(0, g.k)], a = r.again(face || g.face); g.k = r.k; g.face = a.side; g.rider.put(a.p, a.v, a.yaw, clamp(r.at(r.lead).pitch, -0.6, 0.1)); g.lost = 0; g.fresh = 0;
    const [left] = until(); g.music.again(r.k, Math.max(1.5, left || r.ride + 1)); g.clean = 0; g.sec = g.score.section(r.k * 2); g.marks[r.k] = 0;
  }

  function step(dt, h) {
    const { rider, course, music } = g; g.t += dt; g.fresh += dt; g.keyed = faceOf(h);
    if (h.hit.has('KeyT')) { start(true); return; }
    if (g.over) { rider.look(h); g.over += dt; music.step(dt, 1, 1); return; }
    const told = rider.step(dt, h), p = rider.p, touches = rider.body.surf || rider.body.ground;
    if (touches) for (let k = Math.max(0, g.k); k <= g.k + 2 && k < course.list.length; k++) {
      const r = course.list[k], w = r.where(p); if (w.over > 2.2 || w.over < -1.5 || w.s < -1 || w.s > r.long + 1 || Math.abs(w.x) > r.run + 1) continue;
      if (Math.abs(w.x) > 0.6) g.face = Math.sign(w.x);
      if (k !== g.k) landed(k, told);
      break;
    }
    const [left, air] = until(); music.step(dt, left, air);
    const here = course.list[Math.max(0, g.k)], next = course.list[g.k + 1], w = here.where(p);
    if (here.k === course.whole - 1 && w.s > here.long) { g.over = 0.001; g.end = { p: rider.eye(), v: rider.v }; music.finish(); it.store.best = Math.max(it.store.best ?? 0, whole()); return; }
    // Lost is who is under what was to be met next, or slid off the ramp before its end.
    const sinks = rider.v[1] < 0 && rider.air > 0.1 && (w.over < -1 || w.s > here.long), slid = w.s > 0 && w.s < here.long - 25 && here.under(p);
    g.lost = sinks && g.fresh > 0.3 && (slid || next?.under(p)) ? g.lost + dt : 0;
    if (g.lost > LOST || rider.air > 5 || rider.idle > 0.4) { g.falls++; again(g.keyed); }
  }
  /** How full each movement was, from 0 to 1, and the whole song. */
  const filled = () => Array.from({ length: MOVEMENTS }, (_, m) => { const all = Array.from({ length: g.course.whole }, (_2, k) => k).filter((k) => g.score.section(k * 2).m === m); return all.reduce((n, k) => n + (g.marks[k] ?? 0), 0) / all.length; });
  const whole = () => g.marks.reduce((n, m) => n + (m ?? 0), 0) / g.course.whole;

  /** The key of the face one is on or comes to, whenever another one is held or none. */
  function hint() {
    const { rider, course } = g, k = Math.max(0, g.k), here = course.list[k], next = course.list[k + 1], w = here.where(rider.p), air = rider.air > 0.15;
    const side = air && w.s > here.long && next ? Math.sign(next.where(flight(rider.p, rider.v, 0.8).p).x) || g.face : g.face;
    if (g.keyed === side || (g.wrong < 0.15 && g.fresh > 4)) return k === 0 && g.t < 5 ? `hold ${keyFor(side)} into the slope and look along it` : '';
    return `hold ${keyFor(side)} into the slope${k ? '' : ' and look along it'}`;
  }

  /** What stands about a phrase: for every sound of it something, where one will be when it is heard. */
  function build(r) {
    const next = g.course.list[r.k + 1], s = g.score.section(r.k * 2), out = [], layer = (n) => LAYERS.indexOf(n), F = s.fold, wide = { groove: 1, build: 0.86, drop: 0.92, break: 1.5 }[r.kind], one = SHAPE[s.n % 3], two = SHAPE[(s.n + 1) % 3], from = r.k * 8, secs = r.ride + (next?.air ?? 1), rate = 8 / secs;
    const place = (b) => { // Where the ride is at a beat of the phrase.
      const t = b / rate; if (t > r.ride) { const f = flight(r.leave.p, r.leave.v, t - r.ride); return { p: f.p, yaw: r.end, pitch: Math.atan2(f.v[1], Math.hypot(f.v[0], f.v[2])) }; }
      const a = (r.out - r.u) / r.ride; return r.at(r.lead + r.u * t + a * t * t / 2);
    };
    const put = (mesh, b, x, y, turn, w, h, l, tone) => { const k = place(b), R = right(k.yaw), U = [-Math.sin(k.yaw) * Math.sin(k.pitch), Math.cos(k.pitch), Math.cos(k.yaw) * Math.sin(k.pitch)], p = along(along(k.p, R, x), U, y); out.push([mesh, [...p, layer(l), ...turned(k.yaw, k.pitch, turn), w, h, tone, from + b]]); };
    const round = (mesh, b, n, R, w, h, turn, l, tone) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn; put(mesh, b, Math.cos(a) * R, 6 + Math.sin(a) * R, a - Math.PI / 2, w, h, l, tone); } };
    for (let b = 0; b < 8; b++) {
      const twist = ((from + b) % 64) * (r.kind === 'drop' ? 0.11 : 0.045) * (s.n % 2 ? 1 : -1), back = b % 2 === 1;
      if (r.kind === 'break' && back) continue;
      round(one, b, F, 62 * wide, 15 * wide, 15 * wide, twist + Math.PI / 2, back ? 'clap' : 'kick', 4);
      if (!back) round(two, b + 0.5, F, 104 * wide, 27, 27, -twist + Math.PI / F, 'full', 3);
    }
    for (const bar of [0, 1].map((i) => g.score.bar(r.k * 2 + i))) {
      const at = bar.at - from;
      for (const e of bar.hats) if (e.loud > 0.35) round('needle', e.b - from, F * 2, 44 * wide, 0.35, e.open ? 9 : 4.5, (e.b % 8) * 0.2, 'hat', 1);
      for (const e of bar.bass) if (e.b - from < r.ride * rate) for (const x of [-1, 1]) put('post', e.b - from, x * (r.run + 15), -r.run * STEEP - 6, 0, 2.2, 4 + (e.m - 28) * 0.9, 'bass', 4);
      if (r.kind !== 'build' && at === 0) round('ring', 0, 1, 0, 50 * wide, 50 * wide, 0, 'pad', 3);
    }
    if (r.cliff) for (const [R, tone] of [[58, 1], [50, 2]]) round('ring', -0.1, 1, 0, R, R, 0, 'kick', tone);
    return out;
  }
  function gather() {
    const sum = {}; for (const r of g.course.list) if (r.cuts && r.k > g.k - 2) for (const [m, v] of r.cuts) (sum[m] ??= []).push(...v);
    g.cuts = Object.fromEntries(Object.entries(sum).map(([m, v]) => [m, [new Float32Array(v), v.length / 12]])); g.fresh = true;
  }

  function draw(dt) {
    const { rider, course, music } = g, idle = !it.playing && g.t === 0;
    course.tend(Math.max(0, g.k));
    let more = g.seen !== g.k; g.seen = g.k;
    for (const r of course.list) { if (!r.mesh && r.pieces.length) r.mesh = view.ramp(r, g.score.roll(r.k)); if (!r.cuts && course.list[r.k + 1]) { r.cuts = build(r); more = true; } if (r.mesh && r.k < g.k - 3) { view.drop(r.mesh); r.mesh = r.cuts = null; } }
    if (more) gather(); else g.fresh = false;
    let eye = rider.eye(), yaw = rider.yaw, pitch = rider.pitch;
    if (g.over) { // The last leap goes on for ever, while the sheet is read.
      const t = 40 * (1 - Math.exp(-g.over / 12)); eye = [0, 1, 2].map((i) => g.end.p[i] + g.end.v[i] * t * 0.12 + (i === 1 ? -g.over * 0.8 : 0));
    }
    if (idle) { // Behind the title: slowly up and down beside the first ramps, all layers up.
      g.drift = (g.drift ?? 0) + dt; const t = g.drift, r = course.list[1], k = r.at(r.lead + 14 + 10 * Math.sin(t * 0.11)); eye = add(along(k.p, right(k.yaw), 17 + 3 * Math.sin(t * 0.17)), [0, 7, 0]); yaw = k.yaw - 0.22 + 0.07 * Math.sin(t * 0.13); pitch = -0.10;
      music.beat = t * 1.6; music.full = 1; for (const l of LAYERS) music.level[l] = 1; music.last.kick = Math.floor(music.beat); g.sec = g.score.section(0);
    } else if (it.playing && music.t === 0) { music.full = 0.12; }
    g.shake *= Math.exp(-dt * 9);
    const v = length(rider.v), aspect = it.canvas.clientWidth / Math.max(1, it.canvas.clientHeight), fov = FOV * (1 + 0.07 * smooth((v - 35) / 45)), cam = camera(yaw, pitch + g.shake * 0.05 * Math.sin(g.t * 60), fov, aspect);
    const glow = music.glow(), kick = glow[0], pal = palette(), lev = new Float32Array(8), env = new Float32Array(8);
    LAYERS.forEach((l, i) => { lev[i] = i ? music.level[l] : 1; env[i] = glow[i]; });
    // Each ramp's lines are the beats of the time one takes over it: the one under one's feet as it is ridden, those ahead as they should be.
    const ramps = [];
    for (const r of course.list) {
      if (!r.mesh) continue;
      const mine = r.k === g.k, secs = r.ride + (course.list[r.k + 1]?.air ?? 1), rate = mine ? music.first : Math.min(1.04, Math.max(0.96, 8 / secs / (g.score.section(r.k * 2).bpm / 60))) * g.score.section(r.k * 2).bpm / 60;
      ramps.push({ mesh: r.mesh, beats: [mine ? music.from : r.k > g.k ? music.next + (r.k - g.k - 1) * 8 : -999, rate, r.u, (r.out - r.u) / Math.max(0.5, r.ride)], lead: r.lead, long: r.long, on: mine || r.k === g.k + 1 ? 1 : 0 });
    }
    const next = course.list[g.k + 1] ?? course.list[0], turn = ((next.yaw - g.heading + Math.PI * 3) % TAU) - Math.PI; g.heading += turn * (1 - Math.exp(-dt * 1.2));
    const d = way(g.heading, -0.22), z = Math.max(0.2, dot(d, cam.F)), y = 1 / Math.tan(fov / 2), centre = [clamp(dot(d, cam.R) / z * y, -4, 4), clamp(dot(d, cam.U) / z * y, -3, 3)];
    g.zoom += dt * (0.22 + 0.5 * music.full) * (g.sec.kind === 'build' ? 2 : 1); g.spin += dt * 0.1;
    view.draw({ dt, view: cam.view, eye, now: music.beat, pal, lev, env, kick, ramps, cuts: g.cuts, fresh: g.fresh, centre, fold: g.sec.fold, zoom: g.zoom + kick * 0.09, level: 0.4 + 0.6 * music.level.pad, spin: g.spin + Math.floor(music.beat) * 0.1 });

    const [paper, ink] = pal.map((c) => `rgb(${c.map((x) => Math.round(x * 255))})`), on = it.playing;
    for (const e of [foot, pace]) { e.style.color = paper; e.style.background = on ? ink : 'none'; }
    pace.textContent = on ? String(Math.round(rider.speed)) : '';
    foot.textContent = on ? `${['I', 'II', 'III', 'IV', 'finale'][g.sec.m]}   ${coming()}\n${'▮'.repeat(LAYERS.filter((l) => music.level[l] > 0.5).length).padEnd(8, '▯')}\n${Math.max(0, g.k) + 1} of ${course.whole}` : '';
    g.wrong = g.keyed !== g.face ? g.wrong + dt : 0;
    it.say(on && !g.over ? hint() || (g.t < g.until ? g.said : '') : '');
    if (g.over > 1.6 && !last.shown) last.show({ filled: filled(), marks: Array.from({ length: course.whole }, (_, k) => ({ full: g.marks[k] ?? 0, m: g.score.section(k * 2).m, kind: course.kind(k) })), papers: PALETTES, whole: whole(), best: it.store.best, falls: g.falls });
    if (g.over) { foot.textContent = pace.textContent = ''; foot.style.background = pace.style.background = 'none'; }
    document.getElementById('say').style.cssText = `color:${ink};text-shadow:none;font:800 clamp(18px,3.4vmin,34px)/1.15 ${FACE}`;
  }
  /** What the music goes toward. */
  function coming() {
    const k = Math.max(0, g.k); if (g.sec.kind === 'drop') return 'drop';
    for (let i = 1; k + i < g.course.whole; i++) if (g.course.kind(k + i) === 'drop') return `drop in ${i * 2} bars`;
    return '';
  }
  /** Three papers a movement, laid otherwise in each section: the drop turns them over as one lands in it. */
  function palette() {
    const [a, b, c] = PALETTES[g.sec.m % PALETTES.length];
    return { groove: [a, b, c], build: [b, a, c], drop: [c, dark(b, a), light(b, a)], break: [a, b, c] }[g.sec.kind];
  }
  const lum = (c) => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1, dark = (a, b) => (lum(a) < lum(b) ? a : b), light = (a, b) => (lum(a) < lum(b) ? b : a);

  start();
  // `?from=6` begins at that ramp, `&seed=` with that song.
  const from = Number(ask.get('from')) || 0;
  const begin = () => { start(); if (from) { while (g.course.list.length < from + 3) g.course.tend(g.course.list.length - 3); g.k = from; g.face = g.course.list[from].side; again(); g.music.full = 0.8; } };
  return { start: () => (g.over || g.t === 0 ? begin() : again(g.keyed)), step, draw, size: view.size, get state() { return g; } };
}

play({ name: 'Pulse', idea: 'Surf the music. Every landing is a downbeat: ride clean and fast and the track fills up, fall and it is a heartbeat.', keys: [['A D', 'hold into the ramp'], ['Mouse', 'look along it, turn in the air'], ['− =', 'mouse speed'], ['T', 'another song']], setup });
