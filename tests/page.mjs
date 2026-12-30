// The page in a real browser: it starts, another rides behind the menu, and
// the stone that is seen is the stone that is met.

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

  const apart = await page.evaluate(async () => {
    const from = (f) => import(new URL(`src/${f}`, location.href)), { FIELD, stone, wayX, wayY } = await from('field.js'), { COVER, cover, program, settled } = await from('gl.js');
    const gl = document.createElement('canvas').getContext('webgl2'), N = 256;
    gl.getExtension('EXT_color_buffer_float');
    const at = Array.from({ length: N }, (_, i) => { const s = 37 * i, r = (n) => ((i * n) % 1) * 2 - 1; return [wayX(s) + r(0.618) * 420, wayY(s) + 90 + r(0.755) * 260, -s]; });
    const it = program(gl, COVER, `${FIELD} uniform vec3 at[${N}]; out vec4 d; void main() { d = vec4(stone(at[int(gl_FragCoord.x)]), 0.0, 1.0); }`);
    await settled(gl, [it]);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, N, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, N, 1);
    gl.useProgram(it.p);
    gl.uniform3fv(it.at.at, at.flat());
    cover(gl);
    const seen = new Float32Array(N * 4);
    gl.readPixels(0, 0, N, 1, gl.RGBA, gl.FLOAT, seen);
    return at.map((p, i) => [stone(...p), seen[i * 4], p]).sort((a, b) => Math.abs(b[0] - b[1]) - Math.abs(a[0] - a[1]))[0];
  });
  console.log('farthest apart', apart);
  assert.ok(Math.abs(apart[0] - apart[1]) < 0.05, 'the stone met is the stone seen');

  await page.waitForTimeout(6000);
  await page.screenshot({ path: 'pictures/title.png' });
  for (const [name, stage] of [['dusk', 11], ['night', 20], ['dawn', 29]]) {
    await page.evaluate((k) => { const { other, METRE } = hyper; other.body.pos[2] = -(16 + 520 * k + 5) * METRE; other.back(); }, stage);
    await page.waitForTimeout(6000);
    await page.screenshot({ path: `pictures/${name}.png` });
  }
  const gone = await page.evaluate(() => -hyper.other.body.pos[2] / hyper.METRE);
  assert.ok(gone > 16 + 520 * 29 + 40, 'the other rides on');
  assert.deepEqual(wrong, []);
} finally { await browser.close(); }
