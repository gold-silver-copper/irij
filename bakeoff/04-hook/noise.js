// Numbers that follow from a place alone.

export const hash = (a, b) => {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 1911520717);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export function line(x, seed) { const i = Math.floor(x), f = x - i, t = f * f * f * (f * (f * 6 - 15) + 10); return mix(hash(i, seed), hash(i + 1, seed), t); }
export function noise(x, y, seed) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), k = seed * 7919;
  return mix(mix(hash(i + k, j), hash(i + 1 + k, j), u), mix(hash(i + k, j + 1), hash(i + 1 + k, j + 1), u), v);
}
/** Sharp crests, each octave finest where the one before it was high. */
export function ridges(x, y, octaves) {
  let sum = 0, amp = 0.5, weight = 1;
  for (let o = 0; o < octaves; o++) {
    let n = 1 - Math.abs(noise(x, y, 11 + o) * 2 - 1);
    n *= n * weight; weight = Math.min(1, n * 1.6); sum += n * amp; amp *= 0.5;
    const t = x * 1.7 - y * 1.1; y = x * 1.1 + y * 1.7; x = t;
  }
  return sum;
}
