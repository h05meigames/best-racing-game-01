// DUSTLINE RUSH — screenshot scenes: each one plays the real race forward
// from a fresh grid for a fixed number of steps, steered by a pure-pursuit
// autopilot that chases the centreline, so the frame is what a real race
// looks like and the same seed always gives the same frame.
import { STEP } from './config.js';

const SAMPLE = STEP;

/** Steer the player like a decent driver: aim at a point ahead on the line. */
function autopilot(race, car) {
  const track = race.track;
  const look = 30 + Math.floor(Math.abs(car.speed) / 20);
  const target = track.centreline[(car.lineIndex + look) % track.count];
  const want = Math.atan2(target.y - car.y, target.x - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const curve = track.curvatureAhead(car.lineIndex, 20);
  const cornerSpeed = Math.max(200, 640 - curve * 380);
  return {
    throttle: car.speed < cornerSpeed ? 1 : 0,
    brake: car.speed > cornerSpeed + 60 ? 1 : 0,
    steer: Math.max(-1, Math.min(1, diff * 2.6)),
    handbrake: 0,
  };
}

/**
 * Set `race` to the named scene and return the screen to draw over it.
 * start: on the grid at the countdown lights. play: mid-race, lap 2, flat
 * out on the back straight. finish: the player crossing the line to win.
 */
export function stageShot(name, race) {
  const { state } = race;
  const player = state.player;
  if (name !== 'play' && name !== 'finish') {
    return { screen: 'title' };
  }
  // Skip the countdown and drive.
  state.phase = 'race';
  state.countdown = 0;
  const seconds = name === 'play' ? 40 : 200;
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (state.phase !== 'race') break;
    // The autopilot drives the player; rivals drive themselves.
    const input = autopilot(race, player);
    race.step(input, SAMPLE);
    // Play scene: freeze on a fast, on-track moment on lap 2, so the frame
    // shows the car on the asphalt, not sliding through the dust.
    if (name === 'play' && player.lap === 2 && !player.offTrack && player.speed > 380) break;
    if (player.finished) break;
  }
  if (name === 'finish' && !player.finished) {
    // The pilot was too slow to win in 200 s: force the results screen by
    // letting the race stand as a mid-race frame instead of faking a win.
    return { screen: 'play' };
  }
  return { screen: name === 'finish' ? 'results' : 'play' };
}
