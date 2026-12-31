// Places in the plane to any precision, and what the set is like there.

/** Bits after the point; `Place`s of one world share it, and it grows with the depth. */
export const bitsFor = (deep) => Math.ceil((Math.max(0, deep) + 100) / 64) * 64;

export const fixed = (v, bits) => BigInt(Math.round(v * 2 ** 50)) << BigInt(bits - 50);
/** The difference of two fixed numbers in units of 2^-deep. */
export function apart(a, b, bits, deep) {
  const whole = Math.floor(deep), cut = bits - whole - 44;
  return Number((a - b) >> BigInt(cut)) * 2 ** (deep - whole - 44);
}
/** `v` units of 2^-deep as a fixed number. */
export function units(v, bits, deep) {
  const whole = Math.floor(deep);
  return BigInt(Math.round(v * 2 ** (whole - deep + 44))) << BigInt(bits - whole - 44);
}

/** The last step of the orbit up to which all within 2^reach of it move as one straight map. */
export function skip(ref, reach) {
  let lo = 0, hi = ref.n;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ref.worst[mid] + reach < -26) lo = mid; else hi = mid - 1; }
  // Near the middle of a body the map shrinks to nothing, which no float holds.
  return ref.a[3 * lo + 2] < -60 ? 0 : lo;
}

export const ESCAPE = Math.exp(Math.PI);

/**
 * The set at (dx, dy) units of 2^-deep from the reference: `far`, about the
 * distance to it in those units, `ux, uy` the way straight out of it, `n` the
 * steps to escape; or `inside`. Differences, and moved onto the orbit's
 * beginning whenever the point itself comes nearer to nothing than its difference.
 */
export function probe(ref, dx, dy, deep, most) {
  const { z, a, n: end } = ref;
  let m = skip(ref, Math.log2(Math.hypot(dx, dy) + 1e-9) - deep), k = m;
  // Difference w and derivative j in units of 2^e, so that neither runs out below.
  let e = a[3 * m + 2] - deep, S = 2 ** e, T = 2 ** -a[3 * m + 2];
  let jx = a[3 * m], jy = a[3 * m + 1], wx = jx * dx - jy * dy, wy = jx * dy + jy * dx, product = 1;
  const j0 = Math.hypot(jx, jy) * S || S * T;
  for (const last = k + most; k < last; k++) {
    const Zx = z[2 * m], Zy = z[2 * m + 1], x = Zx + S * wx, y = Zy + S * wy, sx = Zx + x, sy = Zy + y;
    if (k) product *= 2 * Math.hypot(x, y);
    const nx = sx * wx - sy * wy + T * dx, ny = sx * wy + sy * wx + T * dy, kx = 2 * (x * jx - y * jy) + T;
    jy = 2 * (x * jy + y * jx); jx = kx; wx = nx; wy = ny; m++;
    const px = z[2 * m] + S * wx, py = z[2 * m + 1] + S * wy, pp = px * px + py * py, J = Math.hypot(jx, jy);
    if (pp > ESCAPE * ESCAPE) {
      const p = Math.sqrt(pp), ux = px * jx + py * jy, uy = py * jx - px * jy, l = Math.hypot(ux, uy) || 1;
      return { inside: false, far: (p * Math.log(p)) / (J * S), ux: ux / l, uy: uy / l, n: k };
    }
    if (product * j0 < 1e-9 * J * S && k > 8) break;
    if (J * S > 1e12) return { inside: false, far: 0, ux: 0, uy: 0, n: k };
    const size = wx * wx + wy * wy;
    if (pp < S * S * size || m >= end) { wx = px / S; wy = py / S; m = 0; }
    if (J > 2 ** 40) { const f = 2 ** -40; wx *= f; wy *= f; jx *= f; jy *= f; T *= f; e += 40; S = 2 ** e; }
  }
  return { inside: true, far: 0, ux: 0, uy: 0, n: k };
}
