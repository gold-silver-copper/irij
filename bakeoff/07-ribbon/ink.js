// The lines in the sky: the ridge of every ramp, as a stroke of light that is
// seen from anywhere. One ring of corners, which goes to the card as it is.

/** Corners' floats: where, across, half width, along the stroke, when drawn, and 1 for one's own. */
export const POINT = 10, ROOM = 24576;

export class Ink {
  constructor() { this.data = new Float32Array(ROOM * 2 * POINT); this.clear(); }
  clear() { this.n = 0; this.data.fill(0); this.from = 0; this.to = ROOM; }
  put(p, side, half, s, time, own) {
    const i = this.n++ % ROOM;
    for (let e = 0; e < 2; e++) this.data.set([p[0], p[1] + 0.06, p[2], side[0], side[1], side[2], half, s, time, own], (i * 2 + e) * POINT);
    this.from = Math.min(this.from, i); this.to = Math.max(this.to, i + 1);
  }
}
