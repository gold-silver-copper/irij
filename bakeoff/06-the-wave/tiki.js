// The great heads. A face is cut out of flat shapes, each with a height and a
// paint; in its forehead and between its teeth sits a smaller face, and in that
// one another. The heights make the carving, the paints the picture on it.
import { random } from './route.js';

export const LAYERS = 4, SIZE = 1024;
/** The hole in the greatest one, as parts of its width from the middle and of its height. */
export const MOUTH = { half: 0.30, low: 0.125, high: 0.43 };

/** Five plates to cut into: how high, ink, cream, red, and what glows. */
function plates() {
  return Object.fromEntries(['high', 'ink', 'cream', 'hot', 'eye'].map((k) => { const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true }); g.lineJoin = 'round'; g.lineCap = 'round'; return [k, g]; }));
}

function carver(P) {
  const all = Object.values(P);
  /** Cuts a shape: its height (0 to 1), its paint, and how thick the line about it is. */
  const cut = (points, high, paint = '', line = 0) => {
    for (const g of all) { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
    P.high.fillStyle = `rgb(${high * 255},0,0)`; P.high.fill();
    for (const k of ['ink', 'cream', 'hot', 'eye']) { P[k].fillStyle = k === paint ? '#fff' : '#000'; P[k].fill(); }
    if (line) { P.ink.strokeStyle = '#fff'; P.ink.lineWidth = line; P.ink.stroke(); for (const k of ['cream', 'hot', 'eye']) { P[k].strokeStyle = '#000'; P[k].lineWidth = line; P[k].stroke(); } }
  };
  const round = (x, y, a, b, n = 40, power = 2) => Array.from({ length: n }, (_, i) => { const t = i / n * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); return [x + a * Math.sign(c) * Math.abs(c) ** (2 / power), y + b * Math.sign(s) * Math.abs(s) ** (2 / power)]; });
  const teeth = (x0, x1, y0, y1, n, high, paint, line, square = 0) => { const w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * w; cut(square ? [[a + w * 0.06, y0], [a + w * 0.94, y0], [a + w * (0.94 - square), y1], [a + w * (0.06 + square), y1]] : [[a, y0], [a + w, y0], [a + w / 2, y1]], high, paint, line); } };
  return { cut, round, teeth };
}

/** A face in a box (x, y its top left; y goes down), `deep` faces deep. */
function face(tools, x, y, w, h, deep, style, open) {
  const { cut, round, teeth } = tools, X = (u) => x + w * (0.5 + u / 2), Y = (v) => y + h * v, L = Math.max(1.6, w * 0.011), pair = (points, ...rest) => { for (const s of [1, -1]) cut(points.map(([u, v]) => [X(u * s), Y(v)]), ...rest); };
  cut([[X(-1), Y(0)], [X(1), Y(0)], [X(1), Y(1)], [X(-1), Y(1)]], 0.42);
  // The crown: planks with points, and rows of teeth under them.
  const planks = style === 1 ? 7 : 9;
  for (let i = 0; i < planks; i++) { const a = -0.96 + 1.92 * i / planks, b = a + 1.92 / planks, m = (a + b) / 2, up = 0.012 + 0.05 * Math.abs(m); cut([[X(a), Y(0.15)], [X(a), Y(up + 0.035)], [X(m), Y(up)], [X(b), Y(up + 0.035)], [X(b), Y(0.15)]], i % 2 ? 0.62 : 0.8, i % 2 ? 'hot' : '', L); }
  cut([[X(-1), Y(0.15)], [X(1), Y(0.15)], [X(1), Y(0.20)], [X(-1), Y(0.20)]], 0.9, 'cream', L); teeth(X(-1), X(1), Y(0.152), Y(0.196), planks * 2, 0.7, 'ink', 0);
  // Cheeks, cut with lines that follow the jaw.
  for (let i = 0; i < 4; i++) { const v = 0.50 + i * 0.028, u = 0.60 + i * 0.085; pair([[u, v], [u + 0.035, v], [u + 0.045, 0.93 - i * 0.03], [u + 0.01, 0.93 - i * 0.03]], 0.22, 'ink'); }
  // The forehead's own face.
  if (deep > 0) face(tools, X(-0.27), Y(0.205), w * 0.27, h * 0.165, deep - 1, (style + 1) % 3);
  pair([[0.32, 0.225], [0.95, 0.215], [0.95, 0.26], [0.32, 0.285]], 0.6, 'hot', L); for (const s of [1, -1]) teeth(X(0.34 * s), X(0.93 * s), Y(0.226), Y(0.265), 7, 0.75, 'cream', 0);
  // Brows: a heavy bird's wing over each eye, and the same again within it, and again.
  for (let k = 0; k < 3; k++) { const a = k * 0.022, z = 1 - k * 0.2; pair([[0.06, 0.405 - a * 0.2], [0.30 * z + 0.05, 0.315 + a], [0.97 - k * 0.1, 0.285 + a], [0.90 - k * 0.12, 0.345 - a * 0.1], [0.42 * z + 0.05, 0.375 - a * 0.1], [0.12, 0.45 - a]], 0.86 + k * 0.05, ['', 'cream', 'hot'][k], L); }
  // Eyes: rings within rings, the innermost alight.
  for (const s of [1, -1]) {
    const cx = X(0.47 * s), cy = Y(0.445), a = w * 0.165, b = h * [0.062, 0.058, 0.040][style % 3], power = [2.6, 1.05, 1.5][style % 3];
    cut(round(cx, cy, a * 1.18, b * 1.22, 40, power), 0.16, 'ink'); cut(round(cx, cy, a, b, 40, power), 0.55, 'cream', L); cut(round(cx, cy, a * 0.72, b * 0.74, 40, power), 0.42, 'ink'); cut(round(cx, cy, a * 0.56, b * 0.60, 40, power), 0.66, 'eye'); cut(round(cx, cy, a * 0.18, b * 0.24, 24, power), 0.36, 'ink');
  }
  // The nose: a wedge that widens, with a comb down its ridge.
  cut([[X(-0.07), Y(0.39)], [X(0.07), Y(0.39)], [X(0.16), Y(0.535)], [X(0.26), Y(0.562)], [X(0.19), Y(0.598)], [X(-0.19), Y(0.598)], [X(-0.26), Y(0.562)], [X(-0.16), Y(0.535)]], 1, '', L);
  for (let k = 0; k < 4; k++) { const v = 0.42 + k * 0.034, u = 0.045 + k * 0.022; cut([[X(-u), Y(v)], [X(0), Y(v + 0.018)], [X(u), Y(v)], [X(u), Y(v + 0.010)], [X(0), Y(v + 0.028)], [X(-u), Y(v + 0.010)]], 0.86, 'cream'); }
  // The mouth.
  if (open) {
    const a = MOUTH.half * 2, top = 1 - MOUTH.high, low = 1 - MOUTH.low;
    cut(round(X(0), Y((top + low) / 2), w / 2 * (a + 0.13), h * ((low - top) / 2 + 0.038), 60, 5), 0.95, 'hot', L * 1.6); cut(round(X(0), Y((top + low) / 2), w / 2 * (a + 0.06), h * ((low - top) / 2 + 0.02), 60, 5), 0.9, 'cream', L); cut(round(X(0), Y((top + low) / 2), w / 2 * a, h * (low - top) / 2, 60, 5), 0.3, 'ink');
  } else {
    const wide = [0.80, 0.86, 0.72][style % 3], top = 0.635, low = 0.865;
    cut(round(X(0), Y((top + low) / 2), w / 2 * (wide + 0.10), h * ((low - top) / 2 + 0.026), 60, 4), 0.88, 'hot', L); cut(round(X(0), Y((top + low) / 2), w / 2 * wide, h * (low - top) / 2, 60, 4), 0.06, 'ink');
    const n = [6, 8, 5][style % 3], sq = style % 3 === 1 ? 0 : 0.10, e = wide * 0.93;
    teeth(X(-e), X(e), Y(top + 0.012), Y(top + 0.088), n, 0.66, 'cream', L, sq); teeth(X(-e), X(e), Y(low - 0.012), Y(low - 0.080), n, 0.6, 'cream', L, sq);
    if (deep > 0) face(tools, X(-0.25), Y(top + 0.055), w * 0.25, h * 0.135, deep - 1, (style + 2) % 3);
  }
  // The chin: a zigzag and a last row of teeth.
  const a = open ? 0.945 : 0.905;
  cut([[X(-1), Y(a)], [X(1), Y(a)], [X(1), Y(1)], [X(-1), Y(1)]], 0.72, '', L); teeth(X(-1), X(1), Y(a + 0.006), Y(a + (0.985 - a) * 0.55), 14, 0.86, 'cream', 0); teeth(X(-1), X(1), Y(0.996), Y(a + (0.99 - a) * 0.55), 14, 0.5, 'hot', 0);
}

/** How wide a head is at a part of its height, and how far out it stands there. */
const girth = (v, style) => { const jaw = Math.min(1, v / 0.10), brow = 0.05 * Math.exp(-(((v - 0.66) / 0.09) ** 2)), waist = 0.05 * Math.exp(-(((v - 0.50) / 0.07) ** 2)); return (0.90 + 0.10 * jaw * jaw - (style === 1 ? 0.10 * (1 - Math.min(1, v / 0.45)) : 0)) * (0.95 + brow - waist) - 0.13 * Math.max(0, (v - 0.93) / 0.07) ** 2; };

/** All the heads: their paints for the card, and each one's shape: [across, up, out], one wide each way and one high. */
export function heads() {
  const P = plates(), tools = carver(P), paint = new Uint8Array(SIZE * SIZE * 4 * LAYERS), shapes = [];
  for (let k = 0; k < LAYERS; k++) {
    for (const g of Object.values(P)) { g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE); }
    face(tools, 0, 0, SIZE, SIZE, 2, k, k === 3);
    const read = (g) => g.getImageData(0, 0, SIZE, SIZE).data, high = read(P.high), from = k * SIZE * SIZE * 4;
    ['ink', 'cream', 'hot', 'eye'].forEach((name, c) => { const d = read(P[name]); for (let i = 0; i < SIZE * SIZE; i++) paint[from + i * 4 + c] = d[i * 4]; });
    // A knife leaves no step finer than the net is wide: each place is the mean of those about it.
    const one = (x, y) => high[(Math.min(SIZE - 1, Math.max(0, y)) * SIZE + Math.min(SIZE - 1, Math.max(0, x))) * 4], at = (x, y) => { const px = Math.round((x / 2 + 0.5) * (SIZE - 1)), py = Math.round((1 - y) * (SIZE - 1)); let sum = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) sum += one(px + i * 4, py + j * 3); return sum / 25 / 255; };
    const r = random(k + 9), wob = Array.from({ length: 7 }, () => r() * 0.02);
    // Twice: one for near by, and a rougher for far off.
    shapes.push([[88, 132], [30, 44]].map(([NX, NY]) => {
      const data = [], faces = [];
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const s = i / NX * 2 - 1, y = j / NY, x = s * girth(y, k) + wob[Math.floor(y * 18) % 7] * s * 0.4, bow = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 3.2)); data.push(x, y, 0.55 * bow + (Math.abs(s) > 0.995 ? 0 : 0.42 * at(x, y))); if (i < NX && j < NY) { const a = j * (NX + 1) + i; faces.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1); } }
      // Its sides and its back, plain wood.
      const base = data.length / 3;
      for (let j = 0; j <= NY; j++) { const y = j / NY, g = girth(y, k); data.push(-g, y, 0, -g * 0.92, y, -0.55, g * 0.92, y, -0.55, g, y, 0); if (j < NY) for (let i = 0; i < 3; i++) { const a = base + j * 4 + i; faces.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } }
      const top = base + NY * 4; faces.push(top, top + 1, top + 2, top, top + 2, top + 3);
      return { data, faces };
    }));
  }
  return { paint, shapes, maw: maw() };
}

/** The greatest one's lips, gullet and teeth, in the same measure; the fourth number says which: 0 lip, 1 gullet, 2 tooth. */
function maw() {
  const data = [], faces = [], a = MOUTH.half, m = (MOUTH.low + MOUTH.high) / 2, b = (MOUTH.high - MOUTH.low) / 2, N = 60, ring = (k, z, what) => { for (let i = 0; i <= N; i++) { const t = i / N * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); data.push(Math.sign(c) * Math.abs(c) ** 0.4 * (a * 2 + k), m + Math.sign(s) * Math.abs(s) ** 0.4 * (b + k * 0.36), z, what); } };
  const rings = [[0.13, 0.80, 0], [0.12, 1.10, 0], [0.01, 1.14, 0], [0, 1.0, 1], [0, -0.62, 1]]; rings.forEach((q) => ring(...q));
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < N; i++) { const p = k * (N + 1) + i; faces.push(p, p + 1, p + N + 1, p + 1, p + N + 2, p + N + 1); }
  // Two rows, outer and inner: the inner is the outer again, smaller.
  for (const [n, long, z, wide] of [[7, 0.066, 0.86, 0.90], [11, 0.040, 0.10, 0.86]]) for (const way of [1, -1]) for (let i = 0; i < n; i++) {
    const w = a * 4 * wide / n, x = -a * 2 * wide + (i + 0.5) * w, y = way > 0 ? MOUTH.high + 0.006 : MOUTH.low - 0.006, far = long * (1 - 0.28 * Math.abs(x) / (a * 2)), p = data.length / 4;
    for (const [u, v] of [[-0.46, 0], [0.46, 0], [0.30, 1], [-0.30, 1]]) for (const q of [0.13, -0.13]) data.push(x + u * w, y - way * far * v, z + q * (1 - 0.4 * v), 2);
    for (const [e, f, g, h] of [[0, 2, 4, 6], [1, 3, 5, 7]]) faces.push(p + e, p + f, p + g, p + e, p + g, p + h);
    for (const [e, f] of [[0, 2], [2, 4], [4, 6], [6, 0]]) faces.push(p + e, p + f, p + e + 1, p + f, p + f + 1, p + e + 1);
  }
  return { data, faces };
}
