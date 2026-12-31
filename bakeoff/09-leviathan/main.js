// Leviathan: surf the living back from brow to tail, pull the barbs, set it free.

import { play } from '../shared/play.js';
import { METRE, PRESETS } from '../shared/body.js';
import { add, aim, along, basis, cross, length, sub, unit } from '../shared/vec.js';
import { Beast } from './beast.js';
import { clamp, mix } from './ramps.js';
import { Song } from './song.js';
import { Surfer } from './surfer.js';
import { barb, bird } from './things.js';
import { CLOUD, View } from './view.js';

const FOV = (74 * Math.PI) / 180;
/** A barb comes out for who passes within this, at least this fast (units, units a second). */
const REACH = 250, FAST = 1000;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const query = new URLSearchParams(location.search);

play({
  name: 'Leviathan',
  idea: 'It is in pain. Surf down its living back and pass the black barbs close, to pull them out.',
  keys: [['A D', 'hold it into the ramp'], ['Mouse', 'look along it'], ['T', 'from the head'], ['- =', 'mouse speed']],
  async setup(it) {
    const view = new View(it.canvas);
    await view.ready();
    const hud = document.createElement('div'), meter = document.createElement('div'), style = document.createElement('style');
    hud.id = 'barbs'; meter.id = 'meter';
    style.textContent = '#barbs,#meter{position:fixed;left:0;right:0;text-align:center;font:600 20px/1 system-ui;pointer-events:none;text-shadow:0 1px 8px #000a}#barbs{bottom:7.5vmin;letter-spacing:.5em;text-indent:.5em}#meter{bottom:3vmin;font-variant-numeric:tabular-nums}body:not(.playing) :is(#barbs,#meter){display:none}';
    document.body.append(style, hud, meter);

    let beast, run = null, song = null, time = 0, said = 0, white = 1, kick = 0, n = Number(query.get('from') ?? 0), tether = null, wave = 0, seg = 0;
    const surfer = new Surfer(it.store), { look } = surfer, drift = [0, 0], waves = new Float32Array(16), wounds = new Float32Array(48);
    const say = (text, long = 3) => { it.say(text); said = long; };
    const tally = () => { hud.innerHTML = beast.crowned ? '' : beast.barbs.map((b) => `<span style="color:${b.state === 'in' ? '#ff3a22' : '#ffe2a8'}">${b.state === 'in' ? '▲' : '●'}</span>`).join(''); };

    function meet(k) {
      n = k; beast = new Beast(n); view.show(beast); beast.bend();
      waves.fill(1e6); wounds.fill(0);
      beast.barbs.forEach((b, i) => wounds.set([...b.at, 1], i * 4));
      tally();
      run = { clock: 0, over: 0, splash: 0, burst: [0, 0], freed: 0, flown: 0, stuck: 0 };
      tether = null;
      head();
    }
    /** At the start of a ramp, over its face, as fast as one is meant to be there. */
    function onto(r) {
      const [f] = basis(r.yaw), c = Math.cos(r.slope), v = Math.max(r.v, 1200);
      surfer.put(add(beast.way.on(r, 0.02, 0.36), [0, 50, 0]), [f[0] * v * c, -v * Math.sin(r.slope), f[2] * v * c], r.yaw);
      seg = r.first; run.flown = run.stuck = 0; white = Math.max(white, 0.7);
    }
    const back = () => onto(beast.way.rampAt(seg));
    const head = () => { onto(beast.way.ramps[0]); look.pitch = -0.16; white = 1; };
    meet(n);

    const spray = (at, v, many, life, colour, fall, spread) => { for (let k = 0; k < many; k++) view.sparkle(time, [at[0] + (Math.random() - 0.5) * spread, at[1] + Math.random() * spread * 0.4, at[2] + (Math.random() - 0.5) * spread], [v[0] + (Math.random() - 0.5) * spread * 6, v[1] + Math.random() * spread * 5, v[2] + (Math.random() - 0.5) * spread * 6], life * (0.5 + Math.random() * 0.8), colour, fall); };

    function pull(b, i) {
      const { vel } = surfer.body;
      b.state = 'out'; b.t = 0; b.v = [(vel[0] / METRE) * 0.5, 38, (vel[2] / METRE) * 0.7];
      run.freed++;
      wounds[i * 4 + 3] = 0.5;
      waves.set([...b.at, 0], (wave++ % 4) * 4);
      kick = 1; tether = { b, t: 0 };
      spray(beast.place(b.at), [0, 14, 0], 140, 1.8, view.mood.glow, 1, 6);
      song?.freed(run.freed);
      tally();
      const left = beast.barbs.length - run.freed;
      if (left) { say(left === 1 ? 'one more' : run.freed === 1 ? 'it felt that' : '', 2.5); return; }
      const key = `best${n}`, best = it.store[key], took = Math.round(run.clock);
      it.store[key] = Math.min(best ?? 1e9, took);
      run.over = 0.001;
      say(`free, in ${took} s${best ? `\nbest ${Math.min(best, took)} s` : ''}\nhold on`, 5);
      song?.breach();
    }

    /**
     * What the whole of it does once it is free, with one still on it. It dives,
     * and in the white of the cloud its back closes to one long ridge; that is
     * ridden down while it rises, rolls right over, and comes home.
     */
    function breach(dt) {
      const t = (run.over += dt), w = beast.whole, past = (at) => t - dt < at && t >= at;
      w.pitch = -0.12 * smooth(0.6, 3, t) + 0.80 * smooth(4.4, 7.5, t) - 1.15 * smooth(11, 17, t) + 0.47 * smooth(18, 22, t);
      w.up = -240 * beast.size * smooth(0.6, 3.8, t) + (1425 + 65 * beast.size) * smooth(4.4, 13, t) - (1325 - 175 * beast.size) * smooth(14, 21, t);
      w.roll = Math.PI * 2 * smooth(9, 17.5, t);
      if (t > 2.6 && t < 3.6) white = Math.max(white, smooth(2.6, 3.5, t));
      if (past(3.6)) { beast.crown(); view.show(beast); tally(); onto(beast.way.ramps[0]); look.pitch = -0.08; white = 1.25; }
      for (const at of [4.6, 20]) if (past(at)) {
        run.splash = 0.01; run.burst = [0, at > 10 ? 300 : 900]; song?.splash();
        for (let k = 0; k < 900; k++) { const a = Math.random() * 6.283, r = 120 + Math.random() * 300; view.sparkle(time, [Math.cos(a) * r, CLOUD, run.burst[1] + Math.sin(a) * r * 2], [Math.cos(a) * 70 * Math.random(), 60 + 190 * Math.random() ** 2, Math.sin(a) * 70 * Math.random()], 3 + 3 * Math.random(), view.mood.cloud.map((c) => c * 0.3), 2.4); }
      }
      if (t > 22) white = Math.max(white, smooth(22, 23.5, t));
      if (t > 23.5) { meet(n + 1); say('a greater one', 3); return false; }
      return true;
    }

    /** After every tick: where one is on it, and what that means. False if one is no longer there. */
    function judge(did) {
      const { body } = surfer, { tick } = PRESETS.surf, { way } = beast, on = Boolean(body.surf || body.ground);
      if (!run.over) run.clock += tick;
      if (on) {
        if (run.flown > 0.4) { kick = Math.max(kick, Math.min(0.4, run.flown * 0.3)); song?.hit(170, Math.min(1.2, 0.4 + run.flown * 0.5), 0.07); spray(beast.place(beast.rest(body.pos)), [0, 3, -20], 26, 0.8, view.mood.cloud.map((c) => c * 0.4), 1, 1.6); }
        run.flown = 0;
      } else run.flown += tick;
      if (did?.land > 300) song?.hit(120, 0.8, 0.08);
      seg = way.near(body.pos, seg);
      const speed = length(body.vel), mid = [body.pos[0], body.pos[1] + 36, body.pos[2]];
      for (const [i, b] of beast.barbs.entries()) {
        if (b.state !== 'in') continue;
        const d = Math.hypot(b.p[0] - mid[0], b.p[2] - mid[2]) + Math.max(0, Math.abs(b.p[1] - mid[1]) - 400), was = b.near;
        b.near = d;
        if (d < REACH && speed >= FAST) pull(b, i);
        else if (d < REACH && was >= REACH) say('faster', 1);
      }
      // Off the tail: it throws one up, and one comes down on its brow again.
      const last = way.ramps.at(-1);
      if (seg > last.last && way.line.length - seg < 5) { head(); if (!run.over) say('round again', 1.5); return false; }
      const here = way.line[seg].p, r = way.rampAt(seg), q = beast.rest(body.pos);
      run.stuck = body.speed < 60 ? run.stuck + tick : 0;
      if (here[1] - body.pos[1] > r.h + 420 || q[1] < beast.back(q[0], q[2]) - 1 || Math.hypot(here[0] - body.pos[0], here[2] - body.pos[2]) > 3600 || run.stuck > 0.8 || way.within(body.pos, seg)) { song?.hit(260, 0.7, 0.12); back(); return false; }
      return true;
    }

    return {
      // R is back to the last ramp; T is the whole way again.
      start() { if (run.begun) back(); else { run.begun = true; head(); say(it.store.known ? '' : 'hold A or D into the ramp, and look along it', 6); it.store.known = true; } },
      step(dt, hands) {
        const turned = surfer.turn(hands);
        if (turned) say(`mouse ${turned}`, 1);
        if (hands.hit.has('KeyT')) { meet(n); run.begun = true; return; }
        time += dt;
        beast.ease += clamp(run.freed / beast.barbs.length - beast.ease, -dt * 0.25, dt * 0.25);
        beast.swim(dt);
        if (run.over && !breach(dt)) { run.begun = true; return; }
        surfer.run(dt, beast.way.ground, hands, PRESETS.surf, judge);
      },
      draw(dt) {
        if (!it.playing) { time += dt; beast.swim(dt); }
        view.fit(dt);
        if (it.sound()) song ??= new Song(it.sound(), 0);
        if (said > 0 && (said -= dt) <= 0) it.say('');
        white = run.over > 22 ? white : Math.max(0, white - dt * 2.6);
        kick *= Math.exp(-dt * 4);
        for (let i = 0; i < 4; i++) waves[i * 4 + 3] += dt;
        drift[1] -= dt * (30 + 30 * beast.ease); drift[0] += dt * 4;
        if (run.splash) run.splash += dt;
        beast.bend();

        const { body } = surfer, speed = length(body.vel);
        let at;
        if (it.playing) {
          // The eye at rest, and then bent with all the rest of it.
          const s = surfer.seen(dt), axes = [], eye = beast.place(beast.rest([s.pos[0], s.pos[1] + s.eye, s.pos[2]]), axes), [X, Y, Z] = axes;
          const out = (v) => [0, 1, 2].map((k) => X[k] * v[0] + Y[k] * v[1] + Z[k] * v[2]), z = unit(out(aim(look.yaw, look.pitch))), x0 = out(basis(look.yaw)[1]), y = unit(cross(x0, z));
          at = { eye, x: cross(z, y), y, z };
        } else {
          // Behind the title: beside it, slowly along it.
          const a = 0.55 + 0.25 * Math.sin(time * 0.05), e = [Math.sin(a) * 1050, 330 + 60 * Math.sin(time * 0.07), 1500 * Math.cos(a) + 350], z = unit([-e[0] - 260, -e[1] + 20, 150 - e[2]]), x = unit(cross(z, [0, 1, 0]));
          at = { eye: e, x, y: cross(x, z), z };
        }

        const gold = view.mood.glow;
        for (const b of beast.barbs) {
          const tall = 21 * beast.size ** 0.5;
          if (b.state === 'in') {
            const axes = [], o = beast.place(b.at, axes), up = unit([0, 1, 2].map((k) => axes[1][k] + axes[0][k] * b.side * 0.22)), x = unit(cross(up, axes[2])), beat = 0.6 + 0.4 * Math.sin(time * 5 + b.at[2]), far = length(sub(o, at.eye));
            barb(view, o, [x, up, cross(x, up)], tall, 1.6 * beat, view.mood.pain);
            view.band([0, 1, 2, 3].map((k) => along(o, up, tall * 0.8 + k * 110)), view.mood.pain, (k) => [0.4 + far * 0.0020, (1 - k / 3) * (0.5 + 0.4 * beat) * smooth(40, 160, far)], at.eye);
          } else if (b.t < 4) {
            b.t += dt;
            b.fly ??= [b.at[0], b.at[1] + 4, b.at[2]];
            for (let k = 0; k < 3; k++) b.fly[k] += b.v[k] * dt;
            b.v[1] -= 16 * dt;
            const axes = [], o = beast.place(b.fly, axes), a = b.t * 2.6, up = unit([0, 1, 2].map((k) => axes[0][k] * Math.sin(a) + axes[1][k] * Math.cos(a) + axes[2][k] * 0.3)), x = unit(cross(up, axes[2]));
            barb(view, o, [x, up, cross(x, up)], tall * smooth(4, 2.6, b.t), 2.5 * (1 - b.t / 4), gold);
          }
        }
        // For a moment a thread of light from the hand to what comes out.
        if (tether && (tether.t += dt) < 0.4) { const to = beast.place(tether.b.fly ?? tether.b.at), from = add(at.eye, [0, 1, 2].map((k) => at.x[k] * 0.35 - at.y[k] * 0.45 + at.z[k] * 1.2)); view.band(Array.from({ length: 9 }, (_, i) => [0, 1, 2].map((k) => mix(from[k], to[k], i / 8))), gold, (i) => [0.02 + 0.02 * i, 2.4 * (1 - tether.t / 0.4)], at.eye); }
        // Birds keep it company: nothing else tells so well how large it is.
        for (let i = 0; i < 90; i++) {
          const group = i % 6, a = time * (0.10 + group * 0.012) + group * 1.05 + ((i * 0.618) % 1) * 0.35, u = 0.2 + group * 0.13, r = 150 + (i * 37 % 90) + group * 25, z = u * beast.long + Math.sin(a) * r * 1.4;
          const q = beast.place([Math.cos(a) * r, beast.high(u) + 90 + (i * 53 % 60) + 12 * Math.sin(time * 0.7 + i), z]);
          bird(view, q, unit([-Math.sin(a), 0, Math.cos(a) * 1.4]), time * (6 + i % 3) + i, 2.2, view.mood.stone);
        }
        if (song && it.playing) { song.move(speed / METRE, Boolean(body.surf), 0.2 * smooth(1200, 2800, speed)); song.sing(dt, beast.ease, run.freed); }
        meter.textContent = Math.round(body.speed);
        view.draw(beast, at, { time, drift, fov: FOV + 0.06 * kick, waves, wounds, splash: run.splash, burst: [...run.burst, 0], white: white * white, rush: kick * 0.5, haze: run.over ? 0.7 : 1 });
      },
    };
  },
});
