// DUSTLINE RUSH — arcade physics, AI rivals, laps and dust.
// Pure simulation: no DOM, no canvas, no audio in here, so the headless
// shot stager and the browser game run the exact same code.

import {
  TOTAL_LAPS, FIXED_DT, TRACK_HALF_WIDTH, REVERSE_CAP, BOOST_EXTRA,
  BOOST_SECONDS, OFFTRACK_DRAG, DUST_MAX, PLAYER_CARS, RIVALS,
  carSpecById, clamp, wrapAngle,
} from './config.js';
import { nearestOnTrack, lateralOffset, pointOnTrack, cornerSpeed } from './track.js';

export function makeRacer({ name, spec, color, dark, isPlayer, lane, skill = 1 }) {
  return {
    name,
    spec,
    color,
    dark,
    isPlayer: !!isPlayer,
    lane: lane || 0,
    skill,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    steer: 0,
    lap: 1,
    gate: 0,
    trackIndex: 0,
    progress: 0,
    finished: false,
    finishTime: null,
    lapStart: 0,
    bestLap: null,
    lastLap: null,
    offTrack: false,
    boosting: false,
    boostLeft: 0,
    drifting: false,
    dust: 0,
    place: 0,
  };
}

export function createRace(track, playerCarId, seed = 20261203) {
  const spec = carSpecById(playerCarId);
  const racers = [];
  const grid = [
    { name: 'Vex', carId: 'viper', lane: -34 },
    { name: 'Mira', carId: 'tortoise', lane: 30 },
    { name: 'Kobo', carId: 'comet', lane: -8 },
  ];
  // Rivals start ahead on the grid; the player starts last, as the rules say.
  for (const g of grid) {
    const rival = RIVALS.find((r) => r.name === g.name);
    racers.push(makeRacer({
      name: g.name,
      spec: carSpecById(g.carId),
      color: rival.color,
      dark: rival.dark,
      isPlayer: false,
      lane: g.lane,
      skill: rival.skill,
    }));
  }
  racers.push(makeRacer({
    name: 'YOU',
    spec,
    color: spec.color,
    dark: spec.dark,
    isPlayer: true,
    lane: 6,
    skill: 1,
  }));

  // Grid slots sit behind the start line, staggered two by two.
  const slots = [0, 1, 2, 3];
  racers.forEach((r, i) => {
    const back = 40 + Math.floor(slots[i] / 2) * 80;
    const side = slots[i] % 2 === 0 ? -34 : 34;
    const idx = (track.count - back) % track.count;
    const spot = pointOnTrack(track, idx, side);
    r.x = spot.x;
    r.y = spot.y;
    r.angle = track.headings[idx];
    r.trackIndex = idx;
    r.progress = idx - track.count;
  });

  return {
    track,
    racers,
    player: racers[racers.length - 1],
    time: 0,
    state: 'title',
    countdown: 0,
    dustParticles: [],
    seed,
    winner: null,
  };
}

function spawnDust(race, car, amount, spread) {
  for (let i = 0; i < amount; i++) {
    if (race.dustParticles.length >= DUST_MAX) return;
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * spread;
    race.dustParticles.push({
      x: car.x - Math.cos(car.angle) * 16 + Math.cos(a) * d,
      y: car.y - Math.sin(car.angle) * 16 + Math.sin(a) * d,
      vx: -Math.cos(car.angle) * car.speed * 0.12 + (Math.random() - 0.5) * 26,
      vy: -Math.sin(car.angle) * car.speed * 0.12 + (Math.random() - 0.5) * 26,
      life: 0.55 + Math.random() * 0.5,
      max: 1,
      size: 5 + Math.random() * 9,
    });
  }
}

// One fixed step for a single car. `drive` is { throttle, brake, reverse,
// handbrake, steer } with steer in -1..1. Returns nothing; mutates the car.
export function stepCar(race, car, drive, dt) {
  const track = race.track;
  const spec = car.spec;
  const top = spec.topSpeed + (car.boostLeft > 0 ? BOOST_EXTRA : 0);

  if (car.boostLeft > 0) car.boostLeft -= dt;
  car.boosting = car.boostLeft > 0;

  // Steering: less bite at very low speed, and grip scales how fast the
  // heading follows the wheel.
  const steerAuthority = clamp(Math.abs(car.speed) / 130, 0.12, 1);
  const targetSteer = clamp(drive.steer, -1, 1) * steerAuthority;
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 10);
  const turnRate = car.steer * spec.grip * (car.speed >= 0 ? 1 : -1);
  car.angle += turnRate * dt * clamp(Math.abs(car.speed) / 90, 0, 1.6);

  // Longitudinal: throttle, brake, reverse from a standstill, handbrake.
  if (drive.handbrake) {
    car.speed -= car.speed * Math.min(1, dt * 3.4);
    if (Math.abs(car.speed) > 120) car.drifting = true;
  } else if (drive.throttle) {
    car.speed += spec.accel * dt * (car.speed < top ? 1 : 0.25);
    if (car.speed > top) car.speed = Math.max(top, car.speed - 260 * dt);
  } else if (drive.brake) {
    if (car.speed > 8) {
      car.speed -= spec.brake * dt;
    } else if (drive.reverse) {
      // S from a near standstill reverses, capped so it never rockets.
      car.speed -= spec.accel * 0.55 * dt;
      if (car.speed < REVERSE_CAP) car.speed = REVERSE_CAP;
    } else {
      car.speed -= spec.brake * 0.4 * dt;
      if (car.speed < 0) car.speed = 0;
    }
  } else {
    // Rolling drag + a little engine braking when no pedal is pressed.
    car.speed -= car.speed * Math.min(1, dt * 0.35);
    if (Math.abs(car.speed) < 3) car.speed = 0;
  }
  if (car.speed < 0 && !drive.reverse && !drive.handbrake) car.speed = 0;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Track position, off-track drag and boost pads.
  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  const lat = Math.abs(lateralOffset(track, near.index, car.x, car.y));
  car.offTrack = lat > TRACK_HALF_WIDTH;
  if (car.offTrack && car.speed > 0) {
    car.speed -= car.speed * OFFTRACK_DRAG * dt;
    if (Math.random() < 0.5) spawnDust(race, car, 1, 10);
  }
  if (car.drifting) {
    spawnDust(race, car, 2, 12);
    if (Math.abs(car.speed) < 60) car.drifting = false;
  }
  for (const pad of track.boosts) {
    const p = track.points[pad.index];
    const dx = car.x - p[0];
    const dy = car.y - p[1];
    if (dx * dx + dy * dy < pad.radius * pad.radius && car.boostLeft <= 0) {
      car.boostLeft = BOOST_SECONDS;
      spawnDust(race, car, 6, 18);
    }
  }

  // Gate + lap bookkeeping. A lap counts only after every gate in order.
  const gateEvery = Math.floor(track.count / 16);
  const nextGate = ((car.gate + 1) % 16) * gateEvery;
  const distToNext = (nextGate - car.trackIndex + track.count) % track.count;
  const distPrev = (car.trackIndex - car.gate * gateEvery + track.count) % track.count;
  if (distToNext < 26 || distPrev > track.count - 26) {
    if (car.gate === 15) {
      const lapTime = race.time - car.lapStart;
      car.lastLap = lapTime;
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lap += 1;
      car.lapStart = race.time;
      if (car.lap > TOTAL_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = race.time;
      }
    }
    car.gate = (car.gate + 1) % 16;
  }
  car.progress = (car.lap - 1) * track.count + car.trackIndex;
}

function aiDrive(race, car) {
  const track = race.track;
  const look = 26;
  const ahead = pointOnTrack(track, car.trackIndex + look, car.lane);
  const want = Math.atan2(ahead.y - car.y, ahead.x - car.x);
  const diff = wrapAngle(want - car.angle);
  const cap = cornerSpeed(track, car.trackIndex, car.spec.topSpeed) * car.skill;
  const drive = { throttle: false, brake: false, reverse: false, handbrake: false, steer: clamp(diff * 2.2, -1, 1) };
  if (car.speed < cap) drive.throttle = true;
  else if (car.speed > cap + 26) drive.brake = true;
  // Nudge back toward the racing line when pushed wide.
  const lat = lateralOffset(track, car.trackIndex, car.x, car.y);
  if (Math.abs(lat - car.lane) > 60) {
    drive.steer = clamp(drive.steer - Math.sign(lat - car.lane) * 0.25, -1, 1);
  }
  return drive;
}

// Soft circle collisions: cars push apart instead of overlapping.
export function resolveCollisions(racers) {
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 44;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        // Positions separate, speeds untouched: repeated contact must not
        // drain a car to a standstill in a start-line bunch.
      }
    }
  }
}

export function rankRacers(race) {
  const order = [...race.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((r, i) => {
    r.place = i + 1;
  });
  return order;
}

export function stepRace(race, playerDrive, dt = FIXED_DT) {
  race.time += dt;
  for (const car of race.racers) {
    if (car.finished) {
      // A finished car coasts to a gentle stop off the racing line.
      car.speed -= car.speed * Math.min(1, dt * 1.4);
      car.x += Math.cos(car.angle) * car.speed * dt;
      car.y += Math.sin(car.angle) * car.speed * dt;
      continue;
    }
    const drive = car.isPlayer ? playerDrive : aiDrive(race, car);
    stepCar(race, car, drive, dt);
  }
  resolveCollisions(race.racers);
  rankRacers(race);

  // Dust ages out.
  for (let i = race.dustParticles.length - 1; i >= 0; i--) {
    const p = race.dustParticles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) race.dustParticles.splice(i, 1);
  }

  if (!race.winner && race.racers.every((r) => r.finished)) {
    race.winner = rankRacers(race)[0];
  }
  return race;
}

export function playerAutopilot(race) {
  // The same brain as the AI, but driving the player's car: used by the
  // headless shot stager and by the attract-mode demo on the title screen.
  return aiDrive(race, race.player);
}
