// The page in a real browser: it starts, builds the islands, and what is drawn
// there is what is ridden.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

mkdirSync('pictures', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  // Small, for a graphics card that is not one.
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), wrong = [];
  page.setDefaultTimeout(400000);
  page.on('pageerror', (e) => wrong.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  await page.goto('http://127.0.0.1:8000/hyper-surf/');
  await page.waitForFunction(() => globalThis.hyper || !document.getElementById('wrong').hidden);
  assert.equal(await page.locator('#wrong').textContent(), '');
  await page.waitForFunction(() => { const { queue, asked, built } = hyper.world.ground; return built.size > 0 && queue.length === 0 && asked.size === 0; });
  await page.screenshot({ path: 'pictures/title.png' });

  // Let fall on the red pyramid by the start, hands off.
  const ride = await page.evaluate(async () => {
    const { run, world, view, METRE } = hyper, { still } = await import(new URL('src/body.js', location.href)), turn = () => new Promise((r) => { setTimeout(r); }), tend = world.tend.bind(world);
    view.draw = () => {};
    world.tend = () => {};
    run.body.pos = [1000, 520, -820].map((v) => v * METRE);
    let rode = 0, top = 0, waits = 0, stood = 0;
    for (let i = 0; i < 520; i++) {
      do { tend(run.body.pos, run.body.vel); if (world.ready(run.body.pos, run.body.vel)) break; await turn(); } while (waits++ < 200000);
      run.step(still);
      if (run.body.surf) rode++;
      if (run.body.ground) stood++;
      top = Math.max(top, Math.hypot(...run.body.vel));
    }
    return { rode, stood, top, at: run.body.pos.map((v) => Math.round(v / METRE)), waits };
  });
  console.log(ride);
  assert.ok(ride.rode > 80 && ride.top > 2000 && ride.stood < 20, 'a face of the pyramid is a surf');
  assert.deepEqual(wrong, []);
} finally { await browser.close(); }
