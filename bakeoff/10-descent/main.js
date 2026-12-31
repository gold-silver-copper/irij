// Descent: short falls between gates, and doors that change you.

import { play } from '../shared/play.js';
import { PRESETS } from '../shared/body.js';
import { add, aim, along, basis, cross, dot, length, sub } from '../shared/vec.js';
import { Beat } from './beat.js';
import { BOONS, sign } from './boons.js';
import { Course } from './course.js';
import { LOOKS } from './looks.js';
import { clamp, dice } from './ramps.js';
import { Surfer } from './surfer.js';
import { View } from './view.js';

const FOV = (74 * Math.PI) / 180, LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const query = new URLSearchParams(location.search);
const wordOf = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
const numberOf = (word) => [...word].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 17);
const css = (c) => `rgb(${c.map((v) => Math.round(v * 255))})`;

play({
  name: 'Descent',
  idea: 'Surf down to the gate before the light dies. Then pick a door by flying through it.',
  keys: [['W', 'off the deck, then let go'], ['A D', 'hold it into the ramp'], ['Mouse', 'look along it'], ['T', 'same seed'], ['- =', 'mouse speed']],
  async setup(it) {
    const view = new View(it.canvas);
    await view.ready();
    const style = document.createElement('style'), bar = document.createElement('div'), foot = document.createElement('div'), meter = document.createElement('div');
    style.textContent = '#bar{position:fixed;left:50%;bottom:0;height:10px;transform:translateX(-50%);pointer-events:none}#foot{position:fixed;left:2.4vmin;bottom:calc(10px + 2.4vmin);padding:.4em .7em;font:700 clamp(14px,2.2vmin,22px)/1.3 system-ui;pointer-events:none;white-space:pre-line}body:not(.playing) :is(#bar,#foot,#meter){display:none}#meter{position:fixed;left:50%;bottom:calc(10px + 2.4vmin);transform:translateX(-50%);padding:.2em .7em;font:700 clamp(14px,2.2vmin,22px)/1.3 system-ui;font-variant-numeric:tabular-nums;pointer-events:none}#say{left:50%;right:auto;transform:translateX(-50%);padding:.25em .8em;font-weight:800;line-height:1.3;text-shadow:none}#say:empty{display:none}:is(#say,#foot,#meter){color:var(--ink);background:var(--sky)}';
    bar.id = 'bar'; foot.id = 'foot'; meter.id = 'meter';
    document.body.append(style, bar, foot, meter);

    let run, course, beat = null, time = 0, said = 0, dead = 0, flash = 0, kick = 0, seg = 0, drift = 0;
    const surfer = new Surfer(it.store), { look } = surfer, glide = { p: null, yaw: 0 };
    const say = (text, long = 2.5) => { it.say(text); said = long; };
    const has = (id) => run.has[id] ?? 0;

    /** What the body moves by: Source's, but for what the doors have changed. */
    const rules = () => ({ ...PRESETS.surf, gravity: 800 * 0.76 ** has('feather'), maxvelocity: 3500 + 700 * has('comet'), airaccelerate: 150 + 100 * has('comet') });

    /** A course that does not run through itself, from the run's own dice. */
    function build(kind, ...of) {
      for (let k = 0; ; k++) {
        const roll = dice(run.seed + run.level * 7919 + k * 104729 + (kind === 'hall' ? 5 : 0)), hall = kind === 'hall';
        const c = new Course({ level: run.level, roll, gravity: rules().gravity, size: hall ? 1 : 0.68 ** has('giant'), speed: clamp(hall ? 1300 : (run.speed || 1000), 1000, 1500) + (hall ? 0 : 500 * has('comet')) })[kind](...of);
        if (hall || k > 14 || !c.tangled) return c;
      }
    }
    function enter(kind, ...of) {
      course = build(kind, ...of);
      const shade = LOOKS[run.level === 0 ? 0 : (run.shades + run.level * 4) % LOOKS.length];
      view.show(course, shade, sign);
      // Words stand on a label in the sky's own colour, so that no ramp hides them.
      const page = document.documentElement.style, bright = shade.sky[0] * 0.3 + shade.sky[1] * 0.6 + shade.sky[2] * 0.1;
      page.setProperty('--sky', css(shade.sky)); page.setProperty('--ink', bright > 0.5 ? '#14141a' : '#fff');
      bar.style.background = css(shade.light);
      surfer.put(course.start.pos, course.start.vel, 0);
      look.pitch = clamp(look.pitch, -0.35, 0.05);
      run.light = run.full = course.time * (has('shatter') ? 1.3 : 1);
      Object.assign(run, { jumps: has('jump'), blink: 0, mirrors: has('mirror'), hush: 1, front: -1, clock: 0, flip: false, waits: Boolean(course.deck), flown: 0, stuck: 0 });
      seg = 0; flash = kind === 'hall' || run.level ? 1 : 0; dead = 0;
      drawFoot();
    }
    function drawFoot() { foot.textContent = `${run.level + 1}   ${run.word}${Object.entries(run.has).map(([id, n]) => `\n${BOONS.find((b) => b.id === id).name.toLowerCase()}${n > 1 ? ` ×${n}` : ''}`).join('')}`; }

    function begin(word = query.get('seed') ?? wordOf()) {
      const seed = numberOf(word);
      run = { word, seed, level: Number(query.get('from') ?? 0), has: {}, shades: 1 + (seed >>> 3) % LOOKS.length, speed: 0 };
      for (const id of (query.get('with') ?? '').split(',').filter(Boolean)) run.has[id] = (run.has[id] ?? 0) + 1;
      look.pitch = -0.2;
      enter('stage');
    }
    begin();

    function die(why) {
      if (dead) return;
      dead = 0.001; beat?.death(); kick = 1;
      const best = Math.max(it.store.best ?? 0, run.level + 1);
      it.store.best = best;
      say(`${why}\nstage ${run.level + 1}, best ${best}\nseed ${run.word}`, 9);
    }
    function through() {
      run.speed = surfer.body.speed; beat?.gate(); kick = 1;
      it.store.known = true;
      const roll = dice(run.seed + run.level * 31 + 3), bag = BOONS.filter((b) => has(b.id) < b.most), doors = [];
      while (doors.length < (run.level % 3 === 0 ? 2 : 3) && bag.length) doors.push(bag.splice(Math.floor(roll() * bag.length), 1)[0]);
      enter('hall', doors);
      say(`stage ${run.level + 1} in ${run.took.toFixed(1)} s\nfly through a door`, 3);
    }
    function take(boon) { run.has[boon.id] = has(boon.id) + 1; run.speed = surfer.body.speed; run.level++; beat?.gate(); if (beat) beat.key = (run.level * 5) % 12; kick = 1; enter('stage'); say(`${boon.name.toLowerCase()}: ${boon.what}`, 3); }

    /** Back over the start of the last ramp, as fast as one was meant to be there. */
    function back(high = 50) {
      const r = course.rampAt(seg), [f] = basis(r.yaw), c = Math.cos(r.slope);
      surfer.put(along(course.on(r, 0.02, 0.36), [0, 1, 0], high * course.size), [f[0] * r.v * c, -r.v * Math.sin(r.slope), f[2] * r.v * c], r.yaw);
      seg = r.first; run.flown = 0;
    }

    /** Before the ticks of a step: what a door gave and a key asks for. All of it changes a speed or a place, never how one surfs. */
    function powers(hands) {
      const { body } = surfer, space = hands.hit.has('Space');
      if (space && body.surf && has('kick')) { body.vel = along(along(body.vel, body.surf, 260 + 140 * has('kick')), [0, 1, 0], 220); beat?.hit(500, 0.6, 0.05); kick = Math.max(kick, 0.4); }
      else if (space && !body.ground && !body.surf && run.jumps > 0) { run.jumps--; body.vel = [body.vel[0], Math.max(body.vel[1], 0) + 470, body.vel[2]]; beat?.zip(true); kick = Math.max(kick, 0.5); }
      if (has('blink') && run.blink <= 0 && ['Mouse2', 'KeyE', 'ShiftLeft'].some((k) => hands.hit.has(k))) {
        // The hull goes there through the air, so it can never end inside of something.
        const t = body.trace(course.ground, body.pos, aim(look.yaw, look.pitch).map((v) => v * 1300)), [f] = basis(look.yaw), v = body.speed;
        if (!t.startSolid) body.pos = t.end;
        body.vel = [f[0] * v, Math.max(body.vel[1], -200), f[2] * v];
        run.blink = 2.4 / has('blink'); beat?.zip(false); flash = 0.45; kick = 1;
      }
    }

    /** After every tick: where one is, and what that means. False if one is no longer there. */
    function judge(did) {
      const { body } = surfer, { tick } = PRESETS.surf, eye = [body.pos[0], body.pos[1] + 36, body.pos[2]];
      if (did?.land > 300) beat?.hit(160, 0.7, 0.05);
      if (body.surf || body.ground) { if (run.flown > 0.35) { kick = Math.max(kick, Math.min(0.5, run.flown * 0.4)); beat?.hit(220, 0.6, 0.05); } run.flown = 0; run.jumps = has('jump'); } else run.flown += tick;
      // The first of all clocks waits until one has stepped off.
      if (run.waits) { if (body.ground) return true; run.waits = false; }
      run.blink -= tick; run.light -= tick; run.clock += tick;
      seg = course.near(body.pos, seg);
      if (has('shatter') && !course.doors) { run.front = Math.max(run.front + tick * 9, seg - 6); course.ground.front = run.front; }
      for (const m of course.motes) if (m.there && Math.abs(m.seg - seg) < 9 && length(sub(m.p, eye)) < (m.big ? 290 : 150)) { m.there = false; run.light = Math.min(run.full, run.light + (m.big ? 1.5 : 0.35) * (has('night') ? 2 : 1)); beat?.mote(); }

      if (course.doors) {
        const { p, f } = course.plane, near = course.doors.reduce((a, b) => (Math.hypot(a.p[0] - body.pos[0], a.p[2] - body.pos[2]) < Math.hypot(b.p[0] - body.pos[0], b.p[2] - body.pos[2]) ? a : b));
        if (run.clock > 0.8) say(`${near.boon.name.toLowerCase()}\n${near.boon.what}`, 0.4);
        if (dot(sub(body.pos, p), f) > 0) { take(near.boon); return false; }
        if (body.pos[1] < p[1] - 1800) { back(); return false; }
        return true;
      }
      const g = course.goal, [f] = basis(g.yaw);
      const from = sub(body.pos, g.p), past = dot(from, f);
      // Whoever flies over it, with all the doors have given, has come through it too.
      if (past > 0 && past < 900 && Math.abs(dot(from, basis(g.yaw)[1])) < g.r * 1.6 && from[1] > -g.r * 1.6 && from[1] < g.r * 4) { run.took = run.clock; through(); return false; }
      const ramp = course.rampAt(seg), here = course.line[seg].p, under = here[1] - body.pos[1], off = Math.hypot(here[0] - body.pos[0], here[2] - body.pos[2]);
      run.stuck = body.speed < 60 && run.clock > 2 ? run.stuck + tick : 0;
      if (run.light <= 0) die('the light died');
      else if (under > ramp.h + 420 * course.size || off > 3200 || run.stuck > 1 || course.within(body.pos, seg) || seg >= course.line.length - 2) {
        if (run.mirrors > 0) { run.mirrors--; run.flip = !run.flip; flash = 0.8; beat?.gate(); back(700); return false; }
        // On the very first descent a fall costs only light.
        if (run.level === 0) { flash = 0.5; beat?.zip(false); back(); return false; }
        die('you fell');
      }
      return !dead;
    }

    return {
      start() { begin(); say(it.store.known ? '' : 'W off the deck. Then hold A into the ramp\nand look along it', 7); },
      step(dt, hands) {
        const turned = surfer.turn(hands, run.flip ? -1 : 1);
        if (turned) say(`mouse ${turned}`, 1);
        if (hands.hit.has('KeyT')) { begin(run.word); return; }
        if (dead) { dead += dt; if (dead > 0.95 || (dead > 0.2 && hands.hit.size)) { it.say(''); begin(); } return; }
        powers(hands);
        run.hush += clamp((has('slow') && hands.down.has('Mouse0') ? 0.5 / (1 + 0.6 * has('slow')) : 1) - run.hush, -dt * 8, dt * 8);
        surfer.run(dt * run.hush, course.ground, hands, rules(), judge, run.flip ? -1 : 1);
      },
      draw(dt) {
        time += dt;
        view.fit(dt);
        const sound = it.sound();
        if (sound) beat ??= new Beat(sound);
        if (said > 0 && (said -= dt) <= 0) it.say('');
        flash = Math.max(0, flash - dt * 3.2); kick *= Math.exp(-dt * 5);
        const { body } = surfer, speed = length(body.vel);
        let eye, yaw = look.yaw, pitch = look.pitch;
        if (it.playing) { const s = surfer.seen(dead ? 0 : dt * run.hush); eye = [s.pos[0], s.pos[1] + s.eye * (1 + 0.4 * has('giant')), s.pos[2]]; }
        else {
          // Behind the title one drifts along the line, high over it.
          drift = Math.max(0, drift + dt * 5) % (course.line.length - 16);
          const i = Math.floor(drift), q = course.line[i].p, w = course.line[i + 1].p, [, r] = basis(course.line[i].yaw), to = course.line[i + 14].p;
          const on = add(along(q.map((v, k) => v + (w[k] - v) * (drift - i)), r, 900), [0, 900, 0]), near = glide.p && length(sub(glide.p, on)) < 6000, s = near ? 1 - Math.exp(-dt * 1.5) : 1;
          glide.p = near ? glide.p.map((v, k) => v + (on[k] - v) * s) : on; eye = glide.p;
          const a = Math.atan2(to[0] - eye[0], eye[2] - to[2]) - glide.yaw; glide.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * s; yaw = glide.yaw; pitch = -0.32;
        }
        const z = aim(yaw, pitch), [, x] = basis(yaw), light = it.playing ? run.light / run.full - dead : 1;
        view.draw({ eye, x, y: cross(x, z), z }, { fov: FOV + 0.05 * clamp((speed - 1500) / 2000, 0, 1) + 0.05 * kick, time, light: clamp(light, 0, 1), vel: it.playing ? body.vel : [0, 0, 0], front: has('shatter') ? run.front : -1, night: has('night') ? 1 : 0, invert: flash > 0.02 ? flash * flash * 0.6 : 0, flip: run.flip, seen: 14000 });
        bar.style.width = course.doors ? '0' : `${clamp(run.light / run.full, 0, 1) * 100}%`;
        meter.textContent = Math.round(body.speed);
        if (beat && it.playing) beat.tend(dead ? 0 : clamp(speed / 3300, 0, 1), !dead && Boolean(body.surf), course.doors ? 0 : 1 - clamp(light, 0, 1), run.hush);
      },
    };
  },
});
