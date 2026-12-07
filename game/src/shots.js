// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (fly to the nearest uncharted world, hold the scan, refuel
// at the depot when the tanks run low), so the frame is what a real game looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, resetWorld, scoreOf, stepWorld, steerToward } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 19.5;
const END_LIMIT_SECONDS = 600;

/**
 * Pick the next thing to fly to: the nearest uncharted world, or the depot
 * when the tanks are low.
 */
function nextTarget(world) {
  const ship = world.ship;
  if (ship.fuel < 32) return { x: world.system.station.x, y: world.system.station.y, depot: true };
  let best = null;
  let bestDist = Infinity;
  for (const planet of world.system.planets) {
    if (planet.surveyed) continue;
    const dist = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    if (dist < bestDist) {
      best = planet;
      bestDist = dist;
    }
  }
  if (best) return { ...best, depot: false };
  return { x: world.system.station.x, y: world.system.station.y, depot: true };
}

/** One autopilot step: steer, scan in range, dock to refuel. */
function autopilot(world) {
  const target = nextTarget(world);
  if (target.depot) return steerToward(world, target, false, 0);
  // Hold off the surface, not at the planet's centre: the scan reaches 230
  // from the surface, so a standoff of radius + 130 is inside it and safe.
  const dx = world.ship.x - target.x;
  const dy = world.ship.y - target.y;
  const dist = Math.hypot(dx, dy) || 1;
  const standoff = {
    x: target.x + (dx / dist) * (target.radius + 130),
    y: target.y + (dy / dist) * (target.radius + 130),
  };
  return steerToward(world, standoff, true, 60);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'play' && name !== 'end') {
    // Title over a scenic stretch of the map: park the ship where the star
    // and an inner world share the frame, then let the map drift.
    world.ship.x = world.system.star.x - 350;
    world.ship.y = world.system.star.y - 350;
    world.ship.vx = 0;
    world.ship.vy = 0;
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(world, { x: 0, y: 0, scan: false });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const mask = stepWorld(world, autopilot(world));
    if (mask & EVENT_OVER) break;
  }
  return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: scoreOf(world) };
}
