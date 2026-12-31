// How Red Sun looks: flat ink, big shapes, clear edges. No light is worked out;
// a thing has the tone of the side it shows.

const c = (h) => [16, 8, 0].map((s) => ((h >> s) & 255) / 255);

export const look = {
  id: 'descent', name: 'Red Sun',
  haze: c(0xf4e3c1), dawn: c(0xf7cfa6), sun: [0.42, 0.24, -1],
  //    red          cream        black        slate        sand         deep red     rose         white
  inks: [c(0xe8412c), c(0xf4e3c1), c(0x16161d), c(0x3a3a48), c(0xdcc398), c(0x8f1f1a), c(0xf0a383), c(0xfffaec)],
  glsl: `
/** The sun as one looks at it, 0 or 1: a disc, cut into bars toward its foot. */
float disc(vec3 d) {
  vec3 s = sun, r = normalize(cross(s, vec3(0, 1, 0))), u = cross(r, s); float f = dot(d, s); if (f < 0.2) return 0.0;
  vec2 p = vec2(dot(d, r), dot(d, u)) / f; float low = 0.10 - p.y, row = fract(low * 13.0 - time * 0.06 * awake);
  return edge(0.40 + 0.05 * awake - length(p)) * (low < 0.0 ? 1.0 : edge(row - 0.16 - low * 1.15));
}
/** Squares with their middles taken out, and again, and again: 1 where one is left. q from 0 to 1, fine how much of it a dot covers. */
float carpet(vec2 q, float fine) {
  float left = 1.0; vec2 p = q;
  for (int i = 0; i < 3; i++) { if (fine > 0.22) break; p = fract(p * 3.0); vec2 m = abs(p - 0.5); fine *= 3.0; left = min(left, 1.0 - smoothstep(-fine, fine, 0.1667 - max(m.x, m.y)) * (1.0 - smoothstep(0.1, 0.3, fine))); }
  return left;
}
/** Scales of a wave, each with arcs in it. */
float scales(vec2 p, float w) {
  float far = max(fwidth(p.x), fwidth(p.y)) / w; p /= w; float c = 0.0, row = floor(p.y * 2.0);
  for (int i = 2; i >= 0; i--) { float k = row - float(i) + 1.0; vec2 m = vec2((floor(p.x + mod(k, 2.0) * 0.5) + 0.5) - mod(k, 2.0) * 0.5, k * 0.5); float r = length(p - m); if (r < 0.5 && p.y > m.y - 0.5) { c = abs(fract(r * 6.0) - 0.5) * 2.0; break; } }
  return smoothstep(0.45 - far * 6.0, 0.55 + far * 6.0, c) * (1.0 - smoothstep(0.05, 0.16, far)) + 0.5 * smoothstep(0.05, 0.16, far);
}`,
  sky: `vec3 sky(vec3 d) {
    vec3 s = sun, r = normalize(cross(s, vec3(0, 1, 0))), u = cross(r, s); float f = dot(d, s); vec2 p = vec2(dot(d, r), dot(d, u)) / max(f, 0.05); float away = length(p);
    vec3 c = inks[1];
    // Broad steps, a little darker overhead, a little lighter about the sun.
    c = mix(c, inks[4], 0.30 * edge(d.y - 0.34) + 0.30 * edge(d.y - 0.62));
    if (f > 0.05) {
      c = mix(c, inks[7], 0.55 * edge(0.72 - away) + 0.35 * edge(1.10 - away));
      float wedge = edge(sin(atan(p.y, p.x) * 15.0 + time * 0.07)); c = mix(c, inks[6], awake * 0.62 * wedge * edge(away - 0.5));
    }
    // Bars of cloud, as if cut out.
    float row = floor(d.y * 26.0), a = atan(d.x, -d.z), cut = noise(vec2(a * 2.6 + row * 7.3 + time * 0.004, row * 3.1)); c = mix(c, inks[7], step(2.0, row) * step(row, 15.0) * edge(cut - 0.70) * edge(0.36 - abs(fract(d.y * 26.0) - 0.5)));
    return mix(c, inks[0], disc(d));
  }`,
  floor: `vec3 shallows(vec3 p, vec3 n, vec3 d, float t) {
    vec2 w = p.xz + vec2(time * 0.5, 0.0); float big = scales(w, 26.0), small = scales(w * mat2(0.8, 0.6, -0.6, 0.8), 6.5);
    vec3 c = mix(inks[1], inks[4], 0.62); c = mix(c, inks[4] * 0.88, 0.55 * big); c = mix(c, inks[1], 0.22 * small * (1.0 - big));
    // The sun lies in it, in bars that the water moves.
    float sway = (noise(vec2(p.x * 0.05, p.z * 0.35 + time * 0.4)) - 0.5) * 0.05; vec3 e = reflect(d, normalize(vec3(n.x * 0.3 + sway, 1.0, n.z * 0.3)));
    c = mix(c, inks[0], 0.80 * disc(e) * smoothstep(0.0, 0.05, e.y));
    // Awake, rings go out from the mountain.
    vec2 m = p.xz - 1400.0 * floor(p.xz / 1400.0 + 0.5); float ring = length(m); c = mix(c, inks[0], awake * 0.85 * edge(2.2 - abs(fract((ring - time * 26.0) / 150.0) - 0.5) * 150.0) * smoothstep(700.0, 200.0, ring));
    return c;
  }`,
  pad: `vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) {
    float r = length(q) + max(rim, 0.0), a = seed * 6.283; vec2 k = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    if (rim < 0.0) return mix(inks[0], inks[5], edge(-rim - 0.5));
    vec3 c = inks[2]; float glow = max(lit, awake * (0.25 + 0.3 * beat) * step(0.45, hash(vec2(seed, 3.0))));
    if (size < 0.5) { c = mix(c, inks[3], edge(k.x)); c = mix(c, inks[0], edge(r * 0.30 - length(q))); }
    else if (size < 1.5) { float g = rim / r; c = mix(c, inks[3], edge(g - 0.24) * edge(0.46 - g) + edge(g - 0.66) * edge(0.82 - g)); c = mix(c, inks[0], edge(0.34 * r - max(abs(k.x) * 0.866 + k.y * 0.5, -k.y) * 2.0)); }
    else { vec2 u = k / (r * 1.5) + 0.5; float fine = max(fwidth(u.x), fwidth(u.y)); c = mix(inks[3] * 1.15, c, carpet(u, fine)); float s = length(q) / r, low = 0.06 - k.y / r; c = mix(c, inks[0], edge(0.42 - s) * (low < 0.0 ? 1.0 : edge(fract(low * 9.0) - 0.2 - low))); }
    c = mix(c, inks[0], smoothstep(0.0, 0.35, glow) * (size < 1.5 ? 0.9 : 0.65)); c = mix(c, inks[7], edge(0.16 - abs(length(q) - (1.0 - lit) * r * 1.6)) * step(0.02, lit) * lit);
    // The rim, never thinner than a dot.
    float thin = max(0.15, fwidth(rim) * 0.8); return mix(c, inks[7], edge(thin - abs(rim - thin - 0.04)));
  }`,
  ramp: `vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
    // The back of a banked wall, behind its lip.
    if (kind > 1.5) { lip -= 20.0; if (lip < 0.0) return mix(inks[2], inks[5], 0.30 + 0.25 * edge(fract(s / 40.0) - 0.5)); }
    float side = dot(n, vec3(0.55, 0.0, 0.83)); vec3 dark = side > 0.0 ? inks[2] : inks[3], c = dark;
    // Half suns down the face, one to a field; close up only.
    float w = across + lip, row = floor(s / 20.0); vec2 m = vec2(across - w * (0.36 + 0.28 * mod(row, 2.0)), fract(s / 20.0) * 20.0 - 10.0); float sun_ = edge(min(6.5, w * 0.3) - length(m)) * edge(fract(m.y * 0.42 + 0.5) - 0.22 - m.y * 0.03);
    c = mix(c, side > 0.0 ? inks[3] : inks[2], 0.75 * sun_ * (1.0 - smoothstep(250.0, 500.0, t)));
    if (rises > 0.5) { c = side > 0.0 ? inks[0] : inks[0] * 0.86; float v = fract((s - time * 46.0 + across * 0.9) / 30.0); c = mix(c, inks[5], 0.55 * lines(s - time * 46.0 + across * 0.9, 3.75, 0.5)); c = mix(c, inks[7], edge(0.15 - abs(v - 0.5)) * (1.0 - smoothstep(500.0, 1500.0, t)) * 0.95); c = mix(c, inks[0], edge(0.022 - abs(v - 0.5))); }
    if (under > 0.5) return mix(rises > 0.5 ? inks[5] : mix(inks[2], inks[5], 0.55), inks[6], 0.35 * lines(s, 20.0, 0.5));
    if (rises < 0.5) c = mix(c, inks[7], 0.16 * lines(s, 2.0, 0.07));
    vec3 pale = rises > 0.5 ? inks[2] : inks[7]; c = mix(c, inks[7], (rises > 0.5 ? 0.0 : 0.9) * lines(s, 10.0, 0.32));
    float thin = fwidth(across) * 0.9; return mix(c, pale, max(edge(max(0.42, thin) - lip), 0.9 * edge(max(rises > 0.5 ? 0.09 : 0.14, thin * 0.7) - across)));
  }`,
  solid: `vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) {
    // The ring and other round things have no edges.
    if (paint.w < 0.0) { float a = fract(paint.x * 12.0 - time * 0.1); return mix(mix(inks[0], inks[7], edge(paint.y - 0.5)), inks[2], paint.y > 0.5 ? 0.0 : edge(a - 0.86)); }
    vec2 u = paint.xy, s = paint.zw; float e = min(min(u.x, 1.0 - u.x) * s.x, min(u.y, 1.0 - u.y) * s.y), side = abs(n.y) > 0.5 ? 2.0 : abs(n.x) > abs(n.z) ? 1.0 : 0.0, thin = fwidth(e);
    vec3 a = inks[2], b = inks[2] + 0.055, top = inks[3]; if (seed > 0.0) { bool red = seed > 0.55; a = red ? inks[0] : inks[2]; b = red ? inks[5] : inks[3]; top = red ? inks[6] : inks[4]; }
    vec3 c = side > 1.5 ? top : side > 0.5 ? b : a;
    // Windows in the slabs, by the rule of the carpet, dark as long as it sleeps.
    if (seed <= 0.0 && side < 1.5) { vec2 g = u * s / 40.0; float fine = max(fwidth(g.x), fwidth(g.y)), hole = 1.0 - carpet(fract(g), fine), on = smoothstep(0.0, 12.0, awake * 330.0 - p.y) * step(0.01, awake), which = hash(floor(g * 9.0) + 0.5); c = mix(c, mix(inks[3] * 0.9, which > 0.32 ? inks[0] : inks[7], on), hole * mix(0.55, 0.65 + 0.35 * beat, on)); }
    return mix(c, seed > 0.55 ? inks[2] : inks[7], edge(max(seed > 0.0 ? 0.08 : 0.34, thin * 0.7) - e) * (seed > 0.0 ? 1.0 - smoothstep(0.06, 0.22, thin) : 1.0 - 0.6 * smoothstep(900.0, 3000.0, t)));
  }`,
};
