// The page in a real browser: it starts, draws the world, and rides.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

mkdirSync('pictures', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), wrong = [];
  page.on('pageerror', (e) => wrong.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  await page.goto('http://127.0.0.1:8000/hyper-surf/');
  await page.waitForFunction(() => globalThis.hyper);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'pictures/title.png' });
  await page.locator('#play').click();
  await page.locator('body.playing').waitFor();
  await page.keyboard.down('KeyW');
  for (const n of [1, 2, 3, 4]) { await page.waitForTimeout(700); await page.screenshot({ path: `pictures/ride-${n}.png` }); }
  const { down, speed } = await page.evaluate(() => ({ down: hyper.run.start.pos[1] - hyper.run.body.pos[1], speed: hyper.run.body.speed }));
  console.log({ down, speed });
  assert.ok(down > 100, 'it went off the deck and down');
  // On the ridge again, looking down the first turn, the hook thrown at a spar.
  await page.evaluate(() => { hyper.run.again(); Object.assign(hyper.look, { pitch: 0.35, yaw: hyper.run.start.yaw + 0.2 }); });
  await page.mouse.down();
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'pictures/hook.png' });
  assert.deepEqual(wrong, []);
} finally { await browser.close(); }
