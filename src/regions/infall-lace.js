// The Mandelbrot set about one of its points, as deep as one likes. The point is
// a Misiurewicz one, where five arms meet: the nearer one comes the more the set is
// the same again, a twentieth smaller and a fifth of a turn on, and what it comes
// to there is the Julia set of the point (Tan Lei). So a place at any size is
// brought into one ring round the middle and only from there followed until it escapes.

const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], over = (a, b) => { const q = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; };
const C = [0.373351410900, 0.373990256111], ROOT = (() => { const x = 1 - 4 * C[0], y = -4 * C[1], r = Math.sqrt(Math.hypot(x, y)), t = Math.atan2(y, x) / 2; return [r * Math.cos(t), r * Math.sin(t)]; })();
/** The point that stays where it is, and what a step does to what is near it. */
const STAY = [(1 - ROOT[0]) / 2, -ROOT[1] / 2], STEP = [2 * STAY[0], 2 * STAY[1]];
const TERMS = 9, SERIES = [null, [1, 0]];
for (let n = 2, p = STEP; n <= TERMS; n++) { p = mul(p, STEP); let t = [0, 0]; for (let i = 1; i < n; i++) t = mul(SERIES[i], SERIES[n - i]).map((v, k) => v + t[k]); SERIES[n] = over(t, [p[0] - STEP[0], p[1] - STEP[1]]); }

export const GROWS = Math.log(Math.hypot(...STEP)), TURNS = Math.atan2(STEP[1], STEP[0]);
const f = (v) => v.toFixed(7), v2 = (v) => `vec2(${v.map(f).join(', ')})`;

export const LACE = `
const float GROWS = ${f(GROWS)}, TURNS = ${f(TURNS)}, SPIN = ${f(TURNS - (2 * Math.PI) / 5)}, RING = 0.16;
const vec2 SERIES[${TERMS}] = vec2[](${SERIES.slice(1).map(v2).join(', ')});
vec2 mul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 turned(vec2 w, float a) { float c = cos(a), s = sin(a); return vec2(w.x * c - w.y * s, w.x * s + w.y * c); }
/** At w from the middle: how far off the set is, in w's own measure, and which way leads straight out of it; 0 if it is nearer than 'fine'. */
vec3 lace(vec2 w, float fine) {
  float r = max(length(w), 1e-6), n = ceil(log(r) / GROWS), k = exp(-n * GROWS) * RING; vec2 u = turned(w, -n * TURNS) * k, s = SERIES[${TERMS - 1}], e = s * ${TERMS}.0;
  for (int i = ${TERMS - 2}; i >= 0; i--) { s = mul(s, u) + SERIES[i]; e = mul(e, u) + SERIES[i] * float(i + 1); }
  vec2 z = ${v2(STAY)} + mul(s, u), j = turned(e, -n * TURNS) * k; float most = 14.0 / max(fine, r * 0.0006); most *= most;
  for (int i = 0; i < 130; i++) { j = 2.0 * mul(z, j); z = mul(z, z) + ${v2(C)}; float q = dot(z, z); if (q > 4000.0) { float m = sqrt(q); return vec3(m * log(m) / length(j), normalize(vec2(dot(z, j), z.y * j.x - z.x * j.y))); } if (dot(j, j) > most) break; }
  return vec3(0.0);
}
/** The middle of the region a place is in. */
vec2 heart(vec2 p) { vec2 c = floor(p / 1400.0 + 0.5), best = c; for (float i = -1.0; i < 1.5; i++) for (float j = -1.0; j < 1.5; j++) { vec2 q = c + vec2(i, j); if (mod(q.x + 3.0 * q.y, 11.0) == 9.0) best = q; } return best * 1400.0; }
/** Awake, all of it grows for ever: five steps, and one is where one was. */
float since() { return awake * fract(time * 0.13) * 5.0; }
vec3 grown(vec2 w) { float k = since(); return vec3(turned(w, -k * SPIN) * exp(-k * GROWS), exp(k * GROWS)); }
/** The set on the ground: how far off it is (m) and the way out of it. */
vec3 leaf(vec2 p, float fine) { vec3 g = grown(p - heart(p)), l = lace(g.xy, fine / g.z); return vec3(l.x * g.z, turned(l.yz, since() * SPIN)); }
`;
