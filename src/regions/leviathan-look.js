// How Leviathan looks: evening over a sea of cloud, violet above and rose below;
// dark skin with a tracery of pointed arches in it, bone, and one warm light.

const c = (h) => [16, 8, 0].map((s) => ((h >> s) & 255) / 255);

export const look = {
  id: 'leviathan', name: 'Leviathan',
  haze: c(0xeeb2a6), dawn: c(0xf6c79a), sun: [-0.55, 0.15, -1],
  //    light        cloud        its shade    dark skin    skin         ramp         pain         bone
  inks: [c(0xffc66b), c(0xffe6dc), c(0x9a78a8), c(0x2a1c48), c(0x5a4686), c(0xff9148), c(0xff1a3c), c(0xfff0d4)],
  glsl: `
/** Windows of pointed arches, and in every window two smaller: x the bars, y the tone of the pane. */
vec2 lace(vec2 q) {
  float px = max(length(dFdx(q)), length(dFdy(q))), bar = 0.0, pane = 0.0, w = 1.0, size = 48.0;
  for (int i = 0; i < 6; i++) {
    float seen = smoothstep(0.42, 0.10, px / size); if (seen <= 0.0) break;
    vec2 cell = floor(q / size), f = q / size - cell; f.x = abs(f.x - 0.5);
    float arc = length(vec2(f.x + 0.272, max(f.y - 0.30, 0.0))) - 0.733, thin = max(0.006, 0.09 / size), aa = px / size, d = min(abs(arc), min(f.y, 1.0 - f.y));
    bar = max(bar, smoothstep(thin + aa, thin * 0.6, d) * clamp(thin * 2.5 / aa, 0.3, 1.0) * w * seen);
    pane += (hash(cell + float(i) * 7.1) - 0.5) * w * seen * smoothstep(aa, -aa, arc);
    w *= 0.76; size *= 0.5;
  }
  return vec2(bar, pane);
}
/** Round heads of cloud, and creases between them. */
float puffs(vec2 p, float fine) { float s = 0.0, w = 0.54; for (int i = 0; i < 4; i++) { if (fine > 0.5) { s += w * 0.55; } else { float n = noise(p); s += w * (1.0 - abs(2.0 * n - 1.0)); } p = mat2(1.7, 1.1, -1.1, 1.7) * p + 3.7; w *= 0.5; fine *= 2.02; } return s; }
/** Light that runs along the sleeper once it wakes, from its brow to its tail, and goes on in beats. */
float run(float s) { float go = awake * 2100.0 - 200.0 - s; return awake < 0.999 ? smoothstep(0.0, 60.0, go) * (0.35 + 1.6 * exp(-max(go, 0.0) * 0.008)) : 0.42 + 0.75 * pow(0.5 + 0.5 * sin(s * 0.012 - time * 1.3), 6.0); }`,
  move: `vec3 moved(vec3 p, inout vec3 n, vec4 paint, float seed) {
    // The sleeper breathes, slowly, from its breast backward.
    if (paint.z < 0.5) return p + n * paint.w * (0.9 + 0.8 * awake) * sin(time * 0.55 - paint.x * 0.004);
    if (paint.z < 4.5) return p;
    // The one that swims: its tail beats, its fins row, and all of it goes round, far up.
    float R = 330.0, z = p.z, back = clamp((90.0 - z) / 220.0, 0.0, 1.0), t = time * 0.62; p.y += 13.0 * back * back * sin(t + z * 0.018) + 15.0 * paint.w * sin(t * 0.8 + 0.6);
    float a = time * 0.026 + z / R, c = cos(a), s = sin(a), r = R + p.x; n = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
    return vec3(r * c, 556.0 + p.y + 22.0 * sin(time * 0.07) + z * 0.06 * cos(time * 0.07), r * s);
  }`,
  sky: `vec3 sky(vec3 d) {
    float up = clamp(d.y, 0.0, 1.0), s = max(dot(d, sun), 0.0); vec3 top = mix(vec3(0.21, 0.16, 0.42), vec3(0.34, 0.20, 0.46), awake);
    vec3 c = mix(haze, top, 1.0 - pow(1.0 - up, 2.6)); c = mix(c, vec3(1.0, 0.80, 0.58), 0.55 * pow(s, 6.0)); c += vec3(1.0, 0.86, 0.6) * 0.35 * pow(s, 60.0);
    // Long veils high up, lit from below.
    if (d.y > 0.03) { vec2 p = d.xz / (d.y + 0.16); float v = puffs(vec2(p.x * 0.5 + p.y * 0.2, p.y * 1.7) + time * 0.004, 0.0); c = mix(c, mix(vec3(0.95, 0.62, 0.62), vec3(1.0, 0.84, 0.70), s * s), smoothstep(0.52, 0.86, v) * 0.55 * smoothstep(0.03, 0.2, d.y) * (1.0 - smoothstep(0.45, 0.9, d.y))); }
    c = mix(c, vec3(1.0, 0.95, 0.80), edge(s - 0.99860)); vec2 g = d.xz / (abs(d.y) + 0.4) * 70.0, i = floor(g); float h = hash(i); return c + step(0.972, h) * smoothstep(0.16, 0.03, length(fract(g) - 0.5)) * smoothstep(0.35, 0.8, d.y) * (0.25 + 0.5 * fract(h * 331.0));
  }`,
  floor: `vec3 shallows(vec3 p, vec3 n, vec3 d, float t) {
    float px = t * 0.0016 / max(-d.y, 0.04); vec2 q = p.xz * 0.030 + vec2(time * 0.012, time * 0.007), into = d.xz / max(-d.y, 0.22) * 0.030;
    // One looks a little way into it: down until the cloud is as high as the look.
    float h = puffs(q, px * 0.06); q += into * (1.0 - h) * 2.6; h = puffs(q, px * 0.06); float lit = h - puffs(q + normalize(sun.xz) * 0.16, px * 0.06);
    vec3 c = mix(inks[2], inks[1], clamp(h * 1.35 - 0.22 + lit * 1.5, 0.0, 1.0)); c = mix(c, vec3(1.0, 0.80, 0.60), clamp(lit * 1.8, 0.0, 0.6)); c = mix(c, vec3(0.42, 0.30, 0.56), smoothstep(0.42, 0.16, h) * 0.75);
    // Awake there is light under it, that comes and goes.
    float deep = noise(p.xz * 0.012 + time * 0.10) * noise(p.xz * 0.031 - time * 0.07); c += inks[0] * awake * smoothstep(0.26, 0.60, deep) * (0.9 - h) * 1.3;
    return mix(c, haze, 0.55 * pow(1.0 - abs(d.y), 7.0));
  }`,
  pad: `vec3 pad(vec3 p, vec3 n, vec3 d, vec2 q, float rim, float size, float seed, float lit, float t) {
    float l = length(q), r = l + max(rim, 0.0), a = atan(q.y, q.x) + seed * 6.283, wake = max(lit, awake * (0.22 + 0.5 * pow(0.5 + 0.5 * sin(time * 1.3 - length(p.xz) * 0.02), 5.0)));
    if (rim < 0.0) return mix(mix(inks[7] * 0.80, inks[2], clamp(-rim * 0.5, 0.0, 1.0)), inks[1], smoothstep(-0.9, -2.0, rim) * 0.7);
    vec3 c = inks[3]; float bars = 0.0, k = l / r;
    // A step is a scale, grown in rings from its root; a stone is a vertebra with its processes; a plate a rose window.
    if (size < 0.5) { vec2 root = vec2(cos(seed * 6.283), sin(seed * 6.283)) * r * 0.75; float g = length(q - root); bars = lines(g, 0.42, 0.10); c = mix(inks[3], inks[4], clamp(g / (1.7 * r), 0.0, 1.0) * 0.9); }
    else if (size < 1.5) { float s5 = abs(fract(a / 6.28318 * 5.0) - 0.5) / 5.0 * 6.28318 * l; c = mix(c, inks[4], edge(0.40 - k)); bars = max(edge(0.10 - abs(l - r * 0.40)), max(edge(0.26 * (1.0 - k) + 0.05 - s5) * edge(k - 0.40), edge(r * 0.17 - l))); }
    else { float m = k > 0.62 ? 24.0 : k > 0.30 ? 12.0 : 6.0, u = (fract(a / 6.28318 * m) - 0.5) * 6.28318 / m * l, w = 6.28318 / m * l, e = k > 0.62 ? (k - 0.62) / 0.38 : k > 0.30 ? (k - 0.30) / 0.32 : k / 0.30; float arch = length(vec2(abs(u) / w + 0.272, max(e - 0.35, 0.0) * 0.95)) - 0.70; bars = max(edge(0.05 - abs(arch) * w * 0.5), max(edge(0.09 - abs(l - r * 0.62)), edge(0.09 - abs(l - r * 0.30)))); c = mix(c, mix(inks[4], inks[5] * 0.75, hash(vec2(floor(a / 6.28318 * m), m))), edge(-arch) * 0.75); }
    float away = 1.0 - smoothstep(60.0, 220.0, t); c = mix(c, mix(inks[4] * 1.35, inks[0], clamp(wake * 1.5, 0.0, 1.0)), bars * mix(0.35, 0.85, away)); c = mix(c, inks[0], 0.62 * smoothstep(0.0, 0.5, lit) * (0.5 + 0.5 * bars)); c += inks[0] * edge(0.18 - abs(l - (1.0 - lit) * r * 1.7)) * lit * step(0.02, lit);
    float thin = max(0.11, fwidth(rim) * 0.8); return mix(c, inks[7], edge(thin - abs(rim - thin - 0.02)));
  }`,
  ramp: `vec3 ramp(vec3 p, vec3 n, vec3 d, float across, float s, float lip, float kind, float under, float rises, float t) {
    bool wall = kind > 1.5 && kind < 2.5; if (wall) { lip -= 20.0; if (lip < 0.0) return mix(inks[3], inks[4], 0.4); }
    vec2 l = t < 420.0 ? lace(vec2(s, across * 1.2 + 3.0) * 1.6) : vec2(0.0); float side = dot(n, normalize(vec3(-0.5, 0.35, -0.75)));
    if (under > 0.5) return mix(mix(inks[3], inks[4], 0.55 + 0.4 * n.y), inks[5] * 0.7, 0.35 * lines(s, 20.0, 0.6));
    vec3 c = inks[5] * (0.80 + 0.24 * side); c = mix(c, inks[3], 0.42 * l.x) * (1.0 + 0.34 * l.y); c = mix(c, inks[0], 0.5 * lines(across + 0.3 * sin(s * 0.4), 1.9, 0.05));
    if (rises > 0.5) { c = mix(inks[0], inks[7], 0.35 + 0.3 * side); float v = s - time * 52.0; c = mix(c, inks[5] * 0.92, 0.55 * edge(0.24 - abs(fract((v + across * 1.6) / 26.0) - 0.5))); c = mix(c, inks[4], 0.40 * lines(v + across * 1.6, 3.25, 0.16)); c = mix(c, inks[1], 0.8 * l.x); c += 0.30 * pow(fract(v / 90.0), 8.0); }
    // On the sleeper a way grows out of its skin, and its light goes along it.
    if (kind > 1.5) { float grown = smoothstep(5.0, 0.4, lip - 2.4 * l.x); c = mix(c, mix(inks[3], inks[4], 0.6 + l.y), grown * 0.85); if (wall) c += inks[0] * run(s) * step(0.001, awake) * 0.30 * (l.x + 0.25); }
    c = mix(c, inks[3], (rises > 0.5 ? 0.35 : 0.78) * lines(s, 10.0, 0.34)); float thin = fwidth(across) * 0.9; return mix(c, mix(inks[7], inks[0], 0.35), max(edge(max(0.40, thin) - lip), 0.9 * edge(max(0.13, thin * 0.7) - across)));
  }`,
  solid: `vec3 solid(vec3 p, vec3 n, vec3 d, vec4 paint, float seed, float t) {
    float kind = floor(paint.z + 0.5), lit = max(dot(n, normalize(sun + vec3(0.0, 0.35, 0.0))), 0.0), sky_ = 0.5 + 0.5 * n.y, rim = pow(1.0 - abs(dot(n, d)), 3.0); vec3 warm = vec3(1.0, 0.78, 0.62), c;
    if (kind == 1.0) { c = mix(vec3(0.62, 0.48, 0.66), inks[7], 0.25 + 0.75 * lit) * (0.72 + 0.28 * sky_); c = mix(c, inks[1], seed > 0.0 ? smoothstep(2.6, -0.5, p.y - seed) * 0.6 : 0.0); return c + rim * warm * 0.25 + inks[0] * awake * 0.10; }
    if (kind == 2.0) {
      // Shut to a slit, and opening wide.
      vec2 q = paint.xy; float lid = mix(0.05, 0.86, smoothstep(0.1, 0.8, awake)) * sqrt(max(0.0, 1.0 - q.x * q.x)), r = length(q * vec2(1.0, 1.0)); float open = edge(lid - abs(q.y)), iris = edge(0.66 - r), slit = edge(0.10 + 0.05 * sin(time * 0.7) - abs(q.x) * (1.0 + 1.2 * q.y * q.y)) * edge(0.52 - r);
      vec3 skin = mix(inks[3], inks[4], 0.5 + 0.5 * n.y) * (0.8 + 0.4 * lit); skin = mix(skin, inks[0], edge(0.035 - abs(abs(q.y) - lid)) * 0.9); vec3 ball = mix(vec3(0.10, 0.05, 0.16), mix(inks[5], inks[0], r * 1.3) * (0.95 + 0.25 * sin(atan(q.y, q.x) * 30.0)), iris); ball = mix(ball, vec3(0.06, 0.02, 0.10), slit); ball += edge(0.10 - length(q - vec2(0.26, 0.30))) * 0.9; return mix(skin, ball, open);
    }
    if (kind == 4.0) { float hot = 1.0 - awake; return mix(vec3(0.07, 0.03, 0.09) + 0.10 * lit, inks[6], hot * (paint.y * 0.8 + 0.25 * lines(paint.x, 5.0, 0.5)) * (0.65 + 0.35 * sin(time * 4.0))) + rim * mix(inks[6], inks[0], awake) * 0.4; }
    if (kind == 5.0) { c = mix(inks[3], inks[4], 0.35 + 0.5 * lit); c = mix(c, vec3(0.90, 0.70, 0.74), smoothstep(0.1, -0.7, n.y) * 0.75); vec2 l = lace(paint.xy); return c + inks[0] * l.x * (0.22 + 0.5 * awake) + rim * warm * 0.35; }
    vec2 l = lace(paint.xy); float web = kind == 3.0 ? 1.0 : 0.0; c = mix(inks[3], inks[4], clamp(0.42 + l.y * 0.9 + 0.35 * lit, 0.0, 1.0)); c = mix(c, vec3(0.80, 0.60, 0.72), (1.0 - web) * smoothstep(-0.10, -0.85, n.y) * (0.60 + 0.25 * smoothstep(-0.3, 0.3, sin(paint.y * 0.9))));
    if (web > 0.5) c = mix(c, mix(inks[5], vec3(0.86, 0.42, 0.50), 0.55), 0.42 * pow(max(dot(d, sun), 0.0), 2.0) + 0.16);
    c *= (0.74 + 0.30 * sky_ + 0.34 * lit) * (1.0 - 0.30 * awake); float vein = run(web > 0.5 ? paint.x + 300.0 : paint.x) * step(0.001, awake), asleep = 0.16 + 0.12 * sin(paint.x * 0.02 - time * 0.5);
    c = mix(c, inks[0], clamp(l.x * (asleep + vein), 0.0, 1.0)); c += inks[0] * vein * (0.07 + 0.45 * l.x); return mix(c, warm, rim * (0.28 + 0.3 * lit));
  }`,
};
