// levels.js — the five descents: size, seed, oil pressure and which tools appear.
export const LEVELS = [
  { name: 'The Vestibule',    cols: 13, rows: 10, seed: 1201, oilDrain: 0.34, flasks: 2, gates: 0, compass: 3, chalk: 14, braid: 0.10 },
  { name: 'The Cistern',      cols: 17, rows: 13, seed: 2718, oilDrain: 0.42, flasks: 3, gates: 0, compass: 3, chalk: 14, braid: 0.08 },
  { name: 'The Brass Gate',   cols: 21, rows: 15, seed: 3141, oilDrain: 0.50, flasks: 4, gates: 1, compass: 3, chalk: 16, braid: 0.07 },
  { name: 'The Flooded Archive', cols: 25, rows: 18, seed: 4242, oilDrain: 0.58, flasks: 5, gates: 1, compass: 2, chalk: 18, braid: 0.06 },
  { name: 'The Cartographer\'s Deep', cols: 29, rows: 21, seed: 5555, oilDrain: 0.66, flasks: 6, gates: 2, compass: 2, chalk: 20, braid: 0.05 },
];
export const DEAD_END_OIL_COST = 4;   // a wrong turn literally burns lantern oil
export const FLASK_OIL = 26;
export const START_OIL = 100;
