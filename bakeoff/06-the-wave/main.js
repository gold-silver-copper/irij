// The Wave. Counter-Strike surf on a tiki sea: from crest to crest between the
// heads, and at the end of every set along the great wave while it goes over
// one, and out through the mouth of the greatest of them.
import { play } from '../shared/play.js';
import { along, cross, dot, length, sub, unit } from '../shared/vec.js';
import { Land, Rider, asked, gauge, hand } from './rider.js';
import { FACE, ROOF, Route, STEEP, STEP, seaAt } from './route.js';
import { painter, HOURS, between } from './paint.js';
import { sound } from './sound.js';
import { SurfRock } from './surfrock.js';
import { dress } from './title.js';

const FROM = Math.max(0, +new URLSearchParams(location.search).get('from') || 0), FOV = 74 * Math.PI / 180;

play({
  name: 'The Wave',
  idea: 'Counter-Strike surf where the ramps are water. Ride from crest to crest, let the great wave close over you, and leave through the mouth of the big tiki.',
  keys: [['A D', 'hold into the face'], ['mouse', 'look along it'], ['- =', 'mouse speed'], ['T', 'from the start']],
  async setup(it) {
    dress();
    const paint = await painter(it.canvas), noise = sound(), show = gauge('#fff1d2', '2px 2px 0 #2a120c, -1px -1px 0 #2a120c, 1px -1px 0 #2a120c, -1px 1px 0 #2a120c'), drops = [], bits = new Float32Array(900 * 7);
    let land, route, rider, mouse, mark, side = 1, lean = 0, time = 0, begun = false, until = 0, drift = 0, chain = 0, tube = 0, view = 0, shift = 1, wet = 0, idle = 0, shake = 0, close = 0, again = 0, band = null, mask = 0, rush = 0;
    const say = (text, long) => { it.say(text); until = time + long; };
    /** Torn water; now and then a flower instead. */
    const drop = (p, v, size, life) => { if (Math.random() < 0.10) { size = -Math.max(0.09, size); life *= 1.8; } if (drops.length > 880) drops.shift(); drops.push({ p, v, size, life, whole: life }); };

    function fresh() {
      if (route) for (const o of route.ramps) paint.drop(o);
      land = new Land(); route = new Route(1, land);
      for (let n = 0; n < FROM;) { route.more(); if (route.ramps.shift().barrel) n++; }
      for (const o of route.ramps) paint.bring(route, o);
      rider = new Rider(land, (p) => route.up(p)); mouse = hand(it, rider);
      mark = route.ramps[0]; view = FROM; shift = 1; chain = tube = 0; reborn(mark);
    }
    /** At the head of a swell, on the side one was on, as fast as one should be. */
    function reborn(ramp) {
      // On the face that the key one holds leans into.
      if (lean) side = -lean;
      const s = ramp.line[3], right = cross(s.f, s.u), off = side * s.w * 0.4;
      route.here = ramp.from + 3;
      rider.set(along(along(s.p, right, off), s.u, 0.6 - STEEP * Math.abs(off)), s.f.map((v) => v * Math.max(17, s.v)), [right, s.u, s.f.map((v) => -v)], -0.1);
      idle = 0; tube = 0;
    }
    function start() { begun = true; chain = 0; wet = 0; reborn(mark); }

    function touch(ramp) {
      if (ramp === mark && chain) return;
      if (ramp.id > mark.id || !chain) { chain++; if (chain > (it.store.chain ?? 0)) it.store.chain = chain; }
      if (ramp !== mark) again = 0;
      mark = ramp;
      if (ramp.set - 1 > view) { view = ramp.set - 1; shift = 0; if (view > (it.store.view ?? 0)) it.store.view = view; say(HOURS[view % HOURS.length].name, 2.8); }
      while (route.ramps.at(-1).id < ramp.id + 5) { route.more(); paint.bring(route, route.ramps.at(-1)); }
      while (route.ramps[0].id < ramp.id - 1) paint.drop(route.drop());
    }

    const told = (e) => {
      time += 0.01;
      const at = route.follow(rider.pos), s = route.all[at], ramp = route.rampAt(at), rel = sub(rider.pos, s.p), right = cross(s.f, s.u), lat = dot(rel, right), high = rel[1], speed = length(rider.vel);
      if (rider.surf) {
        idle = 0; side = Math.sign(lat) || 1;
        if (e.flown > 0.6) band?.land();
        if (e.flown > 0.2) { noise.hit(it.sound(), Math.min(1, e.flown / 1.6)); shake = Math.min(1, e.flown * 0.7); for (let i = 0; i < 46; i++) drop(along(along(rider.pos, s.f, 3 + Math.random() * 5), right, side * Math.random()), [rider.vel[0] * 0.8 + (Math.random() - 0.5) * 12, 2 + Math.random() * 8, rider.vel[2] * 0.8 + (Math.random() - 0.5) * 12], 0.05 + Math.random() * 0.2, 0.9); }
        if (ramp && at >= ramp.from - 2) touch(ramp);
        // Torn water off the edge one leans on.
        for (let i = 0; i < 2; i++) drop(along(along(rider.pos, s.f, 1.5 + Math.random() * 3), right, side * (0.4 + Math.random() * 0.8)), [rider.vel[0] * 0.92 + right[0] * side * (3 + Math.random() * 6), 1 + Math.random() * 5, rider.vel[2] * 0.92 + right[2] * side * (3 + Math.random() * 6)], 0.03 + Math.random() ** 3 * 0.14, 0.7);
      } else idle += 0.01;
      close += ((s.open ?? 0) * (high < 16 ? 1 : 0) - close) * 0.03;
      const inside = (s.open ?? 0) > 0.55 && high < 14 && Math.abs(lat) < 20;
      if (inside) {
        tube += 0.01;
        // Drops off the lip ahead.
        const q = route.all[Math.min(ramp.to, at + 3 + Math.floor(Math.random() * 9))];
        if (q.rows && Math.random() < 0.5) drop(route.spot(q, FACE + ROOF - 1, side), [0, -2, 0], 0.05 + Math.random() * 0.2, 1.6);
      } else if (tube) { if (tube > 0.8) { if (tube > (it.store.tube ?? 0)) it.store.tube = tube; say(`${tube.toFixed(1)} seconds inside`, 2.2); }
        // Shot out at its end, not fallen out of its side.
        if (tube > 0.8 && (!ramp?.barrel || at >= ramp.to - 16)) { band?.out(); noise.burst(it.sound()); shake = 1;
        // Spat out with all the spray that was in there.
        for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, w = 3 + Math.random() * 9; drop(along(along(along(rider.pos, s.f, 6 + Math.random() * 16), right, Math.cos(a) * w), s.u, 2 + Math.sin(a) * w), [rider.vel[0] * 1.15 + right[0] * Math.cos(a) * 9, rider.vel[1] * 0.5 + Math.sin(a) * 9 + 4, rider.vel[2] * 1.15 + right[2] * Math.cos(a) * 9], 0.05 + Math.random() * 0.25, 1); } } tube = 0; }
      // Through the open nose of a swell and under its faces is a miss too. The great wave's hollow is not.
      const under = ramp && at >= ramp.from && !rider.surf && (s.open ?? 0) === 0 && (!ramp.barrel || at < ramp.from + 16) && Math.abs(lat) < s.w && high < -STEEP * Math.abs(lat) - 2.5;
      if (under || rider.pos[1] < seaAt(rider.pos[2]) + 0.5 || high < -(STEEP * Math.max(s.w, 9) + (s.w > 9 ? 4 : 11)) || Math.abs(lat) > 48 || idle > 5) {
        // The sea takes one, and gives one back at the last crest.
        const there = along(along(rider.pos, s.f, 7), [0, 1, 0], 1.5); wet = 0.001; chain = 0; if (++again % 3 === 2) say(lean ? 'turn the mouse along the crest' : 'hold A or D, into the face', 2.5); noise.hit(it.sound(), 1); band?.miss(); mask = (mask + 1) % 3;
        for (let i = 0; i < 150; i++) drop(along(there, right, (Math.random() - 0.5) * 6), [(Math.random() - 0.5) * 18, 3 + Math.random() * 13, (Math.random() - 0.5) * 18], 0.05 + Math.random() * 0.3, 1);
      }
      if (time > until) it.say();
    };

    fresh();

    const step = (dt, hands) => {
      lean = hands.axis('KeyD', 'KeyA');
      if (mouse(hands)) say(`mouse ${it.store.sensitivity.toFixed(1)}`, 1);
      if (hands.hit.has('KeyT')) { fresh(); start(); }
      if (wet && (wet += dt) > 0.3) { wet = 0; reborn(mark); }
    };

    const draw = (dt, hands) => {
      if (it.playing && !wet) rider.play(dt, asked(hands), told); else time += Math.max(0, dt);
      let cam;
      if (begun) cam = rider.eye();
      else {
        // Behind the title the eye goes along over the crests, and through the great wave.
        drift += Math.max(0, dt) * 13;
        const i = (route.ramps.find((o) => o.barrel).from + 14 + drift / STEP) % (route.all.length - 60), k = Math.floor(i), a = route.all[k], b = route.all[k + 1], o = route.all[k + 14], p = along(a.p, sub(b.p, a.p), i - k), r = cross(a.f, a.u), eye = along(along(p, a.u, 5), r, -13), f = unit(sub(along(o.p, o.u, 1), eye)), s = unit(cross(f, a.u));
        cam = { eye, f, u: cross(s, f), s };
      }
      shake *= Math.exp(-dt * 7); cam.eye = along(cam.eye, cam.u, -0.35 * shake);
      cam.wide = FOV * (1 + 0.07 * Math.min(1, length(rider.vel) / 85));
      shift = Math.min(1, shift + dt / 4);
      const n = HOURS.length, look = between(HOURS[(view + n - 1) % n], HOURS[view % n], view === 0 ? 1 : shift * shift * (3 - 2 * shift)), ramp = route.rampAt(route.here), next = route.ramps.find((o) => o.id > (ramp?.id ?? -1) - (ramp && route.here < ramp.from ? 1 : 0));
      // The band, and with it the light: soft on the beat, a plain clock when there is no sound.
      const audio = it.sound(), great = route.ramps.find((o) => o.barrel && o.to >= route.here), far = great ? Math.max(0, great.from + 28 - route.here) * STEP : 900;
      rush = tube > 0 || far === 0 ? 1 : Math.max(0, 1 - far / 700);
      if (audio) { band ??= new SurfRock(audio.ctx, audio.out); band.play({ speed: rider.speed, inside: tube, air: !rider.surf, mood: view % 4, rush }); }
      const phase = audio?.ctx.state === 'running' ? band.beat.phase : (performance.now() / 1000 * 2.6) % 1, beat = Math.min(1, phase * 9) * (1 - phase) ** 1.6;
      paint.begin({ cam, look, time, beat, close, ramps: route.ramps, next: begun ? next : null }, dt);
      let c = 0;
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; if ((d.life -= dt) <= 0) { drops[i] = drops.at(-1); drops.pop(); continue; } if (d.size < 0) { d.v[1] -= 5 * dt; for (const k of [0, 2]) d.v[k] *= 1 - 0.8 * dt; } else d.v[1] -= 14 * dt; d.p = along(d.p, d.v, dt); const o = c++ * 7; bits[o] = d.p[0]; bits[o + 1] = d.p[1]; bits[o + 2] = d.p[2]; bits[o + 3] = d.size * Math.min(1, d.life / d.whole * 2.5); bits[o + 4] = d.v[0] - rider.vel[0]; bits[o + 5] = d.v[1]; bits[o + 6] = d.v[2] - rider.vel[2]; }
      paint.dots(bits, c); paint.end(wet ? Math.sin(Math.min(1, wet / 0.3) * Math.PI) : 0, mask);
      if (begun) show(`${tube > 0.3 ? `${tube.toFixed(1)} inside   ` : ''}${Math.round(rider.speed)}${chain > 1 ? `   ${chain} in a row` : ''}`);
      if (it.playing) noise.hear(audio, { speed: length(rider.vel) * 0.55, near: 0.35 + 0.6 * close, rail: rider.surf ? 0.6 : 0, close, air: !rider.surf });
    };
    return { start, step, draw };
  },
});
