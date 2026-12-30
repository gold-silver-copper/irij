// The page: hands, eyes and ears round a run.

import { METRE, PRESETS } from './body.js';
import { START } from './feathers.js';
import { PITCH } from './field.js';
import { Ground } from './ground.js';
import { reaches, tie } from './hook.js';
import { Renderer } from './render.js';
import { Run } from './run.js';
import { Sound } from './sound.js';
import { aim, basis, sub } from './vec.js';
import { World } from './world.js';

const $ = (id) => document.getElementById(id);
const FOV = (82 * Math.PI) / 180, ZOOM = 3.5;
/** Source's: 0.022 degrees a count, times the sensitivity. */
const COUNT = (0.022 * Math.PI) / 180;

const kept = { preset: 'surf', sensitivity: 4, sound: true };
try { Object.assign(kept, JSON.parse(localStorage.getItem('hyper-surf')) ?? {}); } catch { /* Nothing is kept then. */ }
const keep = () => { try { localStorage.setItem('hyper-surf', JSON.stringify(kept)); } catch { /* As above. */ } };

async function begin() {
  const view = new Renderer($('view')), world = new World(new Ground(view.gl)), start = START, run = new Run(world, start);
  // Until one goes in, the eye drifts between the islands behind the menu.
  const drift = { t: 0 };
  const look = { yaw: start.yaw, pitch: start.pitch }, down = new Set();
  let yawWas = look.yaw, thrown = false, released = false, zoom = 0, playing = false, begun = false, white = 0, kick = 0, last = 0, sound = null, flown = 0, bite = null;
  const again = () => { run.again(); Object.assign(look, { yaw: start.yaw, pitch: start.pitch }); yawWas = look.yaw; };
  const axis = (plus, minus) => down.has(plus) - down.has(minus);

  // Menus: words, and the world behind them.
  function words() {
    $('presets').replaceChildren(...Object.keys(PRESETS).map((name) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name, onclick: () => { kept.preset = name; keep(); words(); } });
      b.setAttribute('aria-pressed', String(kept.preset === name));
      return b;
    }));
    run.cv = PRESETS[kept.preset] ?? PRESETS.surf;
    $('aim').textContent = kept.sensitivity.toFixed(1);
    $('sound').textContent = kept.sound ? 'on' : 'off';
  }
  for (const b of document.querySelectorAll('[data-aim]')) b.onclick = () => { kept.sensitivity = Math.min(20, Math.max(0.1, kept.sensitivity * (b.dataset.aim === '+' ? 1.1 : 1 / 1.1))); keep(); words(); };
  $('sound').onclick = () => { kept.sound = !kept.sound; keep(); words(); };
  $('play').onclick = async () => {
    const canvas = $('view');
    // The mouse as it is, without the system's acceleration, where that is offered.
    try { await canvas.requestPointerLock({ unadjustedMovement: true }); } catch { try { await canvas.requestPointerLock(); } catch { /* Asked again too soon after Escape: the menu stays. */ } }
  };
  document.addEventListener('pointerlockchange', () => {
    playing = document.pointerLockElement === $('view');
    if (playing && !begun) { begun = true; white = 1; }
    document.body.classList.toggle('playing', playing);
    $('play').textContent = 'on';
    down.clear();
    if (playing && kept.sound) sound ??= new Sound();
    sound?.rest(!playing || !kept.sound);
  });

  addEventListener('mousemove', (e) => {
    if (!playing) return;
    const k = COUNT * kept.sensitivity / (1 + (ZOOM - 1) * zoom);
    look.yaw += e.movementX * k;
    look.pitch = Math.max(-1.553, Math.min(1.553, look.pitch - e.movementY * k));
  });
  addEventListener('mousedown', (e) => { if (playing) { if (e.button === 0) thrown = true; if (e.button === 2) released = true; } });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (!playing || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (e.code === 'KeyR' && !e.repeat) { look.yaw = yawWas = run.back(); white = 1; }
    if (e.code === 'KeyT' && !e.repeat) again();
    down.add(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());

  /** The rope from the hand to the claw, bowed by what is slack, and the claw's talons. */
  function strands(eye) {
    const { hook, body } = run;
    if (!hook.claw) return [];
    const [, right] = basis(look.yaw), near = sub(tie(body), body.pos), hand = [right[0] * 9, near[1] - body.eye - 22, right[2] * 9];
    const to = sub(hook.claw, eye), far = Math.hypot(...sub(to, hand)), bow = hook.state === 'flying' ? far * 0.03 : 4;
    const points = Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [0, 1, 2].map((k) => hand[k] + (to[k] - hand[k]) * t - (k === 1 ? bow * Math.sin(Math.PI * t) : 0)); });
    const talon = (x, y, z) => ({ points: [to, [to[0] + x, to[1] + y, to[2] + z]], wide: 2, colour: [0.95, 0.74, 0.42] });
    return [{ points, wide: 0.8, colour: [0.90, 0.86, 0.78] }, talon(9, 5, 0), talon(-5, 5, 8), talon(-5, 5, -8)];
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    view.pace(dt);
    if (begun) world.tend(run.body.pos, run.body.vel);
    // The clock waits for the ground, if ever that is late.
    if (playing && world.ready(run.body.pos, run.body.vel)) {
      const yaw = look.yaw, from = yawWas;
      run.play(dt, (share) => {
        const ask = {
          yaw: from + (yaw - from) * share, pitch: look.pitch, fwd: axis('KeyW', 'KeyS'), side: axis('KeyD', 'KeyA'),
          jump: down.has('Space'), duck: down.has('KeyC'), throw: thrown, letGo: released,
        };
        thrown = released = false;
        yawWas = ask.yaw;
        return ask;
      }, (told) => {
        if (told.bit) { bite = { at: run.hook.claw, left: 1 }; sound?.hit(2600, 1.2, 0.03); }
        if (told.thrown) sound?.hit(420, 1.2, 0.25);
        if (told.cloud) { white = Math.max(white, 0.8); if (told.cloud === 'in') sound?.hit(220, 1.6, 0.5); if (told.cloud === 'held') look.yaw = yawWas = run.mark.yaw; }
        if (run.body.surf) { if (flown > 0.6) sound?.bell(flown); flown = 0; } else flown += run.cv.tick;
        if (told.land > 120) sound?.hit(140, Math.min(2.5, told.land / 400), 0.06);
      });
      sound?.air(Math.hypot(...run.body.vel), Boolean(run.body.surf));
      const cell = (v) => Math.floor(v / METRE / PITCH + 0.5);
      sound?.music(Math.abs(cell(run.body.pos[0]) * 3 + cell(run.body.pos[2]) + 2 * cell(run.body.pos[1] * 2)), Math.hypot(...run.body.vel));
    }
    else if (!begun) drift.t += dt;
    zoom += Math.sign(down.has('ShiftLeft') - zoom) * Math.min(Math.abs(down.has('ShiftLeft') - zoom), dt / 0.2);
    if (bite && (bite.left -= dt / 0.9) <= 0) bite = null;
    const from = drift.t * 24, eye = begun ? run.look() : [90 * Math.sin(from / 500) + 40, 190 + 30 * Math.sin(from / 330), 330 - from].map((v) => v * METRE);
    const vel = begun ? run.body.vel : [0, 0, -24 * METRE], glance = { yaw: 0.35 * Math.sin(from / 420), pitch: -0.06 };
    // The view opens a little with the speed.
    kick += (Math.min(1, Math.hypot(...vel) / 3500) - kick) * (1 - Math.exp(-dt * 3));
    if (!begun) world.tend(eye, vel);
    view.draw({ eye, ...(begun ? look : glance), bite, fov: 2 * Math.atan(Math.tan(FOV / 2) * (0.92 + 0.2 * kick) / (1 + (ZOOM - 1) * zoom)), lines: begun ? strands(eye) : [], vel, world });
    white = Math.max(0, white - dt / 0.9);
    $('white').style.opacity = white * white;
    $('speed').textContent = Math.round(run.body.speed);
    const ring = $('ring');
    ring.hidden = zoom < 0.5;
    if (!ring.hidden) ring.className = reaches(world, eye, aim(look.yaw, look.pitch)) ? 'bites' : 'short';
    requestAnimationFrame(frame);
  }
  words();
  await view.ready(world.ground.programs);
  document.body.classList.add('there');
  requestAnimationFrame((now) => { last = now; frame(now); });
  Object.assign(globalThis, { hyper: { run, drift, look, world, view, METRE } });
}

begin().catch((e) => { $('wrong').textContent = `It will not start: ${e.message}`; $('wrong').hidden = false; throw e; });
