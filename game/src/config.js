// Tidebreak GP — every tuning number and colour in one place.
// The world is a fixed 1280x720 logical area; the renderer fits it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const LAPS = 3;
export const RACERS = 6;

export const CAR = {
  length: 34,
  width: 18,
  accel: 280,
  brake: 620,
  reverseAccel: 180,
  maxSpeed: 320,
  drag: 0.35,
  offTrackDrag: 2.4,
  steerRate: 2.9,
  grip: 7.5,
  driftGrip: 2.6,
  boostMax: 1.0,
  boostDrain: 0.55,
  boostRefill: 0.06,
  boostPower: 1.45,
};

export const TRACK_HALF_WIDTH = 52;

// Four cars the player can pick. Same physics skeleton, different feel.
export const PLAYER_CARS = [
  { id: 'komet', name: 'KOMET', color: '#e8443a', dark: '#8f1d16', top: 1.06, accel: 0.97, grip: 0.94, shape: 'wedge', blurb: 'Top speed king, loose tail' },
  { id: 'banteng', name: 'BANTENG', color: '#2f7de1', dark: '#17457f', top: 1.0, accel: 1.0, grip: 1.0, shape: 'hatch', blurb: 'Balanced all-rounder' },
  { id: 'garuda', name: 'GARUDA', color: '#2fae5f', dark: '#17653a', top: 0.96, accel: 1.02, grip: 1.14, shape: 'longnose', blurb: 'Grips the hairpins' },
  { id: 'komodo', name: 'KOMODO', color: '#f2b01e', dark: '#8a6105', top: 0.98, accel: 1.12, grip: 1.0, shape: 'pickup', blurb: 'Launches off the line' },
];

export const RIVALS = [
  { name: 'MIRA', color: '#e86aa8', dark: '#7d2c55', skill: 0.99, shape: 'wedge' },
  { name: 'DARA', color: '#8a5cf6', dark: '#452a85', skill: 0.96, shape: 'hatch' },
  { name: 'BIMO', color: '#f26d21', dark: '#7d3510', skill: 0.93, shape: 'longnose' },
  { name: 'SARI', color: '#19b8b0', dark: '#0c5f5a', skill: 0.90, shape: 'hatch' },
  { name: 'RAKA', color: '#c8ccd4', dark: '#6d727c', skill: 0.87, shape: 'pickup' },
];

// Points for a championship race finish, 1st to 6th.
export const POINTS = [25, 18, 15, 12, 10, 8];

export const PALETTE = {
  panel: 'rgba(10, 16, 28, 0.82)',
  panelEdge: 'rgba(255,255,255,0.16)',
  text: '#f4f7fb',
  muted: '#aab6c6',
  gold: '#ffd34d',
  boost: '#39d5e8',
  danger: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'tidebreak-gp.best';
