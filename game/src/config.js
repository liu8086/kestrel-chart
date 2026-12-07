// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, and no rule below depends
// on the screen size. The star system itself is much larger than one screen:
// the camera follows the ship across it.
export const FIELD = { width: 1280, height: 720 };

export const WORLD = { width: 4200, height: 3200 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  accel: 300,
  maxSpeed: 430,
  drag: 0.25,
  fuelMax: 100,
  /** Fuel burned per second of full thrust. */
  fuelBurn: 3,
  hullMax: 100,
  /** Hull lost per second inside the star's corona. */
  coronaBurn: 4,
  /** Fuel scooped per second inside the corona. */
  scoopRate: 9,
  /** Hull lost on an asteroid hit, before the hit cooldown. */
  rockHit: 8,
  /** Hull lost on a hard planet impact. */
  crashHit: 18,
  /** Seconds of mercy after any hull hit. */
  hitCooldown: 2,
};

export const SCAN = {
  /** How close the ship must be to survey a planet. */
  planetRange: 230,
  /** How close the ship must be to read an anomaly. */
  anomalyRange: 170,
  /** Survey progress per second while the scan is held in range. */
  rate: 0.42,
};

export const STATION = {
  radius: 46,
  /** Docking distance: inside this, refuel runs. */
  dockRange: 120,
  /** Fuel restored per second while docked. */
  refuelRate: 26,
  /** Credits charged per unit of fuel taken. */
  pricePerFuel: 0.4,
};

export const MISSION = {
  /** Mission window, in seconds. */
  timeLimit: 360,
  /** Credits earned per survey, before the planet's own yield. */
  surveyPay: 40,
  /** Score per unit of survey data. */
  dataScore: 10,
  /** Score per credit left at the end. */
  creditScore: 1,
  /** Score per second left on the clock at completion. */
  timeScore: 2,
};

export const STAR = {
  x: 2100,
  y: 1600,
  radius: 150,
  /** Corona edge: inside this the hull burns and the scoop fills. */
  corona: 285,
  /** Gravity pull at the corona edge, in px/s^2; falls with distance squared. */
  gravity: 26000,
};

/** One orbit per planet, from the inside out. */
export const ORBITS = [420, 640, 860, 1120, 1380, 1500];

export const PALETTE = {
  backdrop: '#05070f',
  nebulaA: '#1b2a52',
  nebulaB: '#3a1f4d',
  nebulaC: '#0e3a34',
  starCore: '#fff3c4',
  starMid: '#ffb347',
  starEdge: '#ff5e3a',
  panel: 'rgba(10, 16, 30, 0.82)',
  panelEdge: '#2b3d5c',
  text: '#e8eef7',
  muted: '#93a1b8',
  accent: '#6fd3ff',
  gold: '#f2c94c',
  fuel: '#57d977',
  fuelLow: '#ff5e3a',
  hull: '#6fd3ff',
  danger: '#ff5e3a',
  ship: '#dfe9f5',
  shipTrim: '#ff8a3d',
  waypoint: '#6fd3ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'kestrel-chart-best';
