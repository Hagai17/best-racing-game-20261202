// Tidebreak GP — the loop and the screens. Title → car pick → track pick →
// countdown → race → results, plus a championship that runs all three
// tracks for points. `?shot=` stages one deterministic screenshot scene
// instead of the menu, so the shipped screenshots are real renders of the
// game's own code.
import { FIELD, PLAYER_CARS, STEP } from './config.js';
import { TRACKS, buildTrack } from './track.js';
import { createWorld, playerPosition, raceOrder, stepWorld, EVENT_LAP } from './world.js';
import { createAudio } from './audio.js';
import { ACTION_BACK, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { SCREEN_CAR, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_TRACK, render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);

function resize() {
  canvas.width = Math.floor(window.innerWidth * window.devicePixelRatio);
  canvas.height = Math.floor(window.innerHeight * window.devicePixelRatio);
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

const ui = {
  screen: SCREEN_TITLE,
  menuSel: 0,
  carSel: 1,
  trackSel: 0,
  cars: PLAYER_CARS,
  tracks: TRACKS,
  mode: 'quick',
  champ: null,
  champTrack: 0,
  paused: false,
};
let world = null;
let order = [];
let flash = null;
let flashUntil = 0;
let lastLapShown = 1;
let lastCount = 4;
let shotStaged = null;

function setStatus(text) {
  statusEl.textContent = text;
}

function startRace() {
  const trackDef = TRACKS[ui.champ !== null ? ui.champTrack : ui.trackSel];
  const track = buildTrack(trackDef, seed + ui.champTrack * 31);
  world = createWorld(track, PLAYER_CARS[ui.carSel].id, seed);
  order = raceOrder(world);
  lastLapShown = 1;
  lastCount = 4;
  flash = null;
  ui.screen = SCREEN_PLAY;
  setStatus(`${trackDef.name}: race started. Lap 1 of 3.`);
}

function startChampionship() {
  ui.mode = 'champ';
  ui.champTrack = 0;
  ui.champ = [
    { name: 'YOU', pts: 0, isPlayer: true },
    { name: 'MIRA', pts: 0 },
    { name: 'DARA', pts: 0 },
    { name: 'BIMO', pts: 0 },
    { name: 'SARI', pts: 0 },
    { name: 'RAKA', pts: 0 },
  ];
  startRace();
}

function applyResults() {
  if (!ui.champ) return;
  for (const row of world.results) {
    const entry = ui.champ.find((c) => c.name === row.name);
    if (entry) entry.pts += row.points;
  }
}

function nextStep() {
  if (ui.mode === 'champ') {
    if (ui.champTrack < TRACKS.length - 1) {
      ui.champTrack += 1;
      startRace();
    } else {
      ui.champ = null;
      ui.mode = 'quick';
      ui.screen = SCREEN_TITLE;
      world = null;
    }
  } else {
    ui.screen = SCREEN_TITLE;
    world = null;
  }
}

function handleMenu(actions) {
  const confirm = actions & ACTION_CONFIRM;
  if (ui.screen === SCREEN_TITLE) {
    if (input.drive().steer === -1 || input.drive().steer === 1) {
      // Steering keys nudge the menu on keydown edges only; handled by
      // confirm-driven selection below — arrows move via key repeat guard.
    }
    if (confirm) {
      if (ui.menuSel === 0) {
        ui.mode = 'quick';
        ui.screen = SCREEN_CAR;
      } else startChampionship();
    }
    return;
  }
  if (ui.screen === SCREEN_CAR) {
    if (confirm) ui.screen = SCREEN_TRACK;
    else if (actions & ACTION_BACK) ui.screen = SCREEN_TITLE;
    return;
  }
  if (ui.screen === SCREEN_TRACK) {
    if (confirm) startRace();
    else if (actions & ACTION_BACK) ui.screen = SCREEN_CAR;
    return;
  }
  if (ui.screen === SCREEN_OVER) {
    if (confirm) nextStep();
    else if (actions & ACTION_BACK) {
      ui.champ = null;
      ui.mode = 'quick';
      ui.screen = SCREEN_TITLE;
      world = null;
    }
  }
}

// Menu arrow-key movement: poll the held direction once per frame edge.
let lastSteer = 0;
function menuSteer() {
  const s = input.drive().steer;
  const edge = s !== 0 && lastSteer === 0 ? s : 0;
  lastSteer = s;
  return edge;
}

function frame(now) {
  requestAnimationFrame(frame);
  const actions = input.takeActions();
  if (actions & ACTION_MUTE) {
    const muted = audio.toggleMute();
    setStatus(muted ? 'Sound muted.' : 'Sound on.');
  }
  if (shotName) {
    if (!shotStaged) {
      const track = buildTrack(TRACKS[0], seed);
      world = createWorld(track, PLAYER_CARS[1].id, seed);
      if (shotName === 'finish') {
        // The finish shot is the end of a championship race, so the
        // results table also shows the championship standings — real
        // points from this race, accumulated by applyResults below.
        ui.champ = [
          { name: 'YOU', pts: 0, isPlayer: true },
          { name: 'MIRA', pts: 0 },
          { name: 'DARA', pts: 0 },
          { name: 'BIMO', pts: 0 },
          { name: 'SARI', pts: 0 },
          { name: 'RAKA', pts: 0 },
        ];
      }
      shotStaged = stageShot(shotName, world);
      order = shotStaged.order;
      ui.screen = shotStaged.screen;
      if (shotName === 'finish' && world.state === 'results') applyResults();
    }
    render(ctx, canvas, ui, world, order, null);
    return;
  }
  if (ui.screen === SCREEN_TITLE || ui.screen === SCREEN_CAR || ui.screen === SCREEN_TRACK || ui.screen === SCREEN_OVER) {
    const edge = menuSteer();
    if (ui.screen === SCREEN_TITLE && edge !== 0) ui.menuSel = (ui.menuSel + edge + 2) % 2;
    if (ui.screen === SCREEN_CAR && edge !== 0) ui.carSel = (ui.carSel + edge + PLAYER_CARS.length) % PLAYER_CARS.length;
    if (ui.screen === SCREEN_TRACK && edge !== 0) ui.trackSel = (ui.trackSel + edge + TRACKS.length) % TRACKS.length;
    if (actions & ACTION_PAUSE && ui.screen === SCREEN_OVER) {
      ui.screen = SCREEN_TITLE;
      world = null;
    }
    handleMenu(actions);
    if (ui.screen === SCREEN_OVER && world && world.state === 'results') {
      render(ctx, canvas, ui, world, order, null);
      return;
    }
    render(ctx, canvas, ui, world, order, null);
    return;
  }
  // In-race.
  if (actions & ACTION_PAUSE) {
    ui.paused = !ui.paused;
    setStatus(ui.paused ? 'Paused.' : 'Racing.');
  }
  if (ui.paused) {
    render(ctx, canvas, ui, world, order, null);
    return;
  }
  if (!world) return;
  if (world.state === 'countdown') {
    const c = Math.ceil(world.countdown);
    if (c !== lastCount && c > 0) {
      lastCount = c;
      audio.count(false);
    }
    stepWorld(world, STEP, { steer: 0, throttle: 0, brake: false, boost: false });
    if (world.state === 'race' && lastCount !== 0) {
      lastCount = 0;
      audio.count(true);
    }
    order = raceOrder(world);
    render(ctx, canvas, ui, world, order, null);
    return;
  }
  const drive = input.drive();
  const events = stepWorld(world, STEP, drive);
  const player = world.racers[0];
  if (events & EVENT_LAP) {
    audio.lap();
    if (player.lap === LAPS) flash = 'FINAL LAP';
    else if (player.lap <= LAPS) flash = `LAP ${player.lap}`;
    flashUntil = performance.now() + 1600;
    setStatus(`Lap ${Math.min(player.lap, LAPS)} of ${LAPS}. Position ${playerPosition(world)} of 6.`);
  }
  if (player.boosting) audio.boost();
  audio.engine(Math.abs(player.speed) / 320, player.boosting);
  if (world.state === 'results' && ui.screen !== SCREEN_OVER) {
    applyResults();
    ui.screen = SCREEN_OVER;
    audio.engineOff();
    const pos = raceOrder(world).indexOf(player) + 1;
    setStatus(`Race complete. You finished ${pos} of 6.`);
  }
  order = raceOrder(world);
  if (flash && performance.now() > flashUntil) flash = null;
  render(ctx, canvas, ui, world, order, flash);
}

if (shotName) {
  // Screenshot mode: stage immediately, then paint every frame.
  requestAnimationFrame(frame);
} else {
  setStatus('Tidebreak GP. Press Enter to race.');
  requestAnimationFrame(frame);
}
