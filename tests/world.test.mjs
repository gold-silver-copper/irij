// The ways and the cloud, without the islands, which need a graphics card.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { METRE, still } from '../src/body.js';
import { START } from '../src/feathers.js';
import { DECK } from '../src/field.js';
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
test('the cloud throws who falls into it over the ways again, and keeps their speed across', () => {
  const run = new Run(new World(), { pos: [700, 300, 700].map((v) => v * METRE), yaw: 0 });
  run.body.vel = [900, 0, 0];
  let top = -1e9, thrown = false;
  for (let i = 0; i < 1100; i++) { if (run.step(still).cloud) thrown = true; if (thrown) top = Math.max(top, run.body.pos[1] / METRE); }
  assert.ok(thrown && top > 120 && top < 220, `thrown to ${top}`);
  assert.ok(Math.abs(run.body.vel[0] - 900) < 1);
  assert.ok(run.body.pos[1] / METRE > DECK - 60);
});
test('who comes to rest in a crease is thrown out of it, the way they look', () => {
  const world = new World(), walls = solid([box([-1e4, -1e4, -1e4], [1e4, 0, 1e4])]), run = new Run({ trace: walls.trace, crease: world.crease }, { pos: [0, 100, 0], yaw: 0 });
  let out = false;
  for (let i = 0; i < 40; i++) { run.body.surf = [0.8, 0.6, 0]; run.body.ground = null; run.body.vel = [0, 0, 0]; out ||= world.crease(run.body, 0, 0.01); if (out) break; }
  assert.ok(out && run.body.vel[1] > 1000 && run.body.vel[2] < -500);
});
