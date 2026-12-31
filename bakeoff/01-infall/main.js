// Infall. One surfs at one's own size and always will; it is the world that
// grows. The last ramp of a place throws one at a speck of the coast, and while
// one falls the coast swells about that speck until it is the next place.

import { play } from '../shared/play.js';
import { METRE } from '../shared/body.js';
import { program, settled } from '../shared/gl.js';
import { apart, bitsFor, fixed, probe, units } from './deep.js';
import { orbit } from './orbit.js';
import { Levels } from './levels.js';
import { CAP, GLAZES, LASTS, Look, RISE } from './look.js';
import { clamp, mix, Ramp, smooth, thrown, turned, World } from './ramps.js';
import { camera, COUNT, Run } from './run.js';
import { Sound } from './sound.js';

const { sin, cos, exp, min, max, abs, hypot, log2, atan2, tan, atan, floor, sqrt, PI } = Math;
/** Metres to a unit of the ground's. */
const UNIT = 40;
/** How far off the coast the way keeps, in units. */
const NEAR = 0.6;
const DECADE = log2(10), CYCLE = LASTS * GLAZES, FOV = (74 * PI) / 180;
/** After leaving the last ramp: when the speck is chosen, when one lands, and how long before that all has grown (s). */
const CHOOSE = 0.75, LANDS = 3.7, READY = 0.9;
/** How many times larger the world gets, for a slow leap and a fast one, at these speeds (m/s). */
const GROWS = [10, 50], LEAPS = [52, 80];
/** Light lost in a second and for a fall, how much more of both after each dive, and won by a clean landing and by a dive. */
const DRAIN = 0.0085, FALL = 0.026, HARDER = 0.13, CLEAN = 0.04, DIVE = 0.45;
/** Where a run may begin: in the midst of spirals, a point, a depth in halvings, and the way one looks. */
const STARTS = [[-0.7450513673, 0.1285521075, 14.38, 6.03], [0.2959449320, 0.0172038545, 14.58, 2.21], [0.2743560820, 0.4848789659, 14.94, 1.71], [-0.7362410870, 0.1807261370, 12.29, 4.83]];
const params = new URLSearchParams(location.search);
const power = (n) => `10<sup style="font-size:.58em;line-height:0;vertical-align:.62em">${n}</sup>`;
const NAMES = { spiral: 'spiral', ridge: 'antenna', bowl: 'bay' };

play({
  name: 'Infall', idea: 'Surf the edge of a world without end. Aim your last leap at a gold speck: it becomes the next world.',
  keys: [['Mouse', 'look'], ['A D', 'into the ramp, and to turn in the air'], ['T', 'from the top'], ['− =', 'aim']],
  async setup(it) {
    const gl = it.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl?.getExtension('EXT_color_buffer_float')) throw new Error('This needs WebGL2 with float pictures.');
    const tiles = Levels.programs(program, gl), looks = Look.programs(gl);
    await settled(gl, [...tiles, ...looks]);
    const levels = new Levels(gl, tiles), look = new Look(gl, looks, levels), sound = new Sound(it), run = new Run(new World());
    it.store.aim ??= 4;
    const el = (css) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;left:0;right:0;text-align:center;color:#ffe2a8;font-family:Georgia,"Times New Roman",serif;text-shadow:0 1px 12px #000b;pointer-events:none;${css}`; document.body.append(e); return e; };
    const number = el('top:3.4vmin;font-size:clamp(30px,6.4vmin,72px);line-height:1'), bar = el('top:12.4vmin;height:3px;width:min(260px,40vw);margin:auto;border-radius:3px;filter:drop-shadow(0 0 6px #ffb84a)'), note = el('top:15vmin;font-size:clamp(16px,2.8vmin,30px);transition:opacity .5s'), pace = el('bottom:3.4vmin;font-size:clamp(17px,2.8vmin,30px)'), white = el('inset:0;background:#ffe9c4;opacity:0');

    // The map: the fractal point `x, y` (fixed, `bits`) lies at `mid` (m), and a unit of UNIT metres is 2^-deep of it.
    let bits = bitsFor(20), x = 0n, y = 0n, deep = 4, mid = [0, 0, 0], ref = null, asked = false, age = 0;
    let place = null, next = null, old = null, specks = [], at = 0, fall = null, light = 1, record = 0, state = 'surf', clock = 0, blink = 0, kick = 0, chain = 0, noteFor = 0, time = 0, id = 0, waits = null;
    const view = { yaw: 0, pitch: -0.2, was: 0 };

    const know = (r) => { const by = BigInt(bits - r.bits); if (by) { r.cx <<= by; r.cy <<= by; r.bits = bits; } ref = r; levels.measure(r); layer.postMessage({ ref: { z: r.z, a: r.a, worst: r.worst, n: r.n } }); };
    const orbits = new Worker(new URL('orbit.js', import.meta.url), { type: 'module' }), layer = new Worker(new URL('lay.js', import.meta.url), { type: 'module' });
    orbits.onmessage = ({ data }) => { asked = false; if (data.age === age) know(data); };
    layer.onmessage = ({ data }) => { if (data.id === id) waits?.(data); };
    const digits = (want) => {
      want = bitsFor(want + 14);
      if (want <= bits) return;
      const by = BigInt(want - bits);
      x <<= by; y <<= by; levels.shift(by); bits = want;
      for (const s of specks) { s.x <<= by; s.y <<= by; }
      if (fall) { fall.x <<= by; fall.y <<= by; }
      if (ref) { ref.cx <<= by; ref.cy <<= by; ref.bits = bits; }
    };
    /** The fractal under a place in metres, and what it is like there. */
    const under = (p) => [x + units((p[0] - mid[0]) / UNIT, bits, deep), y + units(-(p[2] - mid[2]) / UNIT, bits, deep)];
    const feel = (fx, fy, d = deep) => probe(ref, apart(fx, ref.cx, bits, d), apart(fy, ref.cy, bits, d), d, 5000);

    /** Down to the coast from a point, in sizes of 2^-d: a point hardly off it. */
    const shore = (fx, fy, d) => {
      for (let k = 0; k < 14; k++) {
        const s = feel(fx, fy, d);
        // From inside, out by the way that is nearest.
        if (s.inside) { const w = k * 2.4; fx += units(cos(w) * 0.4 * (k + 1), bits, d); fy += units(sin(w) * 0.4 * (k + 1), bits, d); continue; }
        if (s.far < 0.02) break;
        fx -= units(s.ux * s.far * 0.8, bits, d); fy -= units(s.uy * s.far * 0.8, bits, d);
      }
      return [fx, fy];
    };
    /** Along the coast at an even distance: places in units from the first, and how much it bends. */
    const coast = (fx, fy, d, way, steps) => {
      const out = []; let px = 0, py = 0, was = null, bends = 0, inside = 0;
      for (let k = 0; k < steps; k++) {
        const s = feel(fx + units(px, bits, d), fy + units(py, bits, d), d);
        if (s.inside) inside++;
        const a = s.inside && was !== null ? was + 0.6 * way : atan2(s.ux * way, -s.uy * way), step = s.inside ? 0 : clamp((NEAR - s.far) * 0.5, -0.4, 0.4);
        if (was !== null) bends += turned(a - was);
        was = a; out.push({ p: [px, py], a });
        px += cos(a) * 0.4 + s.ux * step; py += sin(a) * 0.4 + s.uy * step;
      }
      return { points: out, bends, inside };
    };

    /** Specks of the coast where the last ramp throws one: one ahead, one to either hand. */
    const scout = () => {
      const last = place.at(-1), { vel } = last.out, yaw = atan2(vel[0], -vel[2]), level = hypot(vel[0], vel[2]), found = [];
      for (const off of [0, -0.42, 0.42]) {
        const from = last.out.pos, far = level * LANDS, a = yaw + off, [fx, fy] = shore(...under([from[0] + sin(a) * far, 0, from[2] - cos(a) * far]), deep);
        const p = [mid[0] + apart(fx, x, bits, deep) * UNIT, mid[1], mid[2] - apart(fy, y, bits, deep) * UNIT], dir = atan2(p[0] - from[0], -(p[2] - from[2]));
        if (abs(turned(dir - yaw)) > 0.8 || found.some((s) => abs(turned(s.dir - dir)) < 0.17)) continue;
        // What it is like at the size it will have.
        const d = deep + log2(26); digits(d);
        const [bx, by] = under(p), walk = coast(bx + units(1, bits, d), by, d, 1, 60);
        found.push({ x: bx, y: by, p, dir, kind: walk.inside > 12 ? 'bowl' : abs(walk.bends) > 2.4 ? 'spiral' : 'ridge' });
      }
      specks = found;
    };
    /** The speck one flies and looks at. */
    const aimed = () => {
      const p = run.pos, v = run.vel, way = atan2(v[0], -v[2]), heads = way + 0.5 * clamp(turned(view.yaw - way), -0.7, 0.7);
      let best = null, off = Infinity;
      for (const s of specks) { const a = abs(turned(atan2(s.p[0] - p[0], -(s.p[2] - p[2])) - heads)); if (a < off) { off = a; best = s; } }
      return best;
    };

    /** Asks for the ramps of a place about a point, at its new size; `air` seconds from here to the first. */
    const order = (px, py, d, rest) => new Promise((on) => { waits = on; layer.postMessage({ id, ...rest, spot: [apart(px, ref.cx, bits, d), apart(py, ref.cy, bits, d)], deep: d, most: 4000, unit: UNIT, cap: CAP, rise: RISE }); });
    const dress = (ramps) => {
      const made = ramps.map((r) => Object.assign(new Ramp(r.stations, r.side), r)), world = new World();
      for (const r of made) world.add(r.pieces());
      made.mesh = look.mesh(new Float32Array(made.flatMap((r) => r.corners())), [3, 3, 4]);
      made.world = world; made.low = min(...made.map((r) => r.lo[1]));
      return made;
    };

    /** The speck is chosen: from here the world grows about it, and its ramps are laid on the arc one is on. */
    const dive = () => {
      const s = aimed() ?? { x: under(run.pos)[0], y: under(run.pos)[1], p: run.pos, kind: 'ridge' }, from = { pos: run.pos, vel: run.vel }, air = LANDS - run.aloft, land_ = thrown(from, air), speed = hypot(...run.vel);
      const times = mix(...GROWS, clamp((speed - LEAPS[0]) / (LEAPS[1] - LEAPS[0]))), d = deep + log2(times); digits(d + 1);
      fall = { t: 0, long: air - READY, from: deep, was: deep, to: d, x: s.x, y: s.y, start: [mid[0] + apart(s.x, x, bits, deep) * UNIT, mid[1], mid[2] - apart(s.y, y, bits, deep) * UNIT], end: [land_.pos[0], mid[1], land_.pos[2]], ready: false };
      // From now on the map is told from the speck.
      x = s.x; y = s.y; mid = [...fall.start]; fall.old = [...mid];
      const hand = place.at(-1).side, was = deep, mine = ++id;
      old = place; place = null; next = null; specks = []; run.world = new World();
      order(s.x, s.y, d, { from, air, kind: s.kind, hand }).then(({ ramps, shift, more, foot, took, cost }) => {
        if (mine !== id || !fall) return;
        next = dress(ramps); told = `${took.toFixed(0)} ms ${cost.toFixed(2)}`;
        // The ramps go by a place a little off the speck: the map is told from there now, and nothing moves for it.
        const to = d + more, [ax, ay] = shift.map((v) => units(v, bits, to)), k = 2 ** (deep - to) * UNIT, done = swell();
        fall.from = (deep - to * done) / (1 - done); fall.to = to; note.innerHTML = `×${Math.round(2 ** (to - was))} &nbsp;${NAMES[s.kind]}`; noteFor = 2.4;
        x += ax; y += ay; fall.x = x; fall.y = y; mid = [mid[0] + shift[0] * k, mid[1], mid[2] - shift[1] * k]; fall.end[1] = foot; fall.ready = true;
        const small = 2 ** (was - to) * UNIT; fall.old = [fall.old[0] + shift[0] * small, fall.old[1], fall.old[2] - shift[1] * small];
        fall.start = mid.map((v, i) => (v - fall.end[i] * done) / (1 - done));
      });
      light = min(1, light + DIVE); dives++; sound.dive();
    };
    /** The world has its new size. */
    const arrive = () => {
      deep = fall.to; mid = fall.end; fall = null; place = next; next = null; run.world = place.world; at = 0; look.drop(old.mesh); old = null; scoutAt = 20;
      record = max(record, deep);
    };
    /** How much of its growing the world has done, 0 to 1: evenly in the logarithm, and softly at both ends. */
    const swell = () => smooth(0, fall.long, fall.ready ? fall.t : min(fall.t, fall.long * 0.4));
    let scoutAt = 0, dives = 0, told = 0;

    // The first place, or one as deep as one asks.
    const settle = async (n) => {
      const mine = ++id; age++; asked = false; fall = null; specks = []; place = next = old = null;
      const [sx, sy, sd, yaw] = params.has('at') ? params.get('at').split(',').map(Number) : STARTS[n % STARTS.length];
      bits = bitsFor(24); deep = sd; x = fixed(sx, bits); y = fixed(sy, bits); mid = [0, 0, 0];
      for (const l of levels.at) l.level = null;
      const learn = () => { digits(deep); know({ cx: x, cy: y, bits, deep, ...orbit(x, y, bits, 6000) }); };
      learn(); [x, y] = shore(x, y, deep);
      for (const to = params.has('from') ? +params.get('from') * DECADE : deep; deep < to;) { deep = min(to, deep + 4); learn(); const u = feel(x, y); [x, y] = shore(x + units(u.uy * 0.9, bits, deep), y - units(u.ux * 0.9, bits, deep), deep); }
      learn();
      const from = { pos: [0, 0, 0], vel: [sin(yaw) * 26, 0, -cos(yaw) * 26] }, { ramps, shift, land, foot } = await order(x, y, deep, { from, air: 0.7, kind: 'start', hand: 1, fixed: true });
      if (mine !== id) return;
      x += units(shift[0], bits, deep); y += units(shift[1], bits, deep); mid = [land[0], foot, land[2]]; place = dress(ramps); run.world = place.world;
      at = 0; light = 1; dives = 0; record = deep; chain = 0; clock = 0; state = 'surf'; scoutAt = 20; run.put(from.pos, from.vel); view.yaw = view.was = yaw; view.pitch = -0.30; blink = 1;
      note.innerHTML = ''; noteFor = 0;
      if (params.has('ramp')) { at = min(place.length - 1, +params.get('ramp')); back(0); }
    };

    const back = (cost) => {
      const r = place[at], s = thrown(r.from, max(0.04, r.air - 0.75));
      run.put(s.pos, s.vel); view.yaw = view.was = atan2(s.vel[0], -s.vel[2]); view.pitch = -0.2; blink = 1; chain = 0; light -= cost * (1 + HARDER * dives); sound.shatter();
    };
    const finish = () => {
      state = 'dark'; clock = 0; light = 0; sound.quiet();
      const d = floor(record / DECADE), best = it.store.deepest ?? 0;
      // Who is set down in the deep has not fallen there.
      if (!params.has('from')) it.store.deepest = max(best, d); note.innerHTML = d > best && best ? 'deeper than ever' : `deepest ${power(max(best, d))}`; note.innerHTML += '<br>click to fall again'; noteFor = 1e9;
    };

    const step = (dt, hands) => {
      const k = COUNT * it.store.aim;
      view.yaw += hands.dx * k; view.pitch = clamp(view.pitch - hands.dy * k, -1.55, 1.55);
      for (const [key, by] of [['Minus', 1 / 1.1], ['Equal', 1.1]]) if (hands.hit.has(key)) { it.store.aim = +clamp(it.store.aim * by, 0.2, 20).toFixed(2); note.textContent = `aim ${it.store.aim.toFixed(1)}`; noteFor = 1.2; }
      clock += dt;
      if (hands.hit.has('KeyT') || (state === 'dark' && clock > 0.7 && (hands.hit.has('Space') || hands.hit.has('Mouse0')))) { state = 'wait'; settle(++runs); return; }
      if (state !== 'surf' || !place && !fall) return;
      light -= DRAIN * (1 + HARDER * dives) * dt;
      if (light <= 0) finish();
    };

    const heard = ({ landed, lost }) => {
      const { body } = run;
      if (fall) {
        fall.t += 0.01;
        // The world waits for its ramps, should they ever be late.
        if (fall.ready && fall.t >= fall.long) arrive();
        else if (fall.t > LANDS + 4) { finish(); return false; }
        return true;
      }
      const p = run.pos;
      if (body.surf && !body.ground) for (let i = min(place.length - 1, at + 2); i > at; i--) { const { s, c } = place[i].on(p); if (s > -3 && s < place[i].long + 3 && abs(c) < place[i].spec.wide + 3) { at = i; break; } }
      if (landed > 0.4) {
        if (lost < 10) { chain++; light = min(1, light + CLEAN); sound.pluck(min(14, chain * 2), 1); kick = 0.4; } else { chain = 0; sound.pluck(0, 0.7); kick = min(1.5, lost * 0.07); }
      }
      const last = place.at(-1), end = at === place.length - 1 && last.on(p).s > last.long - 4;
      if (end && !body.surf && run.aloft >= CHOOSE && p[1] > last.out.pos[1] - 12) { if (!specks.length) scout(); dive(); return true; }
      if (p[1] < min(place[at].lo[1], place[min(place.length - 1, at + 1)].lo[1]) - 12 || run.aloft > 4.5 || body.surf && hypot(...run.vel) < 0.8 && clock > 2) { back(FALL); return false; }
      return true;
    };

    await settle(0);
    let runs = 0;
    [...document.querySelectorAll('#title kbd')].find((k) => k.textContent === 'R').nextSibling.data = 'the last ramp   ';

    let pixels = 1.7e6, slow = 0, rate = 0.016, shown = -1;
    const draw = (dt, hands) => {
      time += dt; rate = rate * 0.97 + dt * 0.03;
      if (time > 3 && dt < 0.09) { slow = slow * 0.96 + (dt > 0.0195 ? 0.04 : 0); if (slow > 0.6 && pixels > 5e5) { pixels *= 0.8; slow = 0; } }
      const W = innerWidth * devicePixelRatio, H = innerHeight * devicePixelRatio, q = min(1, sqrt(pixels / (W * H))), w = Math.round(W * q), h = Math.round(H * q);
      if (it.canvas.width !== w || it.canvas.height !== h) { it.canvas.width = w; it.canvas.height = h; }
      if (it.playing && state === 'surf' && (place || fall)) {
        const { yaw, was } = view;
        run.play(dt, (share) => ({ yaw: was + (yaw - was) * share, fwd: hands.axis('KeyW', 'KeyS'), side: hands.axis('KeyD', 'KeyA'), jump: hands.down.has('Space'), duck: hands.down.has('KeyC') }), heard);
      }
      view.was = view.yaw;
      if (place && specks.length === 0 && --scoutAt === 0) scout();
      let grown = 1;
      if (fall) {
        const s = swell();
        deep = mix(fall.from, fall.to, s); mid = fall.start.map((v, i) => mix(v, fall.end[i], s)); grown = 2 ** (deep - fall.to);
      }
      blink = max(0, blink - dt / 0.25); kick *= exp(-dt * 9); noteFor -= dt;
      const speed = hypot(...run.vel), stood = run.look(), idle = it.playing ? 0 : 0.12 * sin(time * 0.3);
      const cam = camera(view.yaw + idle, view.pitch - kick * 0.012, 2 * atan(tan(FOV / 2) * (1 + 0.10 * smooth(30, 85, speed) + (fall ? 0.10 * sin(PI * clamp(fall.t / fall.long)) : 0))), w / h), flip = ([a, b, c]) => [a, -c, b];
      const [ex, ey] = under(stood), eye = [0, 0, (stood[1] - mid[1]) / UNIT], zoom = cam.lens[1], ahead = flip(cam.f);
      const here = feel(ex, ey);
      if (!asked && ref && abs(deep - ref.deep) > 0.6 || !asked && ref && hypot(apart(ex, ref.cx, bits, deep), apart(ey, ref.cy, bits, deep)) > 60) { asked = true; orbits.postMessage({ cx: fall ? fall.x : ex, cy: fall ? fall.y : ey, bits, deep, most: min(60000, here.n * 3 + 4000), age }); }
      levels.tend(ex, ey, bits, deep, [ahead[0], ahead[1]], log2(h / 760) - 0.3, it.playing ? 9e7 : 2e8, max(300, min(5000, here.n - levels.from(deep) + 250)), dt);

      const sy = 0.9, sun = [cos(sy) * 0.80, sin(sy) * 0.80, 0.6], sets = [];
      if (place) sets.push({ mesh: place.mesh, was: [0, 0, 0], now: [0, 0, 0], grown: 1 });
      if (fall && old && fall.t < fall.long * 0.55) sets.push({ mesh: old.mesh, was: fall.old, now: mid, grown: 2 ** (deep - fall.was) });
      if (next) sets.push({ mesh: next.mesh, was: fall.end, now: mid, grown });
      const stars = [], star = (p, size, a) => { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) stars.push(...p, i, j, size, a); };
      if (specks.length && at === place.length - 1) { const one = aimed(), much = smooth(0.25, 0.6, place[at].on(run.pos).s / place[at].long); for (const s of specks) { const far = hypot(...s.p.map((v, i) => v - stood[i])); star([s.p[0], s.p[1] + 8, s.p[2]], far * (s === one ? 0.13 : 0.10), s === one && much === 1 ? 1 : 0.7 * much); } }
      if (fall) { const far = hypot(...mid.map((v, i) => v - stood[i])), s = clamp(fall.t / fall.long); star([mid[0], mid[1] + 6, mid[2]], far * mix(0.16, 0.5, s), (1 - s) * 0.95); }
      const veil = state === 'dark' ? 0.72 * smooth(0, 0.7, clock) : 0;
      look.draw({ view: [...flip(cam.r), ...flip(cam.u), ...ahead], eye, stood, sun, zoom, unit: UNIT, deep: ((deep % CYCLE) + CYCLE) % CYCLE, light: max(0, light), time, veil, air: [0.075, 0.09, 0.13] }, sets, stars);

      const power10 = max(0, floor((state === 'dark' ? record : deep) / DECADE));
      if (power10 !== shown) number.innerHTML = power(shown = power10);
      const lit = (50 * max(0, light)).toFixed(1);
      bar.style.background = `linear-gradient(90deg,#ffc35a28 ${50 - lit}%,#ffc35a 0 ${50 + +lit}%,#ffc35a28 0)`;
      bar.style.opacity = state === 'dark' ? 0 : light < 0.25 ? 0.6 + 0.4 * sin(time * 12) : 1;
      pace.textContent = `${Math.round(run.body.speed)}${params.has('fps') ? `  ${(1 / rate).toFixed(0)} fps ${w}×${h} ramp ${at}/${place?.length ?? '-'} ${specks.map((s) => s.kind[0]).join('')} missing ${levels.missing} light ${light.toFixed(2)} search ${told}` : ''}`;
      note.style.opacity = noteFor > 0 ? 1 : 0; white.style.opacity = blink * 0.6;
      for (const e of [number, bar, note, pace]) e.style.visibility = it.playing ? 'visible' : 'hidden';
      if (state === 'surf') sound.air(deep, min(1, speed / 85), run.body.surf ? 0.35 : 0, max(0, light));
    };
    let begun = false;
    return { start: () => { if (!begun || state === 'dark') { if (begun) { state = 'wait'; settle(++runs); } begun = true; } else if (place) back(FALL); }, step, draw };
  },
});
