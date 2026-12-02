// DUSTLINE RUSH — the desert circuit.
// A closed Catmull-Rom spline through hand-placed control points gives one
// long lap with a hairpin, sweepers and two straights. Everything derived
// from the spline (gates, boost pads, scenery) is deterministic for a seed.

import { mulberry32, clamp, WORLD_W, WORLD_H, TRACK_HALF_WIDTH, GATE_COUNT } from './config.js';

// Control points of the loop, in world coordinates. The loop runs clockwise
// and the start/finish straight sits along the bottom edge.
const CONTROL = [
  [631, 1162], [949, 1221], [1222, 1195], [1469, 1240], [1729, 1162],
  [1937, 1065], [2002, 870], [1924, 714], [1963, 545], [1794, 434],
  [1573, 467], [1417, 577], [1320, 714], [1157, 662], [1027, 512],
  [858, 434], [689, 512], [618, 701], [735, 831], [650, 987],
];

const SAMPLES_PER_SEGMENT = 16;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

function buildCentreline() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      pts.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  return pts;
}

// Curvature ahead of a point, as a 0..1-ish bend amount: 0 is straight,
// larger means a tighter corner. The sim uses it to pick cornering speed.
function bendAt(pts, i, look) {
  const n = pts.length;
  const a = pts[(i + look) % n];
  const b = pts[i];
  const c = pts[(i - look + n) % n];
  const v1x = a[0] - b[0];
  const v1y = a[1] - b[1];
  const v2x = b[0] - c[0];
  const v2y = b[1] - c[1];
  const m1 = Math.hypot(v1x, v1y) || 1;
  const m2 = Math.hypot(v2x, v2y) || 1;
  const cross = (v1x * v2y - v1y * v2x) / (m1 * m2);
  return Math.abs(cross);
}

export function buildTrack(seed = 20261203) {
  const points = buildCentreline();
  const n = points.length;

  // Arc length per point, for lap length and minimap spacing.
  const segLen = new Array(n);
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    segLen[i] = Math.hypot(b[0] - a[0], b[1] - a[1]);
    total += segLen[i];
  }

  // Heading of the centreline at each point.
  const headings = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = points[(i - 1 + n) % n];
    const b = points[(i + 1) % n];
    headings[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  // Bend profile, smoothed so AI braking does not jitter corner to corner.
  const bend = new Array(n);
  for (let i = 0; i < n; i++) bend[i] = bendAt(points, i, 14);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      bend[i] = (bend[(i - 1 + n) % n] + bend[i] * 2 + bend[(i + 1) % n]) / 4;
    }
  }

  // Gates split the lap into equal slices; a lap only counts after the car
  // has crossed every gate in order, which kills shortcut attempts.
  const gateEvery = Math.floor(n / GATE_COUNT);
  const gates = [];
  for (let g = 0; g < GATE_COUNT; g++) gates.push(g * gateEvery);

  // Two boost pads on the longest straights: one just after the start line,
  // one on the far straight near the top of the map.
  const boosts = [
    { index: Math.floor(n * 0.06), radius: 46 },
    { index: Math.floor(n * 0.56), radius: 46 },
  ];

  // Scenery: cacti, rocks and one oasis, scattered away from the asphalt.
  const rng = mulberry32(seed);
  const decor = [];
  let tries = 0;
  while (decor.length < 90 && tries < 3000) {
    tries++;
    const x = 60 + rng() * (WORLD_W - 120);
    const y = 60 + rng() * (WORLD_H - 120);
    const near = nearestOnTrack({ points }, x, y, 0);
    if (near.dist < TRACK_HALF_WIDTH + 46) continue;
    const r = rng();
    const kind = r < 0.45 ? 'cactus' : r < 0.8 ? 'rock' : 'tuft';
    decor.push({ x, y, kind, size: 0.7 + rng() * 0.9, rot: rng() * Math.PI * 2 });
  }
  // The oasis sits inside the big infield loop, clear of the racing line.
  decor.push({ x: 1290, y: 1010, kind: 'oasis', size: 1.6, rot: 0 });
  decor.push({ x: 1290, y: 1010, kind: 'palm', size: 1.1, rot: 0.4 });
  decor.push({ x: 1355, y: 1055, kind: 'palm', size: 0.9, rot: 2.1 });

  return { points, segLen, total, headings, bend, gates, boosts, decor, count: n };
}

// Nearest centreline point to (x, y). `hint` is the last known index; the
// search only scans a window around it, which keeps this cheap per frame.
export function nearestOnTrack(track, x, y, hint) {
  const pts = track.points;
  const n = pts.length;
  const start = ((hint % n) + n) % n;
  let best = start;
  let bestD = Infinity;
  for (let k = -40; k <= 40; k++) {
    const i = (start + k + n) % n;
    const dx = pts[i][0] - x;
    const dy = pts[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Signed lateral offset from the centreline: positive is left of travel.
export function lateralOffset(track, index, x, y) {
  const h = track.headings[index];
  const p = track.points[index];
  const dx = x - p[0];
  const dy = y - p[1];
  return -Math.sin(h) * dx + Math.cos(h) * dy;
}

export function pointOnTrack(track, index, lateral) {
  const p = track.points[((index % track.count) + track.count) % track.count];
  const h = track.headings[((index % track.count) + track.count) % track.count];
  return {
    x: p[0] + -Math.sin(h) * lateral,
    y: p[1] + Math.cos(h) * lateral,
  };
}

// Corner speed for a car sitting at `index`: straights allow full speed,
// tight bends cap it. Floor keeps the car moving instead of crawling.
export function cornerSpeed(track, index, topSpeed) {
  let worst = 0;
  for (let k = 4; k <= 26; k += 2) {
    const b = track.bend[(index + k) % track.count];
    if (b > worst) worst = b;
  }
  const cap = 260 + (1 - clamp(worst * 2.2, 0, 1)) * (topSpeed - 260);
  return Math.max(240, Math.min(topSpeed, cap));
}
