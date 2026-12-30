// The page in a real browser: it starts, builds the world, and what is drawn
// there is what is stood on and ridden.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

mkdirSync('pictures', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  // Small, for a graphics card that is not one.
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), wrong = [];
  page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => wrong.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  await page.goto('http://127.0.0.1:8000/hyper-surf/');
  await page.waitForFunction(() => globalThis.hyper || !document.getElementById('wrong').hidden);
  assert.equal(await page.locator('#wrong').textContent(), '');
  await page.waitForFunction(() => { const { run, world } = hyper; return world.queue.length === 0 && world.asked.size === 0 && world.ready(run.body.pos, run.body.vel); });
  await page.screenshot({ path: 'pictures/title.png' });

  const found = await page.evaluate(async () => {
    const { run, world, METRE } = hyper, { still } = await import(new URL('src/body.js', location.href)), turn = () => new Promise(requestAnimationFrame);
    const r = [0.5, 0.5, 0.5], down = (x, z) => { const t = world.trace([x * METRE, 60 * METRE, z * METRE], [0, -180 * METRE, 0], r.map((v) => -v), r); return t.fraction < 1 ? { y: t.end[1] / METRE, n: t.normal[1] } : null; };
    // A close net of drops over the crest and the first of the fall: no hole anywhere.
    const holes = [];
    for (let x = -10; x <= 4; x += 0.7) for (let z = 3; z > -50; z -= 0.7) if (!down(x, z)) holes.push([x, z]);
    const crest = down(0, 1), fall = down(0, -30);
    // Off the edge and down, the world built as it goes.
    run.again();
    let top = 0, lost = 0, waits = 0;
    for (let i = 0; i < 700; i++) {
      while (!world.ready(run.body.pos, run.body.vel) && waits++ < 5000) await turn();
      const was = run.body.speed;
      run.step({ ...still, pitch: 0, fwd: 1 });
      top = Math.max(top, run.body.speed);
      if (run.body.pos[1] / METRE > -230) lost = Math.max(lost, was - run.body.speed);
    }
    return { holes: holes.slice(0, 5), crest, fall, top, lost, down: -run.body.pos[1] / METRE, waits };
  });
  console.log(found);
  assert.deepEqual(found.holes, []);
  assert.ok(Math.abs(found.crest.y - 1) < 0.1 && found.crest.n > 0.99, 'the crest is level, a metre up');
  assert.ok(found.fall.n < 0.7, 'the fall is too steep to stand on');
  assert.ok(found.down > 100 && found.top > 1500, 'it went over and down');
  assert.ok(found.lost < 60, 'no seam on the way took its speed');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'pictures/ride.png' });
  assert.deepEqual(wrong, []);
} finally { await browser.close(); }
