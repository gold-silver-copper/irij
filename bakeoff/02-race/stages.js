// The course: eight places, each with one idea, harder as the day goes on.
// Slopes and bends in degrees; `air` is the flight to a ramp in seconds.

const ramp = (air, long, wide, side, dip, end, more = {}) => ({ air, long, wide, side, dip, end, both: true, ...more });
const wall = (air, long, wide, side, turn, dip, end, more = {}) => ramp(air, long, wide, side, dip, end, { turn, both: false, line: 0.6, ...more });
// In a bend one is carried up the bank: they are wide, and met low, so that the key can be held through them.
const R = 1, L = -1;
/** After a long flight: more ramp before the meeting, and lower, for who comes slow. */
const SLOW = { lead: 58, bow: 1.4 };

export const STAGES = [
  { name: 'Dunes', ramps: [
    // Under the start, huge.
    ramp(1.0, 210, 22, R, -11, 0, { line: 0.36, lead: 6, steep: -0.46 }), ramp(0.9, 160, 16, R, 2, 5), ramp(1.1, 160, 15, R, 2, 8), ramp(1.3, 160, 15, L, 2, 8)] },
  { name: 'Ribs', ramps: [
    ramp(1.2, 135, 13, R, 2, 8), ramp(1.3, 135, 13, L, 2, 8), ramp(1.3, 135, 13, R, 2, 8), ramp(1.3, 135, 13, L, 2, 8), ramp(1.3, 150, 13, R, 2, 8)] },
  { name: 'Roots', ramps: [
    wall(1.1, 260, 17, R, 42, 2, 7), wall(1.2, 290, 17, L, -50, 2, 7), wall(1.2, 270, 17, R, 44, 0.5, 7), wall(1.2, 270, 17, L, -44, -1.5, 8)] },
  { name: 'Falls', ramps: [
    ramp(1.4, 190, 16, R, -15, 14, SLOW), ramp(1.55, 230, 17, R, -15, 15, SLOW), ramp(1.65, 240, 17, R, -15, 15, SLOW), ramp(1.75, 260, 18, R, -10.5, 9, SLOW)] },
  { name: 'Spires', ramps: [
    wall(1.1, 125, 13, R, 10, -5, 8), wall(1.2, 125, 13, L, -14, 0, 8), wall(1.2, 120, 12, R, 14, 1, 8), wall(1.2, 120, 12, L, -14, -8, 8), wall(1.2, 120, 12, R, 14, -1.5, 8), wall(1.2, 140, 12, L, -10, -5, 8)] },
  { name: 'Lanterns', ramps: [
    ramp(1.0, 90, 12, R, -12.5, 7), ramp(0.9, 84, 12, R, 0, 7), ramp(0.9, 84, 12, L, -5, 7), ramp(0.9, 84, 12, L, -7.5, 7), ramp(0.9, 84, 12, R, -8, 7), ramp(0.9, 84, 12, L, -7, 7), ramp(0.9, 110, 12, R, -8.5, 9)] },
  { name: 'Waves', ramps: [
    wall(1.3, 700, 19, R, 112, -0.5, 8), wall(1.3, 580, 19, L, -90, -1.5, 8)] },
  { name: 'Dawn', ramps: [
    ramp(1.2, 170, 14, L, -10, 8), wall(1.3, 260, 16, L, -38, -2.5, 8), wall(1.3, 260, 16, R, 38, -7, 9), ramp(1.4, 160, 14, R, -15, 11, SLOW), ramp(1.6, 400, 18, R, -15, 16, SLOW)] },
];
