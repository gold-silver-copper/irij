// The sign over the door: letters cut out of paper with a knife, each on a card
// of its own, a plank to press, and the hand that everything else is written in.
const LETTERS = {
  T: [['4,10 96,2 99,34 66,33 62,138 34,141 37,35 2,39']],
  H: [['6,4 35,8 33,55 66,50 64,3 95,6 97,137 66,141 67,80 34,85 37,138 3,136']],
  E: [['7,5 95,2 90,31 38,34 37,56 80,53 78,81 36,84 35,109 97,104 93,138 5,141']],
  W: [['1,6 30,3 36,86 50,34 67,33 76,88 86,2 116,7 95,139 68,141 58,92 44,140 17,138']],
  A: [['34,4 72,2 101,140 71,138 66,112 38,114 32,141 2,137'], ['50,42 43,86 61,85']],
  V: [['1,4 32,2 50,88 69,3 100,7 66,141 34,139']],
};
const CARDS = ['#e2452b', '#0f8f8d', '#f0a02e', '#7d1238', '#1f6f5c'];
const rows = [['THE', 0.62, 6, 0], ['WAVE', 1, 0, 98]];

function sign() {
  let out = '', n = 0;
  for (const [word, k, x0, y0] of rows) {
    let x = x0;
    for (const l of word) {
      const w = l === 'W' ? 117 : 101, tilt = [-4, 3, -2, 4, -3, 2, -5][n], drop = [0, 5, -2, 0, 6, -3, 3][n], [body, hole] = LETTERS[l], at = `translate(${x + 14 * k} ${y0 + 16 + drop}) scale(${k}) rotate(${tilt} ${w / 2} 70)`;
      const cut = `M${body[0].replaceAll(' ', 'L')}Z${hole ? `M${hole[0].replaceAll(' ', 'L')}Z` : ''}`;
      out += `<g transform="${at}"><path d="M-10,-9L${w + 11},-14L${w + 7},152L-14,157Z" fill="#2a120c" transform="translate(5 7)"/><path d="M-10,-9L${w + 11},-14L${w + 7},152L-14,157Z" fill="${CARDS[n % 5]}"/><path d="${Array.from({ length: 9 }, (_, i) => `M${-9 + i * (w + 16) / 9},151l${(w + 16) / 18},-13l${(w + 16) / 18},13Z`).join('')}" fill="#2a120c" opacity=".55"/><path d="${cut}" fill="#2a120c" fill-rule="evenodd" transform="translate(5 6)"/><path d="${cut}" fill="#fff1d2" fill-rule="evenodd"/></g>`;
      x += (w + 27) * k; n++;
    }
  }
  return `<svg viewBox="0 0 560 280" role="img" aria-label="The Wave">${out}</svg>`;
}

const STYLE = `
#title { background: linear-gradient(78deg, #1c0a07f2 0, #1c0a07d9 26%, #1c0a0700 58%); text-shadow: none; color: #fff1d2; gap: 14px; padding: 6vmin 6vmin 7vmin; }
#title h1 { width: min(64vmin, 560px); line-height: 0; } #title h1 svg { width: 100%; height: auto; overflow: visible; }
#title p { max-width: 42ch; font-weight: 600; }
#title kbd { background: #bd6a30; color: #1c0a07; border: 0; border-bottom: 3px solid #5b2716; border-radius: 3px; font-weight: 800; }
#title button { color: #fff1d2; font: 900 24px/1 system-ui, sans-serif; letter-spacing: .14em; text-transform: uppercase; padding: 17px 44px 19px; border-radius: 0; text-shadow: 0 -2px 0 #2a120c, 0 2px 0 #d98a4a; background: repeating-linear-gradient(177deg, #0000 0 7px, #2a120c55 7px 8px, #0000 8px 13px, #2a120c33 13px 14px), linear-gradient(#a85a28, #7a3a1a); clip-path: polygon(0 12%, 3% 4%, 34% 0, 66% 5%, 97% 1%, 100% 20%, 98% 52%, 100% 86%, 96% 98%, 58% 95%, 30% 100%, 4% 96%, 1% 70%, 3% 40%); }
#title button:hover, #title button:focus-visible { background-color: #e2452b; filter: brightness(1.18); outline: 0; }
#title a { font-weight: 600; }
#say { color: #fff1d2; font-weight: 900; letter-spacing: .05em; text-transform: uppercase; line-height: 1.2; text-shadow: 3px 3px 0 #2a120c, -2px -2px 0 #2a120c, 2px -2px 0 #2a120c, -2px 2px 0 #2a120c, 0 3px 0 #2a120c, 5px 6px 0 #e2452b; }
`;
export function dress() { document.head.append(Object.assign(document.createElement('style'), { textContent: STYLE })); document.querySelector('#title h1').innerHTML = sign(); }
