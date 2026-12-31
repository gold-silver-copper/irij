// The worlds' colours and the lie of their land.

export const PALETTES = [
  { a: [1.0, 0.24, 0.13], b: [1.0, 0.70, 0.0], c: [0.14, 0.28, 1.0], pale: [1.0, 0.93, 0.80] },
  { a: [1.0, 0.16, 0.50], b: [0.0, 0.78, 0.66], c: [1.0, 0.86, 0.16], pale: [1.0, 0.90, 0.95] },
  { a: [0.10, 0.68, 1.0], b: [1.0, 0.42, 0.05], c: [0.70, 0.94, 0.08], pale: [0.96, 1.0, 0.90] },
  { a: [0.52, 0.20, 1.0], b: [1.0, 0.36, 0.30], c: [0.25, 0.94, 0.62], pale: [0.93, 0.90, 1.0] },
  { a: [0.96, 0.10, 0.16], b: [0.95, 0.95, 0.92], c: [0.05, 0.60, 0.70], pale: [1.0, 1.0, 1.0] },
];

const PHI = (1 + Math.sqrt(5)) / 2, unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Two directions square to `n` and to each other. */
export const frame = (n) => { const u = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)); return [u, cross(n, u)]; };

// Twelve corners and twenty faces of the icosahedron: big domes with small ones between.
const CORNERS = [], FACES = [];
for (const s of [1, -1]) for (const t of [PHI, -PHI]) CORNERS.push(unit([0, s, t]), unit([s, t, 0]), unit([t, 0, s]));
for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
  const near = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > 0.4;
  if (near(CORNERS[i], CORNERS[j]) && near(CORNERS[j], CORNERS[k]) && near(CORNERS[i], CORNERS[k])) FACES.push(unit(CORNERS[i].map((x, n) => x + CORNERS[j][n] + CORNERS[k][n])));
}
const most = (list, x, y, z) => { let m = -1; for (let i = 0; i < list.length; i++) { const c = list[i], d = c[0] * x + c[1] * y + c[2] * z; if (d > m) m = d; } return m; };
const soft = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** The land's height as a part of the radius, in a direction. */
export function relief(b, x, y, z) {
  const f = b.turn, u = f[0] * x + f[1] * y + f[2] * z, v = f[3] * x + f[4] * y + f[5] * z, w = f[6] * x + f[7] * y + f[8] * z;
  if (b.land === 'dunes') return b.rough * (Math.sin(6.5 * u + 1.2 * Math.sin(2.6 * v)) + 0.34 * Math.sin(13 * v + 1.5 * Math.sin(5.2 * w)));
  if (b.land === 'domes') return b.rough * (2.1 * soft((most(CORNERS, u, v, w) - 0.86) / 0.13) + 0.9 * soft((most(FACES, u, v, w) - 0.955) / 0.043) - 0.7);
  if (b.land === 'bowls') { const d = most(CORNERS, u, v, w), e = most(FACES, u, v, w); return b.rough * (1.0 * soft((d - 0.83) / 0.08) - 2.2 * soft((d - 0.90) / 0.09) + 0.5 * soft((e - 0.94) / 0.032) - 1.1 * soft((e - 0.968) / 0.028)); }
  return 0;
}

