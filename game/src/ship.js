// The Kestrel herself: thrust, drift, gravity, fuel and hull. The ship never
// stops on her own — cut the engines and she keeps the velocity she has, which
// is the whole of flying her.
import { SHIP, STAR, WORLD } from './config.js';

/** A fresh ship, parked beside the depot with full tanks. */
export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    heading: -Math.PI / 2,
    thrusting: false,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    /** Seconds left of mercy after a hit. */
    mercy: 0,
    /** True while the scoop is drinking from the corona. */
    scooping: false,
    /** True while docked at the depot. */
    docked: false,
  };
}

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
}

/**
 * Advance the ship one step. `thrust` is a unit vector (or {x:0,y:0} for none)
 * and `dt` is seconds. Returns nothing; the ship is moved in place.
 */
export function stepShip(ship, thrust, dt, star) {
  ship.thrusting = (thrust.x !== 0 || thrust.y !== 0) && ship.fuel > 0;
  if (ship.thrusting) {
    ship.vx += thrust.x * SHIP.accel * dt;
    ship.vy += thrust.y * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.heading = Math.atan2(thrust.y, thrust.x);
  } else if (Math.hypot(ship.vx, ship.vy) > 1) {
    // No thrust: she keeps her heading, the direction she is actually moving.
    ship.heading = Math.atan2(ship.vy, ship.vx);
  }

  // The star pulls: weak out here, a real hand near the corona.
  const dx = star.x - ship.x;
  const dy = star.y - ship.y;
  const distSq = dx * dx + dy * dy;
  const dist = Math.sqrt(distSq) || 1;
  const pull = Math.min(STAR.gravity / distSq, 320);
  ship.vx += (dx / dist) * pull * dt;
  ship.vy += (dy / dist) * pull * dt;

  // Drag is light: space is nearly empty, but not quite.
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  clampSpeed(ship);

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The map has edges. Bounce off them, gently, and lose a little speed.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Corona: the scoop fills the tanks while the hull cooks.
  const toStar = Math.hypot(ship.x - star.x, ship.y - star.y);
  ship.scooping = toStar < STAR.corona && toStar > STAR.radius + 12;
  if (ship.scooping) {
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.scoopRate * dt);
    ship.hull = Math.max(0, ship.hull - SHIP.coronaBurn * dt);
  }
  // Touching the star itself is the end of the story.
  if (toStar <= STAR.radius + 6) ship.hull = 0;

  if (ship.mercy > 0) ship.mercy -= dt;
}
