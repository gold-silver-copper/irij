// A worker: the orbit of one point to as many digits as the depth asks for.
// Everything seen near it is a small difference from this orbit, and small
// differences fit in ordinary floats however deep one is.

/** Numbers in fixed point: BigInt with `bits` after the point. */
export function orbit(cx, cy, bits, most) {
  const B = BigInt(bits), B1 = B - 1n, cut = BigInt(Math.max(0, bits - 960)), unit = 2 ** -(bits - Number(cut));
  const z = new Float64Array(2 * most + 2), a = new Float64Array(3 * most + 3), worst = new Float64Array(most + 1).fill(-Infinity);
  let x = 0n, y = 0n, X = 0, Y = 0, ar = 0, ai = 0, ae = 0, n = 0;
  while (n < most && X * X + Y * Y < 1e6) {
    // How the orbit moves when the point does: a' = 2za + 1, with its own exponent.
    const one = ae < 1000 ? 2 ** -ae : 0, r = 2 * (X * ar - Y * ai) + one;
    ai = 2 * (X * ai + Y * ar); ar = r;
    const size = Math.hypot(ar, ai);
    if (size > 2 ** 40) { ar *= 2 ** -40; ai *= 2 ** -40; ae += 40; } else if (size < 2 ** -40 && size > 0) { ar *= 2 ** 40; ai *= 2 ** 40; ae -= 40; }
    const xx = (x * x) >> B, yy = (y * y) >> B, xy = (x * y) >> B1;
    x = xx - yy + cx; y = xy + cy;
    n++;
    X = Number(x >> cut) * unit; Y = Number(y >> cut) * unit;
    z[2 * n] = X; z[2 * n + 1] = Y;
    a[3 * n] = ar; a[3 * n + 1] = ai; a[3 * n + 2] = ae;
    worst[n] = Math.max(worst[n - 1], Math.log2(Math.hypot(ar, ai)) + ae - Math.log2(Math.hypot(X, Y) + 1e-300));
  }
  return { z: z.slice(0, 2 * n + 2), a: a.slice(0, 3 * n + 3), worst: worst.slice(0, n + 1), n };
}

if (!globalThis.document) onmessage = ({ data }) => {
  const o = orbit(data.cx, data.cy, data.bits, data.most);
  postMessage({ ...data, ...o }, [o.z.buffer, o.a.buffer, o.worst.buffer]);
};
