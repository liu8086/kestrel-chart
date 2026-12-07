// The Halcyon system: one star, six planets worth charting, a rock belt, a depot
// station and three anomalies. Everything is placed from the seed, so the same
// seed always deals the same map; planets drift slowly along their orbits.
import { ORBITS, STAR, WORLD } from './config.js';

/** The six worlds, inside out: name, kind, look and what a survey of it is worth. */
const PLANET_DEFS = [
  {
    name: 'Cinder', kind: 'lava world', radius: 34,
    base: '#c33d21', light: '#ff9a3d', dark: '#571505',
    data: 30, credits: 60, orbitSpeed: 0.011,
    blurb: 'Rivers of basalt glass under a sulphur sky. The crust sings when it cools.',
  },
  {
    name: 'Tessell', kind: 'dune world', radius: 42,
    base: '#c98f4a', light: '#f2d492', dark: '#6b4423',
    data: 25, credits: 50, orbitSpeed: 0.008,
    blurb: 'A single desert, combed into dunes by winds that never stop. Old riverbeds below.',
  },
  {
    name: 'Mirell', kind: 'ocean world', radius: 48,
    base: '#2a7f8f', light: '#7fd4c0', dark: '#0e3a4d',
    data: 40, credits: 70, orbitSpeed: 0.006,
    blurb: 'Ninety percent water, and something large moving under the ice shelves.',
  },
  {
    name: 'Karth', kind: 'gas giant', radius: 78,
    base: '#b98a5a', light: '#f2d8a0', dark: '#6b4a2a',
    data: 35, credits: 80, orbitSpeed: 0.004,
    blurb: 'Bands of storm wider than continents. A white oval has held its shape for a century.',
  },
  {
    name: 'Sable', kind: 'ringed ice world', radius: 52,
    base: '#9db8d6', light: '#e8f2ff', dark: '#3d5570',
    data: 45, credits: 90, orbitSpeed: 0.003,
    blurb: 'Rings of bright ice, and a dark moon shepherding the outer edge.',
    ring: true,
  },
  {
    name: 'Errant', kind: 'rogue world', radius: 38,
    base: '#7a6ba8', light: '#c9b8f2', dark: '#2e2450',
    data: 60, credits: 120, orbitSpeed: 0.002,
    blurb: 'Far out, cold and unlit, holding the system’s oldest ice — worth the long burn.',
  },
];

const ANOMALY_DEFS = [
  {
    name: 'Derelict probe', kind: 'probe', bonus: 25,
    blurb: 'A dead survey probe, older than the Kestrel. Its memory core still answers.',
  },
  {
    name: 'Comet Halcyon-9', kind: 'comet', bonus: 20,
    blurb: 'A dirty snowball on a long loop. Its tail carries water the depot will pay for.',
  },
  {
    name: 'The Signal', kind: 'signal', bonus: 35,
    blurb: 'A repeating pulse from empty space, counting down. Nobody sent it — yet.',
  },
];

/** Build a fresh system from `rng`. Planets sit on their orbits at seeded angles. */
export function buildSystem(rng) {
  const planets = PLANET_DEFS.map((def, index) => {
    const angle = rng.range(0, Math.PI * 2);
    return {
      id: index,
      ...def,
      orbitRadius: ORBITS[index],
      angle,
      x: STAR.x + Math.cos(angle) * ORBITS[index],
      y: STAR.y + Math.sin(angle) * ORBITS[index],
      surveyed: false,
      surveyProgress: 0,
    };
  });

  // The belt hangs between Mirell's and Karth's orbits: the toll road of the system.
  const belt = [];
  for (let i = 0; i < 64; i += 1) {
    const angle = rng.range(0, Math.PI * 2);
    const radius = rng.range(990, 1090);
    belt.push({
      x: STAR.x + Math.cos(angle) * radius,
      y: STAR.y + Math.sin(angle) * radius,
      radius: rng.range(5, 15),
      angle,
      orbitRadius: radius,
      orbitSpeed: rng.range(0.004, 0.009) * (rng.next() < 0.5 ? 1 : -1),
      spin: rng.range(0, Math.PI * 2),
      shade: rng.range(0.45, 0.8),
    });
  }

  const anomalies = ANOMALY_DEFS.map((def, index) => {
    // Spread them across the map, away from the star and the depot.
    const x = 500 + rng.range(0, 1) * (WORLD.width - 1000);
    const y = 450 + rng.range(0, 1) * (WORLD.height - 900);
    return { id: index, ...def, x, y, radius: 16, found: false };
  });

  return {
    star: { ...STAR },
    planets,
    belt,
    station: { x: 1500, y: 1150, radius: 46, angle: 0 },
    anomalies,
  };
}

/** Move the planets and the belt along their orbits by `dt` seconds. */
export function driftSystem(system, dt) {
  for (const planet of system.planets) {
    planet.angle += planet.orbitSpeed * dt;
    planet.x = system.star.x + Math.cos(planet.angle) * planet.orbitRadius;
    planet.y = system.star.y + Math.sin(planet.angle) * planet.orbitRadius;
  }
  for (const rock of system.belt) {
    rock.angle += rock.orbitSpeed * dt;
    rock.x = system.star.x + Math.cos(rock.angle) * rock.orbitRadius;
    rock.y = system.star.y + Math.sin(rock.angle) * rock.orbitRadius;
    rock.spin += dt * 0.4;
  }
  system.station.angle += dt * 0.3;
}
