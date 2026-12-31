// The rides of the machine: a record's groove from its label out to its rim
// and off it, a plunge through rings at the drop that swings round everything,
// and two climbs to where they begin.

import { clamp } from '../map.js';
import { Track, gutter } from '../ramps.js';
import { ease, walk } from './ribbon-walk.js';

const TAU = 2 * Math.PI, { sin, cos } = Math;
const wide = (s, left, more = 0.6) => (1 + more * (1 - ease(clamp(s / 90)))) * clamp((left + 3) / 45) ** 0.6;
/** A line gone the other way. */
const back = (w) => { const points = [...w.points].reverse(), n = points.length - 1; return Object.assign((t) => ({ at: w(1 - t).at }), { points, end: points[n] }); };

/** The record and the climb to it are turned so far about the axis that they pass the plunge by. */
export const TURN = 4.1;
const turned = (points) => { const p = points.map(([x, y, z]) => [x * cos(TURN) - z * sin(TURN), y, x * sin(TURN) + z * cos(TURN)]); return Object.assign(walk.through(p), { points: p, end: p[p.length - 1] }); };

/** The groove: windings, radius of the first and the last, and how high each lies. */
export const GROOVE = { turns: 1.36, from: 64, to: 194, high: 246, low: 176, wall: 12 };
const winding = (t) => { const a = t * GROOVE.turns * TAU, r = GROOVE.from + (GROOVE.to - GROOVE.from) * t; return [cos(a) * r, GROOVE.high + (GROOVE.low - GROOVE.high) * t, sin(a) * r]; };
/** From the record's rim on: the way it goes there, down and round, to the ground. */
const rim = (() => { const p = winding(1), q = winding(0.999), d = [0, 1, 2].map((k) => p[k] - q[k]); return walk(p, Math.atan2(d[0], -d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), [[300, 190, -0.34], [260, 190, -0.24], [110, 190, 0], [70, 0, 0.16]]); })();
const all = [...Array.from({ length: 900 }, (_, i) => winding(i / 900)), ...rim.points];
export const groove = turned(all);
/** Over the label along the line the groove begins on: walked from its end down to the ground. */
export const toRecord = turned(back(walk([64, 262, -72], 0, -0.07, [[130, 0, -0.10], [200, -118, -0.26], [640, -232, -0.36], [140, -232, -0.24]])).points);
/** The plunge: its lip high beside the machine, down through the rings, and round everything. */
export const plunge = walk([300, 286, 0], 0, -0.10, [[40, -300, -0.35], [90, -300, -0.86], [150, -300, -0.86], [150, -300, -0.10], [720, -300, 0.03], [130, -150, 0.50]]);
/** Where who comes off the end of it flies through, forty-six metres on. */
export const BEACON = (() => { const { end, yaw } = plunge; return [end[0] + 46 * sin(yaw), end[1] + 46 * Math.tan(0.5) - 3, end[2] - 46 * cos(yaw)]; })();
export const toPlunge = back(walk([300, 296, 62], Math.PI, -0.2, [[60, 300, -0.36], [640, 340, -0.48], [120, 300, -0.30]]));

export const rides = [
  () => new Track({ path: groove, profile: (s, left) => { const k = wide(s, left, 0.25); return gutter(GROOVE.wall * k); }, kind: 1 }),
  () => new Track({ path: plunge, profile: (s, left) => { const k = wide(s, left, 0.5); return gutter(15 * k, 21 * k); }, kind: 2 }),
  () => new Track({ path: toRecord, profile: (s, left) => { const k = wide(s, left, 0.3); return gutter(13 * k); }, rises: true, kind: 3 }),
  () => new Track({ path: toPlunge, profile: (s, left) => { const k = wide(s, left, 0.3); return gutter(13 * k); }, rises: true, kind: 3 }),
];
