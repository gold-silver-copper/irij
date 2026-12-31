// What Counter-Strike: Source's movement does, in the numbers its players know.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Body, METRE, MINS, PRESETS, still } from '../src/body.js';
import { Hook, REST, rope } from '../src/hook.js';
import { screw } from './screw.js';
import { Mesh, SKIN, box, solid, triangle } from '../src/solid.js';
import { along, basis, dot, length, sub, unit } from '../src/vec.js';

const near = (got, want, by, what = '') => assert.ok(Math.abs(got - want) <= by, `${what} ${got}, not ${want} within ${by}`);
const { surf, 'css stock': stock, bhop } = PRESETS, pure = { ...surf, everything: false };
const floor = box([-1e5, -64, -1e5], [1e5, 0, 1e5]), flat = solid([floor]);
const standing = (w = flat) => { const b = new Body([0, 1, 0]); for (let i = 0; i < 60; i++) b.step(w, still, stock); assert.ok(b.ground); return b; };
/** A slope of so many degrees through the middle, rising toward -x. */
const slope = (deg) => { const h = 2000 * Math.tan((deg * Math.PI) / 180), at = (x, z) => [x, (-x * h) / 2000, z]; return solid([triangle(at(-2000, -1e5), at(2000, -1e5), at(2000, 1e5)), triangle(at(-2000, -1e5), at(2000, 1e5), at(-2000, 1e5))]); };
/** Feet just off that slope at x. */
const over = (deg, x, gap) => [x, -(x - 16) * Math.tan((deg * Math.PI) / 180) + gap, 0];

function apex(cv, first, rest) {
  const b = standing(), from = b.pos[1];
  let top = 0;
  b.step(flat, { ...still, ...first }, cv);
  for (let i = 0; i < 100; i++) { top = Math.max(top, b.pos[1] - from); b.step(flat, { ...still, ...rest }, cv); if (b.ground) break; }
  return top;
}

test('a standing jump peaks at 54.75 units at 66 tick and 55.5 at 100', () => {
  near(apex(stock, { jump: true }, {}), 54.75, 0.05);
  near(apex(surf, { jump: true }, {}), 55.5, 0.05);
});
test('a crouch jump lifts the feet half the hulls apart more', () => near(apex(stock, { jump: true }, { duck: true }), 63.25, 0.1));

test('the ground speed is 250, and ducked a third of it', () => {
  for (const cv of [stock, surf]) {
    const b = standing(), go = { ...still, fwd: 1, side: 1 };
    for (let i = 0; i < 400; i++) b.step(flat, go, cv);
    near(b.speed, 250, 0.01);
    for (let i = 0; i < 400; i++) b.step(flat, { ...go, duck: true }, cv);
    near(b.speed, 85, 0.01);
  }
});
test('let go at 250 it stops in about half a second', () => {
  for (const [cv, secs] of [[surf, 0.55], [stock, 0.48]]) {
    const b = standing();
    b.vel = [0, 0, 250];
    let n = 0;
    while (b.speed > 0 && n < 1000) { b.step(flat, still, cv); n++; }
    near(n * cv.tick, secs, 0.03);
  }
});
test('a step of 18 is walked and one of 19 is not', () => {
  for (const [high, up] of [[18, true], [19, false]]) {
    const w = solid([floor, box([-100, 0, 100], [100, high, 400])]), b = standing(w);
    for (let i = 0; i < 100; i++) b.step(w, { ...still, yaw: Math.PI, fwd: 1 }, stock);
    if (up) near(b.pos[1], high, 0.1); else near(b.pos[2], 84, 0.1);
  }
});
test('45.5 degrees is ground and 45.65 is a surf', () => {
  for (const [deg, stands] of [[45, true], [45.5, true], [45.65, false], [55, false]]) {
    const w = slope(deg), b = new Body(over(deg, -500, 3));
    let stood = false;
    for (let i = 0; i < 40; i++) { b.step(w, still, pure); stood ||= Boolean(b.ground); }
    assert.equal(stood, stands, `${deg} degrees`);
  }
});
test('no keys on a surf: down it at g sin a, no tick lost', () => {
  const w = slope(55), b = new Body(over(55, -1600, 3));
  for (let i = 0; i < 20; i++) b.step(w, still, pure);
  assert.ok(b.surf);
  const from = length(b.vel);
  for (let i = 0; i < 100; i++) { const at = b.pos; b.step(w, still, pure); assert.ok(!b.ground && length(sub(b.pos, at)) > 0.5 * length(b.vel) * 0.01); }
  const want = 800 * Math.sin((55 * Math.PI) / 180);
  near(length(b.vel) - from, want, want * 0.03);
});
test('strafing into a level surf holds it and keeps the speed', () => {
  const w = slope(55), b = new Body(over(55, -1000, 1));
  b.vel = [0, 0, 1500];
  // Looking along +z, the slope is on the right.
  const into = { ...still, yaw: Math.PI, side: 1 };
  for (let i = 0; i < 3; i++) b.step(w, into, surf);
  const from = b.vel[2];
  for (let i = 0; i < 300; i++) { b.step(w, into, surf); assert.ok(!b.ground && b.surf); }
  near(b.vel[2], from, from * 0.001);
});
test('the best air strafe adds the cap squared a tick, and a quarter of it while rising slowly on stock', () => {
  const gain = (cv, up) => {
    const b = new Body([0, 5000, 0]);
    b.vel = [0, up, 600];
    b.step(solid([]), still, cv);
    const before = b.speed;
    // Square to where it is going.
    b.step(solid([]), { ...still, yaw: Math.PI, side: 1 }, cv);
    return b.speed ** 2 - before ** 2;
  };
  for (const cv of [surf, bhop, stock]) near(gain(cv, -50), 900, 1);
  assert.ok(gain(stock, 100) < 500);
});
test('a held jump keeps every unit of speed, and stock caps it at 286', () => {
  const b = new Body([0, 1, 0]);
  b.vel = [0, 0, 600];
  let hops = 0;
  for (let i = 0; i < 400; i++) { const before = b.speed; if (b.step(flat, { ...still, jump: true }, surf)?.jump) { hops++; near(b.speed, before, 1e-6); } }
  assert.ok(hops > 3);
  const s = standing();
  s.vel = [0, 0, 600];
  assert.ok(s.step(flat, { ...still, jump: true }, stock)?.jump);
  near(s.speed, 286, 0.1);
});
test('a curved bank that touches with four facets at once takes no speed', () => {
  // A place on the Mandelbrot wave, as it was built: two chunks' facets, one laid a hair over the other.
  const w = solid([
    [[16.37279, 0.28157, -3.05101], [15.72384, 0.28157, 75.68914], [51.37323, 51.91694, 75.68914]],
    [[16.37279, 0.28157, -3.05101], [51.37323, 51.91694, 75.68914], [51.69771, 51.4843, -3.05101]],
    [[51.69771, 51.4843, -3.05101], [51.37323, 51.91694, 75.68914], [78.65107, 91.30865, 75.68914]],
    [[51.69771, 51.4843, -3.05101], [78.65107, 91.30865, 75.68914], [78.93228, 90.87601, -3.05101]],
    [[-14.73389, -45.16708, -3.05101], [-15.05837, -44.66954, 75.68914], [15.72384, 0.28157, 75.68914]],
    [[-14.73389, -45.16708, -3.05101], [15.72384, 0.28157, 75.68914], [16.37279, 0.28157, -3.05101]],
    [[-14.36615, -45.68624, -81.79117], [-14.73389, -45.16708, -3.05101], [16.37279, 0.28157, -3.05101]],
    [[-14.36615, -45.68624, -81.79117], [16.37279, 0.28157, -3.05101], [17.06502, 0.28157, -81.79117]],
    [[17.06502, 0.28157, -81.79117], [16.37279, 0.28157, -3.05101], [51.69771, 51.4843, -3.05101]],
    [[17.06502, 0.28157, -81.79117], [51.69771, 51.4843, -3.05101], [52.02218, 51.03003, -81.79117]],
    [[52.02218, 51.03003, -81.79117], [51.69771, 51.4843, -3.05101], [78.93228, 90.87601, -3.05101]],
    [[52.02218, 51.03003, -81.79117], [78.93228, 90.87601, -3.05101], [79.2135, 90.42174, -81.79117]],
  ].map((t) => triangle(...t))), b = new Body([0, 0, 0]);
  b.vel = [-478.5105, -742.9181, -3500];
  const from = length(b.vel);
  b.step(w, { ...still, yaw: -0.13587489, side: 1, jump: true }, surf);
  near(length(b.vel), from, from * 0.01);
  assert.ok(b.pos[2] < -30, 'and it went on');
});
test('a sweep stops a thirty-second short of a triangle, from either side', () => {
  const t = solid([triangle([-500, 0, -500], [500, 0, -500], [0, 0, 800])]);
  const fall = t.trace([0, 50, 0], [0, -100, 0], MINS, [16, 62, 16]);
  near(fall.end[1], SKIN, 1e-9);
  near(fall.normal[1], 1, 1e-9);
  near(t.trace([0, -100, 0], [0, 100, 0], MINS, [16, 62, 16]).end[1], -62 - SKIN, 1e-9);
});
test('a triangle of a shell stops what comes at its front and lets out what is behind it', () => {
  // Wound to face up.
  const t = solid([triangle([-500, 0, -500], [0, 0, 800], [500, 0, -500], true)]);
  near(t.trace([0, 50, 0], [0, -100, 0], MINS, [16, 62, 16]).end[1], SKIN, 1e-9);
  assert.equal(t.trace([0, -100, 0], [0, 200, 0], MINS, [16, 62, 16]).fraction, 1);
});

test('who moves level into the edge of a top is not held by it', () => {
  // A top at the height of the hull's middle, seen from above, and a move along it, exactly and as good as.
  const top = solid([[[-100, 30, -100], [-100, 30, 100], [100, 30, 100]], [[-100, 30, -100], [100, 30, 100], [100, 30, -100]]].map((t) => triangle(...t, true)));
  for (const sink of [0, 1e-13, -1e-13]) {
    const b = new Body([-140, 0, 0]);
    for (let i = 0; i < 60; i++) { b.vel = [900, sink, 0]; b.tryPlayerMove(top, 0.01); }
    assert.ok(b.pos[0] > 300, `${sink}: held at ${b.pos}`);
  }
  // And one who comes down on it stands there.
  const fall = top.trace([0, 60, 0], [0, -50, 0], MINS, [16, 62, 16]);
  near(fall.end[1], 30 + SKIN, 1e-9);
});
test('the rope arrives and hangs, and a swing keeps its speed', () => {
  const swing = (vel, bite, secs) => {
    let pos = [0, 0, 0], long = null;
    return Array.from({ length: secs * 100 }, () => { vel = along(vel, [0, 1, 0], -8); [vel, long] = rope(vel, sub(bite, pos), long, 0.01); pos = along(pos, vel, 0.01); return [length(sub(bite, pos)), length(vel)]; });
  };
  const up = swing([0, 0, 0], [0, 30 * METRE, 0], 6), there = up.findIndex(([d]) => d < REST + METRE / 2);
  assert.ok(there > 0 && there < 160);
  for (const [d] of up.slice(there)) near(d, REST, METRE);
  assert.ok(Math.min(...swing([40 * METRE, 0, 0], [20 * METRE, 20 * METRE, 0], 4).map(([, v]) => v)) > 20 * METRE);
});
test('a throw bites the wall its arc meets, and comes back from the sky', () => {
  const wall = solid([box([-1e5, -1e5, 100 * METRE], [1e5, 1e5, 101 * METRE])]), h = new Hook(), b = new Body([0, 0, 0]);
  h.throw([0, 64, 0], [0, 0, 1]);
  let n = 0;
  while (h.state === 'flying') { h.tick(wall, b, 0.01); n++; }
  assert.equal(h.state, 'bitten');
  near(n * 0.01, 100 / 110, 0.03);
  near(h.claw[2], 99.82 * METRE, 1);
  h.throw([0, 64, 0], [0, 1, 0]);
  for (let i = 0; i < 300; i++) h.tick(solid([]), b, 0.01);
  assert.equal(h.state, 'stowed');
});

/** Set on the inner face of the first ramp, already going. */
function mounted(world, start) {
  const run = { start, body: new Body(start.pos), step(ask) { this.body.step(world, ask, surf); } }, a = 0.5, r = 6500;
  run.body.pos = along(world.trace([Math.cos(a) * r, 200, Math.sin(a) * r], [0, -6000, 0], MINS, [16, 62, 16]).end, [0, 1, 0], 1);
  run.body.vel = [-Math.sin(a) * 700, -150, Math.cos(a) * 700];
  return run;
}
/** Holds the view along the face's level line, and the strafe key into it while sinking faster than the ramp does. */
function rider(run) {
  let n = null, yaw = 0;
  return () => {
    const { vel, surf, ground, speed } = run.body;
    n = surf ?? n;
    let way = n && !ground ? unit([-n[2], 0, n[0]]) : unit([vel[0], 0, vel[2]]) ?? basis(yaw)[0];
    if (dot(way, vel) < 0) way = [-way[0], 0, -way[2]];
    yaw = Math.atan2(way[0], -way[2]);
    const side = surf && vel[1] < -0.12 * speed ? Math.sign(-dot(basis(yaw)[1], n)) : 0;
    return { ...still, yaw, pitch: 0, fwd: ground ? 1 : 0, side };
  };
}
test('a rider goes down the screw, and no seam between facets stops them', () => {
  const { triangles, start } = screw(), mesh = new Mesh(triangles);
  // Every face met in a tick, to say what a knock was.
  let faces = [], riding = 0, seams = 0, top = 0;
  const world = { trace: (...sweep) => { const t = mesh.trace(...sweep); if (t.fraction < 1) faces.push(t.normal.map((v) => +v.toFixed(3)).join()); return t; } };
  const run = mounted(world, start), hands = rider(run);
  for (let i = 0; i < 3000; i++) {
    const before = run.body.vel, was = run.body.surf;
    faces = [];
    run.step(hands());
    const { vel, surf: on, ground } = run.body, now = length(vel);
    if (on && !ground) riding++;
    // Strafing into a face trades speed down it, but the speed along its level
    // line is out of reach of the keys: only an edge met as a wall takes that.
    if (was && on && !ground && dot(was, on) > 0.97) {
      const line = unit([-on[2], 0, on[0]]), kept = Math.abs(dot(vel, line)), had = Math.abs(dot(before, line));
      seams++;
      assert.ok(had < 200 || kept > had * 0.95, `tick ${i}: ${before.map(Math.round)} to ${vel.map(Math.round)}, met ${[...new Set(faces)].join(' | ')}`);
    }
    top = Math.max(top, now);
  }
  console.log(`riding ${riding} of 3000 ticks, top ${top.toFixed(0)} u/s, ${(run.start.pos[1] - run.body.pos[1]).toFixed(0)} u down`);
  assert.ok(seams > 200 && top > 900);
});
test('the same hands end in the same place', () => {
  const place = () => { const { triangles, start } = screw(), run = mounted(new Mesh(triangles), start), hands = rider(run); for (let i = 0; i < 800; i++) run.step(hands()); return [run.body.pos, run.body.vel]; };
  assert.deepEqual(place(), place());
});
test('the screw is drawn and ridden within a tick', () => {
  const { triangles, start } = screw(), run = mounted(new Mesh(triangles), start), hands = rider(run), from = performance.now();
  for (let i = 0; i < 2000; i++) run.step(hands());
  const each = (performance.now() - from) / 2000;
  console.log(`${triangles.length} triangles, ${each.toFixed(3)} ms a tick`);
  assert.ok(each < 5);
});
