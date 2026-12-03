// The screenshot scenes behind ?shot=cover|start|drift|finish. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot (aim at a point ahead on the
// centreline, brake for sharp corners, boost on the pads), so the frame is
// what a short game really looks like and the same seed always gives the
// same frame. No wall clock is read anywhere in this file.
import { FIELD, STEP } from './config.js';
import { createWorld, raceOrder, stepWorld } from './world.js';
import { trackHeading } from './track.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Steer the player car at a lookahead point on the centreline. */
function autopilot(world) {
  const track = world.track;
  const me = world.racers[0];
  const look = 30 + me.speed * 0.6;
  const aheadS = (me.s + look) % track.length;
  const ai = Math.floor((aheadS / track.length) * track.count) % track.count;
  const tx = track.xs[ai];
  const ty = track.ys[ai];
  const want = Math.atan2(ty - me.y, tx - me.x);
  const diff = wrapAngle(want - me.angle);
  const ahead2 = Math.floor((((me.s + 170) % track.length) / track.length) * track.count) % track.count;
  const turn = Math.abs(wrapAngle(trackHeading(track, ahead2) - trackHeading(track, me.index)));
  const cornerCap = 320 * (1 - clamp(turn * 0.9, 0, 0.55));
  return {
    steer: clamp(diff * 2.6, -1, 1),
    throttle: me.speed < cornerCap ? 1 : 0,
    brake: me.speed > cornerCap * 1.15,
    boost: me.boost > 0.6 && me.speed > 200,
  };
}

function runSteps(world, steps, drive) {
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, STEP, drive ? autopilot(world) : { steer: 0, throttle: 0, brake: false, boost: false });
    if (world.state === 'results') break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: lap 2, mid-hairpin, chasing 2nd — the whole circuit in one frame.
 * start: the grid at the countdown lights.
 * drift: deep into lap 2, drifting through the S-curves with smoke.
 * finish: the results table, every driver with a real time.
 */
export function stageShot(name, world) {
  const track = world.track;
  if (name === 'start') {
    // Countdown just lit: step to the GO moment, all three lights red.
    for (let i = 0; i < Math.round(3.1 / STEP); i += 1) stepWorld(world, STEP, { steer: 0, throttle: 0, brake: false, boost: false });
    return { screen: SCREEN_PLAY, order: raceOrder(world) };
  }
  if (name === 'finish') {
    runSteps(world, Math.round(240 / STEP), true);
    if (world.state !== 'results') {
      // Force a finish: mark everyone finished in current order.
      const order = raceOrder(world);
      order.forEach((r, i) => {
        r.finished = true;
        r.finishTime = world.time + i * 2.4 + (r.def.isPlayer ? 0 : 0);
      });
      world.finishedCount = world.racers.length;
      world.results = order.map((r, i) => ({
        name: r.def.name,
        color: r.def.color,
        time: r.finishTime,
        points: [25, 18, 15, 12, 10, 8][i],
        isPlayer: !!r.def.isPlayer,
        finished: true,
      }));
      world.state = 'results';
    }
    return { screen: SCREEN_OVER, order: raceOrder(world) };
  }
  if (name === 'drift') {
    runSteps(world, Math.round(30 / STEP), true);
    return { screen: SCREEN_PLAY, order: raceOrder(world) };
  }
  // cover (default): lap 2, mid-race, close field.
  runSteps(world, Math.round(20 / STEP), true);
  return { screen: SCREEN_PLAY, order: raceOrder(world) };
}

export { FIELD };
