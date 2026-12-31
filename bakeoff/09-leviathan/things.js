// The small things, barbs and birds, built of a few triangles a frame.

const TAU = Math.PI * 2;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Puts triangles given in a frame (origin and three axes) into the view. */
class Pen {
  constructor(view) { this.view = view; }
  at(o, x, y, z, size = 1) { Object.assign(this, { o, x, y, z, size }); return this; }
  world(p) { const { o, x, y, z, size } = this; return [0, 1, 2].map((k) => o[k] + (x[k] * p[0] + y[k] * p[1] + z[k] * p[2]) * size); }
  tri(a, b, c, colour, own = 0) {
    const p = this.world(a), q = this.world(b), r = this.world(c), n = cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]), l = Math.hypot(...n) || 1;
    n[0] /= l; n[1] /= l; n[2] /= l;
    this.view.put(p, n, colour, own); this.view.put(q, n, colour, own); this.view.put(r, n, colour, own);
  }
  quad(a, b, c, d, colour, own) { this.tri(a, b, c, colour, own); this.tri(a, c, d, colour, own); }
  /** Rings of [y, radius across, radius along, z] joined, `sides` round. */
  lathe(rings, sides, colour, own) {
    for (let k = 1; k < rings.length; k++) for (let i = 0; i < sides; i++) {
      const at = (r, j) => { const a = (j / sides) * TAU; return [Math.cos(a) * r[1], r[0], Math.sin(a) * r[2] + r[3]]; };
      this.quad(at(rings[k - 1], i), at(rings[k - 1], i + 1), at(rings[k], i + 1), at(rings[k], i), colour, own);
    }
  }
}

const IRON = [0.012, 0.010, 0.014];

/** A barb: a black harpoon, taller than a church, its hooks turned down. */
export function barb(view, place, axes, tall, heat, pain) {
  const pen = new Pen(view).at(place, ...axes, tall), own = heat;
  pen.lathe([[-0.12, 0.03, 0.03, 0], [0.12, 0.034, 0.034, 0], [0.75, 0.022, 0.022, 0], [0.80, 0.05, 0.05, 0], [0.84, 0.018, 0.018, 0], [1, 0.004, 0.004, 0]], 6, IRON);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + k * 0.8, y = 0.16 + k * 0.15, c = Math.cos(a), s = Math.sin(a), r = 0.15 - k * 0.022, up = [c * 0.02, y + 0.07, s * 0.02], down = [c * 0.02, y - 0.02, s * 0.02], out = [c * r, y - 0.07, s * r], side = [-s * 0.018, y, c * 0.018];
    pen.tri(up, out, side, IRON); pen.tri(side, out, down, IRON); pen.tri(up, down, out, pain, own);
  }
}

export function bird(view, p, dir, beat, size, colour) {
  const side = [-dir[2], 0, dir[0]], pen = new Pen(view).at(p, side, [0, 1, 0], dir, size), y = Math.sin(beat) * 0.6;
  for (const s of [-1, 1]) { pen.tri([0, 0, 0.35], [0, 0, -0.3], [s * 0.9, y * 0.5, 0], colour); pen.tri([s * 0.9, y * 0.5, 0.12], [s * 0.9, y * 0.5, -0.14], [s * 1.8, y, -0.25], colour); }
}
