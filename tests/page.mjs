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
  await page.goto('http://127.0.0.1:8000/irij/');
  await page.waitForFunction(() => globalThis.irij || !document.getElementById('wrong').hidden);
  assert.equal(await page.locator('#wrong').textContent(), '');
  await page.waitForFunction(() => { const { queue, asked, built } = irij.world.ground; return built.size > 0 && queue.length === 0 && asked.size === 0; });
  await page.screenshot({ path: 'pictures/title.png' });

  // Where the page says there is only air, so that no ground is made, the card says so too.
  const air = await page.evaluate(async () => {
    const from = (f) => import(new URL(`src/${f}`, location.href)), { FIELD, PITCH, empty, isle, rideAt } = await from('field.js'), { COVER, cover, program, settled } = await from('gl.js');
    const gl = document.createElement('canvas').getContext('webgl2'), N = 400, R = 30;
    gl.getExtension('EXT_color_buffer_float');
    // And places on the islands' great rides, ten metres over their faces, that have to have been cut free.
    const rides = [];
    for (let y = 0; y < 2; y++) for (let x = -2; x < 2; x++) for (let z = -2; z < 2; z++) for (const k of [0, 1]) { const it = isle(k, [x, y, z]); if (it) for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) { const p = rideAt(it, t); rides.push(p.at.map((v, c) => v + p.up[c] * 10)); } }
    const M = 200;
    const at = Array.from({ length: N }, (_, i) => i >= M ? rides[Math.floor(((i - M) * rides.length) / (N - M))] : [((i * 0.7548) % 1) * 9000 - 4500, ((i * 0.5698) % 1) * 7000 - 3500, ((i * 0.6180) % 1) * 9000 - 4500]), home = at.map((p) => p.map((v) => Math.floor(v / PITCH)));
    const it = program(gl, COVER, `${FIELD} uniform highp sampler2D at; out vec4 d; void main() { vec4 p = texelFetch(at, ivec2(gl_FragCoord.x, 0), 0), h = texelFetch(at, ivec2(gl_FragCoord.x, 1), 0); d = vec4(world(ivec3(h.xyz), p.xyz).d, 0.0, 0.0, 1.0); }`);
    await settled(gl, [it]);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    const t = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, N, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, N, 1);
    gl.useProgram(it.p);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, N, 2);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, 2, gl.RGBA, gl.FLOAT, new Float32Array([...at.flatMap((p, i) => [...p.map((v, k) => v - home[i][k] * PITCH), 0]), ...home.flatMap((h) => [...h, 0])]));
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    gl.uniform1i(it.at.at, 0);
    cover(gl);
    const seen = new Float32Array(N * 4);
    gl.readPixels(0, 0, N, 1, gl.RGBA, gl.FLOAT, seen);
    const free = at.slice(0, M).map((p, i) => [empty(...p, R), seen[i * 4]]), tight = Math.min(...at.slice(M).map((_, i) => seen[(M + i) * 4]));
    return { tight, air: free.filter(([e]) => e).length, near: free.filter(([e]) => !e).length, least: Math.min(...free.filter(([e]) => e).map(([, d]) => d)) };
  });
  console.log(air);
  assert.ok(air.air > 40 && air.near > 20 && air.least > 20, 'no island stands where the page says there is none');
  assert.ok(air.tight > 8, 'every ride is clear of its island');

  // Let fall on the pyramid by the start, hands off.
  const ride = await page.evaluate(async () => {
    const { run, world, view, METRE } = irij, { still } = await import(new URL('src/body.js', location.href)), turn = () => new Promise((r) => { setTimeout(r); }), tend = world.tend.bind(world);
    view.draw = () => {};
    world.tend = () => {};
    run.body.pos = [1000, 720, -800].map((v) => v * METRE);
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
  assert.ok(ride.rode > 50 && ride.top > 2000 && ride.stood < 20, 'a face of the pyramid is a surf');
  assert.deepEqual(wrong, []);
} finally { await browser.close(); }
