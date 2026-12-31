# irij

An open world without end to bunnyhop and surf through, in the browser. No score, no timer, no finish.

*Irij*, from Slavic \*jьrьjь, is the country beyond the clouds where the birds go for the winter.

A new version of a game written twice in Rust, now in plain JavaScript for the browser: ES modules and WebGL2, with
nothing to build or install.

    python3 -m http.server     # then http://localhost:8000

## What there is

The movement is Counter-Strike: Source's, step by step. Hold Space, and the ground is a bhop course in every direction:
stones of three sizes over shallows. Who misses one wades, and loses a little speed and the count of their hops. Above it
hangs a net of surf ramps in four storeys, up to some 1100 m. Slopes of light lead into it and carry who rides them. The
left mouse button throws a hook.

Eleven regions, 1.4 km wide each, repeat for ever, no two of a kind side by side. Each has a look and music of its own, a
landmark with rides that no other has, and a beacon. Touch it, and the region wakes and gives something that is kept: a
second jump, a dash, slower time or a stronger strafe.

- `src/body.js` the movement, `src/solid.js` what it is swept through, `src/hook.js` the hook, `src/powers.js` what is won,
  `src/player.js` all of them together
- `src/map.js` the ground and the regions' places, `src/ramps.js` the tracks and the net, `src/world.js` all that is met
- `src/view.js` the picture, `src/gl.js`; `src/sound.js`, `src/main.js` the page
- `src/regions/` the regions. `plain.js` says what one is made of, `tools.js` helps to build it, `index.js` has their order
- `tests/movement.test.mjs` the numbers the movement is held to, `tests/world.test.mjs` the ground and the net,
  `tests/regions.test.mjs` every landmark's rides, `tests/page.mjs` the page in a real browser

`?in=wave` begins in a region, by its file's name.

## Where it comes from

It grew out of [Hyper Surf](LICENSE-MIT), (c) 2026 zombkit, whose movement in turn began with Jan Hohenheim's
[bevy_ahoy](https://github.com/janhohenheim/bevy_ahoy). Both are under the MIT licence, and so is this, or under Apache
2.0, as you like.
