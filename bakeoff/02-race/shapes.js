// What stands along the way, cut from paper: each shape is a few strokes, and
// most are made of smaller ones like themselves.

const hash = (n) => { let h = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
export const chance = (n, salt = 0) => hash(Math.floor(n) * 7919 + salt * 104729);

const { cos, sin, PI, hypot, max, min } = Math;

/** Collects triangles of five numbers a corner: x, y, along, depth from the edge, side. */
export class Pen {
  constructor() { this.v = []; }
  corner(x, y, u = x, d = 1, side = 0) { this.v.push(x, y, u, d, side); }
  /** A stroke through `points` that is `width(t)` half as thick at each. */
  stroke(points, width) {
    const n = points.length, edge = points.map(([x, y], i) => {
      const [ax, ay] = points[max(0, i - 1)], [bx, by] = points[min(n - 1, i + 1)], l = hypot(bx - ax, by - ay) || 1, w = width(i / (n - 1));
      return [x - ((by - ay) / l) * w, y + ((bx - ax) / l) * w, x + ((by - ay) / l) * w, y - ((bx - ax) / l) * w, w, i / (n - 1)];
    });
    for (let i = 1; i < n; i++) {
      const [a, b, c, d, w, u] = edge[i - 1], [e, f, g, h, v, t] = edge[i];
      this.corner(a, b, u, 0, 1); this.corner(c, d, u, 2 * w, -1); this.corner(e, f, t, 0, 1);
      this.corner(e, f, t, 0, 1); this.corner(c, d, u, 2 * w, -1); this.corner(g, h, t, 2 * v, -1);
    }
  }
  fan(points, side = 0) {
    const [x, y] = points[0];
    for (let i = 2; i < points.length; i++) { this.corner(x, y, 0, 1, side); this.corner(...points[i - 1], 0, 1, side); this.corner(...points[i], 0, 1, side); }
  }
  disc(x, y, r, n = 14, squash = 1) { this.fan(Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * 2 * PI), y + r * squash * sin((i / n) * 2 * PI)])); }
  get done() { return new Float32Array(this.v); }
}

const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

function reeds(p, cut, s) {
  const n = 7 + Math.floor(chance(s, 1) * 5);
  for (let i = 0; i < n; i++) {
    const lean = (i / (n - 1) - 0.5) * 2, h = 2.2 + 3.2 * chance(s, 10 + i) * (1 - 0.5 * lean * lean), x0 = lean * 0.7;
    p.stroke(curve(8, (t) => [x0 + (lean * 1.6 + 0.9) * t * t, h * t * (1 - 0.18 * t * Math.abs(lean)) - 0.3]), (t) => 0.13 * (1 - t) + 0.012);
    if (chance(s, 40 + i) > 0.55) cut.disc(x0 + lean * 1.6 + 0.9, h * (1 - 0.18 * Math.abs(lean)) - 0.3, 0.17, 8);
  }
}

function rib(p, cut, s) {
  const h = 12.5 + chance(s, 1) * 1.5;
  p.stroke(curve(18, (t) => [-3.4 * sin(PI * t * 0.92) + 2.6 * t, h * (1 - (1 - t) ** 1.35) - 0.6]), (t) => 0.34 + 0.36 * sin(PI * min(1, t * 1.15)) ** 2);
  p.disc(2.75, h - 0.5, 0.95, 12, 0.7);
  cut.disc(2.75, h - 0.5, 0.3, 8);
}

function tree(p, cut, s) {
  let k = 0;
  const branch = (x, y, a, l, w, deep) => {
    const bend = (chance(s, ++k) - 0.5) * 1.1, points = curve(6, (t) => [x + l * t * cos(a + bend * t), y + l * t * sin(a + bend * t)]), [ex, ey] = points.at(-1), to = w * 0.62;
    p.stroke(points, (t) => w + (to - w) * t);
    if (deep === 0) { if (chance(s, ++k) > 0.35) { cut.disc(ex, ey, 0.34 + 0.3 * chance(s, ++k), 9); } return; }
    const n = chance(s, ++k) > 0.6 ? 3 : 2, e = a + bend;
    for (let i = 0; i < n; i++) branch(ex, ey, e + (i - (n - 1) / 2) * (0.62 + 0.4 * chance(s, ++k)), l * (0.66 + 0.16 * chance(s, ++k)), to, deep - 1);
  };
  branch(0, -0.8, PI / 2 + 0.12, 4.4, 0.62, 4);
}
function spire(p, cut, s) {
  let k = 0;
  const tower = (x, y, w, h, deep) => {
    p.fan([[x - w, y], [x - w, y + h], [x + w, y + h], [x + w, y]]);
    const roof = h * 0.62 + w * 1.6;
    p.fan([[x - w * 1.25, y + h], [x, y + h + roof], [x + w * 1.25, y + h]]);
    p.stroke([[x, y + h + roof * 0.9], [x, y + h + roof * 1.18]], () => 0.045);
    for (let r = 0; r < Math.floor(h / (w * 2.3)); r++) if (chance(s, ++k) > 0.4) {
      const wy = y + h - w * 1.1 - r * w * 2.3, ww = w * 0.27, wh = w * 0.62;
      cut.fan([[x - ww, wy - wh], [x - ww, wy + wh * 0.5], [x, wy + wh], [x + ww, wy + wh * 0.5], [x + ww, wy - wh]]);
    }
    if (deep) for (const side of [-1, 1]) if (chance(s, ++k) > 0.14) tower(x + side * w * (1.55 + 0.6 * chance(s, ++k)), y, w * 0.62, h * (0.60 + 0.22 * chance(s, ++k)), deep - 1);
  };
  tower(0, -3, 1.3, 10.5 + 4 * chance(s, 99), 3);
}

function claw(p, cut, s) {
  let k = 0;
  // A wave that breaks, with waves that break along its back.
  const curl = (x, y, size, a, deep) => {
    const turn = 3.5 + 0.7 * chance(s, ++k), points = [], n = 20;
    let px = x, py = y, at = a;
    for (let i = 0; i <= n; i++) { points.push([px, py]); const t = i / n, l = (size * 1.9 * (1 - 0.72 * t)) / n; px += cos(at) * l; py += sin(at) * l; at -= (turn / n) * (0.35 + 1.3 * t); }
    p.stroke(points, (t) => size * (0.21 * (1 - t) ** 0.8 + 0.012));
    if (deep) for (const i of [5, 9, 13]) { const [qx, qy] = points[i]; curl(qx, qy, size * (0.36 - 0.012 * i), a - (turn * i) / n * 0.62 + 0.75, deep - 1); }
    else if (chance(s, ++k) > 0.4) cut.disc(px + size * 0.3, py + size * 0.12, size * 0.075, 7);
  };
  curl(-2.2, -0.9, 6.2, 1.62, 2);
}

/** Water, in long threads from a lip. */
function fall(p, cut, s) {
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.55, long = 13 + 9 * chance(s, i), w = 0.10 + 0.16 * chance(s, i + 20);
    (i % 2 ? cut : p).stroke(curve(14, (t) => [x + 0.35 * sin(t * 7 + i * 1.7) * t + (i - 4) * 0.12 * t, 0.8 - long * t]), (t) => w * (1 - 0.6 * t));
    cut.disc(x + (i - 4) * 0.12, 0.6 - long, 0.35 + 0.3 * chance(s, i + 40), 9);
  }
}
/** A lamp let go into the evening. */
function lantern(p, cut, s) {
  const h = 1.5 + 0.7 * chance(s, 1), w = 0.8;
  p.fan([[-w * 0.6, -h], [-w * 1.1, h * 0.6], [-w * 0.7, h], [w * 0.7, h], [w * 1.1, h * 0.6], [w * 0.6, -h]]);
  cut.fan([[-w * 0.45, -h * 0.9], [-w * 0.85, h * 0.5], [-w * 0.5, h * 0.82], [w * 0.5, h * 0.82], [w * 0.85, h * 0.5], [w * 0.45, -h * 0.9]]);
  p.stroke([[-0.5, -h], [-0.35, -h - 1.1]], () => 0.03); p.stroke([[0.5, -h], [0.35, -h - 1.1]], () => 0.03);
}
function cloud(p, cut, s) {
  for (let i = 0; i < 9; i++) p.disc((i - 4) * 1.5 + chance(s, i), 0.9 * sin((i / 8) * PI) * (1 + chance(s, i + 9)), 1.1 + 1.1 * chance(s, i + 20), 16, 0.75);
  for (let i = 0; i < 3; i++) cut.stroke(curve(10, (t) => [-5 + i * 3 + t * 5, -0.6 + 0.5 * sin(t * PI) + i * 0.3]), (t) => 0.07 * sin(PI * t));
}

/** Shapes by stage, a few of each: `{ body, cut }`, about a dozen units tall. */
export const SHAPES = [reeds, rib, tree, fall, spire, lantern, claw, cloud].map((draw, land) => Array.from({ length: 4 }, (_, i) => {
  const body = new Pen(), cut = new Pen();
  draw(body, cut, land * 100 + i * 17 + 3);
  return { body: body.done, cut: cut.done };
}));
