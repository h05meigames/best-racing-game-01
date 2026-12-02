// DUSTLINE RUSH — deterministic shot staging for screenshots and the
// hand-in program. No DOM here: main.js renders whatever stageShot returns,
// and main.ts runs the same stages in Node to prove the game actually plays.

import { buildTrack } from './track.js';
import { createRace, stepRace, playerAutopilot } from './physics.js';
import { PLAYER_CARS } from './config.js';

const SHOT_SEED = 20261203;

function runUntil(race, stop, maxSeconds) {
  const maxSteps = Math.floor(maxSeconds * 60);
  for (let step = 0; step < maxSteps; step++) {
    stepRace(race, playerAutopilot(race));
    if (stop(race)) break;
  }
  return race;
}

function playSnapshot(race) {
  const p = race.player;
  return {
    race,
    state: race.state,
    lap: p.lap,
    place: p.place,
    speed: Math.round(p.speed),
    offTrack: p.offTrack,
    time: race.time,
    finished: p.finished,
  };
}

// Stage one named shot. `name` is 'start' | 'play' | 'finish'.
// Returns the live race plus a small summary the caller can assert on.
export function stageShot(name, opts = {}) {
  const carId = opts.carId || PLAYER_CARS[0].id;
  const track = buildTrack(opts.seed || SHOT_SEED);
  const race = createRace(track, carId, opts.seed || SHOT_SEED);

  if (name === 'start') {
    // Title screen: cars sit on the grid, nothing has moved yet.
    race.state = 'title';
    return playSnapshot(race);
  }

  if (name === 'play') {
    race.state = 'racing';
    // Drive until the player is mid-pack quick, on the asphalt, in lap 2 —
    // the kind of frame that reads as a race in progress.
    runUntil(
      race,
      (r) => r.player.lap >= 2 && r.player.speed > 210 && !r.player.offTrack,
      60,
    );
    return playSnapshot(race);
  }

  if (name === 'finish') {
    race.state = 'racing';
    // Drive until the player crosses the line; rivals may still be out.
    runUntil(race, (r) => r.player.finished, 120);
    // Let the remaining rivals finish so the results table is complete.
    runUntil(race, (r) => r.racers.every((c) => c.finished), 60);
    race.state = 'results';
    return playSnapshot(race);
  }

  throw new Error(`stageShot: unknown shot name ${JSON.stringify(name)}`);
}

// Quick self-check used by main.ts: every stage must reach its target.
export function checkStages() {
  const play = stageShot('play');
  const finish = stageShot('finish');
  const start = stageShot('start');
  const problems = [];
  if (play.lap < 2) problems.push(`play shot stuck on lap ${play.lap}`);
  if (!finish.finished) problems.push('finish shot never finished');
  if (finish.time > 120) problems.push(`finish shot took ${finish.time.toFixed(1)}s`);
  if (start.state !== 'title') problems.push('start shot is not on the title screen');
  return { ok: problems.length === 0, problems, play, finish, start };
}
