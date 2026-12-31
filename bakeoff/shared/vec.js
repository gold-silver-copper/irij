// Points and directions as [x, y, z], y up. Every function gives a new one.

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
/** `a` and then `k` times `b`. */
export const along = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a) => Math.sqrt(dot(a, a));
export const lerp = (a, b, t) => along(a, sub(b, a), t);
/** The direction of `a`, or nothing if it has none. */
export const unit = (a) => { const l = length(a); return l > 1e-9 ? mul(a, 1 / l) : null; };

/** The level forward and right of a yaw: 0 looks along -z, positive turns right. */
export const basis = (yaw) => [[Math.sin(yaw), 0, -Math.cos(yaw)], [Math.cos(yaw), 0, Math.sin(yaw)]];
export const aim = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
