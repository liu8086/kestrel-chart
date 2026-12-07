// The world: one state, one fixed step, and the score. The loop in main.js
// reads input, calls step, and the renderer paints the state. Nothing here
// touches the DOM, so the same step runs in a browser and in a screenshot rig.
import { MISSION, STEP } from './config.js';
import { createRandom } from './random.js';
import { buildSystem, driftSystem } from './system.js';
import { createShip, stepShip } from './ship.js';
import { logLine, stepMission } from './survey.js';

export const EVENT_SURVEY = 1;
export const EVENT_ANOMALY = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_DOCK = 16;
export const EVENT_LOWFUEL = 32;

/** A fresh mission. `seed` fixes the map; the ship starts beside the depot. */
export function createWorld(seed) {
  const rng = createRandom(seed);
  const system = buildSystem(rng);
  const world = {
    seed,
    system,
    ship: createShip(system.station.x + 150, system.station.y - 60),
    elapsed: 0,
    timeLeft: MISSION.timeLimit,
    credits: 60,
    data: 0,
    surveyed: 0,
    log: [],
    scanTarget: null,
    anomalyTarget: null,
    over: false,
    won: false,
    cause: null,
    wasDocked: false,
    lowFuelWarned: false,
    /** Exhaust particles the renderer draws: {x, y, vx, vy, life}. */
    exhaust: [],
  };
  logLine(world, 'Kestrel away from Halcyon Depot. Six worlds to chart, one tank of fuel.');
  logLine(world, 'Hold E near a world to survey it. Dock at the depot to refuel.');
  return world;
}

/** Back to a fresh mission on the same map. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

/** The mission score: data and credits, plus time left when the chart is complete. */
export function scoreOf(world) {
  let score = world.data * MISSION.dataScore + world.credits * MISSION.creditScore;
  if (world.won) score += Math.round(world.timeLeft) * MISSION.timeScore;
  return score;
}

/**
 * Advance the world one fixed step. `input` is {x, y} — a unit thrust vector —
 * plus `scan`, true while the scan is held. Returns an event bitmask.
 */
export function stepWorld(world, input, dt = STEP) {
  if (world.over) return 0;
  world.elapsed += dt;
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.over = true;
    world.cause = 'time';
    logLine(world, 'Mission window closed. The chart stands as surveyed.', false);
    return EVENT_OVER;
  }

  driftSystem(world.system, dt);
  stepShip(world.ship, { x: input.x, y: input.y }, dt, world.system.star);

  // Exhaust: a short trail behind the engines while thrusting. The jitter is
  // derived from the clock, never Math.random, so a seeded run stays exact.
  const ship = world.ship;
  if (ship.thrusting) {
    for (let i = 0; i < 2; i += 1) {
      const jitter = ((world.elapsed * 997 + i * 137) % 1 - 0.5) * 30;
      world.exhaust.push({
        x: ship.x - Math.cos(ship.heading) * 18,
        y: ship.y - Math.sin(ship.heading) * 18,
        vx: -Math.cos(ship.heading) * 60 + jitter,
        vy: -Math.sin(ship.heading) * 60 - jitter,
        life: 0.5,
      });
    }
  }
  for (let i = world.exhaust.length - 1; i >= 0; i -= 1) {
    const p = world.exhaust[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.exhaust.splice(i, 1);
  }

  const events = stepMission(world, input.scan, dt);
  let mask = 0;
  if (events.includes('survey')) mask |= EVENT_SURVEY;
  if (events.includes('anomaly')) mask |= EVENT_ANOMALY;
  if (events.includes('hit')) mask |= EVENT_HIT;
  if (events.includes('dock')) mask |= EVENT_DOCK;
  if (events.includes('lowfuel')) mask |= EVENT_LOWFUEL;
  if (world.over) mask |= EVENT_OVER;
  return mask;
}

/**
 * A steering helper for the screenshot autopilot: the thrust vector that flies
 * the ship toward `target` and brakes as it arrives. Returns {x, y, scan}.
 * Small corrections are no thrust at all: normalizing a tiny vector would
 * fire the engines at full power for nothing. Rocks within 140 px push the
 * ship aside, so the autopilot threads the belt instead of ramming it.
 */
export function steerToward(world, target, scanWhenClose, scanRange) {
  const ship = world.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const arrive = Math.min(1, dist / 260);
  const wantVx = (dx / dist) * 380 * arrive;
  const wantVy = (dy / dist) * 380 * arrive;
  let ax = wantVx - ship.vx;
  let ay = wantVy - ship.vy;
  for (const rock of world.system.belt) {
    const rx = ship.x - rock.x;
    const ry = ship.y - rock.y;
    const rdist = Math.hypot(rx, ry);
    if (rdist < 140 && rdist > 1) {
      const push = (140 - rdist) * 6;
      ax += (rx / rdist) * push;
      ay += (ry / rdist) * push;
    }
  }
  const scan = scanWhenClose && dist < scanRange;
  if (scan) {
    // Hold position for the survey: kill velocity, don't chase.
    ax = -ship.vx;
    ay = -ship.vy;
  }
  const mag = Math.hypot(ax, ay);
  if (mag < 12) return { x: 0, y: 0, scan };
  return { x: ax / mag, y: ay / mag, scan };
}
