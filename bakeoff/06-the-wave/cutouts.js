// Everything flat in the picture, cut from coloured paper with a brush line round
// it: scrolls of foam, palms, a canoe, birds, torches, their flames, a lantern.
// Red is ink, blue the first colour, green the second; the mood says which they are.
import { random } from './route.js';

const CELL = 512;
export const KIND = { scroll: 0, palm: 4, palm2: 5, canoe: 6, bird: 7, bird2: 8, torch: 9, flame: 10, flame2: 11, lantern: 12, halo: 13 };

/** A wave's curl as a line with a width, rolled up at its end, with smaller ones along its back. */
function curl(x, y, way, long, wide, deep, r, all) {
  const line = [], n = 34, turn = 1.0 + r() * 0.25;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    line.push([x, y, wide * (1 - t * 0.72)]);
    if (deep > 0 && (i === 5 || i === 11 || i === 17)) curl(x + Math.sin(way) * wide * 0.6, y - Math.cos(way) * wide * 0.6, way - 0.75, long * (0.50 - t * 0.22), wide * 0.58, deep - 1, r, all);
    way += turn * (0.02 + 0.40 * t ** 2.1); const d = long / n * (1.35 - t * 0.85); x += Math.cos(way) * d; y += Math.sin(way) * d;
  }
  all.push({ line, deep });
}

export function atlas() {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), r = random(62), A = '#00f', B = '#0f0', INK = '#f00';
  c.width = c.height = CELL * 4; g.lineJoin = g.lineCap = 'round';
  const cell = (k, draw) => { g.save(); g.translate((k % 4) * CELL, Math.floor(k / 4) * CELL); g.beginPath(); g.rect(3, 3, CELL - 6, CELL - 6); g.clip(); draw(); g.restore(); };
  const put = (path, fill, ink = 9) => { if (ink) { g.lineWidth = ink * 2; g.strokeStyle = INK; g.stroke(path); } g.fillStyle = fill; g.fill(path); };
  const poly = (points) => { const p = new Path2D(); points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  const rope = (line, more) => { const side = (s) => line.map(([x, y, w], i) => { const [a, b] = line[Math.min(i + 1, line.length - 1)], [e, d] = line[Math.max(i - 1, 0)], l = Math.hypot(a - e, b - d) || 1, q = Math.max(0, w + more) * s; return [x - (b - d) / l * q, y + (a - e) / l * q]; }), [x, y, w] = line.at(-1), p = poly([...side(1), ...side(-1).reverse()]); p.moveTo(x + Math.max(0.5, w + more), y); p.arc(x, y, Math.max(0.5, w + more), 0, 7); return p; };

  for (let k = 0; k < 4; k++) cell(k, () => {
    const all = []; curl(12, CELL * 0.40, -0.42 - r() * 0.2, 520 + r() * 40, 42 + r() * 10, 2, r, all);
    for (const { line } of all) { g.fillStyle = INK; g.fill(rope(line, 10)); }
    for (const { line, deep } of all) {
      g.fillStyle = INK; g.fill(rope(line, 5)); g.fillStyle = A; g.fill(rope(line, 0));
      // Carved: a groove along it, and notches beside the groove.
      if (deep > 0) { g.fillStyle = B; g.fill(rope(line.slice(2, -6).map(([x, y, w]) => [x, y, w * 0.34]), 0)); for (let i = 3; i < line.length - 9; i += 2) { const [x, y, w] = line[i], [a, b] = line[i + 1], l = Math.hypot(a - x, b - y), u = [(a - x) / l, (b - y) / l]; g.fillStyle = INK; g.fill(poly([[x - u[1] * -w * 0.86, y + u[0] * -w * 0.86], [x + u[0] * w * 0.42 + u[1] * w * 0.86, y + u[1] * w * 0.42 - u[0] * w * 0.86], [x + u[0] * w * 0.2 + u[1] * w * 0.45, y + u[1] * w * 0.2 - u[0] * w * 0.45]])); } }
    }
  });

  for (const k of [4, 5]) cell(k, () => {
    const more = k === 5, trunk = (x0, x1, y1, w) => Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [x0 + (x1 - x0) * t ** 1.7, 470 + (y1 - 470) * t ** 0.92, w * (1 - 0.5 * t)]; });
    const crown = (x, y, big) => {
      const n = 9, fronds = Array.from({ length: n }, (_, i) => ({ a: -Math.PI * (0.02 + 0.96 * (i + 0.5) / n) + (r() - 0.5) * 0.16, tone: i % 2 })).sort((a, b) => a.tone - b.tone);
      for (const { a, tone } of fronds) {
        // Each leaf bows down under its own weight, and is cut like a comb below.
        const s = Math.cos(a) > 0 ? 1 : -1, fall = (s > 0 ? Math.PI / 2 - a : a + Math.PI * 1.5) * 0.80, spine = [], teeth = []; let X = x, Y = y, w = a;
        for (let i = 0; i <= 14; i++) { spine.push([X, Y]); w += s * fall * (0.4 + i / 12) / 14; X += Math.cos(w) * big / 14; Y += Math.sin(w) * big / 14; }
        for (let i = 14; i >= 1; i--) { const [p, q] = spine[i], t = i / 14, d = big * 0.22 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)); teeth.push([p - s * d * 0.35, q + d], [p - s * big / 30, q + d * 0.40]); }
        put(poly([...spine, ...teeth]), tone ? A : B, 6);
      }
      for (const [u, v] of [[-13, 9], [11, 12], [0, 20]]) { const p = new Path2D(); p.arc(x + u, y + v, 11, 0, 7); put(p, B, 5); }
    };
    const tree = (x0, x1, y1, w, big) => { const line = trunk(x0, x1, y1, w); put(rope(line, 0), A, 8); for (let i = 2; i < 23; i += 2) { const [x, y, q] = line[i]; g.fillStyle = i % 4 ? B : INK; g.fill(poly([[x - q, y], [x + q, y - 3], [x + q, y + 5], [x, y + 11], [x - q, y + 8]])); } crown(x1, y1, big); };
    if (more) tree(230, 120, 262, 13, 128);
    tree(200, 318, 176, 17, 176);
    const isle = new Path2D(); isle.moveTo(40, 500); isle.quadraticCurveTo(110, 440, 210, 446); isle.quadraticCurveTo(330, 446, 400, 500); isle.closePath(); put(isle, A, 8); teethRow(poly, g, B, 90, 350, 476, 494, 11);
  });

  cell(6, () => {
    const hull = new Path2D(); hull.moveTo(40, 352); hull.quadraticCurveTo(250, 430, 474, 336); hull.lineTo(486, 318); hull.quadraticCurveTo(440, 440, 250, 446); hull.quadraticCurveTo(90, 440, 26, 330); hull.closePath();
    const sail = new Path2D(); sail.moveTo(236, 366); sail.quadraticCurveTo(110, 220, 150, 50); sail.quadraticCurveTo(300, 120, 392, 60); sail.quadraticCurveTo(372, 250, 236, 366); put(sail, B, 9);
    for (let i = 0; i < 4; i++) { const y = 130 + i * 48, a = 160 + i * 14, b = 366 - i * 26; teethRow(poly, g, i % 2 ? INK : A, a, b, y, y + 26, 6 - i); }
    put(hull, A, 9); teethRow(poly, g, B, 110, 400, 404, 424, 12);
    const float = new Path2D(); float.ellipse(250, 474, 150, 13, -0.03, 0, 7); put(float, A, 7); g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(170, 430); g.lineTo(150, 470); g.moveTo(340, 424); g.lineTo(352, 468); g.stroke();
  });
  for (const [k, up] of [[7, 1], [8, -0.5]]) cell(k, () => {
    const wing = (s) => { const p = new Path2D(); p.moveTo(256, 262); p.quadraticCurveTo(256 + s * 80, 262 - up * 150, 256 + s * 226, 262 - up * 96); p.quadraticCurveTo(256 + s * 150, 262 - up * 84, 256 + s * 104, 262 - up * 34); p.quadraticCurveTo(256 + s * 60, 290, 256, 306); p.closePath(); return p; };
    put(wing(1), A, 8); put(wing(-1), A, 8); put(poly([[236, 262], [276, 262], [268, 330], [290, 372], [256, 346], [222, 372], [244, 330]]), B, 7); put(poly([[240, 270], [272, 270], [262, 214], [250, 214]]), A, 7); g.fillStyle = INK; g.fill(poly([[250, 216], [262, 216], [256, 190]]));
  });
  cell(9, () => {
    put(poly([[243, 512], [269, 512], [266, 120], [246, 120]]), A, 6); for (let y = 150; y < 500; y += 44) { g.fillStyle = INK; g.fillRect(244, y, 24, 5); }
    put(poly([[222, 40], [290, 40], [270, 128], [242, 128]]), B, 6); for (let i = 0; i < 3; i++) teethRow(poly, g, INK, 228 + i * 5, 284 - i * 5, 50 + i * 26, 70 + i * 26, 4);
  });
  for (const k of [10, 11]) cell(k, () => {
    const s = k === 10 ? 1 : -1, fire = (z, up) => { const p = new Path2D(), X = (u) => 256 + u * s * z, Yy = (v) => 470 - v * z * up; p.moveTo(X(-90), Yy(0)); p.bezierCurveTo(X(-190), Yy(150), X(-60), Yy(210), X(-96), Yy(330)); p.bezierCurveTo(X(-10), Yy(290), X(-20), Yy(380), X(34), Yy(450)); p.bezierCurveTo(X(60), Yy(330), X(130), Yy(330), X(120), Yy(240)); p.bezierCurveTo(X(190), Yy(140), X(150), Yy(40), X(90), Yy(0)); p.closePath(); return p; };
    put(fire(1, 0.97), A, 9); put(fire(0.56, 0.9), B, 0);
  });
  cell(12, () => {
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 130); g.stroke();
    const body = new Path2D(); body.ellipse(256, 270, 128, 142, 0, 0, 7); put(body, A, 9); g.fillStyle = B; for (let i = -2; i <= 2; i++) { const y = 270 + i * 50, w = 128 * Math.sqrt(1 - (i * 50 / 142) ** 2); teethRow(poly, g, B, 256 - w * 0.9, 256 + w * 0.9, y - 14, y + 16, 7); }
    put(poly([[206, 122], [306, 122], [296, 146], [216, 146]]), B, 6); put(poly([[216, 396], [296, 396], [306, 418], [206, 418]]), B, 6); for (let i = 0; i < 5; i++) { g.fillStyle = INK; g.fillRect(220 + i * 16, 418, 6, 60); }
  });
  return c;
}
function teethRow(poly, g, fill, x0, x1, y0, y1, n) { g.fillStyle = fill; const w = (x1 - x0) / n; for (let i = 0; i < n; i++) g.fill(poly([[x0 + i * w, y0], [x0 + (i + 1) * w, y0], [x0 + (i + 0.5) * w, y1]])); }
