// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the map. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP, WORLD } from './config.js';
import { createWorld, EVENT_ANOMALY, EVENT_DOCK, EVENT_HIT, EVENT_LOWFUEL, EVENT_OVER, EVENT_SURVEY, resetWorld, scoreOf, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas, seed);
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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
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

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart all six worlds before the window closes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = scoreOf(world);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(`Mission over. Score ${score}. Best ${best}.`);
  }

  function playEvents(mask) {
    if (mask & EVENT_SURVEY) audio.survey();
    if (mask & EVENT_ANOMALY) audio.anomaly();
    if (mask & EVENT_HIT) audio.hit();
    if (mask & EVENT_DOCK) audio.dock();
    if (mask & EVENT_LOWFUEL) audio.alarm();
  }

  /** Turn a screen click into a waypoint in world coordinates. */
  function clickToWaypoint(click) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const sx = click.x * scaleX;
    const sy = click.y * scaleY;
    // Camera: the view follows the ship, clamped to the map.
    const camX = Math.max(640, Math.min(WORLD.width - 640, world.ship.x)) - 640;
    const camY = Math.max(360, Math.min(WORLD.height - 360, world.ship.y)) - 360;
    world.waypoint = { x: camX + sx, y: camY + sy };
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    for (const action of input.actions.splice(0)) {
      audio.unlock();
      if (action === ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
      else if (action === ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
        screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
        announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
      } else if (action === ACTION_RESTART && screen === SCREEN_OVER) startGame();
      else if (action && action.type === 'click') {
        audio.unlock();
        if (screen === SCREEN_TITLE) startGame();
        else if (screen === SCREEN_PLAY) clickToWaypoint(action);
      }
    }

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        // Keyboard thrust wins; otherwise the waypoint autopilot flies.
        let thrust = input.thrustVector();
        if (thrust.x === 0 && thrust.y === 0 && world.waypoint) {
          const dx = world.waypoint.x - world.ship.x;
          const dy = world.waypoint.y - world.ship.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 30) {
            world.waypoint = null;
          } else {
            const arrive = Math.min(1, dist / 260);
            const wantVx = (dx / dist) * 380 * arrive;
            const wantVy = (dy / dist) * 380 * arrive;
            const ax = wantVx - world.ship.vx;
            const ay = wantVy - world.ship.vy;
            const len = Math.hypot(ax, ay);
            // A tiny correction is no thrust: normalizing it would fire the
            // engines at full power for nothing.
            thrust = len < 12 ? { x: 0, y: 0 } : { x: ax / len, y: ay / len };
          }
        }
        const mask = stepWorld(world, { x: thrust.x, y: thrust.y, scan: input.keys.has('scan') });
        playEvents(mask);
        audio.setThrust(world.ship.thrusting);
        if (world.over) {
          endGame();
          break;
        }
      }
    } else {
      audio.setThrust(false);
    }

    renderer.draw(world, screen, best);
    requestAnimationFrame(frame);
  }

  announce('The Kestrel Chart. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
