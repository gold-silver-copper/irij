# hyper surf

One infinite world of fractals, explored with your own momentum. No score, no route, no timer, no finish.

A new version of a game written twice in Rust, now in plain JavaScript for the browser: ES modules and WebGL2, with
nothing to build or install.

    python3 -m http.server     # then http://localhost:8000

## What there is

The movement (Counter-Strike: Source's, step by step), the hook, and one grey place to try them in: a ramp wound down
round a column, each turn hung under the last. There are no fractals yet.

- `src/body.js` the movement, `src/solid.js` what it is swept through, `src/hook.js` the hook
- `src/run.js` the clock, `src/screw.js` the place, `src/render.js`, `src/sound.js`, `src/main.js` the page
- `tests/movement.test.mjs` the numbers the movement is held to
