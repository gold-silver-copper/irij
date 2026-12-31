// Hook: Counter-Strike surf through a city of spires, with a grappling hook to
// be thrown once a flight. One surfs down and slings up, from tower to tower.

import { play } from '../shared/play.js';
import { METRE } from '../shared/body.js';
import { box } from '../shared/solid.js';
import { aim } from '../shared/vec.js';
import { cell, CELL, follow, stones } from './city.js';
import { Hook, THROW } from './hook.js';
import { smooth } from './noise.js';
import { RISE } from './ramps.js';
import { Sound } from './sound.js';
import { metres, Surfer, units } from './surfer.js';
import { inks, View } from './view.js';
import { CURRENT, Way } from './way.js';

const FROM = Number(new URLSearchParams(location.search).get('from')) || 0;
const FOV = (74 * Math.PI) / 180, G = 800 * 0.0254, BRISK = 16;
/** How hard the current of a wall draws one on (m/s²), up to its speed. */
const DRAW = 20;
/** So long (s) under the next ramp with no lantern in reach, and one is put back; and with one, if one does nothing about it. */
const LOST = 0.35, LATE = 1.2;
/** The ledge one starts from (m): its corners. */
const LEDGE = [[-3, -4.4, 0.6], [12, -2, 15]];
/** How far a rope holds (m). How near to a lantern one must look for the throw to go to it is the lantern's own: the first ones are forgiving. */
const REACH = 128;
const CSS = `
:root { --paper: #ece2cc; --ink: #122034; --red: #f14121; }
#title { color: var(--ink); text-shadow: 0 0 18px var(--paper), 0 0 6px var(--paper); background: linear-gradient(90deg, #ece2cce6, #ece2cc00 66%); } #title h1 { font-weight: 900; letter-spacing: -.055em; font-size: clamp(52px, 13vmin, 150px); } #title kbd { border-color: var(--ink); } #title button { background: var(--red); color: #fff6e6; border-radius: 0; }
#hud { position: fixed; inset: auto 4vmin 3vmin; display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; color: var(--ink); text-shadow: 0 0 12px var(--paper), 0 0 4px var(--paper), 0 0 2px var(--paper); pointer-events: none; font-variant-numeric: tabular-nums; opacity: 0; } .playing #hud { opacity: 1; }
#hud b { font-weight: 900; font-size: clamp(28px, 6vmin, 70px); line-height: .95; letter-spacing: -.05em; } #hud b small { font-size: .4em; margin-left: .15em; letter-spacing: 0; } #speed { font-weight: 700; font-size: clamp(17px, 2.8vmin, 30px); } #side { text-align: right; font-weight: 600; font-size: clamp(14px, 2.1vmin, 22px); line-height: 1.35; } #side em { font-style: normal; } #side em.on { color: var(--red); }
#word { position: fixed; left: 0; right: 0; top: 9%; text-align: center; font-weight: 900; letter-spacing: -.035em; font-size: clamp(26px, 6vmin, 72px); line-height: 1.05; color: var(--ink); text-shadow: 0 0 14px var(--paper), 0 0 4px var(--paper); pointer-events: none; } #word.red { color: var(--red); } #word small { display: block; font-weight: 600; font-size: max(.36em, 15px); letter-spacing: 0; margin-top: .4em; }
#dot { position: fixed; left: 50%; top: 50%; width: 5px; height: 5px; margin: -2.5px; border-radius: 9px; background: var(--ink); box-shadow: 0 0 0 1.5px var(--paper); opacity: 0; } .playing #dot { opacity: .9; } #white { position: fixed; inset: 0; background: var(--paper); opacity: 0; pointer-events: none; }`;
const div = (id, inside = '') => { const e = document.createElement('div'); e.id = id; e.innerHTML = inside; document.body.append(e); return e; };
const css = (c) => `rgb(${c.map((x) => Math.round(x * 255)).join(' ')})`, off = (p, e) => p.map((x, i) => x - e[i]), length = (a) => Math.hypot(...a);

/** The ledge as something to draw, in the ramps' own kind of corners. */
function ledge() {
  const [a, b] = LEDGE, out = [], quad = (p, q, r, s, n, w) => [p, q, r, p, r, s].forEach((c) => out.push(...c, ...n, 2, c[2], 2, w)), at = (x, y, z) => [x ? b[0] : a[0], y ? b[1] : a[1], z ? b[2] : a[2]];
  quad(at(0, 1, 0), at(0, 1, 1), at(1, 1, 1), at(1, 1, 0), [0, 1, 0], 0); quad(at(0, 0, 0), at(0, 1, 0), at(1, 1, 0), at(1, 0, 0), [0, 0, -1], 1); quad(at(0, 0, 0), at(0, 0, 1), at(0, 1, 1), at(0, 1, 0), [-1, 0, 0], 1); quad(at(1, 0, 0), at(1, 1, 0), at(1, 1, 1), at(1, 0, 1), [1, 0, 0], 1); quad(at(0, 0, 0), at(1, 0, 0), at(1, 0, 1), at(0, 0, 1), [0, -1, 0], 1);
  return { mesh: null, shape: () => ({ base: [0, 0, 0], vertices: new Float32Array(out), n: out.length / 10 }) };
}

play({
  name: 'Hook',
  idea: 'Surf round the great spires and up, tower after tower. On the right of a ridge hold A, on the left D, never W. Hold the mouse on a red lantern to swing, and let go when the rope turns red.',
  keys: [['W', 'off the ledge'], ['A D', 'into the ramp, and to turn in the air'], ['Left mouse', 'hook, one throw a flight'], ['- =', 'mouse speed'], ['T', 'from the start']],
  async setup(it) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    it.store.sensitivity ??= 4;
    const way = new Way(), view = await View.make(it.canvas), sound = new Sound(), hook = new Hook(), edge = box(...LEDGE.map(units)), top = ledge(), run = { k: FROM, on: null, side: 1, ready: true, right: false, begun: false, time: 0, since: 0, stuck: 0, lamps: 0, took: new Set(), lost: null, missed: 0, gone: 0, carried: false };
    const rows = () => { const out = []; for (let k = Math.max(0, run.k - 1); k <= run.k + 1; k++) out.push(...way.stage(k).rows); return out; };
    let about = [];
    const enter = (k) => { run.k = k; way.stage(k + 2); follow(way, k); about = rows(); const old = way.stages[k - 2]; if (old) { for (const c of old.halls ?? []) view.drop(c); for (const r of old.rows) for (const q of r.ramps) view.drop(q); } };
    enter(FROM);
    const meets = (claw) => (lo, hi, out, a) => { if (hi[2] > -METRE && run.k < 2) out.push(edge); for (const r of about) for (const q of r.ramps) q.near(lo, hi, out, a); stones(lo, hi, out, claw); }, surfer = new Surfer(meets(false)), clawed = new Surfer(meets(true)).world;
    const hud = div('hud', '<b></b><span id="speed"></span><span id="side"></span>'), [height, speed, side] = hud.children, word = div('word'), white = div('white');
    div('dot');
    let clock = 0, left = 0, blink = 0, shake = 0, flash = 0, wide = 0, paint = FROM, colours = '', rings = [], dust = [], sun = null, look = null, kick = 0;

    const say = (text, how = '', long = 1.1) => { word.innerHTML = text; word.className = how; left = long; };
    /** Onto a ramp near its beginning, at a fair speed. */
    const mount = (ramp, hand, v) => {
      const r = ramp.rings[Math.min(2, ramp.count)], s = ramp.sides.includes(hand) ? hand : ramp.sides[0], d = ramp.sides.length > 1 ? 4 : ramp.beside - 1;
      surfer.put([r.p[0] + r.right[0] * s * d, r.p[1] - RISE * d + 0.75, r.p[2] + r.right[2] * s * d], [r.on[0] * v, r.grade * v, r.on[2] * v], Math.atan2(r.on[0], -r.on[2]));
      Object.assign(run, { on: ramp, side: s, ready: true, stuck: 0, gone: 0 }); hook.letGo();
    };
    /** R: back to where the last ramp begins. */
    const start = () => { if (!run.begun) { begin(); return; } mount(run.on, run.side, 46); blink = 0.6; };
    const begin = () => {
      enter(FROM); Object.assign(run, { on: about.find((r) => r.ramps[0].stage.k === FROM).ramps[0], ready: true, right: false, begun: true, time: 0, since: 0, stuck: 0, lamps: 0, took: new Set(), lost: null, missed: 0, carried: false }); hook.letGo(); paint = FROM; sun = null; rings = [];
      if (FROM) mount(run.on, 1, 46); else surfer.put([5.6, LEDGE[1][1] + 0.02, 3.2], [0, 0, 0], 0, -0.2);
      blink = 0.4; say(it.store.towers || FROM ? '' : 'W, then hold A', '', 4);
    };
    const eyeOf = () => { const { pos, eye } = surfer.body; return [pos[0], pos[1] + eye, pos[2]]; };

    /** The lantern a throw would go to: one looked at, more or less, and in reach. */
    function aimed() {
      const e = metres(eyeOf()), f = aim(surfer.yaw, surfer.pitch); let best = null, least = 1;
      for (let k = Math.max(0, run.k - 1); k <= run.k + 1; k++) for (const h of way.stage(k).holds) { const d = off(h.p, e), l = length(d); if (l > REACH || l < 6) continue; const a = Math.acos(Math.min(1, (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / l)); if (a < h.near && a < least) { least = a; best = h; } }
      return best;
    }
    function throwIt() {
      const e = eyeOf(), h = aimed(); let d = aim(surfer.yaw, surfer.pitch);
      if (h) { const to = off(units(h.p), e), t = length(to) / THROW; to[1] += 3.5 * METRE * t * t; const l = length(to); d = to.map((x) => x / l); }
      hook.throw(e, d); run.ready = false; sound.tell(it.sound(), ['throw']);
    }
    /** Whether one who let go now would come down on a ramp, and with speed enough to go on. */
    function lands() {
      const p = surfer.pos, v = metres(surfer.body.vel); if (Math.hypot(v[0], v[2]) < BRISK) return false;
      const ramps = about.flatMap((r) => r.ramps).filter((q) => length(off(q.rings[q.count >> 1].p, p)) < 420), was = ramps.map((q) => q.where(p).over);
      for (let t = 0.07; t < 4.2; t += 0.07) for (let i = 0; i < ramps.length; i++) { const q = ramps[i], w = q.where([p[0] + v[0] * t, p[1] + v[1] * t - 0.5 * G * t * t, p[2] + v[2] * t]); if (was[i] > 0 && w.over <= 0 && w.over > -7 && w.t > 0 && w.t < q.long - 8 && Math.abs(w.side) < q.wide * 0.6 - 1 && q.sides.includes(Math.sign(w.side) || 1)) return true; was[i] = w.over; }
      return false;
    }
    const before = (dt) => {
      if (hook.state !== 'stowed' && hook.tick(clawed, surfer.body, dt)) { const p = metres(hook.claw); rings.push({ p, t: 0, size: 3.5 }); sound.tell(it.sound(), ['hold']); shake = 0.25; }
      if (hook.state === 'flying' && (hook.t * THROW) / METRE > REACH + 4) { hook.letGo(); run.ready = true; sound.tell(it.sound(), ['miss']); }
    };

    function after(dt, { landed, was }) {
      const p = surfer.pos, { body } = surfer, stage = way.stage(run.k); run.time += dt; run.since += dt;
      if (body.surf) for (const r of about) for (const q of r.ramps) { const w = q.where(p); if (Math.abs(w.over) < 1.6 && w.t > -2 && w.t < q.long + 2 && Math.abs(w.side) < q.wide * 0.6 + 1) { run.on = q; run.side = Math.sign(w.side) || 1; run.ready ||= hook.state === 'stowed'; if (q.stage.k > run.k) arrive(); } }
      if (landed > 0.35) { const kept = surfer.speed / (length(was) || 1); sound.tell(it.sound(), kept > 0.92 ? ['land', landed] : ['touch']); if (kept < 0.92) shake = Math.min(0.7, (1 - kept) * 2); }
      const g = off(stage.gate.p, p); if (length(g) < 14 && !run.took.has(stage)) { run.took.add(stage); rings.push({ p: stage.gate.p, t: 0, size: 16 }, { p: stage.gate.p, t: -0.1, size: 10 }); flash = 0.6; kick = 0.25; sound.tell(it.sound(), ['sling']); arrive(); return; }
      for (let k = Math.max(0, run.k - 1); k <= run.k + 1; k++) for (const l of way.stage(k).lamps) if (!run.took.has(l) && length(off(l, p)) < 4.5) { run.took.add(l); run.lamps++; run.ready ||= hook.state === 'stowed'; rings.push({ p: l, t: 0, size: 2.6 }); for (let i = 0; i < 10; i++) dust.push({ p: [...l], v: body.vel.map((x) => (x / METRE) * 0.7 + Math.random() * 12 - 6), t: 0, long: 0.6, size: 0.2, red: true }); sound.tell(it.sound(), ['lamp', l, run.lamps]); }
      // The current of a lit wall carries who surfs it. A round wall is only skimmed, so nearness counts, not touch.
      const on = run.on, at = on.where(p), over = at.t > -1 && at.t < on.long && Math.abs(at.over) < 1.6;
      if (on.lifts && over) { const r = on.rings[Math.min(on.count, Math.max(0, Math.round(at.t / on.piece_)))], l = Math.hypot(1, r.grade), d = [r.on[0] / l, r.grade / l, r.on[2] / l], v = (body.vel[0] * d[0] + body.vel[1] * d[1] + body.vel[2] * d[2]) / METRE; if (v > -5 && v < CURRENT) { const by = Math.min(DRAW * dt, CURRENT - v) * METRE; body.vel = body.vel.map((x, i) => x + d[i] * by); } }
      // Until it has been done once, one is told where the hook goes.
      const rowsOn = way.stage(on.stage.k).rows, next = rowsOn[on.row.k + 1] ?? way.stage(on.stage.k + 1).rows[0];
      if (!it.store.slung && body.surf && next.kind === 'up' && at.t > on.long - 60) say('hold the mouse on the red lantern', '', 1.6);
      // Past the end of one ramp only the next one counts. Under it, and falling, one is lost, unless a lantern is there to throw at.
      const low = (r) => { const w = r.where(p), n = Math.min(r.count, Math.max(0, Math.round(w.t / r.piece_))); return p[1] < r.rings[n].p[1] - RISE * r.rings[n].w - 3; };
      const under = (at.t > on.long + 4 ? next.ramps : on.row.ramps).every(low), saved = run.ready && [stage, way.stage(run.k + 1)].some((g) => g.holds.some((h) => { const d = off(h.p, p); return length(d) < REACH && d[1] > 0 && d[0] * body.vel[0] + d[2] * body.vel[2] > 0; }));
      run.gone = under && hook.state === 'stowed' && body.vel[1] < 2 * METRE ? run.gone + dt * (saved ? LOST / LATE : 1) : 0;
      // One who creeps along a ramp has missed it too. Only at the very start is there time.
      const first = on.stage.k === 0 && on.row.k === 0 && at.t < 60; run.stuck = surfer.speed < (first ? 4 : 9) && hook.state === 'stowed' && !(first && body.ground) ? run.stuck + dt : 0;
      if (run.gone > LOST || run.stuck > 1.1) {
        // Three misses at one place, and one is set down past it.
        run.missed = run.lost === on.row ? run.missed + 1 : 1; run.lost = on.row; const past = run.missed > 2; if (past) run.carried = true;
        mount(past ? next.ramps[0] : on, run.side, 46); say(`${past ? 'carried on' : 'back'}<small>hold ${run.side > 0 ? 'A' : 'D'}</small>`, '', 1); blink = 0.6; sound.tell(it.sound(), ['touch']);
      }
    }
    /** Over the top of a tower: the next one's inks, the next one's sun. */
    function arrive() {
      const k = run.k, best = it.store[`t${k}`], t = run.since, fresh = !run.carried && (!best || t < best); if (fresh) it.store[`t${k}`] = t; it.store.towers = Math.max(it.store.towers || 0, k + 1);
      say(`tower ${k + 1}<small>${Math.round(surfer.pos[1])} m above the start, ${t.toFixed(1)} s${run.carried ? ', carried part of the way' : best ? (fresh ? `, ${(best - t).toFixed(1)} s faster` : `, best ${best.toFixed(1)} s`) : ''}</small>`, 'red', 2.4); run.since = 0; run.carried = false; enter(k + 1);
    }

    function step(dt, hands) {
      if (hands.hit.has('Minus') || hands.hit.has('Equal')) { it.store.sensitivity = Math.min(20, Math.max(0.2, it.store.sensitivity * (hands.hit.has('Equal') ? 1.1 : 1 / 1.1))); say(`mouse ${it.store.sensitivity.toFixed(1)}`, '', 0.8); }
      if (hands.hit.has('KeyT')) { begin(); return; }
      surfer.turn(hands.dx, hands.dy, it.store.sensitivity);
      // Held a little too soon, it still goes, once a lantern comes in reach.
      if (hands.down.has('Mouse0') && run.ready && hook.state === 'stowed' && (hands.hit.has('Mouse0') || aimed())) throwIt();
      if (!hands.down.has('Mouse0') && hook.state !== 'stowed') {
        if (hook.state === 'bitten') { const good = lands(); if (good) { it.store.slung = 1; flash = Math.max(flash, 0.3); kick = 0.12; sound.tell(it.sound(), ['sweet', 1, Math.min(12, run.lamps)]); } else sound.tell(it.sound(), ['release']); }
        hook.letGo();
      }
    }

    /** The rope from the hand to the claw: trembling when it bites, red when it is time to let go. */
    function rope(e, limbs) {
      if (!hook.claw) return;
      const [rx] = [[Math.cos(surfer.yaw), 0, Math.sin(surfer.yaw)]], f = aim(surfer.yaw, surfer.pitch), a = [0, 1, 2].map((i) => rx[i] * 0.42 + f[i] * 0.5 - (i === 1 ? 0.55 : 0)), b = off(metres(hook.claw), e), d = off(b, a), slack = hook.state === 'flying' ? 0.03 * length(d) : 0.05, red = run.right ? 1 : 0, w = 0.022 + 0.03 * red; let p = a;
      for (let i = 1; i <= 16; i++) { const t = i / 16, q = a.map((x, n) => x + d[n] * t + (n === 1 ? -1 : 0.4) * slack * Math.sin(Math.PI * t) * (n === 1 ? 1 : Math.sin(clock * 60 + t * 14))); const thin = (x) => Math.min(w, 0.004 + 0.0035 * length(x)); limbs.push([...p, thin(p), ...q, thin(q), hook.state === 'flying' ? 0.6 : red, 0, 0, 2, 0, 1, 0, 1]); p = q; }
      const claw = Math.min(0.35, 0.02 * length(b)); limbs.push([...b, claw, ...b, claw, 1, 0, 0, 1, 0, 1, 0, 1]);
    }

    function draw(dt, hands) {
      clock += dt;
      if (it.playing) surfer.play(dt, hands, { before, after });
      const quiet = !run.begun, f0 = quiet ? [0.10 * Math.sin(clock * 0.21) - 0.05, -0.06] : [surfer.yaw, surfer.pitch], e = quiet ? [16 + 3 * Math.sin(clock * 0.17), 6 + Math.sin(clock * 0.3), -10 - 16 * Math.sin(clock * 0.09)] : surfer.eye, v = metres(surfer.body.vel), fast = length(v);
      const [yaw, pitch] = f0, f = aim(yaw, pitch), rx = [Math.cos(yaw), 0, Math.sin(yaw)], ry = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)];
      shake *= Math.exp(-dt * 7); kick *= Math.exp(-dt * 4); flash *= Math.exp(-dt * 5); wide += (Math.min(1, fast / 85) - wide) * (1 - Math.exp(-dt * 3));
      const q = (k) => (Math.sin(clock * 47 * k) + Math.sin(clock * 31 * k + 2)) * shake * 0.08, eye = { pos: e.map((x, i) => x + q(1 + i * 0.3)), rx, ry, rz: f.map((x) => -x), fov: 2 * Math.atan(Math.tan(FOV / 2) * (0.97 + 0.17 * wide + kick)) };
      run.right = hook.state === 'bitten' && lands();
      // The sun stands behind the tower one is on the way to, and moves on when that is reached.
      const goal = way.stage(run.k).gate.p, to = off(goal, e), l = length(to), want = [to[0] / l, Math.max(0.05, to[1] / l * 0.8 + 0.03), to[2] / l]; sun = sun ? sun.map((x, i) => x + (want[i] - x) * (1 - Math.exp(-dt * 1.6))) : want; const sl = length(sun);
      paint += (run.k - paint) * (1 - Math.exp(-dt * 2.2)); if (Math.abs(paint - run.k) < 0.004) paint = run.k;
      const limbs = [], marks = [], over = [], ramps = run.k < 2 ? [top] : [];
      for (const r of about) for (const x of r.ramps) if (length(off(x.rings[x.count >> 1].p, e)) < 1100) ramps.push(x);
      if (!quiet) rope(e, limbs);
      const ready = run.ready && hook.state === 'stowed' ? aimed() : null;
      for (let k = Math.max(0, run.k - 1); k <= run.k + 1; k++) {
        const g = way.stage(k);
        for (const h of g.holds) { const p = off(h.p, e), d = length(p); if (d > 620) continue; limbs.push([p[0], p[1] + 2.6, p[2], 0.14, p[0], p[1] + 150, p[2], 0.14, -1, 0, 0, 2, 1, 0, 0, 1], [p[0], p[1] + h.size, p[2], 1.1, p[0], p[1] + h.size + 1.2, p[2], 0.8, -1, 0, 0, 0, 1, 0, 0, 1]); marks.push([...p, h.size * 2.6 + 0.4 * Math.sin(clock * 4) + d * 0.006, 1, 0.8, 0, 0]);
          // The ring to aim for: thin when the lantern is in reach, closing to a bold one when a throw would go to it.
          if (d < REACH + 60 && run.ready && hook.state === 'stowed') { const near = d < REACH, w = h.size * 1.5 + d * 0.05; over.push([...p, w * (h === ready ? 1.25 : 1.7), 2, near ? 0.95 : 0.45, 0, 0.72]); if (h === ready) over.push([...p, w, 0, 1, 1, 0], [...p, w, 0, 1, -1, 0]); } }
        for (const x of g.lamps) { if (run.took.has(x)) continue; const p = off(x, e), d = length(p); if (d > 380) continue; p[1] += Math.sin(clock * 1.7 + x[0]) * 0.2; limbs.push([p[0], p[1] - 0.25, p[2], 0.5, p[0], p[1] + 0.25, p[2], 0.5, 1, 0, 0, 1, 1, 0, 0, 1], [p[0], p[1] + 0.72, p[2], 0.2, p[0], p[1] + 0.86, p[2], 0.2, -1, 0, 0, 0, 1, 0, 0, 1]); marks.push([...p, 1.8 + d * 0.006, 1, 0.75, 0, 0]); }
      }
      if (surfer.body.surf && it.playing) for (let i = 0; i < 2; i++) { const n = surfer.body.surf, p = surfer.pos; dust.push({ p: [p[0] - n[0] * 0.6 + Math.random() * 0.6, p[1] + Math.random() * 0.3, p[2] - n[2] * 0.6 + Math.random() * 0.6], v: [v[0] * 0.8 + n[0] * 4 * Math.random(), v[1] * 0.8 + 3 * Math.random(), v[2] * 0.8 + n[2] * 4 * Math.random()], t: 0, long: 0.4, size: 0.05 }); }
      rings = rings.filter((r) => (r.t += dt) < 0.5); for (const r of rings) if (r.t > 0) over.push([...off(r.p, e), r.size * (0.6 + r.t * 3), 2, 1 - r.t / 0.5, 0, 0.35 + r.t * 1.2]);
      dust = dust.filter((d) => (d.t += dt) < d.long).slice(-180); for (const d of dust) { d.v[1] -= 7 * dt; d.p = d.p.map((x, i) => x + d.v[i] * dt); marks.push([...off(d.p, e), d.size * (1 + 2 * d.t), d.red ? 4 : 3, 0.8 * (1 - d.t / d.long), 0, 0]); }
      const base = (run.on ?? way.stage(0).rows[0].ramps[0]).rings[0].p[1], dark = (look = look === null ? base - 125 : look + (base - 125 - look) * (1 - Math.exp(-dt * 0.8)));
      view.draw(eye, { stages: [run.k - 1, run.k, run.k + 1].filter((k) => k >= 0).map((k) => way.stage(k)), ramps, limbs, marks, over, time: clock, dark, print: paint, sun: sun.map((x) => x / sl), gust: it.playing ? v : [0, 0, 0], flash, near: quiet ? 0 : smooth(-20, -70, e[1] - base + 30) * 0.8 }, dt);
      sound.move(it.sound(), { speed: fast, load: hook.state === 'bitten' ? 2.2 + Math.min(2, fast / 40) : 0, surf: surfer.body.surf ? 1 : 0, chain: Math.min(20, run.lamps + run.k * 3), time: run.time, fall: smooth(-10, -60, e[1] - base + 20) });
      if (left > 0) { left -= dt; word.style.opacity = Math.min(1, left * 4); }
      blink = Math.max(0, blink - dt / 0.4); white.style.opacity = blink * blink;
      const now = inks(paint), key = css(now[0]) + css(now[1]); if (key !== colours && run.begun) { colours = key; document.documentElement.style.setProperty('--paper', css(now[0])); document.documentElement.style.setProperty('--ink', css(now[1])); }
      const put = (el, text) => { if (el.innerHTML !== text) el.innerHTML = text; }; 
      put(height, `${Math.abs(Math.round(e[1]))}<small>m ${e[1] < 0 ? 'below' : 'above'} the start</small>`); put(speed, `${Math.round(surfer.body.speed)}`); put(side, `<em class="${run.ready || hook.state === 'bitten' ? 'on' : ''}">${hook.state === 'bitten' ? (run.right ? 'let go' : 'hold') : run.ready ? 'hook ready' : 'hook thrown'}</em><br>${run.lamps} ${run.lamps === 1 ? 'lamp' : 'lamps'}   ${run.since.toFixed(1)} s`);
    }
    for (let i = -6; i <= 6; i++) for (let j = -10; j <= 1; j++) cell(i, j);
    return { start, step, draw };
  },
});
