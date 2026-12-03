// The three circuits. Each track is a closed loop of control points; a
// Catmull-Rom spline through them is sampled into a dense centreline, so the
// physics, the AI and the renderer all share one definition of "the road".
import { createRandom } from './random.js';

export const TRACKS = [
  {
    id: 'tidebreak',
    name: 'TIDEBREAK LOOP',
    place: 'Coast Circuit',
    laps: 3,
    blurb: 'Sea on the left, hairpin on the right. Brake early for turn 7.',
    grass: '#7fae56', sand: '#e8cf9a', sea: '#2e7fa8', rock: '#8a7a63',
    road: '#3a3f4a', edge: '#f2f2ea',
    points: [
      [190, 560], [170, 380], [240, 220], [420, 150], [620, 170],
      [760, 110], [950, 130], [1090, 230], [1120, 380], [1010, 500],
      [1020, 600], [880, 620], [760, 540], [700, 620], [560, 630],
      [430, 580], [330, 620], [230, 640],
    ],
    boosts: [0.18, 0.62],
    trees: 26,
  },
  {
    id: 'lantern',
    name: 'LANTERN RIDGE',
    place: 'Mountain Pass',
    laps: 3,
    blurb: 'Two hairpins and a lantern-lit S. Grip beats horsepower here.',
    grass: '#5d8a4a', sand: '#b9a06a', sea: '#3d6f8e', rock: '#7d7468',
    road: '#40434e', edge: '#f2f2ea',
    points: [
      [200, 540], [180, 360], [300, 210], [520, 180], [700, 240],
      [820, 130], [1010, 160], [1120, 300], [1050, 430], [1130, 540],
      [980, 620], [820, 560], [700, 640], [520, 600], [380, 640],
      [250, 620],
    ],
    boosts: [0.30, 0.78],
    trees: 34,
  },
  {
    id: 'dune',
    name: 'DUNE CHICANE',
    place: 'Desert Sprint',
    laps: 3,
    blurb: 'Long straights, late braking, one nasty chicane at the end.',
    grass: '#c9a35e', sand: '#e6c98c', sea: '#c98f4e', rock: '#a8825a',
    road: '#45403a', edge: '#f2f2ea',
    points: [
      [180, 480], [200, 260], [360, 150], [640, 140], [900, 160],
      [1100, 240], [1120, 430], [980, 560], [820, 620], [640, 560],
      [560, 640], [380, 620], [260, 560],
    ],
    boosts: [0.12, 0.55],
    trees: 14,
  },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline for a track definition. */
export function buildTrack(def, seed) {
  const pts = def.points;
  const n = pts.length;
  const xs = [];
  const ys = [];
  const step = 0.02;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let t = 0; t < 1; t += step) {
      const [x, y] = catmullRom(p0, p1, p2, p3, t);
      xs.push(x);
      ys.push(y);
    }
  }
  const count = xs.length;
  const cum = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    cum[i + 1] = cum[i] + Math.hypot(xs[j] - xs[i], ys[j] - ys[i]);
  }
  const length = cum[count];
  // Scenery: seeded trees/rocks placed off the road, never on it.
  const rng = createRandom(seed * 7919 + 13);
  const scenery = [];
  let guard = 0;
  while (scenery.length < def.trees && guard < 600) {
    guard += 1;
    const x = 60 + rng() * 1160;
    const y = 60 + rng() * 600;
    const idx = nearestIndex(xs, ys, x, y);
    const d = Math.hypot(xs[idx] - x, ys[idx] - y);
    if (d > 95) scenery.push({ x, y, r: 9 + rng() * 9, kind: rng() < 0.7 ? 'palm' : 'rock' });
  }
  return { def, xs, ys, count, cum, length, scenery };
}

export function nearestIndex(xs, ys, x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < xs.length; i += 1) {
    const dx = xs[i] - x;
    const dy = ys[i] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Distance along the track (0..length) of the nearest centreline sample. */
export function trackProgress(track, x, y, hint) {
  // Search a window around the hint first; fall back to a full scan.
  const span = 90;
  let best = hint;
  let bestD = Infinity;
  const scan = (from, to) => {
    for (let k = from; k < to; k += 1) {
      const i = ((k % track.count) + track.count) % track.count;
      const dx = track.xs[i] - x;
      const dy = track.ys[i] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  };
  scan(hint - span, hint + span);
  if (bestD > 120 * 120) {
    best = nearestIndex(track.xs, track.ys, x, y);
    bestD = 0;
    for (let i = 0; i < track.count; i += 1) {
      const dx = track.xs[i] - x;
      const dy = track.ys[i] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD || bestD === 0) { bestD = d; best = i; }
    }
  }
  const i = best;
  const j = (i + 1) % track.count;
  const segLen = track.cum[i + 1] - track.cum[i];
  const px = track.xs[j] - track.xs[i];
  const py = track.ys[j] - track.ys[i];
  const along = segLen > 0 ? ((x - track.xs[i]) * px + (y - track.ys[i]) * py) / segLen : 0;
  return {
    index: i,
    s: track.cum[i] + Math.max(0, Math.min(segLen, along)),
    lateral: Math.hypot(x - track.xs[i], y - track.ys[i]),
  };
}

/** Heading of the centreline at sample i (radians). */
export function trackHeading(track, i) {
  const a = track.xs[(i + 2) % track.count] - track.xs[(i - 2 + track.count) % track.count];
  const b = track.ys[(i + 2) % track.count] - track.ys[(i - 2 + track.count) % track.count];
  return Math.atan2(b, a);
}

/** True when progress fraction f sits on a boost pad. */
export function onBoostPad(track, frac) {
  return track.def.boosts.some((b) => Math.abs(frac - b) < 0.012);
}
