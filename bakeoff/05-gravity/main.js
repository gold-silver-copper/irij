// Gravity. Down is wherever the ridge one is on says it is. A spark is carried
// along them from sun to sun; every world one surfs past wakes and feeds it.
import { play } from '../shared/play.js';
import { along, cross, dot, length, sub, unit } from '../shared/vec.js';
import { Land, Rider, asked, gauge, hand } from './rider.js';
import { Route, STEEP, STEP, random } from './route.js';
import { renderer } from './render.js';
import { sound } from './sound.js';

const FULL = 45, FROM = Math.max(0, +new URLSearchParams(location.search).get('from') || 0), FOV = 74 * Math.PI / 180;
const LANDS = [['dunes'], ['bowls', 'dunes'], ['dunes', 'domes'], ['domes', 'bowls'], ['bowls', 'domes', 'dunes']];

play({
  name: 'Gravity',
  idea: 'Counter-Strike surf where down keeps turning. Carry the spark from sun to sun; every world you pass feeds it.',
  keys: [['A D', 'hold into the ramp'], ['mouse', 'look along it'], ['- =', 'mouse speed'], ['T', 'from the start']],
  async setup(it) {
    const R = await renderer(it.canvas), noise = sound(), show = gauge('#fff6dc', '0 1px 8px #000'), r = random(9), bits = new Float32Array(700 * 8), sparks = [], dust = Array.from({ length: 170 }, () => [r(), r(), r()]);
    let land, route, rider, mouse, mark, flame, time = 0, dead, suns, worlds, level, fell, until = 0, flash = 0, drift = 0, side = 1, lean = 0, again = 0, begun = false, idle = 0, chain = 0;
    const say = (text, long) => { it.say(text); until = time + long; };

    /** All there is, from the first ridge. */
    function fresh() {
      if (route) for (const o of [...route.ramps, ...route.worlds]) R.drop(o);
      land = new Land(); route = new Route(4, land);
      const home = { kind: 'sun', c: [0, 60, 380], R: 105, level: FROM, tone: 0, lit: 9, woke: 0, id: FROM * 2 };
      while (route.count < FROM * 2 + 2) route.circle();
      while (route.ramps[0].world.id < FROM * 2) land.drop(route.ramps.shift().id);
      route.worlds = route.worlds.filter((o) => o.id >= FROM * 2);
      if (!FROM) route.worlds.unshift(home);
      suns = FROM ? [] : [home]; bring();
      rider = new Rider(land, (p) => route.up(p)); mouse = hand(it, rider);
      worlds = level = 0; mark = route.ramps[0]; side = 1; reborn(mark);
    }
    /** What the way has made since, dressed for the picture. */
    function bring() {
      for (const o of route.gone.splice(0)) if (o.dressed) R.drop(o);
      for (const o of route.worlds) if (!o.dressed) {
        o.dressed = true; o.lit ??= 0; o.woke ??= -1; o.touch = [0, 1, 0];
        const q = random(o.seed * 31 + 5), list = LANDS[o.level % 5], z = unit([q() - 0.5, q() - 0.5, q() - 0.5]), x = unit(cross(z, [0.3, 1, 0.2])), y = cross(z, x);
        o.turn = [...z, ...x, ...y]; o.land = list[Math.floor(q() * list.length)]; o.rough = o.kind === 'sun' || o.R < 14 ? 0 : { dunes: 0.042, domes: 0.036, bowls: 0.032 }[o.land] * (o.giant ? 0.30 : 1);
        R.bring(o);
      }
      for (const o of route.ramps) if (!o.dressed) { o.dressed = true; o.wave = 0; R.bring(o); }
    }
    /** The ridge longest passed goes, and in time the worlds it went by. */
    function shed() {
      const old = route.ramps.shift(), keep = route.ramps[0].world.id - 1; land.drop(old.id); R.drop(old);
      route.worlds = route.worlds.filter((o) => { if (o.id >= keep) return true; R.drop(o); return false; });
    }

    /** At the head of a ridge, on the side one was on, as fast as one should be. */
    function reborn(ramp) {
      // On the face that the key one holds leans into.
      if (lean) side = -lean;
      const s = ramp.line[3], right = cross(s.f, s.u), off = side * s.w * 0.4;
      route.here = ramp.from + 3;
      rider.set(along(along(s.p, right, off), s.u, -STEEP * Math.abs(off) + 0.6), s.f.map((v) => v * Math.max(17, s.v * 0.92)), [right, s.u, s.f.map((v) => -v)], -0.1);
      idle = 0; flash = 1;
    }
    function start() {
      if (dead || !begun) {
        // Burnt out: a new spark from the last sun one lit.
        if (dead && mark.level > 0) { const first = route.ramps.find((o) => o.world === mark.world) ?? mark; if (first.id >= route.ramps[0].id) mark = first; }
        flame = FULL; dead = 0; fell = 0; chain = 0; begun = true; it.say(); until = 0;
      }
      reborn(mark);
    }

    const burst = (n, speed, colour, big = 1) => { const { eye, f, u } = rider.eye(); for (let i = 0; i < n; i++) { if (sparks.length > 480) sparks.shift(); const v = unit([r() - 0.5, r() - 0.5, r() - 0.5]); sparks.push({ p: along(along(eye, f, 5), u, -2.4), v: rider.vel.map((x, k) => x * 0.9 + v[k] * speed * (0.3 + r())), life: 0.5 + r() * 0.5, size: (0.08 + r() * 0.22) * big, colour }); } };

    function touch(ramp) {
      if (ramp.touched !== undefined) return;
      ramp.touched = (route.here - ramp.from) * STEP; ramp.wave = 0.01;
      mark = ramp; chain++; again = 0;
      const w = ramp.world, wake = (o, wait = 0) => { if (o.woke >= 0) return; o.woke = time + wait; o.lit = 0.001; o.touch = unit(sub(rider.pos, o.c)); for (const m of route.worlds) if (!m.ring && (m.of === o || m.of?.of === o)) m.woke = time + wait + 0.4 + r(); };
      flame = Math.min(FULL, flame + 8);
      for (const [i, o] of ramp.friends.entries()) { wake(o, 0.25 + i * 0.35); worlds++; }
      if (w.woke < 0 && (w.kind !== 'sun' || ramp.nth === 2)) {
        wake(w);
        if (w.kind === 'sun') {
          suns.push(w); level++; flame = FULL; noise.sun(it.sound(), level); burst(90, 26, [1, 0.8, 0.3], 1.5);
          if (level > (it.store.suns ?? 0)) it.store.suns = level;
          say(level === 1 ? 'the first sun' : `${level} suns`, 2.4);
        } else worlds++;
      }
      noise.world(it.sound(), chain % 13, true);
      while (route.ramps.at(-1).id < ramp.id + 6) route.circle();
      while (route.ramps[0].id < ramp.id - 2) shed();
      bring();
    }

    const told = (e) => {
      time += 0.01;
      for (const o of route.worlds) if (o.woke >= 0 && time > o.woke && o.lit < 9) o.lit += 0.01 * (o.kind === 'sun' ? 1.3 : 2);
      for (const o of route.ramps) if (o.wave > 0 && o.wave < 900) o.wave += 1.7;
      const at = route.follow(rider.pos), s = route.all[at], ramp = route.rampAt(at), rel = sub(rider.pos, s.p), lat = dot(rel, cross(s.f, s.u)), high = dot(rel, s.u);
      if (rider.surf || rider.body.ground) {
        idle = 0;
        if (e.flown > 0.2) { noise.land(it.sound(), Math.min(1, e.flown / 3)); burst(18, 9, [1, 0.95, 0.75]); }
        if (ramp && at >= ramp.from - 2) { side = Math.sign(lat) || 1; touch(ramp); }
        if (rider.surf && r() < 0.35) burst(1, 5, [1, 0.8, 0.4], 0.5);
      } else idle += 0.01;
      if (!dead) {
        // One who is still learning the first ridges has time; later it goes faster.
        flame -= 0.01 * (mark.id < 3 ? 0.6 : 1 + 0.14 * Math.min(8, level + FROM));
        if (flame <= 0) { flame = 0; dead = 0.01; noise.out(it.sound()); say(`the spark went out\n${level ? `${level} ${level === 1 ? 'sun' : 'suns'}, ` : ''}${worlds} ${worlds === 1 ? 'world' : 'worlds'}\nSpace: a new one`, 1e9); }
        // Through the open nose of a ridge and under its faces is a miss too.
        else if ((ramp && at >= ramp.from && !rider.surf && Math.abs(lat) < s.w && high < -STEEP * Math.abs(lat) - 2.5) || high < -(STEEP * Math.max(s.w, 9) + (s.w > 9 ? 5 : 12)) || Math.abs(lat) > 42 || high > 70 || idle > 5) { fell++; chain = 0; flame -= mark.id < 3 ? 0.4 : 2; noise.hop(it.sound()); reborn(mark); if (++again % 3 === 2) say(lean ? 'turn the mouse along the ridge' : 'hold A or D, into the ramp', 2.5); }
      }
      if (time > until) it.say();
    };

    fresh(); R.build(400, route);

    const step = (dt, hands) => {
      lean = hands.axis('KeyD', 'KeyA');
      if (mouse(hands)) say(`mouse ${it.store.sensitivity.toFixed(1)}`, 1);
      if (hands.hit.has('KeyT')) { dead = 0; begun = false; fresh(); R.build(60, route); start(); }
      if (dead) { dead += dt; if (dead > 0.4 && (hands.hit.has('Space') || dead > 5)) start(); }
    };

    const draw = (dt, hands) => {
      R.build(3, route);
      const clock = performance.now() / 1000; let cam;
      if (it.playing && !dead) rider.play(dt, asked(hands), told);
      else if (dead) time += dt * 0.3;
      if (begun) cam = rider.eye();
      else {
        // Behind the title the eye drifts along over the ridges.
        drift += Math.max(0, dt) * 11; time += dt;
        const i = (route.ramps[0].from + drift / STEP) % (route.all.length - 60), k = Math.floor(i), a = route.all[k], b = route.all[k + 1], o = route.all[k + 24], mix = (p, q) => p.map((v, n) => v + (q[n] - v) * (i - k)), u = unit(mix(a.u, b.u)), eye = along(along(mix(a.p, b.p), u, 15), cross(a.f, u), 9), f = unit(sub(along(o.p, o.u, 3), eye)), s = unit(cross(f, u));
        cam = { eye, f, u: cross(s, f), s };
      }
      cam.wide = FOV * (1 + 0.07 * Math.min(1, length(rider.vel) / 85));
      const up = begun ? rider.room[1] : cam.u, light = along(along(cam.eye, up, 500), begun ? rider.room[0] : cam.s, 330), ramp = route.rampAt(route.here), next = route.ramps.find((o) => o.id > (rider.surf ? ramp?.id : ramp?.id - (ramp && route.here < ramp.from ? 1 : 0)));
      const goal = route.worlds.find((o) => o.giant && o.kind === 'sun' && o.woke < 0);
      R.begin(cam, dt, (ramp?.level ?? 0), clock);
      for (const s of suns.slice(-3)) if (!s.gone) R.card(cam, 0, s.c, s.R * 2.6, Math.min(1, s.lit / 2.4) * Math.max(0, Math.min(1, length(sub(s.c, cam.eye)) / s.R - 1.5)), [1, 1, 1], clock);
      // The worlds are lit from behind one's shoulder: also the one that hangs overhead.
      const lamp = along(along(along(cam.eye, cam.f, -700), cam.u, 420), cam.s, 620);
      R.worlds(route.worlds, cam, lamp, clock);
      R.ridges(route.ramps, cam, light, clock, next);
      if (goal) R.card(cam, 1, goal.c, goal.R * 1.25, Math.max(0, Math.min(1, length(sub(goal.c, cam.eye)) / goal.R - 1.6)), [1, 0.8, 0.4], clock);
      let n = 0;
      const put = (p, size, c, a) => { const o = n++ * 8; bits[o] = p[0]; bits[o + 1] = p[1]; bits[o + 2] = p[2]; bits[o + 3] = size; bits[o + 4] = c[0] * a; bits[o + 5] = c[1] * a; bits[o + 6] = c[2] * a; bits[o + 7] = a; };
      // Motes that hang still, so that in a flight one sees how fast one is.
      const BOX = 130; for (const d of dust) { const p = d.map((v, k) => { const x = v * BOX, w = cam.eye[k] - BOX / 2; return w + ((((x - w) % BOX) + BOX) % BOX); }), q = length(sub(p, cam.eye)); put(p, 0.16, [0.85, 0.8, 1], Math.max(0, Math.min(1, (q - 4) / 8)) * Math.max(0, 1 - q / 62)); }
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; if ((s.life -= dt) <= 0) { sparks[i] = sparks.at(-1); sparks.pop(); continue; } s.p = along(s.p, s.v, dt); put(s.p, s.size * Math.min(1, s.life * 3), s.colour, 1); }
      R.dots(bits, n);
      flash *= Math.exp(-dt * 9); it.canvas.style.opacity = String(1 - 0.75 * Math.min(1, flash) * (begun ? 1 : 0) - (dead ? Math.min(0.6, dead) : 0));
      if (begun) { const full = Math.ceil(flame / FULL * 12); show(`${'▰'.repeat(full)}${'▱'.repeat(12 - full)}   ${Math.round(rider.speed)}`); }
      if (it.playing) noise.hear(it.sound(), { speed: dead ? 0 : length(rider.vel), held: !!rider.surf, ground: !!rider.surf, flame });
    };
    return { start, step, draw };
  },
});
