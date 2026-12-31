// The Tiki Sea's inks: flat colours as on a record sleeve of 1962, a dark brush
// line round every shape, and one stock of carver's figures that fills all it
// is given, and again smaller, and again.

const TOOLS = `
const vec3 INK = vec3(0.13, 0.055, 0.05), CREAM = vec3(1.0, 0.945, 0.82), HOT = vec3(0.90, 0.25, 0.16), MANGO = vec3(1.0, 0.66, 0.24);
float tri(float x) { return abs(fract(x) - 0.5) * 2.0; }
/** A figure in a cell one wide and one high, above 0 where it is cut: chevrons, shark's teeth, zigzags, lozenges, fish hooks. */
float figure(vec2 p, float k) {
  vec2 q = fract(p) - 0.5; float t = tri(p.x);
  if (k < 1.0) return 0.22 - abs(fract(p.y - 0.5 * t) - 0.5);
  if (k < 2.0) return 0.86 * t - q.y - 0.46;
  if (k < 3.0) return 0.15 - abs(q.y - 0.42 * (tri(p.x * 2.0) - 0.5));
  if (k < 4.0) { float m = abs(q.x) + abs(q.y); return m < 0.14 ? 0.12 - m : 0.09 - abs(m - 0.36); }
  float r = length(q + vec2(0.0, 0.08));
  return max(q.y < -0.08 ? 0.085 - abs(r - 0.25) : -1.0, max(min(0.085 - abs(q.x - 0.25), min(q.y + 0.09, 0.42 - q.y)), min(0.17 - (q.y + 0.08) * 0.9 - abs(q.x + 0.25) * 1.9, q.y + 0.09)));
}
/** How large a dot of the picture is on a pattern; and that pattern, sharp as long as it can be, then only its mean. */
float foot(vec2 p) { return max(length(dFdx(p)), length(dFdy(p))) * 0.6 + 1e-4; }
float carve(vec2 p, float k, float f) { return mix(smoothstep(-f, f, figure(p, k)), 0.42, smoothstep(0.14, 0.45, f)); }
float line_(float d, float w, float f) { return (1.0 - smoothstep(w, w + f * 1.6, abs(d))) * (1.0 - smoothstep(w * 1.5, w * 6.0, f)); }
vec3 glow(float x) { return mix(HOT, vec3(1.0, 0.92, 0.55), x); }
`;

const SKY = `
vec3 sky(vec3 d) {
  float a = atan(d.x, -d.z), e = asin(clamp(d.y, -1.0, 1.0)); vec3 low = vec3(1.0, 0.72, 0.36), top = mix(vec3(0.66, 0.10, 0.22), vec3(0.30, 0.05, 0.22), awake);
  // Seven inks from the sea up, each with a hand-cut edge.
  float lift = e * 8.5 + 0.40 * sin(a * 5.0 + 1.0) + 0.20 * sin(a * 13.0 + 2.0) - 0.2, n = floor(lift); vec3 c = mix(low, top, clamp(n / 6.0, 0.0, 1.0)), was = mix(low, top, clamp((n - 1.0) / 6.0, 0.0, 1.0)); c = mix(was, c, smoothstep(0.0, 0.03, fract(lift)));
  // The sun with its stripes, and its rays.
  vec3 s = normalize(sun), r = normalize(cross(s, vec3(0, 1, 0))), u = cross(r, s); vec2 q = vec2(dot(d, r), dot(d, u)); float k = length(q), R = 0.235 * (1.0 + 0.02 * beat), ahead = step(0.0, dot(d, s));
  c = mix(c, mix(c, vec3(1.0, 0.80, 0.42), 0.38), ahead * edge(sin(atan(q.y, q.x) * 14.0 + time * 0.03) - 0.1) * step(R, k) * (1.0 - smoothstep(0.55, 1.1, k)));
  c = mix(c, vec3(1.0, 0.84, 0.50), ahead * edge(R * 1.16 - k)); float y = (q.y + R) / (2.0 * R), gap = fract(y * 9.0) - (0.14 + 0.62 * (1.0 - y)); vec3 disc = mix(vec3(1.0, 0.90, 0.42), vec3(0.98, 0.42, 0.20), (1.0 - edge(gap)) * step(y, 0.72)); c = mix(c, disc, ahead * edge(R - k));
  // Clouds: long lenses in two inks, one beside the other.
  float b = -1.0, b2 = -1.0; for (int i = 0; i < 7; i++) { float j = float(i); vec2 m = vec2(2.6 * sin(j * 2.4) + 0.04 * sin(time * 0.05 + j), 0.24 + 0.085 * j), w = vec2(0.20 + 0.08 * cos(j * 3.0), 0.015); vec2 z = vec2(a, e) - m; b = max(b, max(w.y - length(vec2(max(abs(z.x) - w.x, 0.0), z.y)), w.y - length(vec2(max(abs(z.x - 0.06) - w.x * 0.5, 0.0), z.y - 0.02)))); z += vec2(0.03, 0.014); b2 = max(b2, w.y - length(vec2(max(abs(z.x) - w.x * 0.8, 0.0), z.y))); }
  c = mix(c, mix(top, INK, 0.25), edge(b2) * 0.7); c = mix(c, mix(low, CREAM, 0.6), edge(b));
  // The volcano. It smokes, and once the region is awake it burns.
  vec2 v = vec2(a - atan(s.x, -s.z) - 0.62, e); float m = abs(v.x);
  if (m < 1.2 && e < 0.85) {
    float lip = 0.150, body = min(0.205 * exp(-pow(m * 3.4, 0.95)) + 0.003 * tri(v.x * 24.0), lip + 0.004 * tri(v.x * 60.0)), puff = -1.0, puff2 = -1.0;
    for (int i = 0; i < 6; i++) { float g = fract(float(i) / 6.0 + time * 0.02); vec2 o = vec2(0.05 * sin(float(i) * 2.7) * (0.4 + g) + g * 0.26, lip + 0.03 + g * 0.40); float w = (0.022 + 0.085 * g) * (1.0 + 0.5 * awake); puff = max(puff, w - length(v - o)); puff2 = max(puff2, w * 0.74 - length(v - o + vec2(0.012, -0.012) * (1.0 + g))); }
    vec3 dark = vec3(0.24, 0.07, 0.12); c = mix(c, dark, edge(puff)); c = mix(c, mix(vec3(0.52, 0.16, 0.18), HOT, 0.6 * awake), edge(puff2));
    if (awake > 0.01) {
      float fire = -1.0, high = 1.0 + 0.10 * beat; for (int i = 0; i < 9; i++) { float j = float(i) - 4.0, g = v.x / ((0.022 + 0.034 * abs(j)) * awake) * sign(j + 0.01), h = lip + (0.12 + 0.05 * hash(vec2(j, 3.0))) * high * awake * (1.0 - (g - 1.0) * (g - 1.0)); fire = max(fire, g > -0.05 && g < 2.5 ? 0.006 - abs(v.y - h) * 0.6 : -1.0); }
      fire = max(fire, v.y < lip - 0.01 ? -1.0 : 0.034 * (1.0 - (v.y - lip) / (0.22 * awake * high)) - abs(v.x + 0.005 * sin(v.y * 90.0 + time * 9.0)));
      c = mix(c, HOT, edge(fire + 0.004) * step(0.03, v.y)); c = mix(c, vec3(1.0, 0.86, 0.42), edge(fire - 0.0012) * step(0.03, v.y)); c += HOT * 0.35 * awake * exp(-length(v - vec2(0.0, lip)) * 7.0);
    }
    vec3 rock = mix(dark, vec3(0.42, 0.16, 0.14), edge(sin(v.x * 46.0 + 3.0 * sin(v.y * 40.0)) - 0.2) * step(v.x, 0.02));
    float run = 0.0075 * (1.0 + (lip - v.y) * 9.0) - abs(tri(v.x * 0.75 / max(0.03, lip + 0.05 - v.y) + 0.25 + 0.10 * sin(v.y * 70.0)) - 0.5) * 0.06; rock = mix(rock, mix(HOT, vec3(1.0, 0.8, 0.35), step(0.5, fract(v.y * 26.0 + time * 0.8))), edge(run) * (0.25 + 0.75 * awake) * step(0.04, v.y)); c = mix(c, rock, edge(body - e)); c = mix(c, INK, (1.0 - smoothstep(0.0012, 0.003, abs(body - e))) * step(m, 0.8));
  }
  return c;
}`;

const FLOOR = `
vec3 shallows(vec3 p, vec3 n, vec3 d, float t) {
  // Water in three inks, cut in zigzags; darker and plainer than anything one can stand on.
  float w = sin(p.x * 0.045 + 1.7 * sin(p.z * 0.021 + time * 0.12)) + 0.6 * sin(p.z * 0.083 - p.x * 0.031 + time * 0.35) + 0.35 * sin(p.x * 0.21 + p.z * 0.17 + time * 0.8);
  vec3 c = mix(inks[1], inks[2] * 0.80, edge(w - 0.15)); c = mix(c, inks[2], edge(w - 0.95));
  vec2 q = vec2(p.x / 7.0 + 0.25 * sin(p.z * 0.09), p.z / 3.6 + time * 0.22); float f = foot(q), z = carve(q, 2.0, f) * step(hash(floor(vec2(p.x / 21.0, q.y))), 0.45) * (1.0 - smoothstep(0.12, 0.4, f)); c = mix(c, mix(inks[2], CREAM, 0.22), z * 0.55);
  // The sun's road, in lozenges, and the sky lying low upon it all.
  vec3 s = normalize(sun); vec2 l = p.xz - eye.xz, way = normalize(s.xz); float on = dot(l, way), off = abs(dot(l, vec2(-way.y, way.x)) + 0.05 * on * sin(on * 0.05 + time * 0.2)) / (4.0 + on * 0.20), row = fract(on / (4.0 + on * 0.025) - time * 0.3) - 0.5;
  c = mix(c, vec3(1.0, 0.78, 0.38), step(0.0, on) * clamp((0.60 * (1.0 - off * off) - abs(row) * 1.6) / max(fwidth(row) * 1.6, 0.02) + 0.5, 0.0, 1.0) * step(off, 1.0) * smoothstep(20.0, 120.0, t) * 0.85);
  return mix(c, vec3(0.96, 0.56, 0.32), 0.45 * pow(1.0 - abs(d.y), 9.0));
}`;

const PAD = `
vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) {
  float r = length(q), a = atan(q.y, q.x) / 6.2831853, f = foot(q); vec3 c;
  if (rim < 0.0) {
    // The side: a drum's lacing, a shell's scutes, a board's teeth.
    float k = size < 0.5 ? 2.0 : size < 1.5 ? 1.0 : 3.0, m = size < 0.5 ? 9.0 : size < 1.5 ? 11.0 : 28.0; vec2 u = vec2(a * m, rim * 0.8); c = mix(vec3(0.36, 0.14, 0.09), MANGO * 0.92, carve(u, k, foot(u)) * 0.8); c = mix(c, INK, line_(rim + 0.12, 0.07, f)); return c + glow(0.4) * lit * 0.7;
  }
  if (size < 0.5) {
    // A drum: hide drawn tight, a star in it, and in that a star.
    c = mix(CREAM, vec3(0.99, 0.86, 0.64), step(0.5, seed)); float big = 1.55 - 0.45 * tri(a * 8.0), small = 0.62 - 0.22 * tri(a * 8.0 + 0.5); c = mix(c, HOT, edge(big - r)); c = mix(c, INK, line_(big - r, 0.045, f)); c = mix(c, CREAM, edge(small - r)); c = mix(c, INK, edge(0.16 - r));
    vec2 u = vec2(a * 26.0, (rim - 0.30) * 2.6); c = mix(c, inks[5], carve(u, 1.0, foot(u)) * step(0.30, rim) * step(rim, 0.68));
  } else if (size < 1.5) {
    // A turtle's shell: a scute in the middle, six about it, each with one in it.
    vec2 h = q * 0.42, g = h; vec2 s = vec2(1.0, 1.7320508), o = mod(h, s) - s * 0.5, i = mod(h - s * 0.5, s) - s * 0.5; g = dot(o, o) < dot(i, i) ? o : i; vec2 b = abs(g); float x = 0.5 - max(b.x, dot(b, normalize(s))), g0 = f * 0.42;
    c = mix(vec3(0.99, 0.80, 0.42), MANGO, step(0.5, seed)); c = mix(c, vec3(0.80, 0.36, 0.14), smoothstep(-g0, g0, 0.20 - abs(x - 0.27)) * 0.55); c = mix(c, CREAM, smoothstep(-g0, g0, x - 0.38)); c = mix(c, INK, 1.0 - smoothstep(0.035, 0.035 + g0 * 1.6, x));
    vec2 u = vec2(a * 40.0, (rim - 0.32) * 2.2); c = mix(c, mix(CREAM, INK, carve(u, 1.0, foot(u))), step(0.30, rim) * step(rim, 0.76));
  } else {
    // A board of tapa: rings of figures round a face of rays.
    float ring = floor(r / 1.9), k = mod(ring * 2.0 + floor(seed * 5.0), 5.0); vec2 u = vec2(a * max(6.0, floor(ring * 1.9 * 3.4) + 6.0), r / 1.9); float g = foot(vec2(q / 1.9)), m = mix(smoothstep(-g, g, figure(u, k)), 0.42, smoothstep(0.14, 0.45, g)); c = mix(CREAM, mix(HOT, vec3(0.42, 0.17, 0.10), mod(ring, 2.0)), m);
    c = mix(c, INK, max(line_(fract(r / 1.9), 0.035, g), line_(1.0 - fract(r / 1.9), 0.035, g))); c = mix(c, mix(MANGO, HOT, edge(0.72 + 0.35 * tri(a * 9.0) - r / 1.4)), edge(1.9 - r));
  }
  c *= 0.97 + 0.03 * hash(floor(q * 40.0));
  // The rim, which is what one steers by.
  c = mix(c, INK, line_(rim - 0.27, 0.035, f)); c = mix(c, vec3(1.0, 0.985, 0.92), edge(0.24 - rim)); c = mix(c, INK, edge(0.035 - rim));
  // A hop: a ring of fire runs out over it.
  float w = (1.0 - lit) * 7.0; c = mix(c, glow(0.75), lit * 0.55); c = mix(c, vec3(1.0, 0.97, 0.75), lit * smoothstep(0.5, 0.0, abs(r - w)));
  return c;
}`;

const RAMP = `
vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
  bool wave = kind > 0.5 && kind < 1.5, wood = kind > 1.5; float top = across + lip, h = clamp(across / max(top, 1.0), 0.0, 1.0), up = across - time * (wood ? 0.0 : 1.4), seed = floor(s / 32.0);
  float sway = wood ? 0.0 : 0.12 * sin(up * 0.35 + s * 0.06); vec2 q = vec2(s / 8.0 + sway, up / 6.4); float f = foot(vec2(s / 8.0, across / 6.4)), k0 = floor(hash(vec2(seed, 3.0 + kind)) * 4.99), k1 = mod(k0 + 1.0 + floor(hash(vec2(seed, 9.0)) * 3.0), 5.0), k2 = mod(k1 + 2.0, 5.0);
  vec3 dark = wood ? vec3(0.30, 0.11, 0.08) : inks[1], mid = wood ? vec3(0.72, 0.32, 0.13) : inks[2] * 0.86, pale = wood ? MANGO : mix(inks[2], CREAM, 0.38);
  float a = carve(q, k0, f), in_ = mix(smoothstep(-f, f, figure(q, k0) - 0.085), 0.2, smoothstep(0.14, 0.45, f)); vec3 c = mix(dark, mid, a); c = mix(c, pale, in_ * (0.6 + 0.4 * h));
  // The same figures in the ground between, a third the size, and a third of that, and at one's feet again.
  if (t < 170.0) { float n1 = 1.0 - smoothstep(60.0, 170.0, t), n2 = 1.0 - smoothstep(20.0, 60.0, t), n3 = 1.0 - smoothstep(6.0, 22.0, t), b1 = carve(q * 3.0, k1, f * 3.0); c = mix(c, mix(mid, pale, 0.4), b1 * (1.0 - a) * n1 * 0.8); c = mix(c, dark, b1 * in_ * n1 * 0.55); if (n2 > 0.0) { float b2 = carve(q * 9.0 + 0.3, k2, f * 9.0); c = mix(c, mix(c, CREAM, 0.30), b2 * (1.0 - in_) * n2); c = mix(c, mix(c, INK, 0.42), b2 * in_ * n2); } if (n3 > 0.0) c = mix(c, mix(c, INK, 0.40), carve(q * 27.0, k0, f * 27.0) * n3); }
  c = mix(c, INK, (1.0 - smoothstep(f, f * 2.4 + 0.012, abs(figure(q, k0)))) * (1.0 - smoothstep(0.08, 0.28, f)) * 0.9);
  // Light on one side and not on the other, so that a crest is a crest from afar.
  float lit = smoothstep(-0.15, 0.15, dot(n, normalize(vec3(-0.7, 0.55, 0.35)))); c = mix(mix(c, dark, 0.45), c, wave ? 0.8 : lit);
  // Seams every sixteen metres: a strip of cream with teeth, and red in it; they last the longest.
  float m = abs(fract(s / 16.0 + sway * 0.5) - 0.5) * 16.0, seam = 8.0 - m, w = fwidth(s) * 0.7 + 1e-3, tooth = 0.55 * tri(up * 0.55), keep = 1.0 - smoothstep(0.9, 3.6, w);
  c = mix(c, INK, (1.0 - smoothstep(0.62 + tooth - w, 0.62 + tooth + w, seam)) * keep); c = mix(c, CREAM, (1.0 - smoothstep(0.42 + tooth - w, 0.42 + tooth + w, seam)) * mix(keep, 0.22, smoothstep(0.9, 3.6, w))); c = mix(c, HOT, (1.0 - smoothstep(0.14, 0.14 + 2.0 * w, seam)) * keep);
  if (wave) { float roof = smoothstep(26.0, 44.0, across); c *= 1.0 - 0.30 * roof; c = mix(c, vec3(1.0, 0.70, 0.36), 0.20 * roof * smoothstep(700.0, 1050.0, s)); }
  // Where light carries one: arrows of fire that run the way it goes.
  if (rises > 0.5) { float g = (s - time * 34.0) / 17.0 + 0.55 * abs(across - top * 0.5) / max(top, 1.0) * 2.0, v = fract(g), wf = fwidth(g); float on = clamp((0.42 - v) / max(wf, 1e-4) + 0.5, 0.0, 1.0) * clamp(v / max(wf, 1e-4), 0.0, 1.0); on = mix(on, 0.42, smoothstep(0.25, 0.6, wf)); c = mix(c * 0.72, glow(1.0 - v * 1.6), on * 0.82); }
  // Crest and hem, cream with a dark line: the way is told by them.
  float e = fwidth(across) + 1e-4, hem = 1.0 - smoothstep(0.42, 0.42 + e * 1.5, lip), crest = 1.0 - smoothstep(0.34, 0.34 + e * 1.5, across), wide = 1.0 - smoothstep(0.62, 0.62 + e * 1.5, kind > 0.5 ? lip : min(lip, across)); vec3 light = rises > 0.5 ? vec3(1.0, 0.90, 0.45) : vec3(1.0, 0.97, 0.88);
  c = mix(c, INK, wide * (1.0 - smoothstep(0.6, 2.0, e))); c = mix(c, light, max(hem, kind > 0.5 ? 0.0 : crest));
  if (under > 0.5) { vec2 u = vec2(s / 7.0, across / 5.0); c = mix(dark * 0.75, mid * 0.62, carve(u, 1.0, foot(u))); c = mix(c, light * 0.8, hem); c = mix(c, vec3(0.80, 0.36, 0.26), 0.18); }
  return c;
}`;

const SOLID = `
vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) {
  float k = floor(paint.x + 0.5); vec2 q = paint.zw;
  // Lit as a stage is: from the left and above, the torches from beneath.
  float l = dot(n, normalize(vec3(-0.55, 0.52, 0.65))); vec3 wood = mix(vec3(0.27, 0.095, 0.07), vec3(0.46, 0.19, 0.10), step(0.05, l)); wood = mix(wood, vec3(0.74, 0.38, 0.16), step(0.40, l)); wood = mix(wood, vec3(0.90, 0.56, 0.27), step(0.80, l));
  float shade = 0.60 + 0.20 * step(0.05, l) + 0.20 * step(0.45, l), night = 0.35 + 0.65 * awake;
  if (k < 0.5) { float g = fract(q.x * (t > 150.0 ? 0.07 : 0.21) + 0.35 * sin(q.y * 0.11) + 0.12 * sin(q.y * 0.43)) - 0.5; return mix(wood, INK, line_(g, 0.05, fwidth(g)) * 0.45); }
  if (k < 1.5) return INK;
  if (k < 2.5) return CREAM * mix(vec3(0.74, 0.60, 0.60), vec3(1.0), shade);
  if (k < 3.5) return HOT * shade + vec3(0.06, 0.0, 0.0);
  if (k < 4.5) return mix(vec3(0.78, 0.50, 0.16), mix(vec3(1.0, 0.80, 0.22), vec3(1.0, 0.98, 0.74), beat), night);
  if (k < 5.5) {
    // The great wave's mountain: bands of figures up it, foam where it stands in the sea.
    vec2 u = vec2(q.x / 24.0, q.y / 18.0), f2 = u * 3.0; float f = foot(u), g = floor(u.y), a = carve(u, mod(g, 5.0), f), b = carve(f2, mod(g + 2.0, 5.0), f * 3.0); vec3 c = mix(inks[1], inks[2] * 0.82, a); c = mix(c, mix(inks[2], CREAM, 0.30), b * (1.0 - a) * 0.5 * (1.0 - smoothstep(200.0, 700.0, t))); c = mix(c, inks[1], (1.0 - shade) * 0.8); c = mix(c, INK, line_(fract(u.y) - 0.04, 0.03, f) * 0.8);
    float top = q.y > 150.0 ? q.y - 200.0 : q.y, white = max(paint.y - 0.60 - 0.16 * (1.0 - abs(sin(q.x * 0.11 + time * 0.4))) - 0.07 * (1.0 - abs(sin(q.x * 0.37 - time * 0.5))), (33.0 + 9.0 * abs(sin(q.x * 0.13)) + 4.0 * abs(sin(q.x * 0.41 + 1.0)) - top) * 0.03); c = mix(c, INK, edge(white + 0.03)); return mix(c, mix(CREAM, inks[2], 0.35 * step(0.12, white) * step(fract(white * 9.0), 0.4)), edge(white));
  }
  if (k < 6.5) { float g = sin(q.x * 0.35 + q.y * 1.0472 + time * 0.6); return mix(CREAM, mix(CREAM, inks[2], 0.5), step(0.35, g)) * (0.86 + 0.14 * shade); }
  if (k < 7.5) return mix(mix(HOT, vec3(1.0, 0.52, 0.10), 0.5), vec3(1.0, 0.93, 0.58), paint.y) * (0.92 + 0.12 * beat);
  if (k < 8.5) { float g = step(0.5, fract(q.y * 4.5)); return mix(vec3(0.05, 0.24, 0.20), vec3(0.09, 0.42, 0.30), g * step(0.1, l) + 0.3 * paint.y); }
  if (k < 9.5) { float g = fract(q.x * 0.22 + 0.2 * sin(q.y * 0.3)), y = fract(q.y * 0.05 - time * 0.55 + hash(vec2(floor(q.x * 0.22), 1.0))); vec3 c = mix(inks[2], mix(inks[2], CREAM, 0.55), step(0.55, y)); c = mix(c, CREAM, step(abs(g - 0.5), 0.10)); return mix(c, CREAM, smoothstep(0.80, 0.98, paint.y)); }
  if (k < 10.5) { vec2 u = vec2(q.x, q.y / 9.0); return mix(mix(vec3(0.42, 0.10, 0.09), INK, carve(u, 0.0, foot(u))), glow(0.35), (0.10 + 0.22 * awake) * (0.7 + 0.3 * beat)); }
  if (k < 11.5) { vec2 u = q / 13.0; float a = carve(u, mod(floor(u.y / 2.0), 5.0), foot(u)) * (t > 900.0 ? 0.5 : 1.0); return mix(wood * 0.92, mix(wood, INK, 0.62), a); }
  return mix(vec3(0.93, 0.72, 0.42), vec3(0.98, 0.86, 0.60), step(0.3, l)) * (0.8 + 0.2 * shade);
}`;

const MOVE = `
vec3 moved(vec3 p, inout vec3 n, vec4 paint, float seed) {
  float k = floor(paint.x + 0.5), a = seed * 6.2831853;
  if (k == 7.0) { float h = paint.z * paint.z; p.xz += h * 0.35 * vec2(sin(time * 9.0 + a), cos(time * 7.3 + a * 2.0)); p.y += h * (0.5 * sin(time * 12.0 + a) + 0.9 * beat + 0.8 * awake); }
  if (k == 8.0) { float h = paint.y; p.y += 0.35 * h * h * sin(time * 1.3 + a + paint.z * 9.0); p.x += 0.12 * h * sin(time * 0.9 + a); }
  // Only the scrolls sway, which are marked for it: they are small about their root.
  if (k == 6.0 && paint.y > 0.5) { float h = length(p.xy); p.xy += h * h * 0.05 * vec2(-p.y, p.x) * sin(time * 1.4 + a + 2.0 * beat); }
  return p;
}`;

export const paint = { glsl: TOOLS, sky: SKY, floor: FLOOR, pad: PAD, ramp: RAMP, solid: SOLID, move: MOVE };
