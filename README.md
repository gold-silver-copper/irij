# hyper surf

One infinite world of fractals, explored with your own momentum. No score, no route, no timer, no finish.

A new version of a game written twice in Rust, now in plain JavaScript for the browser: ES modules and WebGL2, with
nothing to build or install.

    python3 -m http.server     # then http://localhost:8000

## What there is

The movement (Counter-Strike: Source's, step by step), the hook, and the world: a Mandelbrot set bent into a wave four
kilometres long, a Sierpinski tetrahedron under its neck, and past them sixteen kinds of fractal without end.

The world is one GLSL function, `src/field.js`. The graphics card cuts the ground near the player from it into
triangles, which are drawn and ridden alike, and marches rays through the same function for all that lies farther off.

- `src/body.js` the movement, `src/solid.js` what it is swept through, `src/hook.js` the hook, `src/run.js` the clock
- `src/field.js` the world, `src/ground.js` the ground made from it
- `src/render.js` the picture, `src/sky.js`, `src/moths.js`, `src/gl.js`; `src/sound.js`, `src/main.js` the page
- `tests/movement.test.mjs` the numbers the movement is held to, `tests/page.mjs` the world in a real browser
