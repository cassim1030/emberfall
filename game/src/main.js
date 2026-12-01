// EMBERFALL boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps, and the renderer paints what is there. Screens: title,
// play, paused, game over.
//
// ?seed=N fixes the world. ?shot=day|build|night|dawn (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, BUILD, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_HIT, EVENT_OVER } from './world.js';
import { ACTION_BUILD_MODE, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261201;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();
// Exposed for the screenshot / playtest driver, not part of the game.
window.__world = world;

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
    // Storage can be off: the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, scene.buildMode, scene.buildKind, scene.ghost);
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
  let buildMode = false;
  let buildKind = 'campfire';
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }
  function camera() {
    const p = world.state.player;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2)),
    };
  }
  function ghostAtMouse() {
    if (!buildMode) return null;
    const cam = camera();
    const gx = input.mouse.x + cam.x;
    const gy = input.mouse.y + cam.y;
    const def = BUILD[buildKind];
    const afford = Object.entries(def.cost).every(([k, v]) => world.state.inv[k] >= v);
    const clear = Math.hypot(gx - world.state.player.x, gy - world.state.player.y) > 56
      && gx > 50 && gx < WORLD.width - 50 && gy > 50 && gy < WORLD.height - 50;
    return { kind: buildKind, x: gx, y: gy, ok: afford && clear };
  }

  function startGame() {
    world.reset();
    buildMode = false;
    buildKind = 'campfire';
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, survive the night.');
  }
  function endGame() {
    screen = SCREEN_OVER;
    const survived = world.state.day - 1;
    if (survived > best) {
      best = survived;
      saveBest(best);
    }
    announce(`Game over. Survived ${survived} day${survived === 1 ? '' : 's'}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const clicked = input.takeClick();
    if (actions.has(ACTION_RESTART) && (screen === SCREEN_OVER || screen === SCREEN_PAUSED)) startGame();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      // Space is the axe in play, but on the title / game-over screens it is
      // also "start" — the title says so, so it must work.
      if (actions.has(ACTION_CONFIRM) || actions.has(2) || clicked) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions.has(ACTION_PAUSE) || actions.has(ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY
    if (actions.has(ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions.has(ACTION_BUILD_MODE)) {
      buildMode = !buildMode;
      announce(buildMode ? 'Build mode. 1 campfire, 2 wall, 3 spikes; click to place.' : 'Build mode off.');
    }
    if (actions.has(101)) buildKind = 'campfire';
    if (actions.has(102)) buildKind = 'wall';
    if (actions.has(103)) buildKind = 'spike';
    world.state.buildMode = buildMode;
    world.state.buildKind = buildKind;
    if (clicked && buildMode) {
      const cam = camera();
      const mouseWorld = { x: input.mouse.x + cam.x, y: input.mouse.y + cam.y, clicked: true };
      world.step(0, { x: 0, y: 0 }, new Set(), mouseWorld, sound);
    }
    return actions;
  }

  function step() {
    const actions = handleActions();
    if (screen === SCREEN_TITLE) {
      // The title shows a frozen morning clearing: stepping the world here
      // would drain hunger and run the day clock before the player starts.
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, input.direction(), actions ?? new Set(), null, sound);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(`A wolf bit you. ${Math.ceil(world.state.player.hp)} health left.`);
    else if (events & EVENT_DAY) announce(`Day ${world.state.day} began.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      // Paused / over: still paint, and let the paused screen's actions through.
      handleActions();
      accumulator = 0;
    }
    renderer.draw(world, screen, best, buildMode, buildKind, ghostAtMouse());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
