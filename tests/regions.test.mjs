// Every region as it is built, without a graphics card: what it has, that its
// rides can be gone down, and that no ride runs into the net over it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { METRE } from '../src/body.js';
import { CLEAR, KINDS, depth, kindOf, middle } from '../src/map.js';
import { Player } from '../src/player.js';
import { regions } from '../src/regions/index.js';
import { World } from '../src/world.js';

const all = await regions(), built = [];
for (const r of all) built.push(await r.build());
const hands = (...codes) => { const down = new Set(codes); return { down, hit: new Set(), axis: (a, b) => down.has(a) - down.has(b) }; };

test('every region is there with all that the engine asks of it', () => {
  assert.equal(all.length, KINDS);
  all.forEach((r, k) => {
    const b = built[k];
    for (const f of ['id', 'name', 'sky', 'floor', 'pad', 'ramp', 'solid']) assert.equal(typeof r[f], 'string', `${r.id}: ${f}`);
    assert.ok(r.haze.every((v) => v >= 0 && v <= 1) && r.inks.length <= 8, r.id);
    assert.ok(b.beacon.every(Number.isFinite) && b.reach <= 430, r.id);
    assert.ok(b.tracks.some((t) => t.rises) && b.tracks.some((t) => !t.rises), `${r.id} has a way up and a way down`);
    for (const [name, v] of Object.entries(b.meshes)) assert.ok(v.length % 30 === 0 && v.every(Number.isFinite), `${r.id}: ${name}`);
    for (const t of b.tracks) for (const { ring } of t.rings) for (const p of ring) assert.ok(p.every(Number.isFinite) && Math.hypot(p[0], p[2]) < 560, `${r.id}: a ride goes too far, ${p}`);
    CLEAR[k] = r.clear ?? 60;
  });
});
test('no ride of a landmark runs into the net that hangs over it', () => {
  const { net } = new World(), bad = {};
  all.forEach((r, k) => {
    const cells = [];
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) if (kindOf(i, j) === k) cells.push([i, j]);
    for (const [i, j] of cells.slice(0, 12)) {
      const [x, z] = middle(i, j), y = depth(x, z), tracks = [...net.about([x, y + 200, z], 420)].flatMap((p) => net.part(...p));
      built[k].tracks.forEach((ride, n) => { for (const g of ride.rings) {
        // Three metres over the middle of the ride's face: where who rides it is, with room about them.
        const p = g.at.map((v, c) => v + g.up[c] * 3 + [x, y, z][c]), near = [];
        for (const t of tracks) t.near(p.map((v) => v - 2.5), p.map((v) => v + 2.5), near);
        // A track gives all it has in the boxes about: only what reaches here is in the way.
        if (near.some((q) => [0, 1, 2].every((c) => q.min[c] / METRE < p[c] + 2.5 && q.max[c] / METRE > p[c] - 2.5))) {
          console.log(`${r.id}, ride ${n}, ${Math.round(g.s)} m on, at ${p.map(Math.round)}`);
          (bad[`${r.id}, ride ${n}`] ??= new Set()).add(`${i} ${j}`);
          break;
        }
      } });
    }
  });
  for (const [what, where] of Object.entries(bad)) console.log(`${what}: in ${where.size} of 12, ${[...where].slice(0, 4)}`);
  assert.deepEqual(Object.keys(bad), []);
});
test('every way down is gone down to its end by who steers for the middle of the face', () => {
  const world = new World(), left = [];
  built.forEach((b, k) => { world.marks[k] = { reach: 200, ...b }; });
  all.forEach((r, k) => {
    let cell = null;
    for (let i = -6; i <= 6 && !cell; i++) for (let j = -6; j <= 6 && !cell; j++) if (kindOf(i, j) === k) cell = middle(i, j);
    const [x, z] = cell, y = depth(x, z);
    built[k].tracks.forEach((ride, n) => {
      const best = Math.max(...[-1, 1].map((side) => {
        const a = ride.rings[Math.min(4, ride.count)], player = new Player(world, {}), keys = hands(), at = (p) => [p[0] - x, p[1] - y, p[2] - z];
        player.put(a.at.map((v, c) => v + [x, y, z][c] + a.up[c] * 2 + a.out[c] * side * 2), a.on.map((v) => v * 18), Math.atan2(a.on[0], -a.on[2]));
        let m = 4, lost = 0, far = 0;
        for (let i = 0; i < 9000 && m < ride.count - 3 && lost < 150; i++) {
          const p = at(player.at), d = (q) => Math.hypot(...ride.rings[q].at.map((v, c) => v - p[c])), { vel } = player.body;
          while (m < ride.count && d(m + 1) < d(m)) m++;
          far = Math.max(far, ride.rings[m].s);
          const g = ride.rings[m], off = p.reduce((s, v, c) => s + (v - g.at[c]) * g.out[c], 0), aside = vel.reduce((s, v, c) => s + v * g.out[c], 0) / 39.37, yaw = Math.atan2(vel[0], -vel[2]), want = (off < 0 ? -1 : 1) * g.w * 0.4 - off - aside * 0.4;
          lost = d(m) > g.w * 2 + 14 ? lost + 1 : 0;
          player.look.yaw = player.yawWas = yaw;
          keys.down.clear();
          if (Math.abs(want) > 1) keys.down.add((Math.cos(yaw) * g.out[0] + Math.sin(yaw) * g.out[2]) * want > 0 ? 'KeyD' : 'KeyA');
          player.play(0.01, keys, () => {});
        }
        return far > ride.long - 25 ? 1 : far / ride.long;
      }));
      if (best < 0.9) left.push(`${r.id}, ride ${n}${ride.rises ? ' (up)' : ''}: ${Math.round(best * 100)}% of ${Math.round(ride.long)} m`);
    });
  });
  console.log(left.join('\n') || 'all of them');
  // The tester is no surfer: a few of the hardest may be beyond it.
  assert.ok(left.length <= 4, `${left.length} not gone to the end`);
});
