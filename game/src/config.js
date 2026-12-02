// DUSTLINE RUSH — shared constants: one place for every number the other
// modules tune against, so a balance change never needs a hunt through code.
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 116;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1700;

/** The three cars the player can pick; rivals take the ones left over. */
export const CARS = [
  {
    id: 'comet',
    name: 'Comet GT',
    color: '#ffcf3d',
    trim: '#1c1c22',
    topSpeed: 560,
    accel: 430,
    grip: 3.4,
    brake: 620,
    blurb: 'Balanced — quick everywhere.',
  },
  {
    id: 'viper',
    name: 'Dune Viper',
    color: '#e8442e',
    trim: '#ffd9d2',
    topSpeed: 610,
    accel: 380,
    grip: 2.9,
    brake: 560,
    blurb: 'Fastest on the straights.',
  },
  {
    id: 'tortoise',
    name: 'Iron Tortoise',
    color: '#3fa7ff',
    trim: '#eaf6ff',
    topSpeed: 520,
    accel: 500,
    grip: 4.1,
    brake: 700,
    blurb: 'Grips hard — brakes latest.',
  },
];

/** Rival liveries, matched to the three car silhouettes by colour. */
export const RIVAL_COLORS = ['#e8442e', '#3fa7ff', '#7ee081'];
export const RIVAL_NAMES = ['Vex', 'Mira', 'Kobo'];

/** Points the player must cross in order before a lap counts. */
export const GATE_EVERY = 40;
export const BEST_KEY = 'dustline-rush-best-ms';
export const COUNTDOWN_SECONDS = 3;
