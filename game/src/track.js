// DUSTLINE RUSH — the circuit: a closed Catmull-Rom loop through desert
// control points, sampled into a centreline the physics, the AI and the
// renderer all share, plus its start line, gates, boost pads and scenery.
import { GATE_EVERY, TRACK_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

/** Control points of the Dustline circuit, in world coordinates. */
const CONTROL = [
  [520, 330], [1120, 210], [1780, 270], [2260, 470], [2380, 860],
  [2120, 1220], [2160, 1460], [1620, 1520], [1210, 1360], [900, 1520],
  [440, 1400], [290, 950], [360, 600],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Sample the closed spline into a dense centreline with a heading per point. */
function sampleCentreline() {
  const points = [];
  const n = CONTROL.length;
  const perSegment = 24;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < perSegment; j += 1) points.push(catmullRom(p0, p1, p2, p3, j / perSegment));
  }
  return points.map((p, i) => {
    const next = points[(i + 1) % points.length];
    const prev = points[(i - 1 + points.length) % points.length];
    return { x: p[0], y: p[1], angle: Math.atan2(next[1] - prev[1], next[0] - prev[0]) };
  });
}

/** Deterministic scenery: cacti, rocks and tyre stacks placed off the track. */
function scatter(seed, count, place) {
  let s = seed >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const items = [];
  let guard = 0;
  while (items.length < count && guard < count * 40) {
    guard += 1;
    const x = 60 + next() * (WORLD_WIDTH - 120);
    const y = 60 + next() * (WORLD_HEIGHT - 120);
    if (place(x, y)) items.push({ x, y, s: 0.7 + next() * 0.8, r: next() * Math.PI * 2 });
  }
  return items;
}

export function createTrack() {
  const centreline = sampleCentreline();
  const count = centreline.length;

  /** Nearest centreline index to a world point (coarse scan, fine enough at 60 Hz). */
  function nearestIndex(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < count; i += 1) {
      const dx = centreline[i].x - x;
      const dy = centreline[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  /** Signed lateral offset from the centreline: + is left of travel. */
  function lateralOffset(x, y, index) {
    const p = centreline[index];
    const dx = x - p.x;
    const dy = y - p.y;
    return dx * -Math.sin(p.angle) + dy * Math.cos(p.angle);
  }

  const gates = [];
  for (let i = GATE_EVERY; i < count; i += GATE_EVERY) gates.push(i);

  // Two boost pads on the long straights: a short strip across the asphalt.
  const boostPads = [Math.floor(count * 0.18), Math.floor(count * 0.62)].map((index) => ({
    index,
    x: centreline[index].x,
    y: centreline[index].y,
    angle: centreline[index].angle,
  }));

  const farFromTrack = (x, y) => nearestIndex(x, y).dist > TRACK_WIDTH * 0.95;
  const cacti = scatter(1337, 46, farFromTrack);
  const rocks = scatter(9021, 60, farFromTrack);
  const dust = scatter(4242, 900, () => true).map((d) => ({ ...d, s: 0.4 + d.s * 0.9 }));

  return {
    centreline,
    count,
    width: TRACK_WIDTH,
    startIndex: 0,
    gates,
    boostPads,
    cacti,
    rocks,
    dust,
    nearestIndex,
    lateralOffset,
    /** Curvature ahead of an index, for the AI's braking: 0 is straight. */
    curvatureAhead(index, look) {
      const a0 = centreline[index].angle;
      const a1 = centreline[(index + look) % count].angle;
      let d = a1 - a0;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return Math.abs(d);
    },
  };
}
