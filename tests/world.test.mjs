// The ground that is hopped over and the net that is surfed.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { METRE } from '../src/body.js';
import { KINDS, depth, kindOf, middle, platforms } from '../src/map.js';
import { Player } from '../src/player.js';
import { Track, gutter } from '../src/ramps.js';
import { World } from '../src/world.js';

const keys = (...codes) => { const down = new Set(codes); return { down, hit: new Set(), axis: (a, b) => down.has(a) - down.has(b) }; };

test('no two regions of a kind lie side by side, and all of them are near', () => {
  const near = new Set();
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) assert.notEqual(kindOf(i, j), kindOf(i + a, j + b));
    if (Math.max(Math.abs(i), Math.abs(j)) < 3) near.add(kindOf(i, j));
  }
  assert.equal(near.size, KINDS);
});
test('the shallows are level round every landmark, and go on without a step', () => {
  for (const [i, j] of [[0, 0], [3, -2], [-5, 4]]) {
    const [x, z] = middle(i, j), y = depth(x, z);
    for (let a = 0; a < 6.3; a += 0.3) assert.ok(Math.abs(depth(x + 425 * Math.cos(a), z + 425 * Math.sin(a)) - y) < 1e-9);
  }
  for (let k = 0; k < 20000; k++) { const x = k * 0.7 - 6000, z = k * 0.31 - 2500; assert.ok(Math.abs(depth(x + 0.7, z + 0.31) - depth(x, z)) < 0.35, `${x} ${z}`); }
});
test('a place is the same whenever one comes back to it', () => {
  const was = JSON.stringify(platforms(3, -8));
  for (let i = 0; i < 90; i++) for (let j = 0; j < 80; j++) platforms(i, j);
  assert.equal(JSON.stringify(platforms(3, -8)), was);
});
test('one hops over the ground in every direction, and nothing there stops one', () => {
  const world = new World();
  let pads = 0, wet = 0;
  for (let k = 0; k < 120; k++) {
    const player = new Player(world, {}), a = k * 0.77, x = 220 + 91 * k, z = 230 - 57 * k, v = 7 + (k % 20), hands = keys('Space', 'KeyW');
    player.put([x, depth(x, z) + 3, z], [Math.sin(a) * v, 0, -Math.cos(a) * v], a);
    for (let i = 0; i < 400; i++) {
      const was = player.speed;
      player.play(0.01, hands, (t) => { if (t.hop) pads++; if (t.wade) wet++; });
      // A slope that leads up stands on it here and there: who runs into the side of one is slowed.
      if (player.body.surf) break;
      assert.ok(player.speed > was * 0.45, `${k}, tick ${i}: ${was} to ${player.speed} at ${player.at}`);
    }
  }
  console.log(`${Math.round((100 * pads) / (pads + wet))}% of hops, straight on and unaimed, met a platform`);
  assert.ok(pads / (pads + wet) > 0.4);
});
test('no two climbs that meet at a crossing lie in one another', () => {
  const { net } = new World();
  let n = 0;
  for (let k = 0; k < 2; k++) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (const low of net.part(2, i, j, k)) {
    const end = low.rings.at(-1).at;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const high of net.part(2, a, b, k + 1)) assert.ok(Math.hypot(...high.rings[0].at.map((v, c) => v - end[c])) > 60, `${i} ${j} ${k} and ${a} ${b}`);
    n++;
  }
  assert.ok(n > 80);
});
test('who stands still and holds W and Space gets going', () => {
  const world = new World(), player = new Player(world, {}), hands = keys('KeyW', 'Space'), p = platforms(4, 5).find((q) => q.size === 2) ?? platforms(4, 5)[0];
  player.put([p.x, p.y + 0.05, p.z], [0, 0, 0]);
  let hops = 0;
  for (let i = 0; i < 300; i++) player.play(0.01, hands, (t) => { if (t.hop) hops++; });
  assert.ok(hops >= 1 && Math.hypot(player.at[0] - p.x, player.at[2] - p.z) > 12, `${hops} hops, ${player.at} from ${[p.x, p.z]}`);
});
test('every slope and climb about the start carries who stays on it from the ground to the next storey', () => {
  const world = new World();
  let up = 0, all = 0;
  for (const part of [[0, 0, 0, 0], [1, 0, 0, 0], [2, 0, 0, 0], [2, 1, 0, 0], [2, 0, 1, 0], [2, 0, 0, 1], [2, 1, 0, 1], [2, 1, 1, 1], [2, 0, 0, 2], [2, 0, 1, 2]]) for (const track of world.net.part(...part)) if (track.rises) for (const side of [-1, 1]) {
    const r = track.rings[4], player = new Player(world, {}), hands = keys();
    let far = 0, off_ = 0, trail = [];
    player.put(r.at.map((v, k) => v + r.on[k] * 4 + (k === 1 ? 1 : 0) + r.out[k] * side * 1.5), r.on.map((v) => v * 12));
    for (let i = 0; i < 2400; i++) {
      const at = player.at, n = track.nearest(at), { vel } = player.body;
      hands.down.clear();
      if (n) {
        far = Math.max(far, n.s);
        const off = (at[0] - n.at[0]) * n.out[0] + (at[2] - n.at[2]) * n.out[2], yaw = Math.atan2(vel[0], -vel[2]);
        player.look.yaw = player.yawWas = yaw;
        // The strafe key into the face one is over, as long as one is low on it.
        if (Math.abs(off) > n.w * 0.4) hands.down.add((Math.cos(yaw) * n.out[0] + Math.sin(yaw) * n.out[2]) * off > 0 ? 'KeyA' : 'KeyD');
        off_ = 0;
        if (i % 25 === 0) trail.push(`${n.s | 0} m: ${off.toFixed(0)} of ${n.w.toFixed(0)} aside, ${(n.at[1] - at[1]).toFixed(0)} under, ${player.speed | 0}${player.body.surf ? '*' : ''}`);
      } else if (++off_ > 80) break;
      player.play(0.01, hands, () => {});
    }
    all++;
    if (far > track.long - 60) up++; else console.log(`${part} side ${side}: ${far | 0} of ${track.long | 0} m\n  ${trail.slice(-12).join('\n  ')}`);
  }
  console.log(`${up} of ${all} rode up to the end`);
  assert.ok(all > 20 && up >= all * 0.93);
});
test('no crease holds anyone, whatever they press, and a rope does', () => {
  const world = new World(), track = new Track({ path: (t) => { const a = t * 5; return { at: [Math.cos(a) * 90, 160 - 120 * t, Math.sin(a) * 90], out: [Math.cos(a), 0, Math.sin(a)] }; }, profile: () => gutter(9, 16) });
  world.marks[0] = { tracks: [track], reach: 120 };
  const held = [];
  for (let n = 0; n < 240; n++) {
    const r = track.rings[3 + ((n * 7) % (track.count - 8))], player = new Player(world, {}), hands = keys(...[[], ['KeyW'], ['KeyA'], ['KeyD']][n % 4]);
    player.put([r.at[0], r.at[1] + depth(0, 0) + 1, r.at[2]], [0, 0, 0], n * 1.7);
    let from = player.at, since = 0;
    for (let i = 0; i < 700; i++) {
      player.play(0.01, hands, () => {});
      if (player.body.ground || Math.hypot(...player.at.map((v, k) => v - from[k])) > 0.3) { from = player.at; since = 0; } else if (++since > 100) { held.push(`${n} at ${from}`); break; }
    }
  }
  assert.deepEqual(held, []);
  // Hung on a rope one may hang.
  const player = new Player(world, {}), hands = keys('Mouse0');
  player.put([300, 60, 300], [0, 0, 0]);
  Object.assign(player.hook, { state: 'bitten', claw: [300, 70, 300].map((v) => v * METRE), long: null });
  for (let i = 0; i < 1500; i++) player.play(0.01, hands, () => {});
  const was = player.at;
  for (let i = 0; i < 200; i++) player.play(0.01, hands, () => {});
  assert.ok(Math.hypot(...player.at.map((v, k) => v - was[k])) < 1, `${was} to ${player.at}`);
});
test('a body never comes to be nowhere, whatever is pressed', () => {
  const world = new World(), player = new Player(world, { jump: 2, dash: 2, slow: 1, wings: 2 }), codes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'Mouse0', 'Mouse2'];
  let s = 7;
  const roll = () => (s = (s * 48271) % 2147483647) / 2147483647, hands = keys();
  player.put([300, 40, 300], [0, 0, 0]);
  for (let i = 0; i < 12000; i++) {
    if (i % 20 === 0) { hands.down.clear(); for (const c of codes) if (roll() < 0.4) { hands.down.add(c); hands.hit.add(c); } player.turn((roll() - 0.5) * 800, (roll() - 0.5) * 200, 4); }
    player.play(0.01, hands, () => {});
    assert.ok(player.body.pos.every(Number.isFinite) && player.at[1] > depth(player.at[0], player.at[2]) - 3, `tick ${i}: ${player.at}`);
  }
  assert.ok(METRE > 39);
});
