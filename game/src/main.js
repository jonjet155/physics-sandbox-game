// Entry point: build the world and renderer, then either stage a deterministic
// screenshot scene (?shot=1..4) or run the normal fixed-step game loop.
import { BEST_KEY, MAX_FRAME, STEP } from './config.js';
import { GameWorld } from './world.js';
import { Renderer } from './render.js';
import { attachInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = Number.parseInt(params.get('shot') ?? '', 10);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = new GameWorld(seed);
const renderer = new Renderer(canvas);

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
    // Storage may be disabled; the best then lasts this visit.
  }
}

world.best = readBest();

if (Number.isInteger(shot) && shot >= 1 && shot <= 4) {
  stageShot(world, shot);
  let painted = 0;
  function paint() {
    renderer.draw(world);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  const audio = createAudio();
  world.audio = audio;
  attachInput(canvas, renderer, world);

  status.textContent =
    'Toppleworks. Drag from a bolt to build. Press 1 to 5 to pick a part, space to run, R to reset, C for the next yard.';

  let last = performance.now();
  let accumulator = 0;
  let wasWon = false;

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (world.screen === 'build' && world.state.running && !world.state.won) {
      accumulator += elapsed;
      let guard = 0;
      while (accumulator >= STEP && guard < 24) {
        world.step(STEP);
        accumulator -= STEP;
        guard += 1;
      }
    } else {
      accumulator = 0;
    }
    if (world.state.won && !wasWon) {
      wasWon = true;
      saveBest(world.best);
      status.textContent = `Cleared ${world.challenge.name}. Score ${world.state.score}, ${world.state.stars} stars.`;
    } else if (!world.state.won) {
      wasWon = false;
    }
    renderer.draw(world);
  }
  requestAnimationFrame(frame);
}
