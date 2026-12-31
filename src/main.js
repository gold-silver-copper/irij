// The page: the menu, the hands, the eye, the ears, and the eleven beacons.

import { METRE } from './body.js';
import { CLEAR, depth, kindOf, middle, region } from './map.js';
import { Player } from './player.js';
import { POWERS } from './powers.js';
import { regions as every } from './regions/index.js';
import { Sound } from './sound.js';
import { View } from './view.js';
import { SIDES, World } from './world.js';

const $ = (q) => document.querySelector(q), FOV = (74 * Math.PI) / 180, STEP = 1 / 120;
const wrong = (e) => { $('#wrong').textContent = String(e?.stack ?? e); $('#wrong').hidden = false; };
addEventListener('error', (e) => wrong(e.error ?? e.message));
addEventListener('unhandledrejection', (e) => wrong(e.reason));

const kept = { aim: 4, sound: true, lit: [], has: {}, top: 0, chain: 0 };
try { Object.assign(kept, JSON.parse(localStorage.getItem('irij')) ?? {}); } catch { /* Nothing is kept then. */ }
const keep = () => { try { localStorage.setItem('irij', JSON.stringify(kept)); } catch { /* As above. */ } };
const query = new URLSearchParams(location.search);

async function begin() {
  const all = await every(), world = new World(), view = new View($('#view'), all), player = new Player(world, kept.has), sound = new Sound(all);
  all.forEach((r, k) => { SIDES[k] = r.sides ?? [6, 6, 6]; CLEAR[k] = r.clear ?? 60; });
  await view.ready();
  const down = new Set(), hit = new Set(), hands = { down, hit, axis: (plus, minus) => down.has(plus) - down.has(minus) };
  const coming = new Set(), woke = all.map((_, k) => (kept.lit.includes(all[k].id) ? 1 : 0));
  let playing = false, dx = 0, dy = 0, last = performance.now(), owed = 0, kick = 0, roll = 0, said = 0, here = -1, bob = 0, drift = 0, looked = 0;

  /** Builds the regions round about, the nearest first, one at a time. */
  async function wake(at) {
    const g = region(at[0], at[2]), order = [[0, 0]];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) order.push([i, j]);
    order.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    for (const [i, j] of order) {
      const k = kindOf(g.i + i, g.j + j);
      if (coming.has(k)) continue;
      coming.add(k);
      const built = await all[k].build();
      built.tracks ??= []; built.reach ??= 200;
      await view.dress(k, built);
      world.marks[k] = built;
      return true;
    }
    return false;
  }
  const say = (text, long = 3) => { $('#say').textContent = text; said = long; };

  // Set down over the middle of the world, or where the address says.
  const from = query.get('at')?.split(',').map(Number), only = all.findIndex((r) => r.id === query.get('in'));
  const cell = (() => { if (only > 0) for (let n = 1; n < 12; n++) for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (kindOf(i, j) === only) return [i, j]; return [0, 0]; })(), [mx, mz] = middle(...cell), [sx, sy, sz, ...facing] = all[kindOf(...cell)].start ?? [0, 60, 210];
  const at0 = from ?? [mx + sx, depth(mx, mz) + sy, mz + sz, ...facing];
  at0[1] = Math.max(at0[1], depth(at0[0], at0[2]) + 3);
  const set = () => { player.put(at0.slice(0, 3), [0, 0, 0], at0[3] ?? 0); player.look.pitch = at0[4] ?? -0.08; };
  set();
  await wake(player.at);

  /** Every region's beacon that is near enough to matter, by where its light stands. */
  const beacons = (eye) => {
    const g = region(eye[0], eye[2]), out = [];
    for (let i = g.i - 3; i <= g.i + 3; i++) for (let j = g.j - 3; j <= g.j + 3; j++) { const k = kindOf(i, j), m = world.marks[k], b = m?.beacon; if (!b) continue; const [x, z] = middle(i, j); out.push({ kind: k, touch: m.touch ?? 9, lit: kept.lit.includes(all[k].id), colour: all[k].inks[0], at: [x + b[0], depth(x, z) + b[1], z + b[2]] }); }
    return out;
  };
  function light(b) {
    const r = all[b.kind];
    if (b.lit) return;
    kept.lit.push(r.id);
    const open = POWERS.filter((p) => (player.powers.has[p.id] ?? 0) < p.most), p = open[Math.floor(Math.random() * open.length)];
    if (p) { player.powers.win(p.id); kept.has = player.powers.has; }
    keep();
    sound.chime();
    say(kept.lit.length === all.length ? 'Every beacon burns.' : `${r.name} is awake. ${kept.lit.length} of ${all.length}${p ? `\n${p.name}: ${p.what}` : ''}`, 6);
    words();
  }

  // The menu.
  function words() {
    $('#aim').textContent = kept.aim.toFixed(1);
    $('#sound').textContent = kept.sound ? 'on' : 'off';
    $('#lit').textContent = kept.lit.length ? `${kept.lit.length} of ${all.length} beacons burn. Fastest ${kept.top} u/s, ${kept.chain} hops in a row.` : 'Eleven regions, a beacon in the middle of each. Touch it, and the region wakes and gives you something.';
  }
  $('#play').onclick = async () => {
    const e = $('#view');
    // The mouse as it is, without the system's acceleration, where that is offered.
    try { await e.requestPointerLock({ unadjustedMovement: true }); } catch { try { await e.requestPointerLock(); } catch { /* Asked again too soon after Escape: the menu stays. */ } }
  };
  $('#anew').onclick = () => { Object.assign(kept, { lit: [], has: {} }); player.powers = Object.assign(player.powers, { has: {} }); player.powers.fill(); woke.fill(0); keep(); set(); words(); };
  document.addEventListener('pointerlockchange', () => {
    playing = document.pointerLockElement === $('#view');
    document.body.classList.toggle('playing', playing);
    $('#play').textContent = 'Go on';
    down.clear(); hit.clear(); dx = dy = 0;
    sound.rest(!playing || !kept.sound);
    if (!playing) { keep(); words(); } else if (here < 0 || !kept.lit.length) say('Hold Space and run: the ground is there to be hopped on.\nSlopes of light carry you up. Left mouse throws a hook.', 7);
  });
  const aim = (more) => { kept.aim = Math.min(30, Math.max(0.1, kept.aim * (more ? 1.1 : 1 / 1.1))); keep(); words(); };
  for (const b of document.querySelectorAll('[data-aim]')) b.onclick = () => aim(b.dataset.aim === '+');
  const mute = () => { kept.sound = !kept.sound; keep(); sound.rest(!playing || !kept.sound); words(); };
  $('#sound').onclick = mute;

  // The hands.
  const press = (code) => { if (!down.has(code)) hit.add(code); down.add(code); };
  addEventListener('keydown', (e) => {
    if (!playing || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyM') mute();
    else if (e.code === 'Equal') aim(true);
    else if (e.code === 'Minus') aim(false);
    else if (e.code === 'KeyR') player.again();
    else if (e.code === 'KeyT') set();
    else press(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousedown', (e) => { if (playing) press(`Mouse${e.button}`); });
  addEventListener('mouseup', (e) => down.delete(`Mouse${e.button}`));
  addEventListener('mousemove', (e) => { if (playing) { dx += e.movementX; dy += e.movementY; } });

  const told = (t) => {
    if (t.hop) { view.touch(t.hop); sound.hop(player.chain, t.hop.size); if (player.chain > kept.chain) kept.chain = player.chain; }
    if (t.wade) sound.splash(t.wade);
    if (t.land) { bob = Math.min(1, t.land / 900); const p = world.under(player.at); if (p) view.touch(p); sound.thud(t.land); }
    if (t.surf) sound.ring(t.surf);
    if (t.bit) sound.bite();
    if (t.power) sound.whoosh();
  };
  function hud(now) {
    $('#speed').textContent = Math.round(player.speed);
    const eye = player.at, yaw = player.look.yaw, near = beacons(eye).filter((b) => !b.lit).sort((a, b) => Math.hypot(a.at[0] - eye[0], a.at[2] - eye[2]) - Math.hypot(b.at[0] - eye[0], b.at[2] - eye[2]));
    const seen = new Set(), first = near.filter((b) => !seen.has(b.kind) && seen.add(b.kind)).slice(0, 5);
    const taken = [];
    $('#compass').replaceChildren(...first.flatMap((b) => { let a = Math.atan2(b.at[0] - eye[0], -(b.at[2] - eye[2])) - yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > 0.8) return []; const row = [0, 1, 2, 3].find((n) => !taken.some((t) => t[0] === n && Math.abs(t[1] - a) < 0.2)) ?? 3; taken.push([row, a]); const e = document.createElement('i'); e.style.cssText = `top:${row * 1.9}em;left:${50 + (a / 0.8) * 50}%;color:rgb(${b.colour.map((c) => Math.round(c * 255)).join()})`; e.textContent = `${all[b.kind].name} ${Math.round(Math.hypot(b.at[0] - eye[0], b.at[2] - eye[2]))}`; return [e]; }));
    const p = player.powers;
    $('#powers').innerHTML = `${player.chain > 2 ? `<b>${player.chain} hops</b>` : ''}${POWERS.filter((q) => p.has[q.id]).map((q) => `<div>${q.name}${p.has[q.id] > 1 ? ' ×2' : ''}</div>`).join('')}`;
    looked = now;
  }

  (async () => { for (;;) { if (!(await wake(playing ? player.at : at0))) await new Promise((on) => { setTimeout(on, 1500); }); else await new Promise((on) => { setTimeout(on, 60); }); } })().catch(wrong);
  document.body.classList.add('there');
  words();
  globalThis.irij = { player, world, view, regions: all, sound, kept, hands, frames: 0, steps: 0, get playing() { return playing; }, set playing(v) { playing = v; } };

  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1), { body, powers } = player;
    last = now;
    view.pace(dt);
    if (playing) {
      const pace = powers.pace(dt, down.has('ShiftLeft'));
      player.turn(dx, dy, kept.aim); dx = dy = 0;
      owed += dt * pace;
      for (; owed >= STEP; owed -= STEP) { player.play(STEP, hands, told); irij.steps++; }
      hit.clear();
      const p = player.at, fast = Math.hypot(...player.body.vel);
      if (Math.round(player.speed) > kept.top) kept.top = Math.round(player.speed);
      for (const b of beacons(p)) if (Math.hypot(b.at[0] - p[0], b.at[1] - p[1] - 1, b.at[2] - p[2]) < b.touch) light(b);
      const g = region(p[0], p[2]);
      if (g.kind !== here && g.share < 0.2) { here = g.kind; $('#where').textContent = all[here].name; $('#where').animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], 5000); }
      // What a region minds of its own, such as a clock.
      if (all[g.kind].each) { const [x, z] = middle(g.i, g.j); all[g.kind].each({ at: [p[0] - x, p[1] - depth(x, z), p[2] - z], vel: player.body.vel.map((v) => v / METRE), dt, say, store: (kept.own ??= {})[all[g.kind].id] ??= {} }); }
      sound.play({ region: g, speed: fast, air: !player.body.ground && !player.body.surf, surf: Boolean(player.body.surf), chain: player.chain, at: p, awake: (k) => woke[k] });
      kick += (Math.min(1, fast / 3200) - kick) * (1 - Math.exp(-dt * 3));
      const side = player.body.surf ? player.body.surf[0] * Math.cos(player.look.yaw) + player.body.surf[2] * Math.sin(player.look.yaw) : 0;
      roll += (side * 0.05 - roll) * (1 - Math.exp(-dt * 6));
      if (now - looked > 60) hud(now);
    } else drift += dt;
    bob = Math.max(0, bob - dt * 5);
    if ((said -= dt) < 0 && $('#say').textContent) $('#say').textContent = '';
    for (let k = 0; k < woke.length; k++) if (kept.lit.includes(all[k].id)) woke[k] = Math.min(1, woke[k] + dt / 4);
    const eye = player.eye(), idle = playing ? null : { yaw: player.look.yaw + 0.12 * Math.sin(drift * 0.1), pitch: player.look.pitch };
    eye[1] -= 0.12 * bob;
    const rope = player.rope();
    view.draw({ eye, ...(idle ?? player.look), roll, fov: 2 * Math.atan(Math.tan(FOV / 2) * (1 + 0.16 * kick)), feet: player.at, lines: rope ? [{ points: rope, wide: 0.035, colour: [0.95, 0.9, 0.8] }] : [], vel: player.body.vel.map((v) => v / METRE), net: world.net, beat: sound.beat, awake: (k) => woke[k], beacons: beacons(eye) });
    irij.frames++;
  });
}
begin().catch(wrong);
