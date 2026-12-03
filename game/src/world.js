// The race itself: arcade car physics, five AI rivals, lap counting,
// boost pads, drift smoke and skid marks. Everything here runs on a fixed
// step, so a recorded input stream always replays the same race.
import { CAR, LAPS, POINTS, TRACK_HALF_WIDTH } from './config.js';
import { buildGrid, gridSlot } from './cars.js';
import { onBoostPad, trackHeading, trackProgress } from './track.js';
import { createRandom } from './random.js';

export const EVENT_FINISH = 1;
export const EVENT_LAP = 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createWorld(track, playerCarId, seed) {
  const rng = createRandom(seed);
  const grid = buildGrid(playerCarId);
  const racers = grid.map((def, slot) => {
    const { back, lateral } = gridSlot(slot);
    const s0 = (track.length - back) % track.length;
    const idx = Math.floor((s0 / track.length) * track.count) % track.count;
    const heading = trackHeading(track, idx);
    const nx = -Math.sin(heading);
    const ny = Math.cos(heading);
    return {
      def,
      x: track.xs[idx] + nx * lateral,
      y: track.ys[idx] + ny * lateral,
      angle: heading,
      speed: 0,
      latVel: 0,
      s: s0,
      index: idx,
      lap: 1,
      passedHalf: false,
      finished: false,
      finishTime: 0,
      lapStart: 0,
      lastLap: 0,
      bestLap: 0,
      boost: 1,
      boosting: false,
      offTrack: false,
      drift: 0,
      offset: (rng() - 0.5) * 44,
      skillJitter: 0.97 + rng() * 0.06,
    };
  });
  return {
    track,
    seed,
    racers,
    time: 0,
    state: 'countdown',
    countdown: 3.2,
    finishedCount: 0,
    results: null,
    particles: [],
    skids: [],
    events: 0,
    winner: null,
  };
}

function stepRacer(world, r, dt, input) {
  const track = world.track;
  const top = CAR.maxSpeed * r.def.top * r.skillJitter;
  const prog = trackProgress(track, r.x, r.y, r.index);
  r.index = prog.index;
  r.s = prog.s;
  r.offTrack = prog.lateral > TRACK_HALF_WIDTH + 6;
  const frac = r.s / track.length;

  // Lap counting: the start line only counts after the halfway gate, and the
  // gate only trips on a FORWARD crossing of the half point — cars start
  // just behind the line, where s is already past half the lap.
  const prevSForGate = r.prevS ?? r.s;
  if (!r.passedHalf && prevSForGate < track.length * 0.5 && r.s >= track.length * 0.5) r.passedHalf = true;
  const prevS = r.prevS ?? r.s;
  if (prevS > track.length - 160 && r.s < 160 && r.passedHalf) {
    r.lap += 1;
    r.passedHalf = false;
    const lapTime = world.time - r.lapStart;
    r.lastLap = lapTime;
    if (r.bestLap === 0 || lapTime < r.bestLap) r.bestLap = lapTime;
    r.lapStart = world.time;
    if (r.def.isPlayer) world.events |= EVENT_LAP;
    if (r.lap > LAPS && !r.finished) {
      r.finished = true;
      r.finishTime = world.time;
      world.finishedCount += 1;
      if (world.finishedCount === 1) world.winner = r;
    }
  }
  r.prevS = r.s;

  // Steering: AI steers at a lookahead point; the player steers by input.
  let steer = 0;
  let throttle = 0;
  let brake = false;
  if (r.def.isPlayer) {
    steer = input.steer;
    throttle = input.throttle;
    brake = input.brake;
    r.boosting = input.boost && r.boost > 0.05 && r.speed > 60;
  } else {
    const look = 26 + r.speed * 0.55;
    const aheadS = (r.s + look) % track.length;
    const ai = Math.floor((aheadS / track.length) * track.count) % track.count;
    const tx = track.xs[ai] + -Math.sin(trackHeading(track, ai)) * r.offset;
    const ty = track.ys[ai] + Math.cos(trackHeading(track, ai)) * r.offset;
    const want = Math.atan2(ty - r.y, tx - r.x);
    const diff = wrapAngle(want - r.angle);
    steer = clamp(diff * 2.4, -1, 1);
    // Slow for corners: look at how much the road turns ahead.
    const ahead2 = Math.floor((((r.s + 150) % track.length) / track.length) * track.count) % track.count;
    const turn = Math.abs(wrapAngle(trackHeading(track, ahead2) - trackHeading(track, r.index)));
    const cornerSpeed = top * (1 - clamp(turn * 0.9, 0, 0.55));
    throttle = r.speed < cornerSpeed * r.def.skill ? 1 : 0;
    brake = r.speed > cornerSpeed * 1.15;
    // Rubber band: keep the field close for a whole race.
    const player = world.racers[0];
    if (player && !r.finished) {
      const gap = raceScore(player) - raceScore(r);
      if (gap > 700) throttle = 1;
      else if (gap < -900) throttle = r.speed < cornerSpeed * 0.9 ? 1 : 0;
    }
    r.boosting = onBoostPad(track, frac) && r.speed > 60;
  }

  // Longitudinal physics.
  const boostMul = r.boosting ? CAR.boostPower : 1;
  if (r.boosting) r.boost = Math.max(0, r.boost - CAR.boostDrain * dt);
  else r.boost = Math.min(1, r.boost + CAR.boostRefill * dt);
  if (throttle > 0) r.speed += CAR.accel * r.def.accel * boostMul * dt;
  if (brake) r.speed -= CAR.brake * dt;
  if (throttle === 0 && !brake) r.speed -= CAR.drag * 60 * dt * 0.6;
  r.speed -= r.speed * (r.offTrack ? CAR.offTrackDrag : CAR.drag * 0.22) * dt;
  if (onBoostPad(track, frac) && !r.boosting) r.speed += 60 * dt;
  const cap = top * boostMul * (r.offTrack ? 0.45 : 1);
  if (r.speed > cap) r.speed = Math.max(cap, r.speed - 500 * dt);
  if (r.speed < -90) r.speed = -90;

  // Steering + drift: hard steering at speed breaks the rear loose.
  const steerAuthority = clamp(Math.abs(r.speed) / 140, 0, 1) * (r.speed >= 0 ? 1 : -1);
  const gripNow = CAR.grip * r.def.grip;
  const drifting = Math.abs(steer) > 0.55 && Math.abs(r.speed) > 210;
  r.drift = drifting ? Math.min(1, r.drift + dt * 4) : Math.max(0, r.drift - dt * 3);
  r.angle += steer * CAR.steerRate * steerAuthority * dt * (drifting ? 1.25 : 1);
  const fx = Math.cos(r.angle);
  const fy = Math.sin(r.angle);
  const fwd = r.speed;
  const latTarget = drifting ? steer * r.speed * 0.34 : 0;
  const latRate = drifting ? CAR.driftGrip : gripNow;
  r.latVel += (latTarget - r.latVel) * Math.min(1, latRate * dt);
  r.x += (fx * fwd - fy * r.latVel) * dt;
  r.y += (fy * fwd + fx * r.latVel) * dt;

  // Soft wall: push back onto the road instead of stopping dead.
  const after = trackProgress(track, r.x, r.y, r.index);
  if (after.lateral > TRACK_HALF_WIDTH + 34) {
    const dx = track.xs[after.index] - r.x;
    const dy = track.ys[after.index] - r.y;
    const d = Math.hypot(dx, dy) || 1;
    r.x += (dx / d) * 6;
    r.y += (dy / d) * 6;
    r.speed *= 0.985;
    if (Math.abs(r.speed) > 120) spawnSparks(world, r.x, r.y, 2);
  }

  // Skid marks + smoke while drifting or boosting.
  if (r.drift > 0.4 && Math.abs(r.speed) > 150) {
    world.skids.push({ x: r.x - fx * 12, y: r.y - fy * 12, a: r.angle, life: 1 });
    if (world.skids.length > 420) world.skids.splice(0, world.skids.length - 420);
    spawnSmoke(world, r.x - fx * 16, r.y - fy * 16);
  }
  if (r.boosting) spawnFlame(world, r.x - fx * 20, r.y - fy * 20, r.angle);
}

function raceScore(r) {
  return (r.finished ? 1e7 - r.finishTime * 100 : 0) + (r.lap - 1) * 1e6 + r.s;
}

export function raceOrder(world) {
  return [...world.racers].sort((a, b) => raceScore(b) - raceScore(a));
}

export function playerPosition(world) {
  return raceOrder(world).indexOf(world.racers[0]) + 1;
}

function spawnSmoke(world, x, y) {
  if (world.particles.length > 260) return;
  world.particles.push({ x, y, vx: (Math.random() - 0.5) * 20, vy: -14, life: 0.9, max: 0.9, size: 7, kind: 'smoke' });
}
function spawnFlame(world, x, y, angle) {
  if (world.particles.length > 260) return;
  world.particles.push({ x, y, vx: -Math.cos(angle) * 90, vy: -Math.sin(angle) * 90, life: 0.3, max: 0.3, size: 6, kind: 'flame' });
}
function spawnSparks(world, x, y, n) {
  for (let i = 0; i < n; i += 1) {
    if (world.particles.length > 260) return;
    world.particles.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, life: 0.35, max: 0.35, size: 3, kind: 'spark' });
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const s of world.skids) s.life -= dt * 0.25;
  world.skids = world.skids.filter((s) => s.life > 0);
}

function finishRace(world) {
  const order = raceOrder(world);
  // Any racer still running gets a projected finish from its progress.
  const results = order.map((r, i) => {
    let t = r.finishTime;
    if (!r.finished) {
      const remaining = (LAPS - (r.lap - 1)) * world.track.length - r.s;
      const avg = Math.max(120, r.speed > 40 ? r.speed : 200);
      t = world.time + remaining / avg;
    }
    return { name: r.def.name, color: r.def.color, time: t, points: POINTS[i], isPlayer: !!r.def.isPlayer, finished: r.finished };
  });
  world.results = results;
  world.state = 'results';
  world.events |= EVENT_FINISH;
}

export function stepWorld(world, dt, input) {
  world.events = 0;
  if (world.state === 'countdown') {
    world.countdown -= dt;
    if (world.countdown <= 0) {
      world.state = 'race';
      for (const r of world.racers) r.lapStart = 0;
    }
    return world.events;
  }
  if (world.state !== 'race') return world.events;
  world.time += dt;
  for (const r of world.racers) {
    if (r.finished) continue;
    stepRacer(world, r, dt, r.def.isPlayer ? input : null);
  }
  // Gentle bumper-car contact between neighbours.
  for (let i = 0; i < world.racers.length; i += 1) {
    for (let j = i + 1; j < world.racers.length; j += 1) {
      const a = world.racers[i];
      const b = world.racers[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 30) {
        const push = (30 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  stepParticles(world, dt);
  if (world.finishedCount >= world.racers.length || (world.racers[0].finished && world.time - world.racers[0].finishTime > 12)) {
    finishRace(world);
  }
  return world.events;
}

export { raceScore };
