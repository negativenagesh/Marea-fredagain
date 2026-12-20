// Shared style constants for every art generator. Do not fork these values.
export const INK = '#0e0e12';
/** Contour weights in STAGE px (multiply by your authoring scale). */
export const LINE = { outer: 5.5, inner: 2.6, hair: 1.6 };
export const PALETTE = {
  space: '#070b1f', spaceMid: '#10173a', nebula: '#2a1d5e',
  brass: '#f2c14e', brassDark: '#b9862a', ember: '#e4572e', emberGlow: '#ff6a4a', ice: '#a8dadc', iceDeep: '#5fa8b8',
  navy: '#1d2d5c', navyDark: '#121c3d', tee: '#f4f1ea', teeShade: '#c9c6d6',
  gearBody: '#17181f', gearPanel: '#23252f', gearEdge: '#3a3d4b', gearKnob: '#0d0e12', gearMetal: '#8d93a6',
  ledBlue: '#3aa0ff', ledRed: '#ff3b30', ledAmber: '#ffb020', ledGreen: '#3ddc84',
  skin: [ // base, shadow, deep shadow, highlight
    ['#f2c9a6', '#d49a7a', '#a8684f', '#ffe3c8'],
    ['#e0a97f', '#b97a55', '#8a5238', '#f6c9a4'],
    ['#c08457', '#93592f', '#6b3d1f', '#dba577'],
    ['#8d5a3b', '#683c24', '#472615', '#ab7654'],
    ['#5c3a28', '#40261a', '#2a170f', '#7a5340'],
  ],
};
/** Scene lighting every artist follows: night; warm key light from the booth (low, front);
 *  ember rim light from the overhead tubes on screen-left edges; faint ice rim on screen-right edges. */
export const LIGHT = { key: '#ffe2b8', rimLeft: PALETTE.emberGlow, rimRight: PALETTE.ice };
