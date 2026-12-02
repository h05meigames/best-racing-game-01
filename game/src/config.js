// DUSTLINE RUSH — shared tuning numbers and car roster.
// Everything the sim, the renderer and the shot stager agree on lives here,
// so a balance tweak in one place moves the whole game together.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1700;

export const TOTAL_LAPS = 3;
export const RACER_COUNT = 4;
export const FIXED_DT = 1 / 60;
export const TRACK_HALF_WIDTH = 84;
export const GATE_COUNT = 16;
export const START_LINE_INDEX = 0;

// Speeds are world units per second; the HUD converts to km/h with KMH_PER_UNIT.
export const KMH_PER_UNIT = 0.55;
export const REVERSE_CAP = -150;
export const BOOST_EXTRA = 170;
export const BOOST_SECONDS = 1.6;
export const OFFTRACK_DRAG = 0.62;
export const DUST_MAX = 260;

// The three cars the player can pick on the title screen. Each one trades
// top speed against acceleration against grip, so they feel different.
export const PLAYER_CARS = [
  {
    id: 'comet',
    name: 'Comet GT',
    blurb: 'Top speed tertinggi di lintasan.',
    color: '#ffd23e',
    dark: '#c79a12',
    topSpeed: 500,
    accel: 380,
    grip: 2.4,
    brake: 520,
  },
  {
    id: 'viper',
    name: 'Dune Viper',
    blurb: 'Akselerasi galak, lincah di tikungan.',
    color: '#3ec1ff',
    dark: '#1277c7',
    topSpeed: 470,
    accel: 460,
    grip: 2.9,
    brake: 560,
  },
  {
    id: 'tortoise',
    name: 'Iron Tortoise',
    blurb: 'Grip kuat, stabil di pasir dan hairpin.',
    color: '#7dff6a',
    dark: '#2fae1d',
    topSpeed: 450,
    accel: 400,
    grip: 3.8,
    brake: 600,
  },
];

// The three AI rivals. Skill jitters their target speed a little per race.
export const RIVALS = [
  { name: 'Vex', carId: 'viper', color: '#ff5d5d', dark: '#b02020', skill: 0.9 },
  { name: 'Mira', carId: 'tortoise', color: '#c07dff', dark: '#6d28b8', skill: 0.92 },
  { name: 'Kobo', carId: 'comet', color: '#ff9a3e', dark: '#b25a10', skill: 0.87 },
];

export function carSpecById(id) {
  for (const c of PLAYER_CARS) if (c.id === id) return c;
  return PLAYER_CARS[0];
}

// Tiny deterministic PRNG (mulberry32) so the track, scenery and every
// staged screenshot look identical on every run for the same seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function fmtTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + s.toFixed(2).padStart(5, '0');
}
