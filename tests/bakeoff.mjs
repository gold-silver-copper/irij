// Each of the ten in a real browser: it starts, is played with the hands of
// someone who only presses things, begins again, and nothing goes wrong.

import assert from 'node:assert/strict';
import { mkdirSync, readdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

mkdirSync('pictures', { recursive: true });
const games = readdirSync('bakeoff').filter((d) => /^\d\d-/.test(d)), bad = [];
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const name of games) {
    // Small, for a graphics card that is not one.
    const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), wrong = [];
    page.setDefaultTimeout(120000);
    page.on('pageerror', (e) => wrong.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) wrong.push(`${r.status()} ${r.url()}`); });
    try {
      await page.goto(`http://127.0.0.1:8000/bakeoff/${name}/`);
      await page.waitForFunction(() => globalThis.game?.wrong || globalThis.game?.frames > 2);
      await page.locator('#title button').click();
      await page.waitForFunction(() => globalThis.game.wrong || globalThis.game.steps > 60);
      for (const key of ['w', 'd', 'Space', 'a']) { await page.keyboard.down(key); await page.mouse.down(); await page.waitForTimeout(1200); await page.mouse.up(); await page.keyboard.up(key); }
      await page.screenshot({ path: `pictures/${name}.png` });
      const was = await page.evaluate(() => game.steps);
      await page.keyboard.press('r');
      await page.waitForFunction((n) => globalThis.game.wrong || globalThis.game.steps > n + 60, was);
      wrong.push(...await page.evaluate(() => (game.wrong ? [game.wrong] : [])));
    } catch (e) { wrong.push(e.message.split('\n')[0]); }
    console.log(name, wrong.length ? wrong.slice(0, 4) : 'plays');
    if (wrong.length) bad.push(name);
    await page.close();
  }
} finally { await browser.close(); }
assert.equal(games.length, 10);
assert.deepEqual(bad, []);
