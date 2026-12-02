// DUSTLINE RUSH — cars and the race: arcade physics (accelerate, brake,
// reverse, drift, off-track drag), three AI rivals that chase the racing
// line, lap and gate bookkeeping, boost pads and the dust they kick up.
import { CARS, COUNTDOWN_SECONDS, RIVAL_COLORS, RIVAL_NAMES, STEP, TOTAL_LAPS } from './config.js';

export const EVENT_FINISH = 1;
export const EVENT_LAP = 2;
export const EVENT_OFFTRACK = 4;

const CAR_LENGTH = 36;
const CAR_WIDTH = 20;
const REVERSE_TOP = 140;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function makeCar(spec, x, y, angle, isPlayer, name) {
  return {
    spec, name, isPlayer,
    x, y, angle,
    speed: 0,
    steer: 0,
    lap: 1,
    gate: 0,
    progress: 0,
    finished: false,
    finishTime: 0,
    bestLap: 0,
    lapStart: 0,
    offTrack: false,
    boost: 0,
    drift: 0,
    lineIndex: 0,
    slip: 0,
  };
}

export function createRace(track, carIndex) {
  const start = track.centreline[0];
  const cars = [];
  const playerSpec = CARS[carIndex % CARS.length];
  // Grid: player last, rivals ahead — the chase starts at once.
  const specs = [playerSpec];
  for (let i = 0; i < 3; i += 1) {
    const rivalSpec = { ...CARS[(carIndex + 1 + i) % CARS.length], color: RIVAL_COLORS[i] };
    specs.push(rivalSpec);
  }
  const laneOffsets = [-30, 28, -8, 0];
  for (let slot = 0; slot < 4; slot += 1) {
    const isPlayer = slot === 3;
    const idx = (track.count - 26 - slot * 16 + track.count) % track.count;
    const p = track.centreline[idx];
    const lat = (slot % 2 === 0 ? -26 : 26);
    const x = p.x + Math.cos(p.angle + Math.PI / 2) * lat;
    const y = p.y + Math.sin(p.angle + Math.PI / 2) * lat;
    const car = makeCar(specs[isPlayer ? 0 : slot + 1], x, y, p.angle, isPlayer, isPlayer ? 'You' : RIVAL_NAMES[slot]);
    car.lineIndex = idx;
    car.laneOffset = laneOffsets[slot];
    cars.push(car);
  }
  // Keep array order = grid order; player is cars[3].
  const player = cars[3];
  const state = {
    cars,
    player,
    time: 0,
    countdown: COUNTDOWN_SECONDS,
    phase: 'countdown',
    raceOver: false,
    results: [],
    particles: [],
    message: '',
    messageUntil: 0,
    events: 0,
  };

  function spawnDust(car, amount) {
    for (let i = 0; i < amount; i += 1) {
      state.particles.push({
        x: car.x - Math.cos(car.angle) * 16 + (Math.random() - 0.5) * 14,
        y: car.y - Math.sin(car.angle) * 16 + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        size: 5 + Math.random() * 9,
      });
    }
  }

  /** Drive one car one step. `drive` is {throttle, brake, steer, handbrake} in -1..1. */
  function driveCar(car, drive, dt) {
    const spec = car.spec;
    const onTrack = !car.offTrack;
    const grip = spec.grip * (onTrack ? 1 : 0.45);
    const top = spec.topSpeed * (onTrack ? 1 : 0.55) + (car.boost > 0 ? 170 : 0);
    if (drive.throttle > 0) car.speed += spec.accel * drive.throttle * dt * (car.speed < 0 ? 1.6 : 1);
    // Brake: scrubs forward speed to a stop, then reverses (S / Down from a
    // standstill backs the car out of a wall instead of leaving it stuck).
    if (drive.brake > 0) {
      if (car.speed > 0) car.speed = Math.max(0, car.speed - spec.brake * drive.brake * dt);
      else car.speed -= spec.accel * 0.55 * drive.brake * dt;
    }
    // Handbrake: strong drag that never reverses the car.
    if (drive.handbrake > 0) {
      car.speed -= car.speed * 2.2 * dt;
      if (Math.abs(car.speed) < 8) car.speed = 0;
      if (Math.abs(car.speed) > 120) car.drift = 1;
    }
    if (drive.throttle <= 0 && drive.brake <= 0) car.speed -= car.speed * 0.35 * dt;
    if (car.speed > top) car.speed -= (car.speed - top) * 2.2 * dt;
    if (car.speed < -REVERSE_TOP) car.speed = -REVERSE_TOP;
    if (Math.abs(car.speed) < 4 && drive.throttle <= 0 && drive.brake <= 0) car.speed = 0;

    const steerTarget = clamp(drive.steer, -1, 1);
    car.steer += (steerTarget - car.steer) * Math.min(1, dt * 9);
    const speedFactor = clamp(Math.abs(car.speed) / 220, 0, 1);
    const turnRate = car.steer * grip * speedFactor * (car.speed < 0 ? -1 : 1);
    car.angle += turnRate * dt;
    // Drift: hard steering at speed slides the nose sideways and kicks dust.
    car.drift = Math.abs(car.steer) > 0.75 && Math.abs(car.speed) > 300 ? 1 : Math.max(0, car.drift - dt * 3);
    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;
    if (car.boost > 0) car.boost -= dt;
    if (car.drift > 0.5 || car.offTrack) spawnDust(car, car.offTrack ? 2 : 1);
  }

  /** Rival steering: chase a point ahead on the centreline, brake for bends. */
  function aiDrive(car, dt) {
    const look = 26 + Math.floor(Math.abs(car.speed) / 22);
    const target = track.centreline[(car.lineIndex + look) % track.count];
    // Each rival holds its own line across the road so they do not stack.
    const lane = (car.laneOffset ?? 0);
    const tx = target.x + Math.cos(target.angle + Math.PI / 2) * lane;
    const ty = target.y + Math.sin(target.angle + Math.PI / 2) * lane;
    const want = Math.atan2(ty - car.y, tx - car.x);
    let diff = want - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const curve = track.curvatureAhead(car.lineIndex, 20);
    const cornerSpeed = Math.max(200, 640 - curve * 380);
    const throttle = car.speed < cornerSpeed ? 1 : 0;
    const brake = car.speed > cornerSpeed + 40 ? 1 : 0;
    return { throttle, brake, steer: clamp(diff * 2.4, -1, 1), handbrake: 0 };
  }

  function updateLap(car, dt) {
    const near = track.nearestIndex(car.x, car.y);
    const prev = car.lineIndex;
    car.lineIndex = near.index;
    car.offTrack = near.dist > track.width / 2 + 6;
    // Gates: the next gate index must be crossed in order.
    const nextGate = track.gates[car.gate % track.gates.length];
    const crossed = (prev < nextGate && near.index >= nextGate)
      || (prev > near.index && near.index < 60 && prev > track.count - 60 && nextGate < 60);
    if (crossed) car.gate += 1;
    // Lap: crossing the start line after every gate in order.
    const crossedStart = prev > track.count - 30 && near.index < 30;
    if (crossedStart && car.gate >= track.gates.length) {
      const lapTime = state.time - car.lapStart;
      if (car.lap > 0 && (car.bestLap === 0 || lapTime < car.bestLap)) car.bestLap = lapTime;
      car.lap += 1;
      car.lapStart = state.time;
      car.gate = 0;
      if (car.isPlayer) state.events |= EVENT_LAP;
      if (car.lap > TOTAL_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = state.time;
        state.results.push(car);
        if (car.isPlayer) {
          state.events |= EVENT_FINISH;
          state.phase = 'results';
          state.raceOver = true;
        }
      }
    }
    car.progress = (Math.min(car.lap, TOTAL_LAPS + 1) - 1) * track.count
      + (car.finished ? track.count : near.index);
  }

  function checkBoost(car) {
    for (const pad of track.boostPads) {
      const dx = car.x - pad.x;
      const dy = car.y - pad.y;
      if (dx * dx + dy * dy < 46 * 46 && car.boost <= 0) {
        car.boost = 1.1;
        if (car.isPlayer) {
          state.message = 'BOOST!';
          state.messageUntil = state.time + 0.9;
        }
      }
    }
  }

  /** Car-to-car shove so rivals cannot drive through each other. */
  function collide() {
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = 34;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          const avg = (a.speed + b.speed) / 2;
          a.speed = avg; b.speed = avg;
        }
      }
    }
  }

  function positionOf(car) {
    let pos = 1;
    for (const other of cars) if (other !== car && other.progress > car.progress) pos += 1;
    return pos;
  }

  return {
    state,
    track,
    /** Advance the race one fixed step. `input` is the player's drive state. */
    step(input, dt = STEP) {
      state.events = 0;
      if (state.phase === 'countdown') {
        state.countdown -= dt;
        if (state.countdown <= 0) {
          state.phase = 'race';
          for (const car of cars) car.lapStart = 0;
          state.time = 0;
        }
        return state.events;
      }
      if (state.phase !== 'race') return state.events;
      state.time += dt;
      for (const car of cars) {
        if (car.finished) continue;
        if (car.isPlayer) driveCar(car, input, dt);
        else driveCar(car, aiDrive(car, dt), dt);
        updateLap(car, dt);
        checkBoost(car);
      }
      collide();
      for (const p of state.particles) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      state.particles = state.particles.filter((p) => p.life > 0);
      if (state.results.length === cars.length) state.phase = 'results';
      return state.events;
    },
    positionOf,
    reset(newCarIndex) {
      return createRace(track, newCarIndex ?? 0);
    },
  };
}

export { CAR_LENGTH, CAR_WIDTH, REVERSE_TOP };
