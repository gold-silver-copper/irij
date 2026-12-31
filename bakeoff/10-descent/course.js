// A descent: ramps from a high gate to a glowing one, shaped by dice out of a
// few strong pieces, the far things it passes, and the room with the doors.

import { Ramps, clamp, mix } from './ramps.js';
import { add, along, basis, cross, sub, unit } from '../shared/vec.js';

const STONE = 3, GATE = 4, PLATE = 5;
const TAU = Math.PI * 2;

export class Course extends Ramps {
  /** `size` scales the ramps: to a giant the world is small. */
  constructor({ level, roll, size = 1, speed = 900, gravity = 800 }) {
    super({ size, speed, gravity, slope: 0.5 });
    Object.assign(this, { level, roll, motes: [], out: [] });
    this.hard = clamp(level / 9, 0, 1);
    this.wide = mix(541, 330, this.hard);
  }

  /** Lights down the middle of a ride, `d` down the face. */
  lights(ramp, d = 0.34, from = 0.15, to = 0.95) { const n = Math.max(3, Math.round((ramp.last - ramp.first) / 6)); for (let i = 0; i < n; i++) { const t = mix(from, to, i / (n - 1)); this.motes.push({ p: this.on(ramp, t, d, 58), there: true, seg: Math.round(mix(ramp.first, ramp.last, t)) }); } }

  // ---- The pieces. Each is a flight and then what it leads to.

  /** The speed a ramp should lead to: soon the speed that surfing is, and later on more. */
  get pace() { return Math.min(this.v + 1000, mix(2550, 2850, this.hard) + 150 * this.roll()); }
  /** Which face next: now and then the other one, but never on the very first stage, nor out of a bank. */
  get other() { return this.level && this.ramps.at(-1).shape !== 'wall' && this.roll() < 0.36 ? -this.side : this.side; }
  get air() { return mix(0.78, 1.05, this.hard) + 0.22 * this.roll(); }

  ridge() { this.leap(this.air, this.other); this.lights(this.ramp({ length: 3800 + 2400 * this.roll(), wide: this.wide, to: this.pace, bend: this.side * (this.level ? 0.45 : 0.12) * this.roll() })); }
  /** A bank that turns with one, a single face. */
  bank() { this.leap(this.air, this.other); this.lights(this.ramp({ shape: 'wall', length: 5200, wide: Math.max(470, this.wide), to: this.pace, bend: this.side * (0.65 + 0.2 * this.roll()) })); }
  /** Bank after bank the same way round, a storey lower each time. */
  spiral() { const side = this.other; for (let k = 0; k < 3; k++) { this.leap(0.72, side); this.lights(this.ramp({ shape: 'wall', length: 5000, wide: Math.max(500, this.wide), to: this.pace, bend: side * 0.8 })); } }
  /** A half pipe: two faces that look at one another, and the light changes sides. */
  pipe() { this.leap(this.air); const r = this.ramp({ shape: 'trough', length: 5000 + 1500 * this.roll(), wide: this.wide, to: this.pace, bend: (this.roll() - 0.5) * 0.5 }); this.lights(r, 0.4, 0.1, 0.4); this.lights(r, 1.55, 0.6, 0.95); }
  /** A half pipe with blades standing in its bottom: keep high. */
  pillars() {
    this.leap(this.air);
    const r = this.ramp({ shape: 'trough', length: 5600, wide: 541, to: this.pace }), many = 3 + Math.min(4, this.level >> 1), s = this.size;
    this.lights(r, 0.3, 0.1, 0.95);
    for (let k = 0; k < many; k++) {
      const at = Math.round(mix(r.first, r.last, (k + 1) / (many + 0.4))), { yaw } = this.line[at], [f, x] = basis(yaw), foot = this.on(r, (k + 1) / (many + 0.4), 1);
      const c = (a, b, y) => add(along(along(foot, x, a * s), f, b * s), [0, y * s, 0]), base = [c(0, -380, -60), c(105, 0, -60), c(0, 380, -60), c(-105, 0, -60)], head = [c(0, -150, 2300), c(42, 0, 2300), c(0, 150, 2300), c(-42, 0, 2300)];
      for (let e = 0; e < 4; e++) { const g = (e + 1) % 4; this.quad(base[e], base[g], head[g], head[e], 0, 2360 * s, 0, STONE); for (const q of this.faces.slice(-2)) { q.seg = at; q.wide = 340; } }
    }
  }
  /** A plate across the flight with one hole in it, just where a good leap goes. */
  needle() {
    const t = this.air + 0.2;
    this.leap(t);
    const p = this.aloft(t * 0.5), yaw = this.yaw, [, x] = basis(yaw), s = this.size, hole = mix(430, 290, this.hard), big = 2100, seg = this.line.length;
    const rim = (i, k) => { const a = ((i + 0.5) / 8) * TAU; return add(along(p, x, Math.cos(a) * k * s), [0, (Math.sin(a) * k * 1.25 + 30) * s, 0]); };
    for (let i = 0; i < 8; i++) this.quad(rim(i, hole), rim(i + 1, hole), rim(i + 1, big), rim(i, big), i * 900, i * 900 + 900, big, PLATE);
    for (const q of this.faces.slice(-16)) q.upright = true;
    this.motes.push({ p, there: true, seg, big: true });
    this.lights(this.ramp({ length: 4200, wide: 541, to: this.pace }));
  }
  /** Weight, then none, then weight. */
  waves() { this.leap(this.air); this.lights(this.ramp({ length: 6400, wide: 541, to: this.pace, swell: 0.16 })); }
  /** Off the end of the world, and down, and down. */
  faith() { this.leap(1.6 * Math.sqrt(this.size)); this.lights(this.ramp({ length: 5200, wide: 541, to: this.pace })); }

  // ---- Whole descents.

  /** A stage of `level`, from 0. The very first begins on a deck one walks off, right over a huge ridge. */
  stage() {
    const { level, roll, size } = this, first = level === 0;
    if (first) {
      this.v = 900;
      const r = this.ramp({ length: 6600, wide: 541, slope: 0.27 }), y = 330;
      this.lights(r, 0.34, 0.2, 0.98);
      const o = this.on(r, 0, 0.36), c = [[-150, 330], [150, 330], [150, -60], [-150, -60]].map(([x, z]) => [o[0] + x, o[1] + y, o[2] + z]);
      this.quad(...c, 0, 400, 300, GATE);
      this.start = { pos: [o[0], o[1] + y + 1, o[2] - 30], vel: [0, 0, 0] };
      this.deck = true;
    } else {
      this.ramp({ length: 4600, wide: 541, slope: 0.3 });
      this.start = { pos: add(this.on(this.ramps[0], 0, 0.34), [0, 190 * size, 0]), vel: [0, -60, -this.ramps[0].v] };
    }
    const bag = ['ridge', 'ridge', 'bank', 'pipe', 'waves', 'spiral', 'pillars', 'needle', 'faith'], once = new Set(['spiral', 'faith', 'needle', 'pillars']);
    const known = first ? ['ridge', 'pipe', 'ridge'] : level === 1 ? ['bank', 'ridge', 'waves', 'ridge'] : null;
    if (known) known.forEach((k) => this[k]());
    else for (let last = ''; this.par < 13 + Math.min(6, level);) {
      const from = bag.filter((k) => k !== last && !(k === 'spiral' && this.par > 11)), k = from[Math.floor(roll() * from.length)];
      this[(last = k)]();
      if (once.has(k)) bag.splice(bag.indexOf(k), 1);
    }
    const last = this.ramps.at(-1), n = this.line.at(-1), t = 0.55, vx = this.v * Math.cos(this.slope), [f] = basis(n.yaw);
    this.goal = { p: add(along(n.p, f, vx * t), [0, -this.v * Math.sin(this.slope) * t - 0.5 * this.gravity * t * t + 60, 0]), yaw: n.yaw, at: this.line.length, r: 720 };
    this.ring(this.goal.p, n.yaw, this.goal.r, 80);
    this.leap(1.3, last.side);
    this.stones();
    this.time = this.par * (first ? 2.6 : level === 1 ? 2.1 : Math.max(1.3, 1.85 - 0.06 * level));
    return this.end();
  }

  /** The room between: a wide half pipe, and at its end doors side by side. How high one rides, and on which wall, is the choice. */
  hall(boons) {
    this.wide = 541;
    this.ramp({ shape: 'trough', length: 3900, wide: 541, slope: 0.17 });
    this.start = { pos: add(this.on(this.ramps[0], 0, 0.5), [0, 170, 0]), vel: [0, -60, -this.v] };
    const n = this.line.at(-1), [f, x] = basis(n.yaw), foot = this.on(this.ramps[0], 1, 1), w = 1250 / boons.length;
    this.doors = boons.map((boon, i) => ({ boon, p: add(along(along(foot, f, 700), x, (i - (boons.length - 1) / 2) * w), [0, 280, 0]), w: w * 0.96, h: 1250 }));
    this.plane = { p: this.doors[0].p, f, x };
    for (const d of this.doors) {
      const at = (a, b) => add(along(d.p, x, a), [0, b, 0]), a = d.w / 2, h = d.h / 2, b = 22;
      for (const [x0, x1, y0, y1] of [[-a, a, h - b, h], [-a, a, -h, -h + b], [-a, -a + b, -h, h], [a - b, a, -h, h]]) this.out.push(...this.sheet(at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1), GATE, 1));
    }
    this.leap(1.5);
    this.stones();
    this.time = 1e9;
    return this.end();
  }

  /** Four corners that are seen and not touched. A gate's `wide` parts are dark, the others light. */
  sheet(a, b, c, d, kind, wide = 0) { return [{ at: [a, b, c], uv: [0, 0, 1, 0, 1, 1], wide, kind, seg: 1e6 }, { at: [a, c, d], uv: [0, 0, 1, 1, 0, 1], wide, kind, seg: 1e6 }]; }
  ring(p, yaw, r, thick) {
    const [f, right] = basis(yaw), n = 40;
    const at = (i, k, z) => { const a = (i / n) * TAU; return [0, 1, 2].map((j) => p[j] + right[j] * Math.cos(a) * k + (j === 1 ? Math.sin(a) * k : 0) + f[j] * z); };
    for (let i = 0; i < n; i++) for (const [k0, z0, k1, z1] of [[r, -thick, r + thick, 0], [r + thick, 0, r, thick], [r, thick, r - thick, 0], [r - thick, 0, r, -thick]]) this.out.push(...this.sheet(at(i, k0, z0), at(i + 1, k0, z0), at(i + 1, k1, z1), at(i, k1, z1), GATE, Number(k0 + k1 > r * 2)));
  }

  /** Far things, each built of itself: they give the speed something to pass. */
  stones() {
    const { roll } = this, form = Math.floor(roll() * 3), BOX = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]];
    const solid = (corners, sides) => { for (const s of sides) for (let i = 2; i < s.length; i++) this.out.push({ at: [corners[s[0]], corners[s[i - 1]], corners[s[i]]], uv: s.length === 4 ? (i === 2 ? [0, 0, 1, 0, 1, 1] : [0, 0, 1, 1, 0, 1]) : [0, 0, 1, 0, 0.5, 1], wide: 0, kind: STONE, seg: 1e6 }); };
    const cube = (c, h, deep) => {
      solid([[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map((v) => along(c, v, h)), BOX);
      if (deep) for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) cube(along(c, d, h * 1.5), h * 0.5, deep - 1);
    };
    const T = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]];
    const tetra = (c, h, deep) => { if (deep) for (const t of T) tetra(along(c, t, h * 0.5), h * 0.5, deep - 1); else solid(T.map((t) => along(c, t, h)), [[0, 1, 2], [0, 3, 1], [0, 2, 3], [1, 3, 2]]); };
    const tower = (c, h, deep) => { const w = h * 0.22; solid([[-w, -h * 3, -w], [w, -h * 3, -w], [w, h, -w], [-w, h, -w], [-w, -h * 3, w], [w, -h * 3, w], [w, h, w], [-w, h, w]].map((v) => add(c, v)), BOX); if (deep) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) tower([c[0] + x * h * 0.42, c[1] - h * 0.3, c[2] + z * h * 0.42], h * 0.55, deep - 1); };
    const clear = (p, h) => this.line.every((l) => Math.hypot(l.p[0] - p[0], l.p[2] - p[2]) > h * 2.1 + 1500);
    for (let k = 0, made = 0; k < 110 && made < 24; k++) {
      const l = this.line[Math.floor(roll() * this.line.length)], [f, r] = basis(l.yaw), side = roll() < 0.5 ? -1 : 1, h = 500 + 1500 * roll() ** 2, p = add(along(along(l.p, r, side * (2300 + h * 2 + 4500 * roll())), f, 3000 * (roll() - 0.3)), [0, -1000 + 2400 * roll(), 0]);
      if (!clear(p, h)) continue;
      made++;
      if (form === 0) cube(p, h * 0.75, 2); else if (form === 1) tetra(p, h * 1.4, 3); else tower(p, h * 1.6, 2);
    }
  }

  /** All of it for the card: 12 numbers a corner: place, normal, u, v, width, kind, segment, chance. */
  end() {
    this.solid();
    const all = [...this.faces, ...this.out], v = new Float32Array(all.length * 36);
    let o = 0;
    for (const { at, uv, wide, kind, seg } of all) {
      const n = unit(cross(sub(at[1], at[0]), sub(at[2], at[0]))) ?? [0, 1, 0], luck = this.roll();
      for (let c = 0; c < 3; c++) { v.set([...at[c], ...n, uv[c * 2], uv[c * 2 + 1], wide, kind, seg, luck], o); o += 12; }
    }
    this.vertices = v;
    this.out = null;
    const a = this.line[0].p, b = this.line.at(-1).p;
    this.toward = unit([b[0] - a[0], 0, b[2] - a[2]]) ?? [0, 0, -1];
    return this;
  }
}
