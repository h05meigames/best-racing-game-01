// DUSTLINE RUSH — boot and the one loop: input is read every frame, the
// race advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title (pick a car), countdown, race, paused, results.
// ?seed=N fixes the race. ?shot=start|play|finish (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CARS, STEP } from './config.js';
import { createTrack } from './track.js';
import { createRace, EVENT_FINISH, EVENT_LAP } from './physics.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
// The seed steadies the scenery; the race itself is deterministic per seed.
void seed;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack();
let carIndex = 0;
let race = createRace(track, carIndex);
const renderer = createRenderer(canvas, track);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen, carIndex, readBest(), audio.isMuted());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let boxes = null;
  let lastCountdown = 4;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race = createRace(track, carIndex);
    accumulator = 0;
    lastCountdown = 4;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce(`Racing in the ${CARS[carIndex].name}. Three laps.`);
  }

  function toTitle() {
    race = createRace(track, carIndex);
    screen = SCREEN_TITLE;
    announce('Dustline Rush. Pick a car and press Enter to start.');
  }

  function handleClick(click) {
    if (!click) return;
    audio.unlock();
    if (screen === SCREEN_TITLE && boxes) {
      for (const box of boxes.boxes) {
        if (click.x >= box.x && click.x <= box.x + box.w && click.y >= box.y && click.y <= box.y + box.h) {
          carIndex = box.index;
          return;
        }
      }
      const b = boxes.startButton;
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) startRace();
    } else if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
    } else if (screen === SCREEN_RESULTS) {
      toTitle();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & 16) carIndex = 0;
    if (actions & 32) carIndex = 1;
    if (actions & 64) carIndex = 2;
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      if (screen === SCREEN_RESULTS) toTitle();
      else startRace();
    }
    if (screen === SCREEN_TITLE && actions & ACTION_CONFIRM) startRace();
    else if (screen === SCREEN_PLAY && actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED && (actions & (ACTION_PAUSE | ACTION_CONFIRM))) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    } else if (screen === SCREEN_RESULTS && actions & ACTION_CONFIRM) {
      toTitle();
    }
    handleClick(click);

    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const events = race.step(input.drive(), STEP);
        if (events & EVENT_LAP) {
          audio.lapBeep();
          announce(`Lap ${race.state.player.lap} of 3.`);
        }
        if (events & EVENT_FINISH) {
          audio.finishFanfare();
          screen = SCREEN_RESULTS;
          const total = race.state.player.finishTime * 1000;
          if (best === 0 || total < best) {
            best = total;
            saveBest(best);
          }
          announce(`Finished in position ${race.positionOf(race.state.player)}.`);
        }
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
      const cd = Math.ceil(race.state.countdown);
      if (race.state.phase === 'countdown' && cd !== lastCountdown && cd >= 1 && cd <= 3) {
        audio.countBeep(false);
        lastCountdown = cd;
      }
      if (race.state.phase === 'race' && lastCountdown !== 0) {
        audio.countBeep(true);
        lastCountdown = 0;
      }
      audio.update(race.state.player.speed, race.state.player.spec.topSpeed, race.state.player.drift > 0.5, true);
    } else {
      accumulator = 0;
      audio.update(0, 1, false, false);
    }
    boxes = renderer.draw(race, screen, carIndex, best, audio.isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Dustline Rush. Pick a car and press Enter to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
