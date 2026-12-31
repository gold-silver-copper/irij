// Shapes for the card: 7 numbers a corner (place, upright, height or stripe).
import { relief } from './relief.js';

const balls = new Map();
function ball(level) {
  if (balls.has(level)) return balls.get(level);
  const g = (1 + Math.sqrt(5)) / 2;
  let points = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map((v) => { const l = Math.hypot(...v); return v.map((x) => x / l); });
  let faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let n = 0; n < level; n++) {
    const known = new Map(), next = [];
    const mid = (a, b) => {
      const key = a < b ? a * 65536 + b : b * 65536 + a;
      if (!known.has(key)) { const v = points[a].map((x, i) => x + points[b][i]), l = Math.hypot(...v); known.set(key, points.push(v.map((x) => x / l)) - 1); }
      return known.get(key);
    };
    for (let i = 0; i < faces.length; i += 3) { const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]], p = mid(a, b), q = mid(b, c), s = mid(c, a); next.push(a, p, s, b, q, p, c, s, q, p, q, s); }
    faces = next;
  }
  const made = { points: new Float32Array(points.flat()), faces: new Uint32Array(faces) };
  balls.set(level, made);
  return made;
}

/** A round body of radius 1 with its land on it. */
export function globe(b) {
  const { points, faces } = ball(b.R > 150 ? 6 : b.R > 14 ? 5 : 4), n = points.length / 3, data = new Float32Array(n * 7);
  for (let i = 0; i < n; i++) {
    const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2], h = b.rough ? relief(b, x, y, z) : 0;
    data[i * 7] = x * (1 + h); data[i * 7 + 1] = y * (1 + h); data[i * 7 + 2] = z * (1 + h); data[i * 7 + 6] = b.rough ? h / b.rough : y * 1.5;
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i] * 7, c = faces[i + 1] * 7, d = faces[i + 2] * 7;
    const ux = data[c] - data[a], uy = data[c + 1] - data[a + 1], uz = data[c + 2] - data[a + 2], vx = data[d] - data[a], vy = data[d + 1] - data[a + 1], vz = data[d + 2] - data[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const at of [a, c, d]) { data[at + 3] += x; data[at + 4] += y; data[at + 5] += z; }
  }
  return { data, faces };
}

/** A tube of radius `r` along places, each with a way on (`f`) and a way out (`u`). */
export function tube(stations, r) {
  const round = 20, data = [], faces = [], base = stations[0].p;
  stations.forEach(({ p, f, u }, i) => {
    const s = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    for (let j = 0; j <= round; j++) {
      const t = (j / round) * Math.PI * 2, n = s.map((x, k) => x * Math.cos(t) + u[k] * Math.sin(t));
      data.push(...p.map((x, k) => x - base[k] + n[k] * r), ...n, i / 3);
      if (i + 1 < stations.length && j < round) { const a = i * (round + 1) + j, b = a + round + 1; faces.push(a, b, a + 1, a + 1, b, b + 1); }
    }
  });
  return { data: new Float32Array(data), faces: new Uint32Array(faces) };
}
/** A ridge as it is drawn: a place from its first station, the upright of its face, then how far it is from the ridge, along it and from the edge, and which side it is. */
export function ridge(route, ramp) {
  const base = ramp.line[0].p, out = [], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, faces = [[0, 1, 1], [3, 0, -1], [1, 2, 0], [2, 3, 0]];
  const rings = ramp.line.map((s) => route.ring(s)), upright = (i, [n, m]) => { const a = rings[Math.max(0, i - 1)], b = rings[Math.min(rings.length - 1, i + 1)], e = rings[i][m].map((x, k) => x - rings[i][n][k]), g = b[n].map((x, k) => x - a[n][k] + b[m][k] - a[m][k]); return unit([g[1] * e[2] - g[2] * e[1], g[2] * e[0] - g[0] * e[2], g[0] * e[1] - g[1] * e[0]]); };
  const normals = rings.map((_, i) => faces.map((f) => upright(i, f).map((x) => -x)));
  for (let i = 0; i + 1 < rings.length; i++) faces.forEach(([n, m, side], q) => {
    const corner = (j, which) => { const far = which === 0 ? 0 : which === 2 ? 0 : ramp.line[j].w * 1.68; return [...rings[j][which].map((x, k) => x - base[k]), ...normals[j][q], far, j * 5, ramp.line[j].w * 1.68 - far, side]; };
    const [a, b, c, d] = [corner(i, n), corner(i, m), corner(i + 1, m), corner(i + 1, n)];
    out.push(...a, ...b, ...c, ...a, ...c, ...d);
  });
  return new Float32Array(out);
}
