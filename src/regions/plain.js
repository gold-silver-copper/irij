// A region with next to nothing in it: what one is made of, and what stands in
// for one that is not there yet.

import { Track, gutter } from '../ramps.js';
import { Shape, circle, solids } from './tools.js';

export const plain = (id, name, hue = 0.55) => {
  const c = (l, s = 0.5, h = hue) => [0, 8, 4].map((n) => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); });
  return {
    id, name,
    /** Where one is set down who begins here, from the middle and over its shallows, and the way one looks: x, y, z, yaw, pitch. */
    start: [0, 60, 210, 0, -0.08],
    /** What the far fades into; the way to the sun; eight colours the shaders have as inks[0] to inks[7], the first the region's light. */
    haze: c(0.72, 0.35), sun: [0.4, 0.35, -1], inks: [c(0.75, 1), c(0.28), c(0.4), c(0.9, 0.4), c(0.2), c(0.6, 0.6), c(0.5, 0.9, hue + 0.4), c(0.97)],
    /** What `haze` turns into as the region wakes, if it does. */
    dawn: null,
    /** How many sides a step, a stone and a plate have; how far round the landmark no platforms stand (m). */
    sides: [6, 6, 6], clear: 45,
    /** Helpers for the shaders below, and then those: each gives a colour as it is shown. */
    glsl: '',
    /** `d` the way one looks. The band by the horizon goes over into the haze by itself. */
    sky: 'vec3 sky(vec3 d) { return mix(haze, inks[2], smoothstep(0.0, 0.7, d.y)); }',
    /** The shallows between the platforms: place, normal, way one looks, how far off. */
    floor: 'vec3 shallows(vec3 p, vec3 n, vec3 d, float t) { return mix(inks[1], inks[2], 0.5 + 0.5 * sin(noise(p.xz * 0.15 + time * 0.1) * 9.0)) + pow(1.0 - abs(d.y), 6.0) * (haze - inks[1]) * 0.6; }',
    /** A platform: `q` where on it, metres from its middle, `rim` metres in from the edge of the top, below 0 on the skirt down to about -2; `size` 0 a step, 1 a stone, 2 a plate; `seed` 0 to 1; `lit` 1 when just hopped on, dying away. */
    pad: 'vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) { vec3 c = rim < 0.0 ? inks[4] : mix(inks[3], inks[5], 0.4 * seed); c = mix(c, inks[7], edge(0.16 - abs(rim - 0.08)) * 0.9); return c + inks[0] * lit * (0.5 + 0.5 * edge(0.1 - abs(fract(length(q) - lit * 3.0) - 0.5))); }',
    /** A ramp: `across` metres from its middle line along the face, `s` along it, `lip` in from its edge; `kind` as the track has it, `under` 1 on the back, `rises` 1 where light carries one along +s. */
    ramp: `vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
      vec3 c = mix(inks[5], inks[2], 0.5 - 0.5 * n.x) * (under > 0.5 ? 0.5 : 1.0);
      c = mix(c, inks[7], 0.8 * lines(s, 10.0, 0.3) + edge(0.3 - lip) + 0.8 * edge(0.2 - across));
      return c + inks[0] * rises * pow(fract((s - time * 60.0) / 70.0), 7.0);
    }`,
    /** All meshes, the landmark's and the strewn ones: `paint` is what they were given, `seed` the one's own. */
    solid: 'vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) { return mix(inks[4], inks[3], (0.5 + 0.5 * dot(n, sun)) * (0.6 + 0.4 * paint.x)) + inks[0] * awake * paint.y; }',
    /** For what moves but is only seen: `vec3 moved(vec3 p, inout vec3 n, vec4 paint, float seed)` gives a mesh's corner its place before it is made larger and turned; `time`, `beat`, `awake` and `hash` are there. Left out, all stands still. */
    move: null,
    /**
     * Once, when the region is first come near; may be async and has to let the page breathe.
     * `meshes` by name; the `landmark` as a list of them about the middle of the region, y 0 the
     * shallows there; `tracks` and `near` what can be ridden and met there; `reach` how far out
     * any of it goes (m, under 420); `beacon` the place to be touched, from `touch` metres away or 9. Steps to be hopped on are
     * given by `under(p, middle)`: the platform `{ x, y, z, r, size, kind, seed }` under a place, both in
     * the world's metres, or null.
     */
    async build() {
      const post = new Shape().loft([circle(0, -3, 0, 16, 8), circle(0, 60, 0, 11, 8), circle(0, 140, 0, 7, 8), circle(0, 168, 0, 0.1, 8)], (i) => [i / 3, i === 3 ? 1 : 0, 0, 0]);
      const spiral = new Track({ path: (t) => { const a = t * 9, r = 34 + 40 * t; return { at: [Math.cos(a) * r, 150 - 146 * t ** 0.9, Math.sin(a) * r], out: [Math.cos(a), 0, Math.sin(a)] }; }, profile: (s, left) => gutter(5, 20 * Math.min(1, (left + 4) / 40)) });
      const lift = new Track({ rises: true, path: (t) => { const a = 2.2 - t * 7; return { at: [Math.cos(a) * 110, 4 + 158 * t, Math.sin(a) * 110], out: [Math.cos(a), 0, Math.sin(a)] }; }, profile: () => gutter(8, 14) });
      return { meshes: { post: post.mesh, stub: new Shape().box([0, 2, 0], [2, 4, 2], [0.5, 0, 0, 0]).mesh }, landmark: [{ mesh: 'post', x: 0, y: 0, z: 0 }], tracks: [spiral, lift], near: solids(post.triangles), reach: 150, beacon: [0, 172, 0] };
    },
    /** What stands about, for a square of the ground `side` wide from `x`, `z`: each `{ mesh, x, y, z, yaw, scale, seed }` in the world's metres. `r()` a die. Nothing one could be stopped by. */
    strew: (r, x, z, side) => Array.from({ length: 4 }, () => ({ mesh: 'stub', x: x + r() * side, y: -1, z: z + r() * side, yaw: r() * 6, scale: 0.6 + r(), seed: r() })),
    /** Once a frame while one is in it, or nothing: `each({ at, vel, dt, say, store })`, metres from its middle; `say(text, seconds)` shows words, `store` is kept between visits. Four numbers of its own, `own`, reach every shader as a vec4 of that name. */
    each: null, own: [0, 0, 0, 0],
    /** Its music, or nothing: `play({ speed, air, surf, chain, at, awake })` once a frame, `hop(n, size)` at the n-th hop in a row, `hush()`, and `beat`, 0 to 1 on every beat. `out` is turned up and down from outside. */
    voice: null,
  };
};
