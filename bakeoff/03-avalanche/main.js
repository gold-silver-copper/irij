// Avalanche: Counter-Strike surf down ridges of blue ice, with all of the
// mountain's snow behind one, taking the ramps as it comes.

import { play } from '../shared/play.js';
import { METRE } from '../shared/body.js';
import { box } from '../shared/solid.js';
import { aim } from '../shared/vec.js';
import { Course } from './course.js';
import { follow, height } from './mountain.js';
import { smooth } from './noise.js';
import { RISE } from './ramps.js';
import { Sound } from './sound.js';
import { Surfer, units } from './surfer.js';
import { View } from './view.js';

const FROM = Number(new URLSearchParams(location.search).get('from')) || 0;
/** Degrees from top to bottom, 90 across on an old screen. */
const FOV = (74 * Math.PI) / 180;
/** What a missed ramp costs (m), and how long the snow waits after one (s). */
const MISS = 32, GRACE = 0.7;
/** The lead one who surfs fairly keeps (m). */
const LEAD = 90;
/** The ledge one starts from (m): its corners. */
const LEDGE = [[-3, 1.6, 0.6], [12, 4.0, 15]];
const CSS = `
#title h1 { font-weight: 300; letter-spacing: .02em; } #title { text-shadow: 0 1px 14px #0a1636; background: linear-gradient(#0000 35%, #08122ecc); } #title button { background: #ffb257; color: #1a1430; }
#hud { position: fixed; inset: auto 4vmin 3vmin; display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; color: #e4f1ff; text-shadow: 0 1px 10px #0a1636, 0 0 3px #0a1636; pointer-events: none; font-variant-numeric: tabular-nums; opacity: 0; } .playing #hud { opacity: 1; } #hud.gone { visibility: hidden; }
#hud b { font-weight: 300; font-size: clamp(26px, 5.4vmin, 62px); line-height: 1; } #hud b small { font-size: .45em; margin-left: .2em; opacity: .8; } #speed { font-size: clamp(17px, 2.8vmin, 30px); } #gap { text-align: right; font-size: clamp(14px, 2.1vmin, 22px); } #gap i { display: block; height: 3px; margin-top: 7px; margin-left: auto; width: min(24vmin, 220px); background: #cfe0ff2e; } #gap i::after { content: ''; display: block; height: 100%; width: var(--near); margin-left: auto; background: #ffab4d; }
#word { position: fixed; left: 0; right: 0; top: 20%; text-align: center; font-weight: 300; letter-spacing: .05em; font-size: clamp(22px, 4.4vmin, 50px); color: #f2f7ff; text-shadow: 0 1px 16px #0a1636, 0 0 4px #0a1636; pointer-events: none; } #word.end { font-size: clamp(38px, 9vmin, 104px); } #word small { display: block; font-size: max(.3em, 15px); letter-spacing: .04em; margin-top: .6em; } #white { position: fixed; inset: 0; background: #dcebff; opacity: 0; pointer-events: none; }`;
const div = (id, inside = '') => { const e = document.createElement('div'); e.id = id; e.innerHTML = inside; document.body.append(e); return e; };

/** Loose snow: a ring of flakes, the oldest making room. */
class Powder {
  constructor(most) { this.all = Array.from({ length: most }, () => ({ life: 0 })); this.next = 0; this.out = this.all.map(() => new Float32Array(7)); this.shown = []; }
  throw(p, v, size, life, alpha, grow = 1.6, fall = 9) { Object.assign(this.all[this.next], { x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], size, life, long: life, alpha, grow, fall }); this.next = (this.next + 1) % this.all.length; }
  move(dt) {
    this.shown.length = 0;
    this.all.forEach((p, i) => {
      if (p.life <= 0) return;
      p.life -= dt; p.vy -= p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const t = Math.max(0, p.life / p.long), o = this.out[i]; o[0] = p.x; o[1] = p.y; o[2] = p.z; o[3] = p.size * (1 + (1 - t) * p.grow); o[4] = p.alpha * Math.min(1, t * 1.6); o[6] = i; this.shown.push(o);
    });
  }
}
/** The ledge as something to draw, in the ramps' own kind of corners: snow above, ice at its sides. */
function ledge() {
  const [a, b] = LEDGE, out = [], quad = (p, q, r, s, n, w) => [p, q, r, p, r, s].forEach((c, i) => out.push(c[0], c[1], c[2], ...n, 0, 0, 5, w)), at = (x, y, z) => [x ? b[0] : a[0], y ? b[1] : a[1], z ? b[2] : a[2]];
  quad(at(0, 1, 0), at(0, 1, 1), at(1, 1, 1), at(1, 1, 0), [0, 1, 0], 0); quad(at(0, 0, 0), at(0, 1, 0), at(1, 1, 0), at(1, 0, 0), [0, 0, -1], 1); quad(at(0, 0, 0), at(0, 0, 1), at(0, 1, 1), at(0, 1, 0), [-1, 0, 0], 1); quad(at(1, 0, 0), at(1, 1, 0), at(1, 1, 1), at(1, 0, 1), [1, 0, 0], 1); quad(at(0, 0, 0), at(1, 0, 0), at(1, 0, 1), at(0, 0, 1), [0, -1, 0], 1);
  return { from: -30, mesh: null, shape: () => ({ base: [0, 0, 0], vertices: new Float32Array(out), n: out.length / 10 }) };
}

play({
  name: 'Avalanche',
  idea: 'Surf the ice, stay ahead of the snow. Look along a ridge and hold the strafe key into its face: on the right of it hold A, on the left D. Never W on a ramp.',
  keys: [['W', 'off the ledge'], ['A D', 'into the ramp, and to turn in the air'], ['Mouse', 'look'], ['- =', 'mouse speed']],
  async setup(it) {
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
    it.store.sensitivity ??= 4;
    const course = new Course(); course.to(2800 + FROM); follow(course);
    const view = await View.make(it.canvas), sound = new Sound(), powder = new Powder(900), edge = box(...LEDGE.map(units)), top = ledge();
    const surfer = new Surfer((lo, hi, out, a) => { if (hi[2] > -METRE) out.push(edge); course.near(lo, hi, out, a); });
    const hud = div('hud', '<b></b><span id="speed"></span><span id="gap"><span></span><i></i></span>'), [metres, speed] = hud.children, gap = hud.querySelector('#gap span'), word = div('word'), white = div('white');
    const run = { wall: 0, dead: 0, far: 0, on: null, side: 1, stuck: 0, falls: 0, wait: 0, begun: false, moving: 0, grace: 0, broke: 0 };
    let clock = 0, left = 0, blink = 0, shake = 0, wide = 0;

    const say = (text, how = '', long = 1.2) => { word.innerHTML = text; word.className = how; left = long; };
    /** Onto a ramp near its beginning, at a fair speed. */
    const mount = (ramp, side, v) => {
      const i = Math.min(2, ramp.count), r = ramp.rings[i], s = ramp.sides.includes(side) ? side : ramp.sides[0], d = ramp.sides.length > 1 ? 4 : 8, p = ramp.corner(i, 0);
      surfer.put([p[0] + r.right[0] * s * d, p[1] - RISE * d + 0.75, p[2] + r.right[2] * s * d], [r.on[0] * v, r.grade * v, r.on[2] * v], Math.atan2(r.on[0], -r.on[2]));
      run.on = ramp; run.side = s; run.stuck = 0;
    };
    const start = () => {
      view.recall('start');
      Object.assign(run, { wall: FROM - LEAD, grace: 0, broke: 0, dead: 0, far: 0, on: course.rows[0].ramps[0], side: 1, stuck: 0, falls: 0, wait: 0, begun: true, moving: FROM ? 9 : 0 });
      if (FROM) mount(course.row(FROM).ramps[0], 1, 50); else surfer.put([5.6, LEDGE[1][1] + 0.02, 3.2], [0, 0, 0], 0, -0.22);
      blink = 0.5; say(it.store.best > 400 || FROM ? '' : 'W, then hold A', '', 5);
    };
    const end = () => {
      const far = Math.floor(run.far), before = it.store.best || 0; run.dead = 1e-6; run.wait = 0; if (!FROM && far > before) it.store.best = far;
      sound.tell(it.sound(), ['caught']); say(`${far.toLocaleString('en')} m<small>${far > before ? 'further than ever' : `best ${before.toLocaleString('en')} m`}   ·   click</small>`, 'end', 1e9);
    };
    /** Missed: back where the last ramp begins, with so much less of a lead. Who has none left is caught. */
    const back = () => {
      const lead = -surfer.pos[2] - run.wall - MISS;
      if (lead < 8) { end(); return; }
      view.recall(run.on.k); mount(run.on, run.side, 46); run.wall = -surfer.pos[2] - lead; run.grace = GRACE; blink = 0.6; run.falls++; say(`hold ${run.side > 0 ? 'A' : 'D'}<small>missed: ${MISS} m of the lead gone</small>`, '', 1.2); sound.tell(it.sound(), ['fall']);
    };

    function after(dt, { landed, was }) {
      const p = surfer.pos, s = -p[2], { body } = surfer, row = course.row(Math.max(0, s)), next = course.rows[row.k + 1];
      if (body.surf) run.far = Math.max(run.far, s); course.to(s + 2800);
      if (body.surf) for (const q of row.ramps) { const w = q.where(p); if (Math.abs(w.over) < 1.6 && Math.abs(w.side) < q.wide * 0.6 + 1) { run.on = q; run.side = Math.sign(w.side) || 1; } }
      if (landed > 0.35) {
        const kept = surfer.speed / (Math.hypot(...was) || 1), smoothly = kept > 0.93; sound.tell(it.sound(), smoothly ? ['clean', 0, landed > 0.7 ? 180 * Math.round(landed * 2) : 0] : ['thud', 5]);
        if (!smoothly) shake = Math.min(0.6, (1 - kept) * 2); for (let i = 0; i < 26; i++) powder.throw([p[0], p[1] + 0.2, p[2]], [body.vel[0] / METRE * 0.75 + Math.random() * 8 - 4, body.vel[1] / METRE * 0.5 + Math.random() * 5, body.vel[2] / METRE * 0.75 + Math.random() * 8 - 4], 0.12 + 0.2 * Math.random(), 0.7, 0.5);
      }
      // Under every ramp there is to land on, one has missed.
      const low = (q) => { const w = q.where(p), i = Math.min(q.count, Math.max(0, Math.round(w.t / q.piece_))); return p[1] < q.rings[i].p[1] - RISE * q.rings[i].w - 4; };
      run.stuck = surfer.speed < 5 && s > 4 ? run.stuck + dt : 0;
      if ((s > 0 && [...row.ramps, ...(s > row.to - 30 ? next.ramps : [])].every(low)) || p[1] < LEDGE[0][1] - 60 - 0.5 * s || run.stuck > 0.7) { back(); return; }
      // The snow comes as fast as one who surfs fairly, a little faster the further down. Whoever is quicker pulls
      // away, but not for ever; whoever is slower sees it come, evenly. After a miss it waits a moment.
      run.grace = Math.max(0, run.grace - dt);
      if ((run.moving || s > FROM + 14) && !run.grace) {
        const more = s - run.wall - LEAD; run.moving += dt;
        run.wall += Math.min(1, 0.4 + run.moving / 8) * (43 + 9 * (1 - Math.exp(-s / 6000)) + Math.max(-4, more * 0.1) + Math.max(0, more - 40) * 0.3) * dt;
        const broke = Math.floor(run.wall / 9), away = s - run.wall; if (broke > run.broke) { run.broke = broke; if (away < 150 && Math.random() < 0.6) sound.tell(it.sound(), ['crack', (1 - away / 150) ** 1.2, Math.random() * 1.4 - 0.7]); }
      }
      if (s - run.wall < 1) end();
    }

    function step(dt, hands) {
      if (hands.hit.has('Minus') || hands.hit.has('Equal')) { it.store.sensitivity = Math.min(20, Math.max(0.2, it.store.sensitivity * (hands.hit.has('Equal') ? 1.1 : 1 / 1.1))); say(`mouse ${it.store.sensitivity.toFixed(1)}`, '', 0.8); }
      surfer.turn(hands.dx, hands.dy, it.store.sensitivity);
      if (run.dead) { run.wait += dt; if (run.wait > 0.45 && hands.hit.size) start(); }
    }

    /** What the edge throws up, and what the snow behind throws past one. */
    function spray(dt) {
      const { body } = surfer, p = surfer.eye, v = body.vel.map((x) => x / METRE), away = -p[2] - run.wall;
      if (body.surf) for (let i = dt * Math.hypot(...v) * 1.3; i > Math.random(); i--) { const n = body.surf, a = Math.random() * 2; powder.throw([p[0] - n[0] * 1.1 + v[0] * 0.02, p[1] - 1.7 - n[1] * 0.2 + a * 0.2, p[2] - n[2] * 1.1 + v[2] * 0.02], [v[0] * 0.8 + n[0] * 3 * Math.random(), v[1] * 0.8 + 2.5 * Math.random(), v[2] * 0.8 + n[2] * 3 * Math.random()], 0.05 + 0.10 * Math.random(), 0.5 + 0.3 * Math.random(), 0.45, 2); }
      if (away < 110) for (let i = dt * (110 - away) * 0.9; i > Math.random(); i--) { const k = Math.random() < 0.5 ? -1 : 1; powder.throw([p[0] + k * (4 + Math.random() * 20), p[1] - 7 + Math.random() * 12, p[2] + 8 + Math.random() * 8], [v[0] + (Math.random() - 0.5) * 8, 2 + Math.random() * 6, v[2] - 14 - 18 * Math.random()], 0.10 + 0.55 * Math.random() ** 3, 1.4, 0.85, 0.5, 12); }
    }

    function draw(dt, hands) {
      clock += dt;
      if (it.playing && !run.dead) surfer.play(dt, hands, { after });
      if (run.dead) { run.dead += dt; run.wall += 34 * dt; }
      if (it.playing && !run.dead) spray(dt);
      powder.move(dt);
      const quiet = !run.begun, { yaw: y0, pitch: p0 } = surfer, yaw = quiet ? 0.16 * Math.sin(clock * 0.23) + 0.06 : y0, pitch = quiet ? -0.13 : p0;
      const e = quiet ? [12 + 3 * Math.sin(clock * 0.17), 9 + Math.sin(clock * 0.3), -34 - 14 * Math.sin(clock * 0.11)] : surfer.eye, s = -e[2], away = s - run.wall, v = surfer.body.vel.map((x) => x / METRE), fast = Math.hypot(...v);
      const near = run.dead ? 1 : quiet ? 0 : smooth(118, 8, away); shake *= Math.exp(-dt * 6);
      const q = (k) => (Math.sin(clock * 47 * k) + Math.sin(clock * 31 * k + 2)) * (near * 0.022 + shake * 0.10), f = aim(yaw, pitch), rx = [Math.cos(yaw), 0, Math.sin(yaw)], ry = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)];
      wide += (Math.min(1, fast / 85) - wide) * (1 - Math.exp(-dt * 3));
      const eye = { pos: [e[0] + q(1), Math.max(e[1] + q(1.3) + (run.dead ? run.dead * 2 : 0), height(e[0], e[2]) + 1), e[2]], rx, ry, rz: f.map((x) => -x), fov: 2 * Math.atan(Math.tan(FOV / 2) * (0.97 + 0.17 * wide)) };
      const lamp = [0, 1, 2].map((i) => e[i] + f[i] * 1.3 + rx[i] * 0.4 - (i === 1 ? 0.9 : 0)), here = course.row(Math.max(0, s)), ramps = here.k < 2 ? [top] : [];
      for (let k = Math.max(0, here.k - 2); k < course.rows.length && course.rows[k].from < s + 1500; k++) ramps.push(...course.rows[k].ramps);
      for (let k = Math.max(0, here.k - 6); k < here.k - 2; k++) for (const r of course.rows[k].ramps) if (r.mesh) { view.gl.deleteBuffer(r.mesh.b); view.gl.deleteVertexArray(r.mesh.vao); r.mesh = null; }
      view.draw(eye, { centre: e, lamp, way: s, ramps, sprites: powder.shown, time: clock, late: smooth(900, 6000, s), wall: quiet ? -330 : run.wall, dread: quiet ? 0 : 1, high: course.high(run.wall), glare: near * 0.6, near, white: run.dead ? smooth(0.05, 0.6, run.dead) * 0.94 : 0, buried: run.dead ? smooth(0.35, 1, run.dead) : 0, gust: it.playing && !run.dead ? v : [0, 0, 0], dive: Math.min(1, fast / 60) }, dt);
      // Where one would be put back to, its ground is kept; and that of the start.
      if (quiet ? !view.kept.has('start') : s > here.from + 4 && !view.kept.has(here.k) && !run.dead) view.keep(quiet ? 'start' : here.k);
      sound.move(it.sound(), { speed: fast, air: !surfer.body.surf, dead: run.dead, lean: surfer.body.surf ? run.side * -0.75 : 0, held: 0.8, ice: 1, gap: away, flow: Math.min(6, fast / 13) });
      if (left > 0) { left -= dt; word.style.opacity = Math.min(1, left * 4); }
      blink = Math.max(0, blink - dt / 0.45); white.style.opacity = blink * blink;
      hud.className = run.dead ? 'gone' : '';
      const put = (el, text) => { if (el.innerHTML !== text) el.innerHTML = text; };
      put(metres, `${Math.max(0, Math.floor(run.far)).toLocaleString('en')}<small>m</small>`); put(speed, `${Math.round(surfer.body.speed)}`); put(gap, `snow ${Math.max(0, Math.round(away))} m behind`); hud.lastChild.style.setProperty('--near', `${Math.round(100 * smooth(170, 0, away))}%`);
    }
    // A little snow in the title's air, so that all there is to draw has been drawn once before one plays.
    for (let i = 0; i < 30; i++) powder.throw([Math.random() * 40 - 8, 4 + Math.random() * 14, -50 - Math.random() * 40], [0, 0, 0], 0.05, 5, 0.3, 0, 0.3);
    return { start, step, draw };
  },
});
