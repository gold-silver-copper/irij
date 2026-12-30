# hyper surf

Surf feathers of light over a sea of cloud, between fractal cathedrals, for ever. No score, no timer, no finish.

A new version of a game written twice in Rust, now in plain JavaScript for the browser: ES modules and WebGL2, with
nothing to build or install.

    python3 -m http.server     # then http://localhost:8000

## What there is

The movement (Counter-Strike: Source's, step by step), the hook, and the world. The way is made of feathers, ridges with
two steep faces: each dips and rises to a leap, and the next begins under its end. Some have a second beside them, higher
and narrower. Who falls is caught by the cloud and given back over the feather they left. The hours go by along the way,
from evening through dusk and night to dawn.

- `src/body.js` the movement, `src/solid.js` what it is swept through, `src/hook.js` the hook, `src/run.js` the clock
- `src/field.js` the way and the stone round it, once for the graphics card and once for the body
- `src/feathers.js` what is surfed, `src/rider.js` one who rides by itself, behind the menu and in the tests
- `src/render.js` the picture, `src/gl.js`; `src/sound.js`, `src/main.js` the page
- `tests/movement.test.mjs` the numbers the movement is held to, `tests/world.test.mjs` that the world can be ridden,
  `tests/page.mjs` the page in a real browser
