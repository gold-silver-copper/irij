// The sheet at the end of a song: a column for every ramp, as high as the
// music was full on it, movement by movement in its own colours.

const NAMES = ['I', 'II', 'III', 'IV', 'finale'];
const css = (c) => `rgb(${c.map((v) => Math.round(v * 255))})`;

export function sheet(face) {
  const box = Object.assign(document.createElement('div'), { hidden: true, style: 'position:fixed;inset:0;display:none;place-items:center;pointer-events:none' }), canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:static;width:min(92vw,150vh);height:auto'; box.append(canvas); document.body.append(box);
  return {
    get shown() { return !box.hidden; },
    hide() { box.hidden = true; box.style.display = 'none'; },
    /** `filled`: each movement from 0 to 1; `marks`: { full, m, kind } of each ramp; `papers`: the colours of the movements. */
    show({ filled, marks, papers, whole, best, falls }) {
      const W = canvas.width = 1500, H = canvas.height = 860, x = canvas.getContext('2d'), foot = 610, high = 380, counts = filled.map((_, m) => marks.filter((e) => e.m === m).length), wide = W / marks.length;
      let left = 0;
      filled.forEach((full, m) => {
        const [ground, ink, accent] = papers[m].map(css), across = counts[m] * wide;
        x.fillStyle = ground; x.fillRect(left, 0, across + 1, H);
        marks.filter((e) => e.m === m).forEach((e, i) => {
          x.fillStyle = e.kind === 'drop' ? accent : ink; const n = Math.round(e.full * 8);
          for (let j = 0; j < 8; j++) { x.globalAlpha = j < n ? 1 : 0.13; x.fillRect(left + i * wide + 3, foot - (j + 1) * high / 8 + 3, wide - 6, high / 8 - 6); }
          x.globalAlpha = 1;
        });
        x.fillStyle = ink; x.font = `800 44px ${face}`; x.textAlign = 'left'; x.fillText(NAMES[m], left + 14, foot + 58); x.font = `800 72px ${face}`; x.fillText(`${Math.round(full * 100)}`, left + 12, foot + 132);
        left += across;
      });
      // The words keep to their columns: the sum in the first, the falls in the second, what one may do now in the third.
      const say = (text, px, y, m) => { x.fillStyle = css(papers[m][1]); x.font = `800 ${px}px ${face}`; x.fillText(text, counts.slice(0, m).reduce((n, c) => n + c, 0) * wide + 14, y); };
      say(`${Math.round(whole * 100)}`, 150, 136, 0); say('full', 40, 184, 0);
      say(falls === 0 ? 'never fell' : falls === 1 ? 'fell once' : `fell ${falls} times`, 38, 66, 1); say(best > whole + 0.005 ? `best ${Math.round(best * 100)}` : 'your best', 38, 112, 1);
      say('R  this song again', 32, 66, 2); say('T  another song', 32, 112, 2);
      box.hidden = false; box.style.display = 'grid';
    },
  };
}
