// How a stage looks: five flat colours and one great figure in the sky. The
// ramp's two sides are always the strongest contrast there is in it.

const c = (h) => [16, 8, 0].map((s) => ((h >> s) & 255) / 255);
const look = (figure, sky, form, left, right, edge, light, stone) => ({ figure, sky: c(sky), form: c(form), left: c(left), right: c(right), edge: c(edge), light: c(light), stone: c(stone) });
export const LOOKS = [
  //   figure  sky       figure's  left      right     edge      light     far things
  look(0, 0xf4e3c1, 0xe8412c, 0x16161d, 0x3a3a48, 0xf4e3c1, 0xe8412c, 0xd9bf94), // a poster: a red sun
  look(1, 0x102a83, 0x1c43b8, 0xf5f7ff, 0xa9bcf5, 0x102a83, 0xffd23f, 0x0b1f66), // a blueprint
  look(2, 0x0d0d12, 0x26262f, 0xffd400, 0xd19a00, 0x0d0d12, 0xff3d81, 0x1c1c24), // black and yellow
  look(5, 0xf6b8c0, 0xf08fa0, 0x0f4c43, 0x1d7a68, 0xfff3ec, 0xffffff, 0xe58496), // rose and bottle green
  look(3, 0xff6b35, 0xff8552, 0x1b1240, 0x3b2a7a, 0xffe8d1, 0xfff27a, 0xe2521f), // orange and ink
  look(4, 0xe9f1f2, 0xffffff, 0x0b2a4a, 0x2a6f97, 0xff5a4f, 0xff5a4f, 0xc3d6dc), // snow
  look(7, 0x2d0b4e, 0x4a1580, 0x2ce5b5, 0x159a83, 0x2d0b4e, 0xff5fd2, 0x230640), // violet and mint
  look(6, 0x0f3d3e, 0x17595a, 0xf2e9d8, 0xc7b38a, 0x0f3d3e, 0xff8a3d, 0x0a2c2e), // sea and bone
  look(8, 0xffffff, 0xececec, 0x111111, 0xe11d2e, 0xffffff, 0xe11d2e, 0xd6d6d6), // white, black, red
];
