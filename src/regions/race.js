// Paper Dunes: a land of cut card in morning light. A crane folded from one
// sheet, three hundred metres high, stands on a mountain of stacked layers; round
// it a slalom goes down through ribs of card, and a straight that is timed.
// Awake, the day turns to its last hour, the paper is lit from within and the
// crane beats its wings.

import { Track, gutter } from '../ramps.js';
import { voice } from './race-voice.js';
import { Shape, solids } from './tools.js';

const { sin, cos, PI, hypot, min, max, sqrt, floor, abs } = Math;
const mix = (a, b, t) => a + (b - a) * t, clamp = (x) => min(1, max(0, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);

/** The mountain's height, and which way the crane looks: between the net's ways that go over it. */
const TOP = 118, FACES = (112.5 * PI) / 180;
/** The rides: where they begin and how far they go round (radians), how far out and how high. */
export const RISE = { end: -1.528, round: 6.43, out: [217, 167], high: 236 }, SLALOM = { from: -1.028, round: 4.124, out: [194, 311], high: [208, 40] }, PLUNGE = { from: -0.908, round: 3.577, out: 128, high: 186, long: 357 };
/** The ground goes up and down by so much round a landmark: a climb begins under it, and who comes down is let go over it. */
const FOOT = -14, OVER = 17;
const at = (a, r, y) => [cos(a) * r, y, sin(a) * r];

export const rise = (t) => { const a = RISE.end - (1 - t) * RISE.round; return { at: at(a, mix(...RISE.out, smooth(0, 1, t)), FOOT + (RISE.high - FOOT) * (t < 0.92 ? t * 1.0417 : 1 - 6.51 * (1 - t) ** 2)) }; };
/** It swings from side to side of its round, and its end throws one at the sun. */
export const slalom = (t) => {
  const a = SLALOM.from + t * SLALOM.round, r = mix(...SLALOM.out, t), swing = 10 * sin(t * PI * 2 * 5) * smooth(0, 0.22, t) * smooth(1, 0.8, t);
  return { at: at(a, r + swing, mix(...SLALOM.high, 0.45 * t + 0.55 * smooth(-0.15, 1.05, t)) + 11 * smooth(0.86, 1.04, t) ** 2) };
};
/** Round the mountain first, then straight out and down. */
export const plunge = (t) => {
  const { from, round, out, high, long } = PLUNGE, bow = round * out, s = t * (bow + long), a = from + min(s, bow) / out, on = max(0, s - bow), p = at(a, out, 0);
  // Down to the ground between two bends, each long enough for the speed there.
  const fall = high - OVER, slow = 0.10, u = s / (bow + long), k = bow / (bow + long), steep = (fall - slow * bow) / (long * 0.80), pitch = (q) => slow + (steep - slow) * smooth(k - 0.06, k + 0.20, q) * smooth(1.10, 0.84, q);
  let y = 0; const n = 24; for (let i = 0; i < n; i++) y += pitch((u * (i + 0.5)) / n);
  return { at: [p[0] - sin(a) * on, high - (y * u * (bow + long)) / n, p[2] + cos(a) * on] };
};

const crane = (k = 1, y0 = 0) => {
  const body = new Shape(), wings = new Shape(), p = (x, y, z) => [x * k, y * k + y0, z * k];
  // How far a corner is from the two edges that meet across from it, so that every crease can be drawn.
  const fold = (s, a, b, c, tone, kind) => s.tri(a, b, c, [[tone, 1, 0, kind], [tone, 0, 1, kind], [tone, 0, 0, kind]]);
  for (const h of [1, -1]) {
    const tri = (s, a, b, c, tone, kind = 0) => (h > 0 ? fold(s, a, b, c, tone, kind) : fold(s, a, c, b, tone, kind)), S = p(0, 52, 17 * h), P = p(0, 88, 0), F = p(36, 62, 0), R = p(-36, 62, 0), K = p(0, -3, 0);
    tri(body, P, F, S, 0.95); tri(body, P, S, R, 0.8); tri(body, K, S, F, 0.55); tri(body, K, R, S, 0.45);
    // Neck, head and tail: long folds that end in a point.
    const n = p(29, 48, 10 * h), top = p(118, 178, 0), beak = p(149, 138, 0), t = p(-29, 48, 10 * h), tip = p(-128, 190, 0);
    tri(body, p(42, 70, 0), top, n, 0.9); tri(body, n, top, p(16, 26, 0), 0.6);
    tri(body, p(103, 158, 0), p(112, 165, 5 * h), beak, 0.7); tri(body, top, beak, p(112, 165, 5 * h), 1);
    tri(body, p(-42, 70, 0), t, tip, 0.85); tri(body, t, p(-16, 26, 0), tip, 0.55);
    const w = [[[31, 60, 7], [-31, 60, 7]], [[34, 86, 52], [-40, 80, 50]], [[24, 122, 106], [-40, 112, 100]], [[-6, 172, 166], [-22, 168, 160]]].map((e) => e.map(([x, y, z]) => p(x, y, z * h)));
    for (let i = 0; i < 3; i++) { const [[a, b], [c, d]] = [w[i], w[i + 1]]; tri(wings, a, c, b, 0.98 - 0.12 * i, 6); tri(wings, b, c, d, 0.78 - 0.06 * i, 6); }
  }
  return [body, wings];
};

/** The edge of a layer: a coast, and the smaller the layer the more it is a circle. */
const coast = (i, n, k) => { const u = i / 12, r = mix(134, 30, u ** 0.8), a = (k / n) * 2 * PI, w = 1 - 0.6 * u; return [cos(-a) * r * (1 + w * (0.13 * sin(3 * a + i * 0.5) + 0.06 * sin(7 * a - i * 0.9) + 0.03 * sin(16 * a + i))), sin(-a) * r * (1 + w * (0.13 * sin(3 * a + i * 0.5) + 0.06 * sin(7 * a - i * 0.9) + 0.03 * sin(16 * a + i)))]; };
const LAYER = TOP / 12;
/** The layers `from` to `to` of the mountain, with `n` corners each. */
const layers = (from, to, n, s = new Shape()) => {
  for (let i = from; i < to; i++) for (let k = 0; k < n; k++) {
    const [a, b] = [coast(i, n, k), coast(i, n, k + 1)], [c, d] = [coast(i + 1, n, k), coast(i + 1, n, k + 1)], lo = i ? i * LAYER : -6, hi = (i + 1) * LAYER, tone = i / 11, put = (q, y) => [q[0], y, q[1]];
    s.quad(put(a, lo), put(b, lo), put(b, hi), put(a, hi), [[tone, 0, 0, 1], [tone, 0, 0, 1], [tone, 1, 0, 1], [tone, 1, 0, 1]]);
    if (i < 11) s.quad(put(a, hi), put(b, hi), put(d, hi), put(c, hi), [[tone, 0, 1, 1], [tone, 0, 1, 1], [tone, 1, 1, 1], [tone, 1, 1, 1]]);
    else s.tri(put(a, hi), put(b, hi), [0, hi, 0], [[tone, 0, 1, 1], [tone, 0, 1, 1], [tone, 0.6, 1, 1]]);
  }
  return s;
};

/** Two ribs of card over a place of a track, that all but meet above it. */
function ribs(s, r, n) {
  const f = r.on, up = [0, 1, 0], out = r.out, high = 21 + 2 * sin(n * 1.7), wide = 21;
  for (const h of [1, -1]) {
    let last = null;
    for (let i = 0; i <= 9; i++) {
      const a = -0.95 + (i / 9) * 2.35, w = wide * cos(a) * (i > 7 ? 1.05 : 1), y = 6 + high * sin(a), thick = 1.5 * (1 - 0.75 * (i / 9)) + 0.25, p = (d, e) => [0, 1, 2].map((k) => r.at[k] + out[k] * h * (w + d * cos(a)) + up[k] * (y + d * sin(a)) + f[k] * e);
      const ring = [p(-thick, -0.35), p(thick, -0.35), p(thick, 0.35), p(-thick, 0.35)], u = i / 9;
      if (last) for (let k = 0; k < 4; k++) { const m = (k + 1) % 4, q = [last[k], last[m], ring[m], ring[k]], e = k === 0 || k === 2 ? [[u - 0.11, 0, 0, 2], [u - 0.11, 1, 0, 2], [u, 1, 0, 2], [u, 0, 0, 2]] : [[u, 0, 0, 2], [u, 0, 0, 2], [u, 0, 0, 2], [u, 0, 0, 2]]; if (h > 0) s.quad(...q, e); else s.quad(q[3], q[2], q[1], q[0], [e[3], e[2], e[1], e[0]]); }
      last = ring;
    }
  }
}

/** The sun: a sheet pleated and drawn round into a ring, about `c`, its axis along `f`. */
function sun(c, f, inner = 13, outer = 31, pleats = 40) {
  const s = new Shape(), l = hypot(f[0], f[2]), r = [-f[2] / l, 0, f[0] / l], up = [-f[0] * f[1] / l, l, -f[2] * f[1] / l];
  const p = (a, rad, d) => [0, 1, 2].map((k) => c[k] + (r[k] * cos(a) + up[k] * sin(a)) * rad + f[k] * d);
  for (let i = 0; i < pleats * 2; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / (pleats * 2)) * 2 * PI), z = i % 2 ? 1 : -1, tooth = (k) => outer * (k % 2 ? 1 : 0.93), t = i % 2 ? 1 : 0.72;
    s.quad(p(a, inner, -0.8 * z), p(b, inner, 0.8 * z), p(b, tooth(i + 1), 2.2 * z), p(a, tooth(i), -2.2 * z), [[t, 0, 0, 3], [t, 0, 1, 3], [t, 1, 1, 3], [t, 1, 0, 3]]);
  }
  return s;
}
/** A board for the clock over a place of the straight, seen from before and behind it. */
function board(s, r, y) {
  const f = [r.on[0], 0, r.on[2]].map((v, _, a) => v / hypot(a[0], a[2])), side = [-f[2], 0, f[0]], p = (a, b, d) => [r.at[0] + side[0] * a + f[0] * d, r.at[1] + y + b, r.at[2] + side[2] * a + f[2] * d], uv = (u, v) => [u, v, 0, 5];
  s.quad(p(-15, 0, -0.3), p(15, 0, -0.3), p(15, 10, -0.3), p(-15, 10, -0.3), [uv(0, 0), uv(1, 0), uv(1, 1), uv(0, 1)]);
  s.quad(p(15, 0, 0.3), p(-15, 0, 0.3), p(-15, 10, 0.3), p(15, 10, 0.3), [uv(0, 0), uv(1, 0), uv(1, 1), uv(0, 1)]);
  for (const a of [-20, 20]) { const q = p(a, 0, 0); s.box([q[0], r.at[1] / 2 + y / 2 - 5, q[2]], [0.8, r.at[1] + y + 20, 0.8], [0.4, 0, 0, 2]); s.quad(p(a, 8, 0), p(a * 0.7, 8, 0), p(a * 0.7, 9.2, 0), p(a, 9.2, 0), [0.4, 0, 0, 2]); }
}

/** A fan of blades, a paper hill with rays in it, and a small crane to fly. */
const reeds = () => { const s = new Shape(); for (let i = 0; i < 9; i++) { const a = i * 2.4, lean = 0.5 + 0.2 * (i % 3), h = 3.4 + (i * 7) % 4, d = [cos(a), sin(a)], w = [-d[1] * 0.17, d[0] * 0.17]; let last = null; for (let k = 0; k <= 4; k++) { const u = k / 4, q = [d[0] * lean * u * u * 3, h * u, d[1] * lean * u * u * 3], e = 1 - u * 0.94, now = [[q[0] - w[0] * e, q[1], q[2] - w[1] * e], [q[0] + w[0] * e, q[1], q[2] + w[1] * e]]; if (last) s.quad(last[0], last[1], now[1], now[0], [u, 0, 0, 4]); last = now; } } return s; };
const hill = () => { const s = new Shape(), n = 22; for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const r = 6.5 - j * 1.9, [a, b] = [i, i + 1].map((k) => (k / n) * PI), z = j * 0.7, p = (t, q) => [cos(t) * q, sin(t) * q * 0.62, z]; s.tri([0, 0, z], p(a, r), p(b, r), [[j / 2, 1, 0, 7], [j / 2, 0, 0, 7], [j / 2, 0, 0, 7]]); } return s; };

let line = null;
export default {
  start: [-230, 60, 560, 0.36, 0.17],
  id: 'race',
  haze: hex('#f6dcbb'), dawn: hex('#f29a66'), sun: [0.55, 0.42, -1],
  inks: ['#ffcc55', '#9a5a68', '#efb394', '#fffaf0', '#3d2443', '#e8442a', '#8f2030', '#ffe7cd'].map(hex),
  sides: [6, 8, 12], clear: 152,
  glsl: `
const float TAU = 6.2831853;
/** The grain of the sheet, close to. */
vec3 card(vec3 c, vec2 q, float t) { return c * (1.0 + (0.07 * noise(q * vec2(26.0, 9.0)) + 0.05 * noise(q * 3.0) - 0.06) * (1.0 - smoothstep(8.0, 60.0, t))); }
/** How far below the edge of a cloud of cut paper a place is; clouds come in groups of a few rounds on a level foot. */
float cloud(vec2 q, float row) { float i = floor(q.x), d = -9.0; for (float k = -1.0; k < 1.5; k++) { float j = mod(i + k, 36.0), g = hash(vec2(floor(j / 5.0), row)), m = mod(j, 5.0), r = g < 0.45 ? -1.0 : (0.75 - 0.22 * abs(m - 2.0)) * (0.8 + 0.5 * hash(vec2(j, row + 7.0))); d = max(d, r - length(vec2(q.x - i - k - 0.5, q.y * 1.25))); } return min(d, q.y + 0.12); }
int figure(float v, float place) { return int(mod(floor(v / place + 0.0001), 10.0)); }
/** One figure of a clock, p from 0,0 to 1,2. */
float digit(vec2 p, int n) {
  int m = int[10](119, 36, 93, 109, 46, 107, 123, 37, 127, 111)[n]; float o = 0.0, w = 0.13; vec2 q = abs(p - vec2(0.5, 1.0));
  for (int i = 0; i < 7; i++) { if ((m >> i & 1) == 0) continue; bool flat_ = i == 0 || i == 3 || i == 6; vec2 c = flat_ ? vec2(0.5, i == 0 ? 1.87 : i == 3 ? 1.0 : 0.13) : vec2(i == 1 || i == 4 ? 0.13 : 0.87, i < 3 ? 1.44 : 0.56), h = flat_ ? vec2(0.33, 0.10) : vec2(0.10, 0.40), e = abs(p - c) - h; o = max(o, edge(-max(e.x, e.y))); }
  return o;
}`,
  sky: `vec3 sky(vec3 d) {
    vec3 s = sun, side = normalize(cross(vec3(0.0, 1.0, 0.0), s)), up = cross(s, side), top = mix(vec3(0.62, 0.80, 0.82), vec3(0.35, 0.14, 0.32), awake), mid = mix(inks[2], vec3(0.80, 0.27, 0.27), awake), glow = mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.72, 0.38), awake);
    float r = acos(clamp(dot(d, s), -1.0, 1.0)), a = atan(dot(d, up), dot(d, side)), rim = 0.0;
    // Rings cut round the sun, each a sheet nearer; the edge of each is a little coast.
    for (int k = 0; k < 4; k++) { float f = pow(2.2, float(k)); rim += sin(a * floor(5.0 * f) + time * 0.04 * (k % 2 == 0 ? 1.0 : -1.0) + f) * 0.012 / f; }
    float rays = awake * (0.05 + 0.02 * beat) * smoothstep(-0.3, 0.3, sin(a * 16.0 + time * 0.4)) * smoothstep(0.1, 0.5, r), x = (r + rim * (0.5 + r) - rays - 0.085) / 0.19, ring = clamp(floor(x), -1.0, 11.0), in_ = x - ring, off = clamp((ring + 1.0) / 10.0, 0.0, 1.0);
    vec3 c = off < 0.4 ? mix(glow, mid, off / 0.4) : mix(mid, top, (off - 0.4) / 0.6);
    c *= 1.0 - 0.12 * exp(-in_ * 7.0) * step(-0.5, ring) * step(ring, 10.5);
    if (ring < 0.0) c = mix(vec3(1.0), vec3(1.0, 0.90, 0.62), awake);
    float w = atan(d.x, d.z);
    for (float k = 0.0; k < 2.5; k++) { float n = 5.73 * (1.0 + 0.0 * k), h = (d.y - 0.20 - 0.17 * k) * (9.0 - 1.4 * k); if (abs(h) > 1.3) continue; vec2 q = vec2(mod(w * n + time * 0.006 * (k + 1.0), 36.0), h); float e = cloud(q, k), g = cloud(q + vec2(0.05, 0.10), k); vec3 white = mix(vec3(1.0, 0.97, 0.92), vec3(1.0, 0.66, 0.50), awake); c = mix(c, c * 0.86, smoothstep(-0.05, 0.02, g) * step(e, 0.0)); c = mix(c, mix(white, mid, 0.18 * k + 0.25 * lines(e, 0.17, 0.02)), edge(e)); }
    return c;
  }`,
  floor: `vec3 shallows(vec3 p, vec3 n, vec3 d, float t) {
    // Sheet on sheet, each cut along its own coast and throwing a shadow on the one below; they slide slowly over one another.
    vec2 q = p.xz * 0.021 + vec2(time * 0.006, 0.0); float far = smoothstep(250.0, 1500.0, t), h = (noise(q) + 0.5 * noise(q * 2.13 + 7.0) + (0.25 * noise(q * 4.7 - time * 0.01) + 0.12 * noise(q * 10.1)) * (1.0 - far)) * 6.2, k = floor(h), f = h - k, w = fwidth(h);
    vec3 low = mix(inks[4], inks[1], 0.30), c = mix(low, mix(inks[1], inks[2], 0.42), clamp((k - 1.0) / 8.0, 0.0, 1.0)), rim = mix(c, inks[7], 0.55);
    float fine = 1.0 - smoothstep(0.12, 0.6, w);
    c *= 1.0 - 0.34 * smoothstep(0.62, 1.0, f) * fine; c = mix(c, rim, (1.0 - smoothstep(0.035, 0.05 + w, f)) * fine);
    c = mix(c, c * 0.80, lines(f - 0.05, 0.19, 0.035) * fine * (1.0 - smoothstep(60.0, 260.0, t)));
    c = mix(c, vec3(1.0, 0.55, 0.25), awake * (0.14 + 0.10 * k / 6.0));
    return card(c, p.xz, t);
  }`,
  pad: `vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) {
    float sunny = 0.5 + 0.5 * dot(n, sun);
    if (rim < 0.0) { float k = floor(-rim * 3.6); vec3 c = k < 1.0 ? inks[3] : mod(k, 2.0) < 1.0 ? inks[5] : inks[7]; return mix(c, inks[4], 0.10 * k) * (0.62 + 0.45 * sunny); }
    // Folded like a star: every ring of folds is the one round it, smaller and turned by a fold.
    float N = size < 0.5 ? 6.0 : size < 1.5 ? 8.0 : 12.0, w = TAU / N, a = atan(q.y, q.x), b = mod(a + 0.5 * w, w) - 0.5 * w, on = length(q) * cos(b), whole = rim + on, u = on / whole, l = log2(1.0 / max(u, 0.004)) / 0.72, k = floor(l), near_ = 1.0 - smoothstep(40.0, 200.0, t);
    float turn = floor((a + k * 0.5 * w) / (0.5 * w)), dark = mod(turn, 2.0);
    vec3 c = mix(inks[3], vec3(0.96, 0.87, 0.76), dark * 0.8 * near_);
    float crease = min(abs(b), 0.5 * w - abs(b)) * length(q); c = mix(c, inks[2] * 0.8, 0.5 * near_ * (edge(0.022 - crease) + edge(0.02 - abs(on - whole * exp2(-0.72 * floor(l + 0.5))))) * step(0.3, rim));
    if (size > 1.5) { float ray = abs(b) / (0.5 * w), star = whole * (0.44 + 0.30 * (1.0 - ray)); c = mix(c, mix(inks[5], inks[6], dark), edge(star - on)); c = mix(c, inks[0], edge(whole * 0.36 - on)); c = mix(c, inks[3], edge(whole * 0.15 - on)); }
    else if (size > 0.5) c = mix(c, inks[2], edge(whole * 0.07 - abs(on - whole * 0.42)));
    c = mix(c, inks[5], edge(0.36 - rim)); c = mix(c, inks[3], edge(0.09 - rim));
    // Gilded from the middle outward by who hops on it.
    float wave = (1.0 - lit) * 3.4, gilt = lit * edge(wave - u) ; c = mix(c, inks[0] * (1.0 + 0.1 * dark), gilt * 0.95); c = mix(c, vec3(1.0), lit * edge(0.10 - abs(u - wave)));
    c = mix(c, inks[0], awake * 0.16);
    return card(c * (0.86 + 0.14 * sunny), p.xz, t);
  }`,
  ramp: `vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
    float light = smoothstep(-0.35, 0.75, dot(n, sun)); vec3 edge_ = mix(inks[3], vec3(1.0, 0.86, 0.5), awake * 0.6);
    if (under > 0.5) { vec3 c = mix(inks[1] * 0.86, mix(inks[1], inks[2], 0.55), light); c = mix(c, inks[7], 0.55 * lines(s, 10.0, 0.4)); return mix(c, edge_, 0.75 * edge(0.4 - lip)); }
    float near_ = 1.0 - smoothstep(25.0, 130.0, t), fold = step(0.5, fract((s + across * 0.5) / 10.0));
    vec3 c = mix(mix(inks[6], inks[5], 0.45), inks[5], light) * (1.0 + 0.07 * (fold - 0.5) * near_);
    if (rises > 0.5) c = mix(vec3(0.93, 0.80, 0.62), vec3(1.0, 0.93, 0.78), light);
    // Folded small, each fold in two smaller ones, for who is near.
    for (float g = 5.0; g > 1.0; g *= 0.5) { vec2 h = fract(vec2(s, across) / g); c *= 1.0 + 0.05 * (step(h.x + h.y, 1.0) - 0.5) * near_ * (1.0 - smoothstep(0.1, 0.4, fwidth(s) / g)); }
    vec3 mark = rises > 0.5 ? inks[2] * 0.86 : mix(inks[7], inks[5], 0.10);
    // A line every five metres and a broad one every fifty, that speed is seen.
    c = mix(c, mark, 0.62 * lines(s, 5.0, 0.28)); c = mix(c, mark, 0.9 * lines(s, 50.0, 1.6)); c = mix(c, c * 0.8, 0.5 * lines(across - 1.0, 2.6, 0.10));
    if (rises > 0.5) { float v = fract((s - across * 1.1 - time * 34.0) / 24.0); c = mix(c, inks[5], 0.85 * edge(0.13 - abs(v - 0.5)) * (1.0 - smoothstep(300.0, 900.0, t))); c += vec3(0.30, 0.20, 0.0) * pow(fract((s - time * 62.0) / 120.0), 6.0); }
    if (kind > 1.5 && s < 9.0) c = mix(inks[4], inks[3], mod(floor(s / 1.5) + floor(across / 1.5), 2.0));
    c = mix(c, edge_, max(edge(0.45 - across), edge(0.55 - lip)));
    return card(c, vec2(across, s), t);
  }`,
  solid: `vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) {
    float kind = floor(paint.w + 0.5), light = dot(n, sun), day = 0.5 + 0.5 * light, through = pow(max(dot(d, sun), 0.0), 3.0); vec3 lamp = vec3(1.0, 0.62, 0.22) * (0.85 + 0.15 * beat), c;
    if (kind < 0.5 || kind > 5.5 && kind < 6.5) {
      // The crane: one white sheet, its creases sharp, the sun coming through it from behind.
      float e = min(min(paint.y, paint.z), 1.0 - paint.y - paint.z);
      float turned_ = smoothstep(-0.7, 0.6, light) * (0.45 + 0.55 * paint.x); c = turned_ < 0.5 ? mix(vec3(0.42, 0.24, 0.40), vec3(0.74, 0.50, 0.56), turned_ * 2.0) : mix(vec3(0.74, 0.50, 0.56), inks[3], turned_ * 2.0 - 1.0); c = mix(c, vec3(1.0, 0.86, 0.62), 0.25 * through);
      c = mix(c, c * 0.90, lines(paint.y - paint.z * 0.5, 0.125, 0.012) * 0.6); c = mix(c, inks[5], edge(0.022 - e)); c = mix(c, inks[3], edge(0.007 - e));
      c = mix(c, c * 0.35 + lamp * (0.62 + 0.30 * paint.x), awake * 0.85);
    } else if (kind < 1.5) {
      float k = paint.x * 11.0; vec3 ink = k < 5.0 ? mix(inks[1], inks[5], smoothstep(0.0, 5.0, k)) : mix(inks[5], inks[7], smoothstep(4.5, 11.0, k));
      if (paint.z > 0.5) { c = ink * (0.88 + 0.14 * day) * (1.0 - 0.34 * smoothstep(0.55, 1.0, paint.y)); c = mix(c, inks[3], edge(0.035 - paint.y)); c = mix(c, c * 0.86, lines(paint.y, 0.16, 0.02)); }
      else { c = mix(ink * 0.55, ink * 0.95, day); c = mix(c, c * 0.72, lines(paint.y, 0.125, 0.03)); c = mix(c, inks[3], edge(paint.y - 0.93)); }
      c = mix(c, c * 0.6 + lamp * 0.5, awake * (0.25 + 0.5 * (1.0 - paint.y) * (1.0 - paint.z)));
    } else if (kind < 2.5) { c = mix(inks[7] * 0.72, inks[3], day); float e = min(paint.y, 1.0 - paint.y); c = mix(c, inks[5], edge(0.10 - e) * step(0.001, paint.y + e)); c = mix(c, c * 0.5 + lamp * 0.62, awake * pow(0.5 + 0.5 * sin(time * 2.2 - (p.x + p.z) * 0.03), 2.0)); }
    else if (kind < 3.5) { c = mix(vec3(0.93, 0.62, 0.20), inks[0], day) * (0.72 + 0.36 * paint.x); c = mix(c, inks[3], edge(0.05 - abs(paint.y - 0.93)) + edge(0.06 - paint.y)); c = mix(c, vec3(1.0, 0.92, 0.62), awake * (0.55 + 0.45 * beat)); }
    else if (kind < 4.5) { c = mix(inks[4], seed < 0.6 ? inks[6] : inks[5], 0.25 + 0.75 * paint.x); c = mix(c, inks[0], awake * paint.x * 0.7); }
    else if (kind < 5.5) {
      // The clock: the run in large figures, the best of all under it.
      vec2 q = paint.xy * vec2(30.0, 10.0); c = inks[4]; c = mix(c, inks[3], edge(0.5 - min(min(q.x, 30.0 - q.x), min(q.y, 10.0 - q.y))));
      for (int r = 0; r < 2; r++) { float v = min(r == 0 ? own.x : own.y, 99.99), h = r == 0 ? 2.9 : 1.05; vec2 o = r == 0 ? vec2(6.4, 3.3) : vec2(11.6, 0.8), l = (q - o) / h; float x = 0.0, z = 0.0; for (int i = 0; i < 4; i++) { float at_ = float(i) * 1.45 + (i > 1 ? 0.55 : 0.0); vec2 g = l - vec2(at_, 0.0); if (g.x > -0.05 && g.x < 1.05 && g.y > -0.05 && g.y < 2.05) z = digit(g, figure(v, i == 0 ? 10.0 : i == 1 ? 1.0 : i == 2 ? 0.1 : 0.01)); x = max(x, z); z = 0.0; } x = max(x, edge(0.14 - max(abs(l.x - 2.70), abs(l.y - 0.14)))); c = mix(c, r == 0 ? (own.z > 0.5 ? inks[0] : inks[3]) : inks[0], x); }
    } else if (kind < 7.5) { float k = paint.x * 2.0; c = k < 0.5 ? inks[1] : k < 1.5 ? inks[2] : inks[7]; c = mix(c, inks[3], edge(0.05 - paint.y)); c = mix(c, c * 0.82, lines(paint.y, 0.2, 0.035)); c = mix(c, inks[0], awake * 0.3); }
    else { c = mix(inks[7] * 0.75, inks[3], day * paint.x); c = mix(c, c * 0.4 + lamp * 0.75, awake); }
    return card(c, p.xy + p.zz * 0.7, t);
  }`,
  move: `vec3 moved(vec3 p, inout vec3 n, vec4 paint, float seed) {
    if (paint.w > 5.5 && paint.w < 6.5) {
      // The great wings: still, until the beacon burns.
      float far = max(abs(p.z) - 7.0, 0.0), k = awake * (0.10 + 0.13 * sin(time * 1.05 - far * 0.006)); p.y += far * k; p.z -= sign(p.z) * far * k * k * 0.4; n = normalize(n - vec3(0.0, 0.0, sign(p.z) * k * n.y));
    } else if (paint.w > 7.5) {
      float far = abs(p.z), k = 0.55 * sin(time * 5.0 + seed * 40.0) * (0.3 + 0.7 * step(0.0, sin(time * 0.6 + seed * 9.0))); p.y += far * k; n = normalize(n - vec3(0.0, 0.0, sign(p.z) * k * n.y));
      float r = 9.0 + 16.0 * hash(vec2(seed, 3.0)), a = time * (7.0 + 4.0 * seed) / r / 2.0 + seed * 40.0, c = cos(a), s = sin(a); p.y += 2.0 * sin(time * 0.5 + seed * 30.0) + awake * 6.0 * hash(vec2(seed, 5.0)); vec3 q = p; p = vec3(-q.x * s - q.z * c + r * c, q.y, q.x * c - q.z * s + r * s); q = n; n = vec3(-q.x * s - q.z * c, q.y, q.x * c - q.z * s);
    }
    return p;
  }`,
  async build() {
    const pause = () => new Promise((on) => { setTimeout(on); }), tracks = [];
    // Wide where one drops in, and open at both ends.
    tracks.push(new Track({ rises: true, path: rise, profile: (s, left) => gutter(9 + 9 * (1 - smooth(0, 50, s)), (13 + 7 * (1 - smooth(0, 50, s))) * min(1, (left + 20) / 60)) })); await pause();
    tracks.push(new Track({ kind: 1, path: slalom, profile: (s, left) => { const k = 1 - smooth(50, 170, s); return gutter(12 + 8 * k, 12 + 15 * k); } })); await pause();
    tracks.push(new Track({ kind: 2, path: plunge, profile: (s) => { const k = 1 - smooth(10, 80, s); return gutter(10 + 8 * k, 13 + 10 * k); } })); await pause();
    const [, red, fast] = tracks, last = red.rings.at(-1), v = 80, u = 0.85, fly = last.at.map((q, k) => q + last.on[k] * v * u - (k === 1 ? 10.16 * u * u - 2.2 : 0)), way = [last.on[0], last.on[1] - (20.32 * u) / v, last.on[2]], l = hypot(...way);
    const cage = new Shape(); for (let n = 18; n < red.rings.length - 14; n += 6) { ribs(cage, red.rings[n], n); if (n % 24 === 0) await pause(); }
    const clock = new Shape(); board(clock, fast.rings[9], 20); board(clock, fast.rings.at(-9), 20);
    line = { start: fast.rings[3], end: fast.rings.at(-2) };
    const [body, wings] = crane(1, TOP), [bird, flaps] = crane(0.022); await pause();
    const small = new Shape().add(bird).add(flaps); for (let i = 9; i < small.v.length; i += 10) small.v[i] = 8;
    const hillside = new Shape(); for (let i = 0; i < 12; i += 2) { layers(i, i + 2, 96, hillside); await pause(); }
    const parts = []; for (let i = 0; i < 12; i += 3) { parts.push(solids(layers(i, i + 3, 24).triangles, 16)); await pause(); }
    // The crane is met where its mesh has been turned to.
    const turned = new Shape().add(body, [0, 0, 0], FACES); parts.push(solids(turned.triangles, 24));
    return {
      meshes: { hill: hillside.mesh, body: body.mesh, wings: wings.mesh, cage: cage.mesh, clock: clock.mesh, sun: sun(fly, way.map((q) => q / l)).mesh, bird: small.mesh, reeds: reeds().mesh, dune: hill().mesh },
      landmark: [{ mesh: 'hill', x: 0, y: 0, z: 0 }, { mesh: 'body', x: 0, y: 0, z: 0, yaw: FACES }, { mesh: 'wings', x: 0, y: 0, z: 0, yaw: FACES }, { mesh: 'cage', x: 0, y: 0, z: 0 }, { mesh: 'clock', x: 0, y: 0, z: 0 }, { mesh: 'sun', x: 0, y: 0, z: 0 }],
      tracks, near: (lo, hi, out) => { for (const f of parts) f(lo, hi, out); }, reach: 412, beacon: fly,
    };
  },
  strew: (r, x, z, side) => [
    ...Array.from({ length: 16 }, () => ({ mesh: 'reeds', x: x + r() * side, y: -3 + r(), z: z + r() * side, yaw: r() * 6.3, scale: 0.7 + 0.9 * r() * r(), seed: r() })),
    ...Array.from({ length: 5 }, () => ({ mesh: 'dune', x: x + r() * side, y: -2.6, z: z + r() * side, yaw: r() * 6.3, scale: 0.5 + 0.6 * r(), seed: r() })),
    ...Array.from({ length: 5 }, () => ({ mesh: 'bird', x: x + r() * side, y: 9 + 60 * r() * r(), z: z + r() * side, yaw: r() * 6.3, scale: 0.8 + r(), seed: r() })),
  ],
  /** The clock of the straight: what it shows, the best so far, and whether it runs. */
  own: [0, 0, 0, 0],
  each({ at: p, vel, dt, say, store }) {
    const { own } = this, near = (r, d) => hypot(p[0] - r.at[0], p[1] - r.at[1] - 4, p[2] - r.at[2]) < d;
    if (!line) return;
    own[1] = store.best ?? 0;
    if (near(line.start, 26) && vel[0] * line.start.on[0] + vel[2] * line.start.on[2] > 3) { if (own[2] !== 1 || own[0] > 1.5) own[0] = 0; own[2] = 1; }
    if (own[2] !== 1) return;
    own[0] += dt;
    if (near(line.end, 24)) { own[2] = 0; const t = +own[0].toFixed(2), better = !store.best || t < store.best; say(better ? `${t.toFixed(2)}${store.best ? `, ${(store.best - t).toFixed(2)} faster than ever` : ''}` : `${t.toFixed(2)}, ${(t - store.best).toFixed(2)} behind your best`, 4); if (better) store.best = t; }
    else if (own[0] > 60) { own[0] = 0; own[2] = 0; }
  },
  voice,
};
