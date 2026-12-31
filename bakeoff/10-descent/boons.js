// What a door can do to you. `b` counts how many of each one has; everything
// that asks for a power asks there. `mark` draws its sign in a square of 2 by
// 2 round the middle, in one colour.

const poly = (g, points, close = true) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
const chevron = (g, y) => { poly(g, [[-0.6, y + 0.35], [0, y - 0.25], [0.6, y + 0.35]], false); g.stroke(); };
const disc = (g, x, y, r, full = true) => { g.beginPath(); g.arc(x, y, r, 0, 7); full ? g.fill() : g.stroke(); };

export const BOONS = [
  { id: 'jump', name: 'SECOND JUMP', what: 'Space, in the air', most: 4, mark: (g) => { chevron(g, -0.35); chevron(g, 0.35); } },
  { id: 'blink', name: 'BLINK', what: 'right button: be there', most: 3, mark: (g) => { disc(g, -0.6, 0, 0.16); disc(g, -0.15, 0, 0.1); disc(g, 0.15, 0, 0.07); disc(g, 0.6, 0, 0.3); } },
  { id: 'feather', name: 'FEATHER', what: 'you weigh less', most: 3, mark: (g) => { poly(g, [[-0.6, 0.7], [0.5, -0.75]], false); g.stroke(); for (let k = 0; k < 5; k++) { const t = k / 5, x = -0.3 + 0.8 * t, y = 0.3 - 1.05 * t; poly(g, [[x, y], [x + 0.42 - t * 0.2, y + 0.12]], false); g.stroke(); poly(g, [[x, y], [x - 0.12, y - 0.42 + t * 0.2]], false); g.stroke(); } } },
  { id: 'slow', name: 'HOLD TIME', what: 'left button, held', most: 3, mark: (g) => { poly(g, [[-0.5, -0.75], [0.5, -0.75], [-0.5, 0.75], [0.5, 0.75]]); g.fill(); } },
  { id: 'kick', name: 'WALL KICK', what: 'Space on a ramp throws you off it', most: 2, mark: (g) => { poly(g, [[-0.7, 0.75], [0.7, 0.75], [0.7, -0.75]]); g.fill(); disc(g, -0.12, -0.12, 0.24); } },
  { id: 'comet', name: 'COMET', what: 'faster, from the start', most: 4, mark: (g) => { disc(g, 0.45, -0.4, 0.32); for (const k of [-0.3, 0, 0.3]) { poly(g, [[0.2 + k * 0.5, -0.15 + k * 0.5], [-0.65 + k, 0.65 + k * 0.4]], false); g.stroke(); } } },
  { id: 'mirror', name: 'MIRROR', what: 'fall once: come out of the sky', most: 3, mark: (g) => { poly(g, [[-0.8, 0], [0.8, 0]], false); g.stroke(); poly(g, [[-0.4, -0.15], [0.4, -0.15], [0, -0.8]]); g.fill(); poly(g, [[-0.4, 0.15], [0.4, 0.15], [0, 0.8]]); g.stroke(); } },
  { id: 'giant', name: 'GIANT', what: 'the world is small', most: 2, mark: (g) => { g.fillRect(-0.75, -0.75, 1.05, 1.5); g.fillRect(0.5, 0.45, 0.25, 0.3); } },
  { id: 'shatter', name: 'SHATTER', what: 'ramps break behind you; more light', most: 1, mark: (g) => { poly(g, [[-0.75, -0.6], [0.1, -0.7], [-0.15, 0.05], [-0.8, 0.1]]); g.fill(); poly(g, [[0.25, -0.5], [0.8, -0.3], [0.5, 0.2], [0.05, 0.1]]); g.fill(); poly(g, [[-0.5, 0.3], [0.1, 0.35], [0, 0.8]]); g.fill(); poly(g, [[0.4, 0.4], [0.75, 0.45], [0.5, 0.8]]); g.fill(); } },
  { id: 'night', name: 'NIGHT', what: 'only edges are left; lights count double', most: 1, mark: (g) => { g.beginPath(); g.arc(-0.05, 0, 0.7, 0.9, 5.4); g.arc(0.25, -0.05, 0.55, 4.9, 1.4, true); g.fill(); } },
];

export function sign(g, boon) {
  const { width: w, height: h } = g.canvas;
  g.clearRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h * 0.36); g.scale(w * 0.27, w * 0.27); g.lineWidth = 0.17; g.lineCap = 'round'; g.lineJoin = 'round';
  boon.mark(g);
  g.restore();
  const words = boon.name.split(' ');
  g.textAlign = 'center'; g.font = '800 76px system-ui, sans-serif';
  words.forEach((t, i) => g.fillText(t, w / 2, h * 0.76 + (i - (words.length - 1) / 2) * 72, w * 0.94));
  g.font = '600 30px system-ui, sans-serif';
  g.fillText(boon.what, w / 2, h * 0.95, w * 0.94);
}
