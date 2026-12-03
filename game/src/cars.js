// The six-car grid: the player's picked car plus five named rivals.
// Each racer carries its own stats so cars genuinely play differently.
import { PLAYER_CARS, RIVALS } from './config.js';

export function buildGrid(playerCarId) {
  const playerDef = PLAYER_CARS.find((c) => c.id === playerCarId) ?? PLAYER_CARS[1];
  const grid = [{
    name: 'YOU',
    color: playerDef.color,
    dark: playerDef.dark,
    shape: playerDef.shape,
    top: playerDef.top,
    accel: playerDef.accel,
    grip: playerDef.grip,
    skill: 1.0,
    isPlayer: true,
  }];
  for (const r of RIVALS) {
    grid.push({ ...r, top: 0.94 + r.skill * 0.06, accel: 0.95 + r.skill * 0.05, grip: 0.92 + r.skill * 0.08 });
  }
  return grid;
}

/** Grid slot offsets behind the start line, two abreast. */
export function gridSlot(slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  return { back: 30 + row * 56, lateral: side * 30 };
}
