// Race: one course through a paper day, a clock, and the best one has done
// so far flying ahead of one as a bird of light.

import { play } from '../shared/play.js';
import { METRE } from '../shared/body.js';
import { triangle } from '../shared/solid.js';
import { basis } from '../shared/vec.js';
import { crane, gate, hour, theatre } from './art.js';
import { course, mix, clamp, smooth, thrown, turned, World } from './ramps.js';
import { camera, COUNT, Run } from './run.js';
import { Sound } from './sound.js';
import { STAGES } from './stages.js';
import { View } from './view.js';

const DEG = Math.PI / 180, FOV = 74 * DEG;
const { sin, cos, hypot, max, min, exp, atan2, floor, abs, PI } = Math;
/** The bird is told where it was this often (s). */
const TELL = 0.05;
/** Suns for a time, as shares of the pace. */
const SUNS = [1.30, 1.12, 1.02, 0.96];
/** The two birds: the pace's paper, and one's own gold. */
const PALE = [0.80, 0.93, 1.0], GILT = [1, 0.80, 0.30];
const LEAVES = { pos: [0, 0, 0], vel: [0, 0, -6.35] };
const params = new URLSearchParams(location.search);
const clock = (t) => `${t >= 60 ? `${floor(t / 60)}:` : ''}${(t % 60).toFixed(2).padStart(t >= 60 ? 5 : 1, '0')}`;
const signed = (d) => `${d < 0 ? '−' : '+'}${abs(d).toFixed(2)}`;

/** The course and its place, once for all. */
function lay() {
  const ramps = course(LEAVES, STAGES.flatMap((s, stage) => s.ramps.map((r) => ({ ...r, stage, turn: (r.turn ?? 0) * DEG, dip: r.dip * DEG, end: r.end * DEG }))));
  const world = new World(), corners = [];
  for (const r of ramps) { world.add(r.pieces()); corners.push(...r.corners()); }
  // The table one sets out from.
  const [w, d] = [7, 13], top = [[-w, 0, 0], [w, 0, 0], [w, 0, d], [-w, 0, d]], low = top.map(([x, , z]) => [x * 0.9, -2.4, z * 0.92 + 0.5]);
  const face = (a, b, c, n) => { corners.push(...[a, b, c].flatMap((p) => [...p, ...n, p[0], p[2], 1, n[1] > 0.5 ? 2 : 0])); const t = triangle(...[a, b, c].map((p) => p.map((v) => v * METRE)), true); if (t) world.add([t]); };
  face(top[0], top[2], top[1], [0, 1, 0]); face(top[0], top[3], top[2], [0, 1, 0]);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(top[i], top[j], low[j], [0, -0.3, -1]); face(top[i], low[j], low[i], [0, -0.3, -1]); }
  // A gate hangs in the flight to every stage, and one after the last ramp.
  const starts = STAGES.map((_, i) => ramps.findIndex((r) => r.spec.stage === i));
  const hang = (from, t) => { const { pos, vel } = thrown(from, t), yaw = atan2(vel[0], -vel[2]); return { p: [pos[0], pos[1] + 1.6, pos[2]], yaw, f: basis(yaw)[0] }; };
  const gates = starts.map((k) => (k ? hang(ramps[k].from, ramps[k].air * 0.45) : { p: [0, 2, -0.6], yaw: 0, f: [0, 0, -1] })).concat(hang(ramps.at(-1).out, 1.5));
  // The pace: the reckoned way the ramps were laid along, cut at the gates. Nobody rode it.
  const line = ramps.flatMap((r) => r.out.way);
  for (let k = 0; k < 300; k++) line.push(thrown(ramps.at(-1).out, k * 0.01).pos);
  let k = 0;
  const cuts = gates.map((g) => { while (k < line.length - 1 && ((line[k][0] - g.p[0]) * g.f[0] + (line[k][2] - g.p[2]) * g.f[2] < 0 || hypot(line[k][0] - g.p[0], line[k][2] - g.p[2]) > 90)) k++; return k; });
  const pace = STAGES.map((_, n) => ({ t: (cuts[n + 1] - cuts[n]) * 0.01, way: line.slice(cuts[n], cuts[n + 1] + 1).filter((_, m) => m % (TELL * 100) === 0).flatMap((p) => p.map((v) => Math.round(v * 20))) }));
  return { ramps, world, corners, starts, gates, pace };
}

play({
  name: 'Race', idea: 'Eight short stages through one paper day. Hold the strafe key into the ramp and look along it. The pale bird is the pace, reckoned and not ridden; the gold one is your own best.',
  keys: [['Mouse', 'look'], ['A D', 'into the ramp'], ['W', 'off the start'], ['hold R', 'or'], ['1–8', 'a stage anew'], ['T', 'from the top'], ['− =', 'aim']],
  async setup(it) {
    const view = await View.make(it.canvas), { ramps, world, corners, starts, gates, pace } = lay(), sound = new Sound(it), run = new Run(world);
    view.build(theatre(ramps), gates.flatMap((g, i) => (i ? gate(g, min(7, i)) : [])), corners);
    it.store.aim ??= 4;
    // Times ridden on another laying of the course are no times on this one.
    const laid = JSON.stringify(STAGES).length + ramps.reduce((sum, r) => sum + Math.round(r.long + r.out.pos[0]), 0);
    if (it.store.laid !== laid) { it.store.laid = laid; it.store.best = {}; it.store.total = 0; }
    const best = it.store.best;
    const el = (css) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;pointer-events:none;color:#fff6e4;font-family:Georgia,"Times New Roman",serif;text-shadow:0 1px 0 #1a102290,0 0 12px #1a102270;white-space:pre-line;${css}`; document.body.append(e); return e; };
    const hud = { time: el('top:3.2vmin;left:0;right:0;text-align:center;font-size:clamp(26px,5vmin,56px);line-height:1;font-variant-numeric:tabular-nums'), stage: el('top:3.4vmin;left:4vmin;font-size:clamp(15px,2.5vmin,28px);line-height:1.35;font-style:italic'), right: el('top:3.4vmin;right:4vmin;text-align:right;font-size:clamp(14px,2.2vmin,24px);line-height:1.4;font-variant-numeric:tabular-nums'), speed: el('bottom:3.4vmin;left:0;right:0;text-align:center;font-size:clamp(17px,2.8vmin,30px);font-variant-numeric:tabular-nums'), split: el('top:17vmin;left:0;right:0;text-align:center;font-size:clamp(20px,4vmin,46px);line-height:1.3;transition:opacity .35s') };

    const look = { yaw: 0, pitch: -0.2, was: 0 };
    let stage = 0, from = 0, whole = true, state = 'wait', t = 0, sum = 0, splits = [], told = [], tellAt = 0, at = 0, white = 0, chain = 0, fever = 0, kick = 0, splitFor = 0, time = 0, done = 0, stood = 0, holds = -1, sunYaw = 0, where = 0;

    const put = (s, facing) => { run.put(s.pos, s.vel); look.yaw = look.was = facing ?? atan2(s.vel[0], -s.vel[2]); look.pitch = -0.16; white = 1; };
    /** To the beginning of a stage: the table, or just off the last ramp of the one before. */
    const go = (i, all = false) => {
      stage = from = i; whole = all; t = sum = 0; splits = []; told = []; tellAt = 0; chain = 0; splitFor = 0; at = starts[i];
      if (i === 0) { put({ pos: [0, 0.02, 4], vel: [0, 0, 0] }, 0); look.pitch = -0.3; whole = true; } else put(thrown(ramps[starts[i]].from, 0.02));
      state = 'wait';
    };
    /** Back over the last ramp, and never onto the table, where a held key walks one off. The clock does not wait. */
    const back = () => { sound.bad(); chain = 0; const r = ramps[at]; put(thrown(r.from, at ? 0.05 : r.air * 0.6)); };
    const suns = (i, time_) => SUNS.filter((k) => time_ <= pace[i].t * k).length;
    const tellSplit = (text, good) => { hud.split.textContent = text; hud.split.style.color = good === null ? '#fff6e4' : good ? '#ffd34f' : '#ff9d8a'; splitFor = 2.6; };

    /** A gate is crossed: a stage ends, and the next begins. */
    const pass = (late) => {
      if (state === 'wait') { state = 'run'; t = late; tellAt = 0; told = []; return; }
      const mine = t - late, old = best[stage], record = !old || mine < old.t;
      sum += mine; splits[stage] = mine;
      if (record) { best[stage] = { t: +mine.toFixed(3), way: told }; it.store.best = best; }
      const n = suns(stage, mine);
      tellSplit(`${clock(mine)}   ${old ? signed(mine - old.t) : `${signed(mine - pace[stage].t)} on the pace`}\n${'●'.repeat(n)}${'○'.repeat(4 - n)}`, old ? record : null);
      record ? sound.record() : sound.gate();
      if (stage === STAGES.length - 1) {
        state = 'done'; done = 0;
        if (whole && from === 0 && splits.filter(Boolean).length === STAGES.length && (!it.store.total || sum < it.store.total)) it.store.total = +sum.toFixed(3);
        return;
      }
      stage++; t = late; told = []; tellAt = 0;
    };

    const step = (dt, hands) => {
      const k = COUNT * it.store.aim;
      look.yaw += hands.dx * k; look.pitch = max(-1.55, min(1.55, look.pitch - hands.dy * k));
      if (hands.hit.has('Minus')) it.store.aim = +max(0.2, it.store.aim / 1.1).toFixed(2);
      if (hands.hit.has('Equal')) it.store.aim = +min(20, it.store.aim * 1.1).toFixed(2);
      if (hands.hit.has('Minus') || hands.hit.has('Equal')) tellSplit(`aim ${it.store.aim.toFixed(1)}`, null);
      if (holds >= 0 && (holds += dt) > 0.5) { holds = -1; if (it.playing) go(stage, stage === 0); }
      if (hands.hit.has('KeyT')) go(0, true);
      for (let i = 0; i < STAGES.length; i++) if (hands.hit.has(`Digit${i + 1}`)) go(i);
      if (state === 'done' && done > 1.2 && (hands.hit.has('Space') || hands.hit.has('Mouse0'))) go(from, from === 0);
    };

    /** A tick has gone by. Says false if the body was put elsewhere. */
    const heard = ({ landed, lost }) => {
      const { body } = run, p = run.pos, g = gates[state === 'wait' ? stage : stage + 1], o = run.was.pos.map((v) => v / METRE), side = (q) => (q[0] - g.p[0]) * g.f[0] + (q[2] - g.p[2]) * g.f[2];
      if (state === 'run') { t += 0.01; if (t >= tellAt) { told.push(...p.map((v) => Math.round(v * 20))); tellAt += TELL; } }
      const [a, b] = [side(o), side(p)];
      if (state !== 'done' && a < 0 && b >= 0 && hypot(p[0] - g.p[0], p[2] - g.p[2]) < 90) pass((b / (b - a)) * 0.01);
      if (body.surf && !body.ground) for (let i = min(ramps.length - 1, at + 2); i > at; i--) { const { s, c } = ramps[i].on(p); if (s > -3 && s < ramps[i].long + 3 && abs(c) < ramps[i].spec.wide + 3 && p[1] > ramps[i].lo[1] - 2) { at = i; break; } }
      if (landed) { if (lost < 9 && landed > 0.45) { chain++; sound.land(chain); kick = 0.5; } else if (landed > 0.35) { if (lost > 16) chain = 0; sound.soft(); kick = min(1.6, lost * 0.08); } }
      if (state === 'done') return done < 3;
      stood = hypot(...body.vel) < 40 && !body.ground ? stood + 0.01 : 0;
      const next = ramps[min(ramps.length - 1, at + 1)], floor_ = min(ramps[at].lo[1], next.lo[1]) - 14;
      if (p[1] < floor_ || run.aloft > next.air + 3.2 || stood > 0.4) { back(); return false; }
      return true;
    };

    /** Where one who went `w` was `u` seconds into the stage, or nothing. */
    const ghost = (w, u) => {
      if (!w?.length || state !== 'run') return null;
      const n = w.length / 3, x = u / TELL, i = floor(x); if (i < 0 || i >= n - 1) return null;
      return [0, 1, 2].map((k) => mix(w[3 * i + k], w[3 * i + 3 + k], x - i) / 20);
    };
    /** The birds and their streamers, as triangles in the loose heap: one's own best, and the pace until that is beaten. */
    const light = () => {
      const d = view.loose, lights = [], mine = best[stage]; let n = 0;
      const put = (x, y, z, a) => { d.set([x, y, z, a], 4 * n++); };
      const bird = (w, body, ribbons) => {
        const g = ghost(w, t); if (!g) return;
        const on = ghost(w, t + 0.06) ?? g, was = ghost(w, t - 0.06) ?? g, v = on.map((x, k) => x - was[k]), yaw = atan2(v[0], -v[2]), tilt = Math.atan(v[1] / (hypot(v[0], v[2]) + 1e-6)), [f, r] = basis(yaw);
        ribbons.forEach((colour, side) => {
          const first = n, off = (side - (ribbons.length - 1) / 2) * 1.1, wide = 0.42;
          for (let i = 0; i < 46; i++) { const p = ghost(w, t - 0.03 - i * 0.04); if (!p) break; const a = (1 - i / 46) ** 1.6 * 0.9 * smooth(8, 34, hypot(...p.map((x, k) => x - eye[k]))), s = off + 0.25 * sin(i * 0.4 - time * 9); put(p[0] + r[0] * (s - wide), p[1] + 1.5, p[2] + r[2] * (s - wide), a); put(p[0] + r[0] * (s + wide), p[1] + 1.5, p[2] + r[2] * (s + wide), a); }
          if (n > first) lights.push({ colour, from: first, n: n - first, strip: true });
        });
        // Larger the further off, so that a rival a ramp ahead is still a bird.
        const c = crane(sin(time * 7)), off = hypot(...g.map((x, k) => x - eye[k])), near = 0.15 * smooth(2.5, 5, off) + 0.85 * smooth(7, 20, off), large = 1.3 + min(4, off / 45);
        // Dark paper a little larger behind it: it must be seen against any hour.
        for (const [size, colour] of [[large * 1.22, [0.10, 0.05, 0.16]], [large, body]]) {
          const start = n;
          for (let i = 0; i < c.length; i += 3) { const x = c[i] * size, y = (c[i + 1] - 0.4) * size + 0.4 * large, z = c[i + 2] * size, h = -z * cos(tilt) - y * sin(tilt), up = y * cos(tilt) - z * sin(tilt); put(g[0] + r[0] * x + f[0] * h, g[1] + 1.4 + up, g[2] + r[2] * x + f[2] * h, near); }
          lights.push({ colour, from: start, n: n - start });
        }
      };
      if (!mine || mine.t > pace[stage].t) bird(pace[stage].way, PALE, [PALE]);
      if (mine) bird(mine.way, GILT, [[1, 0.78, 0.28], [1, 0.45, 0.25], [1, 0.96, 0.84]]);
      return [lights, n];
    };

    let pixels = 2e6, slow = 0, eye = [0, 2, 4], rate = 0.016;
    const draw = (dt, hands) => {
      time += dt; rate = rate * 0.97 + dt * 0.03;
      if (time > 3 && dt < 0.09) { slow = slow * 0.96 + (dt > 0.0195 ? 0.04 : 0); if (slow > 0.6 && pixels > 6e5) { pixels *= 0.8; slow = 0; } }
      const W = innerWidth * devicePixelRatio, H = innerHeight * devicePixelRatio, k = min(1, Math.sqrt(pixels / (W * H))), w = Math.round(W * k), h = Math.round(H * k);
      if (it.canvas.width !== w || it.canvas.height !== h) { it.canvas.width = w; it.canvas.height = h; }
      if (it.playing) {
        const { yaw, was } = look, ask = (share) => ({ yaw: was + (yaw - was) * share, fwd: hands.axis('KeyW', 'KeyS'), side: hands.axis('KeyD', 'KeyA'), jump: hands.down.has('Space'), duck: hands.down.has('KeyC') });
        if (state === 'done') done += dt;
        if (state !== 'done' || done < 3) run.play(dt, ask, heard);
        look.was = look.yaw;
      }
      const speed = hypot(...run.vel);
      eye = run.look();
      kick *= exp(-dt * 9); white = max(0, white - dt / 0.22); splitFor -= dt;
      fever += ((chain > 3 ? 1 : 0) - fever) * (1 - exp(-dt * 3));
      // The hour goes by the way, not by the clock, and the sun keeps ahead.
      const r = ramps[at], inStage = (at - starts[stage] + clamp(r.on(run.pos).s / r.long)) / ramps.filter((q) => q.spec.stage === stage).length, to = clamp(stage + clamp(inStage, 0, 0.999), 0, 7.999);
      where += (to - where) * (abs(to - where) > 0.6 ? 1 : 1 - exp(-dt * 2));
      const ahead = ramps[min(ramps.length - 1, at + 1)].stations[0].yaw + 0.42; sunYaw += turned(ahead - sunYaw) * (white > 0.9 ? 1 : 1 - exp(-dt * 0.5));
      const inks = hour(where), sun = [sin(sunYaw) * cos(inks.high), sin(inks.high), -cos(sunYaw) * cos(inks.high)];
      const idle = it.playing ? 0 : 0.10 * sin(time * 0.3), cam = camera(look.yaw + idle, look.pitch - kick * 0.012, 2 * Math.atan(Math.tan(FOV / 2) * (1 + 0.10 * smooth(30, 85, speed))), w / h);
      if (!it.playing) eye = [eye[0], eye[1] + 1.2, eye[2]];
      const [lights, used] = light();
      view.draw({ ...inks, ...cam, eye, sun, fever, time, stage, size: [w, h] }, lights, used);

      const b = best[stage];
      hud.time.textContent = state === 'done' ? clock(whole && from === 0 ? sum : splits[stage]) : clock(state === 'run' ? t : 0);
      hud.stage.textContent = state === 'done' ? (whole && from === 0 ? `The whole day\nbest ${it.store.total ? clock(it.store.total) : '–'}` : STAGES[stage].name) : `${stage + 1}  ${STAGES[stage].name}${from === 0 && stage > 0 ? `\n${clock(sum + (state === 'run' ? t : 0))}` : ''}`;
      const n = b ? suns(stage, b.t) : 0, want = SUNS[min(3, n)] * pace[stage].t;
      hud.right.innerHTML = state === 'done' ? STAGES.map((s, i) => (splits[i] ? `${s.name}  ${clock(splits[i])}` : '')).filter(Boolean).join('\n') : `<span style="color:#cfeaff">pace ${clock(pace[stage].t)}</span>\n${b ? `<span style="color:#ffd34f">best ${clock(b.t)}</span>\n` : ''}${'●'.repeat(n)}${'○'.repeat(4 - n)}${n < 4 ? `\nnext ${clock(want)}` : ''}`;
      hud.speed.textContent = `${Math.round(run.body.speed)}${params.has('fps') ? `   ${(1 / rate).toFixed(0)} fps ${w}×${h} ramp ${at}` : ''}`;
      hud.split.style.opacity = splitFor > 0 ? 1 : 0;
      if (state === 'done') { if (done > 1.2) it.say('Click to go again'); } else it.say('');
      for (const e of Object.values(hud)) e.style.visibility = it.playing ? 'visible' : 'hidden';
      flash.style.opacity = white * 0.75;
      const key = [0, 5, -2, 3, 7, 2, -3, 0][stage];
      sound.play({ speed, ground: Boolean(run.body.surf) && !run.body.ground, chain, fear: 0, asleep: state === 'done' && done > 3, key });
    };
    const flash = el('inset:0;background:#fff1da;opacity:0');
    go(clamp((+params.get('stage') || 1) - 1, 0, 7), !params.has('stage'));
    // R alone puts one back over the last ramp; held, the stage begins anew. The page tells of R only that it was pressed.
    addEventListener('keydown', (e) => { if (e.code === 'KeyR' && !e.repeat) holds = 0; });
    addEventListener('keyup', (e) => { if (e.code === 'KeyR') holds = -1; });
    addEventListener('blur', () => { holds = -1; });
    [...document.querySelectorAll('#title kbd')].find((k) => k.textContent === 'R').nextSibling.data = 'the last ramp, clock running   ';
    let begun = false;
    return { start: () => { if (begun && state === 'run') back(); else go(stage, stage === 0); begun = true; }, step, draw };
  },
});
