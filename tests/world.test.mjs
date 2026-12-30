// The world is one that can be ridden: by a rider with a player's keys.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { METRE, still } from '../src/body.js';
import { START, World, stageOf } from '../src/feathers.js';
import { PERIOD, wayX, wayY } from '../src/field.js';
import { Hook, THROW } from '../src/hook.js';
import { Rider } from '../src/rider.js';
import { Run } from '../src/run.js';
import { length, mul, sub, unit } from '../src/vec.js';

for (const side of [-1, 1]) test(`a rider from the ${side < 0 ? 'left' : 'right'} of the table goes on for a minute and a half and does not fall`, () => {
  const world = new World(), run = new Run(world, START), rider = new Rider(world, side);
  let surfed = 0, flights = 0, air = 0, sum = 0;
  for (let i = 0; i < 9000; i++) {
    const before = length(run.body.vel), told = run.step(rider.hands(run.body)), now = length(run.body.vel);
    assert.equal(told.back, null, `fell at tick ${i}, stage ${stageOf(-run.body.pos[2] / METRE)}`);
    assert.ok(before - now < 500, `stopped at tick ${i}: ${before} to ${now}`);
    if (run.body.surf) { surfed++; if (air > 60) flights++; air = 0; } else air++;
    sum += now;
  }
  const far = -run.body.pos[2] / METRE;
  console.log(`${far.toFixed(0)} m, ${flights} flights, ${(sum / 9000).toFixed(0)} u/s, ${(surfed / 90).toFixed(0)}% on a face`);
  assert.ok(far > 4500 && flights >= 8 && surfed > 4000);
});
test('who falls is given back over the feather they left, going on along it', () => {
  const world = new World(), run = new Run(world, START), s = 3 * PERIOD + 200;
  run.body.pos = [wayX(s) + 60, wayY(s), -s].map((v) => v * METRE);
  run.body.vel = [0, 0, -2400];
  let told;
  for (let i = 0; i < 600 && !told?.back; i++) told = run.step(still);
  assert.ok(told.back);
  const { pos, vel } = run.body;
  assert.equal(world.lost(pos), false);
  assert.ok(vel[2] < -1200);
  for (let i = 0; i < 60; i++) run.step({ ...still, yaw: told.back.yaw });
  assert.ok(run.body.pos[1] / METRE > wayY(-run.body.pos[2] / METRE) - 60, 'a feather is under them');
});
test('the hook bites a halo', () => {
  const world = new World(), s = 3 * PERIOD - 35, at = [wayX(s), wayY(s) + 12 + 104, -s], from = [wayX(s - 60), wayY(s - 60) + 40, -(s - 60)].map((v) => v * METRE), hook = new Hook();
  hook.throw(from, unit(sub(mul(at, METRE), from)));
  for (let i = 0; i < 200 && hook.state === 'flying'; i++) hook.tick(world, {}, 0.01);
  assert.equal(hook.state, 'bitten');
  assert.ok(length(sub(hook.claw, mul(at, METRE))) < 12 * METRE && THROW > 0);
});
