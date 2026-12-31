// The ways between the islands, without the islands, which need a graphics card.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { METRE, still } from '../src/body.js';
import { START } from '../src/feathers.js';
import { DECK, STOREY, isle } from '../src/field.js';
import { Run } from '../src/run.js';
import { box, solid } from '../src/solid.js';
import { length } from '../src/vec.js';
import { World } from '../src/world.js';

test('whichever way one walks off the table there is a face to ride, and no standing on its ridge', () => {
  for (const yaw of [0, 1, 2, 3].map((k) => (k * Math.PI) / 2)) {
    const run = new Run(new World(), START);
    let rode = 0;
    for (let i = 0; i < 1500; i++) {
      run.step({ ...still, yaw, fwd: i < 400 ? 1 : 0 });
      if (run.body.surf) rode++;
      if (i > 200) assert.ok(!run.body.ground && length(run.body.vel) > 30, `at rest at tick ${i}`);
    }
    assert.ok(rode > 40, `${rode} ticks on a face`);
  }
});
test('a cloud does nothing to who falls through it', () => {
  const run = new Run(new World(), { pos: [700, 200, 700].map((v) => v * METRE), yaw: 0 });
  run.body.vel = [900, 0, 0];
  for (let i = 0; i < 600; i++) { const was = run.body.vel[1]; run.step(still); assert.ok(run.body.vel[1] <= was); }
  assert.ok(run.body.pos[1] / METRE < DECK - 100 && Math.abs(run.body.vel[0] - 900) < 1);
});
test('every climb about the start carries who stays on it up to the next storey, on either side', () => {
  const world = new World();
  for (const [line, n, k] of [[0, 0, 0], [0, -1, 0], [-1, 0, 1], [1, 1, -1]]) for (const f of world.feathers.way(2, line, n, k)) for (const side of [-1, 1]) {
    const p = f.at(60), run = new Run(world, { pos: [p.x + side * f.dz * 6, p.y - 7, p.z - side * f.dx * 6].map((v) => v * METRE), yaw: 0 });
    let t = 0;
    for (let i = 0; i < 2600 && t < f.long - 25; i++) {
      const { pos, vel } = run.body, at = pos.map((v) => v / METRE), [on, across] = f.along(at), here = f.at(Math.max(0, Math.min(f.long, on))), off = across - f.along([here.x, 0, here.z])[1];
      t = on;
      assert.ok(at[1] > here.y - 60, `${line} ${n} ${k}, side ${side}: off it at ${on} m`);
      // The strafe key into the face one is over, as long as one is low on it.
      const yaw = Math.atan2(vel[0] || f.dx, -(vel[2] || f.dz)), low = Math.abs(off) > here.w * 0.45;
      run.step({ ...still, yaw, side: low ? ((Math.cos(yaw) * f.dz - Math.sin(yaw) * f.dx) * off > 0 ? -1 : 1) : 0 });
    }
    assert.ok(t >= f.long - 25 && run.body.pos[1] / METRE > (k + 1) * STOREY, `${line} ${n} ${k}, side ${side}: up to ${t} m of ${f.long}`);
  }
});
/** One set down at the top of an island's ride, steering for the middle of its outer bank with the strafe keys: how it went. */
function ridden(world, i, id, seconds) {
  const f = world.feathers.ride(i, id), a = f.rings[4], run = new Run(world, { pos: a.at.map((v, k) => (v + a.up[k] * 9) * METRE), yaw: 0 });
  run.body.vel = a.on.map((v) => v * 700);
  let n = 4, rode = 0, sum = 0, ticks = 0;
  for (; ticks < seconds * 100 && (f.kind.includes('pipe') || n < f.count - 2); ticks++) {
    const { pos, vel } = run.body, p = pos.map((v) => v / METRE), far = (k) => length(f.rings[k].at.map((v, c) => v - p[c]));
    while (n < f.count && far(n + 1) < far(n)) n++;
    while (n > 0 && far(n - 1) < far(n)) n--;
    const { at, out } = f.rings[n], side = (v) => v[0] * out[0] + v[2] * out[2], yaw = Math.atan2(vel[0], -vel[2]), want = 10 - side(p.map((v, c) => v - at[c])) - side(vel) / METRE / 2;
    run.step({ ...still, yaw, side: Math.abs(want) > 1.5 ? Math.sign(want * (Math.cos(yaw) * out[0] + Math.sin(yaw) * out[2])) : 0 });
    if (run.body.surf) rode++;
    sum += length(run.body.vel);
  }
  return { through: n >= f.count - 2, rode: rode / 100, fast: sum / ticks, long: f.long };
}
test('every kind of great ride goes from its top to its end, and a pipe swings on', () => {
  const world = new World(), seen = {};
  for (let y = 0; y < 2; y++) for (let x = -2; x < 2; x++) for (let z = -2; z < 2; z++) for (const i of [0, 1]) {
    const it = isle(i, [x, y, z]);
    if (!it || (seen[it.ride] = (seen[it.ride] ?? 0) + 1) > 2) continue;
    const went = ridden(world, i, [x, y, z], it.ride.includes('pipe') ? 30 : 100);
    console.log(it.ride, `${went.rode.toFixed(1)} s on ${went.long.toFixed(0)} m, ${went.fast.toFixed(0)} u/s`);
    if (it.ride.includes('pipe')) assert.ok(went.rode > 25 && went.fast > 700, `${it.ride} ${x} ${y} ${z} ${i}`);
    else assert.ok(went.through && went.rode > { drop: 9, corkscrew: 25, tube: 35 }[it.ride], `${it.ride} ${x} ${y} ${z} ${i}: ${JSON.stringify(went)}`);
  }
  assert.equal(Object.keys(seen).length, 5);
});
test('who rides over the crest of a feather loses no speed to it', () => {
  const world = new World();
  let over = 0;
  for (const axis of [0, 1]) for (const line of [-1, 0, 1]) for (const n of [-1, 0]) for (const f of world.feathers.way(axis, line, n, 0)) for (const side of [-1, 1]) for (const v of [1500, 2400, 3200]) for (const tilt of [0.04, 0.1, 0.2]) {
    const p = f.at(f.long * 0.4), q = f.at(f.long * 0.4 + 4), way = [q.x - p.x, q.y - p.y, q.z - p.z], long = length(way), out = [f.dz * side, 0, -f.dx * side];
    if (p.w < 6) continue;
    const run = new Run(world, { pos: [p.x + out[0] * 1.2, p.y - 0.87, p.z + out[2] * 1.2].map((c) => c * METRE), yaw: 0 });
    run.body.vel = way.map((c, k) => (c / long) * v - out[k] * v * tilt + (k === 1 ? v * tilt * 1.35 : 0));
    let crossed = false;
    for (let i = 0; i < 60; i++) {
      const was = length(run.body.vel);
      run.step({ ...still, yaw: Math.atan2(way[0], -way[2]) });
      assert.ok(was - length(run.body.vel) < 400, `${axis} ${line} ${n}, ${side} at ${v} and ${tilt}: ${was} to ${length(run.body.vel)}`);
      const at = run.body.pos.map((c) => c / METRE), [t, across] = f.along(at);
      if (t > f.long - 10) break;
      const here = f.at(Math.max(0, t));
      crossed ||= (across - f.along([here.x, 0, here.z])[1]) * side < -0.4;
    }
    if (crossed) over++;
  }
  assert.ok(over > 100, `${over} went over`);
});
test('who comes to rest in a crease is thrown out of it, the way they look', () => {
  const world = new World(), walls = solid([box([-1e4, -1e4, -1e4], [1e4, 0, 1e4])]), run = new Run({ trace: walls.trace, crease: world.crease }, { pos: [0, 100, 0], yaw: 0 });
  let out = false;
  for (let i = 0; i < 40; i++) { run.body.surf = [0.8, 0.6, 0]; run.body.ground = null; run.body.vel = [0, 0, 0]; out ||= world.crease(run.body, 0, 0.01); if (out) break; }
  assert.ok(out && run.body.vel[1] > 1000 && run.body.vel[2] < -500);
});
