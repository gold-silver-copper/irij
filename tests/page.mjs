// The page in a real browser: every region is built, no shader fails, and one
// can set off, hop and ride.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

mkdirSync('pictures', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  // Small, for a graphics card that is not one.
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), wrong = [];
  page.setDefaultTimeout(600000);
  page.on('pageerror', (e) => wrong.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) wrong.push(`${r.status()} ${r.url()}`); });
  await page.goto('http://127.0.0.1:8000/irij/');
  await page.waitForFunction(() => globalThis.irij?.frames > 2 || !document.getElementById('wrong').hidden);
  assert.equal(await page.locator('#wrong').textContent(), '');
  await page.waitForFunction(() => irij.world.marks.filter(Boolean).length === irij.regions.length || !document.getElementById('wrong').hidden);
  assert.equal(await page.locator('#wrong').textContent(), '');
  await page.screenshot({ path: 'pictures/title.png' });

  await page.locator('#play').click();
  await page.waitForFunction(() => irij.playing);
  await page.keyboard.down('w');
  await page.keyboard.down('Space');
  await page.waitForFunction(() => irij.steps > 700);
  const hops = await page.evaluate(() => irij.kept.chain);
  await page.keyboard.up('w');
  await page.keyboard.up('Space');
  assert.ok(hops > 1, `${hops} hops`);

  // Over the middle of every region, and its beacon lit.
  for (const id of await page.evaluate(() => irij.regions.map((r) => r.id))) {
    await page.evaluate(async (name) => {
      const { player, world, regions } = irij, k = regions.findIndex((r) => r.id === name), { kindOf, middle, depth } = await import(new URL('src/map.js', location.href));
      for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) if (kindOf(i, j) === k) { const [x, z] = middle(i, j), b = world.marks[k].beacon; player.put([x + b[0], depth(x, z) + b[1], z + b[2]], [0, 0, 0], 0); return; }
    }, id);
    await page.waitForFunction((name) => irij.kept.lit.includes(name), id);
    const n = await page.evaluate(() => irij.frames);
    await page.waitForFunction((was) => irij.frames > was + 3, n);
    await page.screenshot({ path: `pictures/${id}.png` });
  }
  assert.deepEqual(wrong, []);
} finally { await browser.close(); }
