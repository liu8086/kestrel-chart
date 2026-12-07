// Everything the eye sees: the starfield and the system, the Kestrel, and the
// instruments — fuel, hull, credits, data, the clock and the captain's log.
// The camera follows the ship; the HUD is drawn in screen space on top.
import { FIELD, FONT, PALETTE, SCAN, STAR, WORLD } from './config.js';
import { createRandom } from './random.js';
import { scoreOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Deterministic hash: a stable float in [0, 1) for (seed, index). */
function hash01(seed, index) {
  let h = (seed ^ Math.imul(index + 1, 2654435761)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** A bar with a label: `frac` 0..1, `label` above it, `color` for the fill. */
function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 9);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w, y - 9);
}

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const rng = createRandom(seed ^ 0x9e3779b9);
  const stars = [];
  for (let i = 0; i < 260; i += 1) {
    stars.push({
      x: rng.range(0, WORLD.width), y: rng.range(0, WORLD.height),
      r: rng.range(0.6, 2.1), depth: rng.pick([0.25, 0.5, 1]),
      tw: rng.range(0, Math.PI * 2),
    });
  }
  const nebulae = [];
  for (let i = 0; i < 6; i += 1) {
    nebulae.push({
      x: rng.range(300, WORLD.width - 300), y: rng.range(300, WORLD.height - 300),
      r: rng.range(320, 620), color: rng.pick([PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC]),
    });
  }

  function cameraFor(world) {
    const x = Math.max(FIELD.width / 2, Math.min(WORLD.width - FIELD.width / 2, world.ship.x));
    const y = Math.max(FIELD.height / 2, Math.min(WORLD.height - FIELD.height / 2, world.ship.y));
    return { x: x - FIELD.width / 2, y: y - FIELD.height / 2 };
  }

  function drawPlanet(ctx, planet) {
    const { x, y, radius: r } = planet;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, planet.light);
    g.addColorStop(0.55, planet.base);
    g.addColorStop(1, planet.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks: craters, or bands on a gas giant, all placed by hash.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    if (planet.kind === 'gas giant') {
      for (let i = 0; i < 7; i += 1) {
        const yy = y - r + ((i + 0.5) / 7) * 2 * r;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(60,30,10,0.20)';
        ctx.fillRect(x - r, yy - r * 0.09, r * 2, r * 0.18);
      }
      ctx.fillStyle = 'rgba(255,245,220,0.5)';
      ctx.beginPath();
      ctx.ellipse(x + r * 0.2, y + r * 0.25, r * 0.34, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (let i = 0; i < 9; i += 1) {
        const a = hash01(planet.id * 31 + 7, i) * Math.PI * 2;
        const d = hash01(planet.id * 31 + 13, i) * r * 0.7;
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.08 + hash01(i, planet.id) * 0.1), 0, Math.PI * 2);
        ctx.fill();
      }
      if (planet.kind === 'lava world') {
        ctx.strokeStyle = 'rgba(255,180,60,0.75)';
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 4; i += 1) {
          ctx.beginPath();
          const a0 = hash01(planet.id, i * 3) * Math.PI * 2;
          ctx.moveTo(x + Math.cos(a0) * r * 0.2, y + Math.sin(a0) * r * 0.2);
          ctx.lineTo(x + Math.cos(a0 + 1.2) * r * 0.85, y + Math.sin(a0 + 1.2) * r * 0.85);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    if (planet.ring) {
      ctx.strokeStyle = 'rgba(220,235,255,0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.9, r * 0.45, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220,235,255,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 2.2, r * 0.55, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Name, and a charted tick.
    ctx.fillStyle = planet.surveyed ? PALETTE.gold : PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${planet.surveyed ? '✓ ' : ''}${planet.name}`, x, y + r + 6);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(planet.kind, x, y + r + 22);
  }

  function drawShip(ctx, ship, time) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.heading);
    if (ship.thrusting) {
      const flick = 14 + Math.sin(time * 40) * 5;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.moveTo(-12, -3);
      ctx.lineTo(-12 - flick * 0.55, 0);
      ctx.lineTo(-12, 3);
      ctx.closePath();
      ctx.fill();
    }
    // The Kestrel: a dart with twin tail fins, nose to the heading.
    ctx.fillStyle = PALETTE.ship;
    ctx.strokeStyle = PALETTE.shipTrim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-13, -3);
    ctx.lineTo(-13, 3);
    ctx.lineTo(-5, 4);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.beginPath();
    ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Mercy blink: a soft ring while the hull is recovering from a hit.
    if (ship.mercy > 0 && Math.floor(time * 6) % 2 === 0) {
      ctx.strokeStyle = 'rgba(255,94,58,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawHud(ctx, world, screen, best) {
    const ship = world.ship;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 56);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(0, 56.5);
    ctx.lineTo(FIELD.width, 56.5);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('KESTREL // HALCYON SURVEY', 16, 20);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(`CHARTED ${world.surveyed} / ${world.system.planets.length}`, 16, 40);

    bar(ctx, 330, 34, 150, 10, ship.fuel / 100, ship.fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel, 'FUEL', `${Math.round(ship.fuel)}%`);
    bar(ctx, 510, 34, 150, 10, ship.hull / 100, PALETTE.hull, 'HULL', `${Math.round(ship.hull)}%`);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`◈ ${world.credits} cr`, 690, 30);
    ctx.fillText(`✦ ${world.data} data`, 800, 30);
    ctx.fillStyle = world.timeLeft < 60 ? PALETTE.danger : PALETTE.text;
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`◷ ${fmtTime(world.timeLeft)}`, FIELD.width - 16, 30);
    ctx.textAlign = 'left';
    void screen;
    void best;
  }

  function drawLog(ctx, world) {
    const x = FIELD.width - 288;
    const y = 68;
    const w = 272;
    const h = 196;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText("CAPTAIN'S LOG", x + 12, y + 10);
    ctx.font = `12px ${FONT}`;
    let ly = y + 32;
    for (const entry of world.log) {
      const words = `T+${fmtTime(entry.sol)}  ${entry.text}`.split(' ');
      // Greedy word wrap, so a line never breaks in the middle of a word.
      const lines = [''];
      for (const word of words) {
        const line = lines[lines.length - 1];
        if (line.length + word.length + 1 > 42 && line.length > 0) lines.push(word);
        else lines[lines.length - 1] = line ? `${line} ${word}` : word;
      }
      ctx.fillStyle = entry.good ? PALETTE.text : PALETTE.danger;
      for (const line of lines.slice(0, 2)) {
        ctx.fillText(line, x + 12, ly);
        ly += 16;
        if (ly > y + h - 18) break;
      }
      ly += 4;
      if (ly > y + h - 18) break;
    }
  }

  function drawMinimap(ctx, world) {
    const x = 16;
    const y = FIELD.height - 156;
    const w = 230;
    const h = 140;
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = PALETTE.starMid;
    ctx.beginPath();
    ctx.arc(x + world.system.star.x * sx, y + world.system.star.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const planet of world.system.planets) {
      ctx.fillStyle = planet.surveyed ? PALETTE.gold : planet.base;
      ctx.beginPath();
      ctx.arc(x + planet.x * sx, y + planet.y * sy, planet.surveyed ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#9db8d6';
    ctx.fillRect(x + world.system.station.x * sx - 2, y + world.system.station.y * sy - 2, 4, 4);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x + world.ship.x * sx, y + world.ship.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(x + world.ship.x * sx, y + world.ship.y * sy, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('HALCYON SYSTEM', x + 6, y + 6);
  }

  function drawOverlay(ctx, world, screen, best) {
    if (screen === SCREEN_PLAY) return;
    ctx.fillStyle = 'rgba(4, 7, 15, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 54px ${FONT}`;
      ctx.fillText('THE KESTREL CHART', FIELD.width / 2, 190);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `20px ${FONT}`;
      ctx.fillText('Chart all six worlds of the Halcyon system before the window closes.', FIELD.width / 2, 248);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `16px ${FONT}`;
      ctx.fillText('WASD / arrows — thrust    E — hold to survey    Click — set a waypoint', FIELD.width / 2, 300);
      ctx.fillText('Dock at Halcyon Depot to refuel — or scoop the star’s corona, if you dare.', FIELD.width / 2, 328);
      ctx.fillText('Asteroids hurt. The clock does not wait. Errant, far out, is worth the burn.', FIELD.width / 2, 356);
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `700 22px ${FONT}`;
      ctx.fillText('Press Enter or click to launch', FIELD.width / 2, 430);
      if (best > 0) {
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `15px ${FONT}`;
        ctx.fillText(`Best chart: ${best} points`, FIELD.width / 2, 468);
      }
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 44px ${FONT}`;
      ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 20);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `16px ${FONT}`;
      ctx.fillText('P or Esc to resume', FIELD.width / 2, FIELD.height / 2 + 30);
    } else if (screen === SCREEN_OVER) {
      const won = world.won;
      ctx.fillStyle = won ? PALETTE.gold : PALETTE.danger;
      ctx.font = `700 46px ${FONT}`;
      ctx.fillText(
        world.cause === 'complete' ? 'CHART COMPLETE' :
        world.cause === 'hull' ? 'HULL FAILURE' : 'WINDOW CLOSED',
        FIELD.width / 2, 210,
      );
      ctx.fillStyle = PALETTE.text;
      ctx.font = `19px ${FONT}`;
      const lines = [
        `Worlds charted: ${world.surveyed} / ${world.system.planets.length}`,
        `Survey data: ${world.data}    Credits: ${world.credits}`,
        `Score: ${scoreOf(world)}    Best: ${Math.max(best, scoreOf(world))}`,
      ];
      lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 280 + i * 34));
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText('Press R to fly again', FIELD.width / 2, 420);
    }
  }

  return {
    /** Paint the world for `screen`, with the run's best score. */
    draw(world, screen, best) {
      const time = world.elapsed;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      const cam = cameraFor(world);
      // Nebulae, far behind everything, barely moving with the camera.
      for (const neb of nebulae) {
        const nx = neb.x - cam.x * 0.15;
        const ny = neb.y - cam.y * 0.15;
        const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, neb.r);
        g.addColorStop(0, neb.color);
        g.addColorStop(1, 'rgba(5,7,15,0)');
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.5;
        ctx.fillRect(nx - neb.r, ny - neb.r, neb.r * 2, neb.r * 2);
      }
      ctx.globalAlpha = 1;
      // Starfield: three depths, the far stars barely moving with the camera.
      for (const star of stars) {
        const sx = star.x - cam.x * star.depth;
        const sy = star.y - cam.y * star.depth;
        if (sx < -4 || sx > FIELD.width + 4 || sy < -4 || sy > FIELD.height + 4) continue;
        const twinkle = 0.65 + 0.35 * Math.sin(time * 2 + star.tw);
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = '#dfe9ff';
        ctx.beginPath();
        ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(-cam.x, -cam.y);
      // The star: layered glow, hot core, corona ring.
      const star = world.system.star;
      const glow = ctx.createRadialGradient(star.x, star.y, star.radius * 0.4, star.x, star.y, STAR.corona + 90);
      glow.addColorStop(0, 'rgba(255,179,71,0.5)');
      glow.addColorStop(0.5, 'rgba(255,94,58,0.18)');
      glow.addColorStop(1, 'rgba(255,94,58,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(star.x - STAR.corona - 90, star.y - STAR.corona - 90, (STAR.corona + 90) * 2, (STAR.corona + 90) * 2);
      const core = ctx.createRadialGradient(star.x - 20, star.y - 24, 10, star.x, star.y, star.radius);
      core.addColorStop(0, PALETTE.starCore);
      core.addColorStop(0.55, PALETTE.starMid);
      core.addColorStop(1, PALETTE.starEdge);
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,94,58,0.5)';
      ctx.setLineDash([8, 10]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(star.x, star.y, STAR.corona, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbit guides.
      ctx.strokeStyle = 'rgba(140,170,220,0.10)';
      ctx.lineWidth = 1;
      for (const planet of world.system.planets) {
        ctx.beginPath();
        ctx.arc(star.x, star.y, planet.orbitRadius, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const planet of world.system.planets) drawPlanet(ctx, planet);
      // Belt rocks.
      for (const rock of world.system.belt) {
        ctx.save();
        ctx.translate(rock.x, rock.y);
        ctx.rotate(rock.spin);
        ctx.fillStyle = `rgba(160,160,175,${rock.shade})`;
        ctx.beginPath();
        ctx.moveTo(-rock.radius, -rock.radius * 0.6);
        ctx.lineTo(rock.radius * 0.7, -rock.radius);
        ctx.lineTo(rock.radius, rock.radius * 0.5);
        ctx.lineTo(-rock.radius * 0.5, rock.radius);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Depot station: a ring with docking arms.
      const depot = world.system.station;
      ctx.strokeStyle = '#9db8d6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(depot.x, depot.y, depot.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#2b3d5c';
      ctx.beginPath();
      ctx.arc(depot.x, depot.y, depot.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6fd3ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(depot.x, depot.y, depot.radius * 0.8, depot.angle, depot.angle + Math.PI * 1.4);
      ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('HALCYON DEPOT', depot.x, depot.y + depot.radius + 6);
      // Anomalies: pulsing markers, found ones dimmed.
      for (const anomaly of world.system.anomalies) {
        if (anomaly.found) continue;
        const pulse = 10 + Math.sin(time * 3 + anomaly.id) * 3;
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(anomaly.x, anomaly.y, pulse + 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(anomaly.x, anomaly.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `11px ${FONT}`;
        ctx.fillText('?', anomaly.x, anomaly.y - 26);
      }
      // Waypoint marker.
      if (world.waypoint) {
        const pulse = 6 + Math.sin(time * 4) * 2;
        ctx.strokeStyle = PALETTE.waypoint;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(world.waypoint.x, world.waypoint.y, pulse + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(world.waypoint.x, world.waypoint.y - pulse - 12);
        ctx.lineTo(world.waypoint.x, world.waypoint.y - pulse - 4);
        ctx.moveTo(world.waypoint.x, world.waypoint.y + pulse + 4);
        ctx.lineTo(world.waypoint.x, world.waypoint.y + pulse + 12);
        ctx.moveTo(world.waypoint.x - pulse - 12, world.waypoint.y);
        ctx.lineTo(world.waypoint.x - pulse - 4, world.waypoint.y);
        ctx.moveTo(world.waypoint.x + pulse + 4, world.waypoint.y);
        ctx.lineTo(world.waypoint.x + pulse + 12, world.waypoint.y);
        ctx.stroke();
      }
      // Survey: the range ring and the filling arc.
      const target = world.scanTarget;
      if (target && screen === SCREEN_PLAY) {
        ctx.strokeStyle = 'rgba(111,211,255,0.55)';
        ctx.setLineDash([6, 8]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.radius + SCAN.planetRange, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (target.surveyProgress > 0) {
          ctx.strokeStyle = PALETTE.accent;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(target.x, target.y, target.radius + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * target.surveyProgress);
          ctx.stroke();
          ctx.fillStyle = PALETTE.text;
          ctx.font = `700 14px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.fillText(`SURVEYING ${Math.round(target.surveyProgress * 100)}%`, target.x, target.y - target.radius - 24);
        }
      }
      // Exhaust particles.
      for (const p of world.exhaust) {
        ctx.globalAlpha = Math.max(0, p.life * 1.6);
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawShip(ctx, world.ship, time);
      ctx.restore();

      drawHud(ctx, world, screen, best);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        drawLog(ctx, world);
        drawMinimap(ctx, world);
        // Bottom hint line.
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const hint = world.scanTarget
          ? `Hold E to survey ${world.scanTarget.name} — ${world.scanTarget.kind} (+${world.scanTarget.data} data)`
          : world.anomalyTarget
            ? `Hold E to read the anomaly: ${world.anomalyTarget.name}`
            : world.ship.docked
              ? 'Docked — tanks filling, credits ticking down'
              : world.ship.scooping
                ? 'Scooping the corona — fuel up, hull down. Get clear!'
                : 'WASD thrust · E survey · click to set a waypoint · P pause';
        ctx.fillText(hint, FIELD.width / 2, FIELD.height - 18);
      }
      drawOverlay(ctx, world, screen, best);
    },
  };
}
