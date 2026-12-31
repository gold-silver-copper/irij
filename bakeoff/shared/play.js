// What every one of the ten has alike: the title, the hands, the clock and the
// noise's switch. A game gives `play` its functions and is called back.

const $ = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const STYLE = `
* { box-sizing: border-box; margin: 0; }
html, body { height: 100%; overflow: hidden; background: #0b0c10; color: #fff; font: 16px/1.5 system-ui, sans-serif; }
canvas { position: fixed; inset: 0; width: 100%; height: 100%; display: block; }
#title { position: fixed; inset: 0; display: grid; place-content: end start; gap: 10px; padding: 7vmin; text-shadow: 0 1px 12px #000a; background: linear-gradient(#0000 40%, #0009); }
#title h1 { font-size: clamp(40px, 9vmin, 104px); font-weight: 700; line-height: 1; letter-spacing: -.04em; }
#title p { max-width: 46ch; line-height: 1.7; }
#title kbd { font: 600 13px/1 ui-monospace, monospace; padding: 4px 7px; margin-right: 6px; border: 1px solid #fff8; border-radius: 5px; white-space: nowrap; }
#title button { justify-self: start; padding: 12px 26px; border: 0; border-radius: 99px; background: #fff; color: #111; font: 700 18px system-ui, sans-serif; cursor: pointer; }
#title a { color: inherit; font-size: 14px; }
#say { position: fixed; left: 0; right: 0; top: 7vmin; text-align: center; font-size: clamp(18px, 3.4vmin, 34px); font-weight: 600; text-shadow: 0 1px 10px #000b; pointer-events: none; white-space: pre-line; }
#wrong { position: fixed; left: 12px; right: 12px; bottom: 12px; color: #ff9d8a; white-space: pre-wrap; }
.playing { cursor: none; }
.playing #title { display: none; }
`;

/**
 * Starts a page. `name`, `idea` (one sentence) and `keys` ([[key, what], ...])
 * are for the title. `setup(it)` may be async and gives the game:
 *   start()          a run begins, or begins again (R)
 *   step(dt, hands)  the world moves on by `dt`, always 1/120 s
 *   draw(dt, hands)  once a frame, also behind the title, where `it.playing` is false
 * `hands`: `down` (a Set of codes: 'KeyW', 'Space', 'Mouse0'), `hit` (those that went
 * down since the last step), `dx`, `dy` (mouse, since the last step; in `draw`, always 0),
 * `x`, `y` (the pointer, -1 to 1, y up; only without `lock`), `axis(plus, minus)`.
 * `it`: `canvas`, `playing`, `say(text)`, `sound()` (an AudioContext and its master
 * gain once playing and not muted, `{ ctx, out }`, or null), `store` (kept between visits).
 */
export async function play({ name, idea, keys, lock = true, setup }) {
  document.title = name;
  document.head.append($('style', { textContent: STYLE }));
  const canvas = $('canvas'), say = $('div', { id: 'say' }), go = $('button', { type: 'button', textContent: 'Play' }), wrong = $('div', { id: 'wrong' });
  const controls = $('p', {}, ...[...keys, ['R', 'again'], ['M', 'sound']].flatMap(([k, what]) => [$('kbd', { textContent: k }), `${what}   `]));
  document.body.append(canvas, say, $('div', { id: 'title' }, $('h1', { textContent: name }), $('p', { textContent: idea }), controls, go, $('a', { href: '../', textContent: 'All ten' })), wrong);
  const fail = (e) => { wrong.textContent = String(e?.stack ?? e); globalThis.game = { ...globalThis.game, wrong: String(e) }; };
  addEventListener('error', (e) => fail(e.error ?? e.message));
  addEventListener('unhandledrejection', (e) => fail(e.reason));

  const slot = `irij-bakeoff:${location.pathname}`;
  let kept = {}, audio = null, mute = false;
  try { kept = JSON.parse(localStorage.getItem(slot)) ?? {}; } catch { /* Nothing is kept then. */ }
  const it = {
    canvas, playing: false,
    say: (text = '') => { if (say.textContent !== text) say.textContent = text; },
    sound: () => (it.playing && !mute ? audio : null),
    store: new Proxy(kept, { set(o, k, v) { o[k] = v; try { localStorage.setItem(slot, JSON.stringify(o)); } catch { /* As above. */ } return true; } }),
  };
  const down = new Set(), hit = new Set(), hands = { down, hit, dx: 0, dy: 0, x: 0, y: 0, axis: (plus, minus) => down.has(plus) - down.has(minus) };
  let dx = 0, dy = 0, begun = false, last = performance.now(), owed = 0;
  const game = await setup(it);
  globalThis.game = { it, game, hands, frames: 0, steps: 0 };

  const enter = (on) => {
    it.playing = on;
    document.body.classList.toggle('playing', on);
    down.clear(); hit.clear(); dx = dy = 0;
    go.textContent = 'Go on';
    if (on) {
      if (!audio) { const ctx = new AudioContext(), out = new GainNode(ctx, { gain: 0.5 }); out.connect(new DynamicsCompressorNode(ctx)).connect(ctx.destination); audio = { ctx, out }; }
      if (!begun) { begun = true; game.start(); }
    }
    on && !mute ? audio?.ctx.resume() : audio?.ctx.suspend();
  };
  go.onclick = async () => {
    if (!lock) { enter(true); return; }
    try { await canvas.requestPointerLock({ unadjustedMovement: true }); } catch { try { await canvas.requestPointerLock(); } catch { /* Asked again too soon after Escape: the title stays. */ } }
  };
  document.addEventListener('pointerlockchange', () => { if (lock) enter(document.pointerLockElement === canvas); });
  const press = (code) => { if (!down.has(code)) hit.add(code); down.add(code); };
  addEventListener('keydown', (e) => {
    if (!it.playing || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape' && !lock) enter(false);
    else if (e.code === 'KeyR') game.start();
    else if (e.code === 'KeyM') { mute = !mute; mute ? audio.ctx.suspend() : audio.ctx.resume(); }
    else press(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => { down.clear(); if (!lock && it.playing) enter(false); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousedown', (e) => { if (it.playing) press(`Mouse${e.button}`); });
  addEventListener('mouseup', (e) => down.delete(`Mouse${e.button}`));
  addEventListener('mousemove', (e) => { if (!it.playing) return; dx += e.movementX; dy += e.movementY; hands.x = (e.clientX / innerWidth) * 2 - 1; hands.y = 1 - (e.clientY / innerHeight) * 2; });

  const STEP = 1 / 120;
  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (it.playing) {
      owed += dt;
      const n = Math.floor(owed / STEP + 1e-9);
      for (let k = 0; k < n; k++) {
        hands.dx = dx / n; hands.dy = dy / n;
        game.step(STEP, hands);
        hit.clear();
        globalThis.game.steps++;
      }
      if (n) { dx = dy = 0; owed -= n * STEP; }
      hands.dx = hands.dy = 0;
    }
    game.draw(dt, hands);
    globalThis.game.frames++;
  });
}
