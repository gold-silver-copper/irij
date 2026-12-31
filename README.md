# irij

Fractal islands over a sea of cloud, for ever and in every direction, to be surfed. No score, no timer, no finish.

*Irij*, from Slavic \*jьrьjь, is the country beyond the clouds where the birds go for the winter.

A new version of a game written twice in Rust, now in plain JavaScript for the browser: ES modules and WebGL2, with
nothing to build or install.

    python3 -m http.server     # then http://localhost:8000

## What there is

The movement (Counter-Strike: Source's, step by step), the hook, and the world: seventeen kinds of fractal, hung in the
air in storeys without end, up and down as well as to every side. Those with flat faces stand on a corner, so that every
upward face of them is a surf; their finest detail is paint, not holes. Threads of light run over what can be ridden.

Every island has a great ride of its own, cut through its stone: a corkscrew round it, a tube through it, a pipe in it to
swing in, or one great drop over it and a leap.

Feathers, ridges with two steep faces, lead between them. From the crossings some climb to the storey above, and the
light that goes up them carries who rides them; down them it is a fall of 900 m. Under every fourth storey lies a sea of
cloud, to fall through. No crease holds anyone. The hours lie side by side
over all of it: ride on, or up, and the evening becomes dusk, night or dawn.

The islands are one GLSL function, `src/field.js`. The graphics card cuts the ground near the player from it into
triangles, which are drawn and ridden alike, and marches rays through the same function for all that lies farther off.

- `src/body.js` the movement, `src/solid.js` what it is swept through, `src/hook.js` the hook, `src/run.js` the clock
- `src/field.js` the islands, `src/ground.js` the ground made from them, `src/feathers.js` the ways between
- `src/world.js` all that is met
- `src/render.js` the picture, `src/gl.js`; `src/sound.js`, `src/main.js` the page
- `tests/movement.test.mjs` the numbers the movement is held to, `tests/world.test.mjs` the ways between,
  `tests/page.mjs` the page in a real browser

## Where it comes from

It grew out of [Hyper Surf](LICENSE-MIT), (c) 2026 zombkit, whose movement in turn began with Jan Hohenheim's
[bevy_ahoy](https://github.com/janhohenheim/bevy_ahoy). Both are under the MIT licence, and so is this, or under Apache
2.0, as you like.
