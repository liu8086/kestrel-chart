// Surveying, docking and discoveries: the rules that turn flying into a mission.
// A scan is held, not pressed — the ship must stay in range while the survey
// runs — so every charted world is a small commitment of fuel and time.
import { MISSION, SCAN, SHIP, STATION } from './config.js';

/** A log line: sol time, text, and whether it is good news. */
export function logLine(state, text, good = true) {
  state.log.unshift({ sol: state.elapsed, text, good });
  if (state.log.length > 7) state.log.length = 7;
}

/** The nearest planet inside survey range, or null. */
export function nearestPlanet(state) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.system.planets) {
    if (planet.surveyed) continue;
    const dist = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) - planet.radius;
    if (dist < SCAN.planetRange && dist < bestDist) {
      best = planet;
      bestDist = dist;
    }
  }
  return best;
}

/** The nearest unfound anomaly inside reading range, or null. */
export function nearestAnomaly(state) {
  for (const anomaly of state.system.anomalies) {
    if (anomaly.found) continue;
    const dist = Math.hypot(anomaly.x - state.ship.x, anomaly.y - state.ship.y);
    if (dist < SCAN.anomalyRange) return anomaly;
  }
  return null;
}

/**
 * Run one step of the mission rules. `scanHeld` is true while the player holds
 * the scan. Returns event names for sound and flash: 'survey', 'anomaly',
 * 'dock', 'hit', 'lowfuel'.
 */
export function stepMission(state, scanHeld, dt) {
  const events = [];
  const ship = state.ship;

  // Docking: slow and close to the depot, and the tanks fill for credits.
  const depot = state.system.station;
  const depotDist = Math.hypot(depot.x - ship.x, depot.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  ship.docked = depotDist < STATION.dockRange && speed < 60 && ship.fuel < SHIP.fuelMax;
  if (ship.docked) {
    const want = Math.min(STATION.refuelRate * dt, SHIP.fuelMax - ship.fuel);
    const cost = want * STATION.pricePerFuel;
    if (state.credits >= cost) {
      ship.fuel += want;
      state.credits = Math.max(0, state.credits - cost);
      if (!state.wasDocked) events.push('dock');
    }
  }
  state.wasDocked = ship.docked;

  // Survey: hold the scan in range and the chart fills in.
  const planet = nearestPlanet(state);
  state.scanTarget = planet;
  if (planet && scanHeld && !ship.docked) {
    planet.surveyProgress += SCAN.rate * dt;
    if (planet.surveyProgress >= 1) {
      planet.surveyed = true;
      planet.surveyProgress = 1;
      state.data += planet.data;
      state.credits += planet.credits + MISSION.surveyPay;
      state.surveyed += 1;
      logLine(state, `Charted ${planet.name} — ${planet.kind}. +${planet.data} data, +${planet.credits + MISSION.surveyPay} cr.`);
      events.push('survey');
      if (state.surveyed >= state.system.planets.length) {
        state.won = true;
        state.over = true;
        state.cause = 'complete';
        logLine(state, 'All six worlds charted. The Halcyon map is complete.');
      }
    }
  } else if (planet) {
    // The scan cools when it is dropped: half the progress bleeds away.
    planet.surveyProgress = Math.max(0, planet.surveyProgress - 0.12 * dt);
  }

  // Anomalies answer at once: fly close, hold the scan, take the bonus.
  const anomaly = nearestAnomaly(state);
  state.anomalyTarget = anomaly;
  if (anomaly && scanHeld) {
    anomaly.found = true;
    state.data += anomaly.bonus;
    state.credits += anomaly.bonus * 2;
    logLine(state, `${anomaly.name}: ${anomaly.blurb} +${anomaly.bonus} data.`);
    events.push('anomaly');
  }

  // Asteroids: a hit costs hull and a little of the ship's nerve.
  if (ship.mercy <= 0) {
    for (const rock of state.system.belt) {
      const dist = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (dist < rock.radius + 12) {
        ship.hull = Math.max(0, ship.hull - SHIP.rockHit);
        ship.mercy = SHIP.hitCooldown;
        ship.vx *= -0.4;
        ship.vy *= -0.4;
        logLine(state, 'Hull strike — asteroid impact. Plating held.', false);
        events.push('hit');
        break;
      }
    }
  }

  // A hard landing on a planet is a crash, not a survey: only true contact at
  // speed counts, and the impact pushes the ship clear so one hit is one hit.
  if (ship.mercy <= 0) {
    for (const planet of state.system.planets) {
      const dx = ship.x - planet.x;
      const dy = ship.y - planet.y;
      const dist = Math.hypot(dx, dy);
      if (dist < planet.radius + 12 && speed > 220) {
        ship.hull = Math.max(0, ship.hull - SHIP.crashHit);
        ship.mercy = SHIP.hitCooldown;
        const nx = dx / (dist || 1);
        const ny = dy / (dist || 1);
        ship.x = planet.x + nx * (planet.radius + 18);
        ship.y = planet.y + ny * (planet.radius + 18);
        ship.vx = nx * 120;
        ship.vy = ny * 120;
        logLine(state, `Hard impact on ${planet.name}. Hull ${Math.round(ship.hull)}%.`, false);
        events.push('hit');
        break;
      }
    }
  }

  if (ship.fuel <= 0 && !state.lowFuelWarned) {
    state.lowFuelWarned = true;
    logLine(state, 'Tanks dry. Scoop the corona or call it in — drifting now.', false);
    events.push('lowfuel');
  }
  if (ship.fuel > 5) state.lowFuelWarned = false;

  if (ship.hull <= 0 && !state.over) {
    state.over = true;
    state.cause = 'hull';
    logLine(state, 'Hull failure. The Kestrel is coming home on a rescue tug.', false);
  }
  return events;
}
