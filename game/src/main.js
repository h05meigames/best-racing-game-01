// DUSTLINE RUSH — boot, fixed-step loop, screens and shot mode.
// Browser entry point (game/index.html loads this as a module).

import { VIEW_W, VIEW_H, TOTAL_LAPS, FIXED_DT, PLAYER_CARS, clamp } from './config.js';
import { buildTrack } from './track.js';
import { createRace, stepRace, playerAutopilot } from './physics.js';
import {
  drawWorld, drawHUD, drawTitle, drawPause, drawResults, cameraFor,
} from './render.js';
import { createInput, attachInput, wasPressed, endFrame, driveFromKeys, inside } from './input.js';
import { unlock, setMuted, isMuted, updateEngine, countdownBeeps, fanfare, stopEngine } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1);

// Buttons live in screen space; the hit rects are shared with the renderer.
const BUTTONS = {
  start: { x: VIEW_W / 2 - 150, y: 452, w: 300, h: 64 },
  resume: { x: VIEW_W / 2 - 150, y: 330, w: 300, h: 64 },
  again: { x: VIEW_W / 2 - 150, y: 500, w: 300, h: 64 },
};

function cardRect(i) {
  return { x: VIEW_W / 2 - 480 + i * 330, y: 190, w: 300, h: 210 };
}

let track = buildTrack(20261203 + seed);
let race = createRace(track, PLAYER_CARS[0].id);
let selected = 0;
let input = createInput();
attachInput(input, canvas);
let accumulator = 0;
let lastTime = 0;
let demoTime = 0;

function newRace() {
  track = buildTrack(20261203 + seed);
  race = createRace(track, PLAYER_CARS[selected].id);
  race.state = 'title';
}

function beginCountdown() {
  unlock();
  // Fresh grid every start: the title demo race is mid-lap and must not
  // leak its positions into the real race.
  race = createRace(track, PLAYER_CARS[selected].id);
  race.state = 'countdown';
  race.countdown = 3.999;
  countdownBeeps();
}

function step(dt) {
  if (race.state === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.state = 'racing';
      race.time = 0;
      for (const c of race.racers) {
        c.lapStart = 0;
        c.lap = 1;
        c.gate = 0;
      }
    }
    return;
  }
  if (race.state !== 'racing') return;
  stepRace(race, driveFromKeys(input), dt);
  const p = race.player;
  updateEngine(p.speed, p.spec.topSpeed, p.drifting, p.offTrack);
  if (p.finished && race.state === 'racing' && race.racers.every((c) => c.finished)) {
    race.state = 'results';
    stopEngine();
    if (p.place === 1) fanfare();
  }
}

function handleKeys() {
  if (wasPressed(input, 'm')) setMuted(!isMuted());
  if (race.state === 'title') {
    if (wasPressed(input, '1')) selected = 0;
    if (wasPressed(input, '2')) selected = 1;
    if (wasPressed(input, '3')) selected = 2;
    if (wasPressed(input, 'enter') || wasPressed(input, ' ')) beginCountdown();
  } else if (race.state === 'racing') {
    if (wasPressed(input, 'p') || wasPressed(input, 'escape')) {
      race.state = 'paused';
      stopEngine();
    }
  } else if (race.state === 'paused') {
    if (wasPressed(input, 'p') || wasPressed(input, 'escape')) race.state = 'racing';
  }
  if (wasPressed(input, 'r') && race.state !== 'title') {
    newRace();
    beginCountdown();
  }
  // Mouse: car cards, START, resume, race again.
  if (input.mouse.clicked) {
    const m = { x: input.mouse.clickX, y: input.mouse.clickY };
    if (race.state === 'title') {
      for (let i = 0; i < 3; i++) {
        if (inside(m, cardRect(i))) {
          selected = i;
          unlock();
        }
      }
      if (inside(m, BUTTONS.start)) beginCountdown();
    } else if (race.state === 'paused' && inside(m, BUTTONS.resume)) {
      race.state = 'racing';
    } else if (race.state === 'results' && inside(m, BUTTONS.again)) {
      newRace();
      beginCountdown();
    }
  }
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (race.state === 'title') {
    // Attract mode: the demo race cruises behind the title cards.
    const cam = cameraFor(race.player);
    drawWorld(ctx, race, cam);
    drawTitle(ctx, race, selected, BUTTONS);
    return;
  }
  const cam = cameraFor(race.player);
  drawWorld(ctx, race, cam);
  // The results screen carries its own summary; the live HUD underneath
  // would only show a parked car reading 0 km/h OFF TRACK.
  if (race.state !== 'results') drawHUD(ctx, race);
  if (race.state === 'paused') drawPause(ctx, BUTTONS);
  if (race.state === 'results') drawResults(ctx, race, BUTTONS);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastTime) / 1000 || 0);
  lastTime = now;
  handleKeys();
  if (race.state === 'title') {
    // The title demo drives itself so the track is alive behind the menu.
    demoTime += dt;
    if (demoTime > 0.05) {
      stepRace(race, playerAutopilot(race), FIXED_DT);
      if (race.player.lap > TOTAL_LAPS || race.time > 90) {
        const keep = race.player.spec.id;
        race = createRace(track, keep);
        race.state = 'title';
      }
      demoTime = 0;
    }
  } else {
    accumulator += dt;
    while (accumulator >= FIXED_DT) {
      step(FIXED_DT);
      accumulator -= FIXED_DT;
    }
  }
  render();
  endFrame(input);
}

// Screenshot mode (?shot=start|play|finish): stage once, draw one frame,
// then stop — headless Chrome captures the finished canvas.
if (shotName) {
  const staged = stageShot(shotName, { seed: 20261203 + seed });
  race = staged.race;
  if (shotName === 'start') {
    race.state = 'title';
    render();
  } else if (shotName === 'play') {
    race.state = 'racing';
    render();
  } else if (shotName === 'finish') {
    race.state = 'results';
    render();
  }
  document.title = `DUSTLINE RUSH — shot ${shotName}`;
} else {
  newRace();
  requestAnimationFrame((t) => {
    lastTime = t;
    requestAnimationFrame(frame);
  });
}

// Keep the tab honest about the race state for the harness.
window.__dustline = {
  get state() {
    return race.state;
  },
  get race() {
    return race;
  },
};
