// Every pixel of Tidebreak GP: the coastal track, the six cars (each a
// different silhouette), the HUD, the countdown lights and the results
// table. All drawing is in the fixed 1280x720 field; the canvas is scaled
// to fit the window, so the HUD never clips at any window size.
import { FIELD, FONT, LAPS, PALETTE, POINTS } from './config.js';
import { onBoostPad, trackHeading } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_CAR = 'car';
export const SCREEN_TRACK = 'track';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function fmtTime(t) {
  if (!t || t <= 0 || !Number.isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}
function fmtGap(t, lead) {
  if (!t || !Number.isFinite(t)) return '';
  const g = t - lead;
  return g <= 0.001 ? '—' : `+${g.toFixed(3)}`;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCar(ctx, r) {
  const { length, width } = { length: 36, width: 19 };
  ctx.save();
  ctx.translate(r.x, r.y);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 3, length / 2 + 2, width / 2 + 2, r.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(r.angle);
  // Wheels.
  ctx.fillStyle = '#14161c';
  const wy = width / 2 - 1;
  ctx.fillRect(-length / 2 + 3, -wy - 3, 9, 5);
  ctx.fillRect(length / 2 - 12, -wy - 3, 9, 5);
  ctx.fillRect(-length / 2 + 3, wy - 2, 9, 5);
  ctx.fillRect(length / 2 - 12, wy - 2, 9, 5);
  // Body, one silhouette per shape so cars are told apart at a glance.
  ctx.fillStyle = r.def.color;
  ctx.strokeStyle = r.def.dark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (r.def.shape === 'wedge') {
    ctx.moveTo(length / 2, 0);
    ctx.lineTo(length / 2 - 10, -width / 2);
    ctx.lineTo(-length / 2, -width / 2 + 2);
    ctx.lineTo(-length / 2, width / 2 - 2);
    ctx.lineTo(length / 2 - 10, width / 2);
  } else if (r.def.shape === 'longnose') {
    ctx.moveTo(length / 2, -width / 2 + 5);
    ctx.lineTo(length / 2 - 4, -width / 2);
    ctx.lineTo(-length / 2 + 8, -width / 2);
    ctx.lineTo(-length / 2, -width / 2 + 4);
    ctx.lineTo(-length / 2, width / 2 - 4);
    ctx.lineTo(-length / 2 + 8, width / 2);
    ctx.lineTo(length / 2 - 4, width / 2);
    ctx.lineTo(length / 2, width / 2 - 5);
  } else if (r.def.shape === 'pickup') {
    ctx.moveTo(length / 2 - 2, -width / 2);
    ctx.lineTo(-length / 2, -width / 2);
    ctx.lineTo(-length / 2, width / 2);
    ctx.lineTo(length / 2 - 2, width / 2);
    ctx.lineTo(length / 2, width / 2 - 4);
    ctx.lineTo(length / 2, -width / 2 + 4);
  } else {
    rr(ctx, -length / 2, -width / 2, length, width, 6);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit + stripe.
  ctx.fillStyle = 'rgba(16,22,34,0.9)';
  if (r.def.shape === 'pickup') ctx.fillRect(-length / 2 + 4, -width / 2 + 4, 10, width - 8);
  else rr(ctx, -2, -width / 2 + 4, 12, width - 8, 3), ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(length / 2 - 8, -2.5, 6, 5);
  // Headlights.
  ctx.fillStyle = '#fff8c8';
  ctx.fillRect(length / 2 - 1.5, -width / 2 + 3, 2, 3);
  ctx.fillRect(length / 2 - 1.5, width / 2 - 6, 2, 3);
  ctx.restore();
  // Name tag + player marker, drawn unrotated.
  ctx.save();
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const label = r.def.name;
  const tw = ctx.measureText(label).width + 10;
  rr(ctx, r.x - tw / 2, r.y - 34, tw, 15, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(label, r.x, r.y - 23);
  if (r.def.isPlayer) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(r.x - 7, r.y - 40);
    ctx.lineTo(r.x + 7, r.y - 40);
    ctx.lineTo(r.x, r.y - 32);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawTrack(ctx, track, world) {
  const def = track.def;
  const t = track;
  // Backdrop: grass, then a sea band along the top-left and sand edging.
  ctx.fillStyle = def.grass;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const seaGrad = ctx.createLinearGradient(0, 0, 340, 260);
  seaGrad.addColorStop(0, def.sea);
  seaGrad.addColorStop(1, '#5fb3d4');
  ctx.fillStyle = seaGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(430, 0);
  ctx.quadraticCurveTo(300, 130, 130, 210);
  ctx.quadraticCurveTo(40, 260, 0, 330);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(430, 0);
  ctx.quadraticCurveTo(300, 130, 130, 210);
  ctx.quadraticCurveTo(40, 260, 0, 330);
  ctx.stroke();
  // Sand ring just outside the road.
  ctx.strokeStyle = def.sand;
  ctx.lineWidth = 118;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(t.xs[0], t.ys[0]);
  for (let i = 1; i < t.count; i += 1) ctx.lineTo(t.xs[i], t.ys[i]);
  ctx.closePath();
  ctx.stroke();
  // Asphalt.
  ctx.strokeStyle = def.road;
  ctx.lineWidth = 104;
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(242,242,234,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  ctx.moveTo(t.xs[0], t.ys[0]);
  for (let i = 1; i < t.count; i += 1) ctx.lineTo(t.xs[i], t.ys[i]);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Red-white curbs on the sharp corners.
  for (let i = 0; i < t.count; i += 6) {
    const j = (i + 14) % t.count;
    const turn = Math.abs(((trackHeading(t, j) - trackHeading(t, i) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (turn < 0.3) continue;
    ctx.strokeStyle = i % 12 === 0 ? '#e8443a' : '#f2f2ea';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(t.xs[i], t.ys[i]);
    ctx.lineTo(t.xs[j], t.ys[j]);
    ctx.stroke();
  }
  // Boost pads: glowing cyan gates across the road.
  for (const b of def.boosts) {
    const idx = Math.floor(b * t.count) % t.count;
    const h = trackHeading(t, idx);
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const cx = t.xs[idx];
    const cy = t.ys[idx];
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = PALETTE.boost;
    ctx.lineWidth = 10;
    ctx.shadowColor = PALETTE.boost;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(cx - nx * 48, cy - ny * 48);
    ctx.lineTo(cx + nx * 48, cy + ny * 48);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#eafcff';
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('BOOST', cx + nx * 66, cy + ny * 66);
  }
  // Start / finish: checkered line + gantry.
  const h0 = trackHeading(t, 0);
  const nx0 = -Math.sin(h0);
  const ny0 = Math.cos(h0);
  const sx = t.xs[0];
  const sy = t.ys[0];
  for (let k = -5; k < 5; k += 1) {
    for (let m = 0; m < 2; m += 1) {
      ctx.fillStyle = (k + m) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(sx + nx0 * k * 10 - 5, sy + ny0 * k * 10 - 5 + m * 10, 10, 10);
    }
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(h0);
  ctx.fillStyle = '#1b2432';
  ctx.fillRect(-4, -58, 8, 10);
  ctx.fillRect(-4, 48, 8, 10);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('START / FINISH', 0, -62);
  ctx.restore();
  // Scenery.
  for (const s of t.scenery) {
    if (s.kind === 'palm') {
      ctx.fillStyle = '#6d4c2f';
      ctx.fillRect(s.x - 2, s.y - 2, 4, 12);
      ctx.fillStyle = '#3f8f3a';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 6, s.r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(s.x - 4, s.y - 10, s.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = def.rock;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Grandstand beside the start straight.
  ctx.save();
  ctx.translate(sx + nx0 * 96, sy + ny0 * 96);
  ctx.rotate(h0);
  ctx.fillStyle = '#27324a';
  rr(ctx, -70, -16, 140, 32, 6);
  ctx.fill();
  ctx.fillStyle = '#e8443a';
  ctx.fillRect(-70, -16, 140, 8);
  ctx.fillStyle = '#fff';
  ctx.font = `800 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('TIDEBREAK STAND', 0, 10);
  ctx.restore();
  // Skid marks.
  if (world) {
    for (const s of world.skids) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life * 0.5);
      ctx.translate(s.x, s.y);
      ctx.rotate(s.a);
      ctx.fillStyle = '#15161a';
      ctx.fillRect(-8, -8, 16, 3);
      ctx.fillRect(-8, 5, 16, 3);
      ctx.restore();
    }
    // Particles.
    for (const p of world.particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(230,230,225,${(a * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'flame') {
        ctx.fillStyle = `rgba(57,213,232,${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255,214,77,${a.toFixed(2)})`;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
    }
    // Speed lines at high speed.
    const player = world.racers[0];
    if (player && player.speed > 330) {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2;
      const n = Math.floor((player.speed - 330) / 20);
      for (let i = 0; i < n; i += 1) {
        const a = Math.atan2(player.y - 360, player.x - 640) + (i - n / 2) * 0.35;
        const r0 = 260 + i * 8;
        ctx.beginPath();
        ctx.moveTo(640 + Math.cos(a) * r0, 360 + Math.sin(a) * r0);
        ctx.lineTo(640 + Math.cos(a) * (r0 + 26), 360 + Math.sin(a) * (r0 + 26));
        ctx.stroke();
      }
    }
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function drawHUD(ctx, world, order, flash) {
  const player = world.racers[0];
  const pos = order.indexOf(player) + 1;
  const speedKmh = Math.round(Math.abs(player.speed) * 0.62);
  // Top bar: LAP | POS | TIME | BEST LAP | SPEED — all inside the frame.
  panel(ctx, 16, 12, 1248, 64);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('LAP', 36, 32);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`${Math.min(player.lap, LAPS)}/${LAPS}`, 36, 62);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('POSITION', 190, 32);
  ctx.fillStyle = pos === 1 ? PALETTE.gold : PALETTE.text;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`${pos}${pos === 1 ? 'ST' : pos === 2 ? 'ND' : pos === 3 ? 'RD' : 'TH'} / 6`, 190, 62);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('TIME', 400, 32);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText(fmtTime(world.time), 400, 60);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('BEST LAP', 590, 32);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText(fmtTime(player.bestLap), 590, 58);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText(world.track.def.name, 790, 32);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText(world.track.def.place, 790, 58);
  // Speed, big, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('SPEED', 1244, 32);
  ctx.fillStyle = player.boosting ? PALETTE.boost : PALETTE.text;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(`${speedKmh}`, 1196, 64);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('km/h', 1244, 62);
  // Boost meter, bottom right.
  panel(ctx, 1024, 640, 240, 56);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('BOOST  [SPACE]', 1040, 660);
  ctx.fillStyle = '#202a3a';
  rr(ctx, 1040, 668, 208, 14, 7);
  ctx.fill();
  ctx.fillStyle = player.boosting ? '#7df0ff' : PALETTE.boost;
  rr(ctx, 1040, 668, Math.max(8, 208 * player.boost), 14, 7);
  ctx.fill();
  // Standings, right side, compact.
  panel(ctx, 1088, 92, 176, 168);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('STANDINGS', 1104, 114);
  order.forEach((r, i) => {
    const y = 136 + i * 20;
    ctx.fillStyle = r.def.color;
    ctx.fillRect(1104, y - 9, 10, 10);
    ctx.fillStyle = r.def.isPlayer ? PALETTE.gold : PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(`${i + 1}. ${r.def.name}`, 1120, y);
    if (r.finished) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(fmtTime(r.finishTime), 1210, y);
    }
  });
  // Flash messages: FINAL LAP, LAP 2, wrong-way n/a — centre, big, brief.
  if (flash) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `800 44px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = flash === 'FINAL LAP' ? PALETTE.gold : PALETTE.text;
    ctx.fillText(flash, 640, 150);
    ctx.restore();
  }
  // Countdown lights, centre top.
  if (world.state === 'countdown') {
    const lit = world.countdown > 2.2 ? 0 : world.countdown > 1.2 ? 1 : world.countdown > 0.2 ? 2 : 3;
    panel(ctx, 520, 92, 240, 64);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(568 + i * 72, 124, 22, 0, Math.PI * 2);
      ctx.fillStyle = i < lit ? '#ff3b30' : '#3a4356';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.stroke();
    }
    if (lit === 3) {
      ctx.fillStyle = PALETTE.boost;
      ctx.font = `800 26px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('GO!', 640, 196);
    }
  }
  // Off-track warning.
  if (player.offTrack && world.state === 'race') {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `800 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOW DOWN!', 640, 690);
  }
}

function drawTitle(ctx, sel) {
  ctx.fillStyle = '#0d1626';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = '#1d3a5f';
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(1280, 430);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 4;
  ctx.setLineDash([30, 22]);
  ctx.beginPath();
  ctx.moveTo(60, 640);
  ctx.quadraticCurveTo(640, 480, 1220, 620);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 92px ${FONT}`;
  ctx.fillText('TIDEBREAK GP', 640, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText('Six cars. Three coasts. One checkered flag.', 640, 256);
  const items = ['QUICK RACE — one track, three laps', 'CHAMPIONSHIP — all three tracks, points'];
  items.forEach((label, i) => {
    const y = 360 + i * 64;
    if (sel === i) {
      ctx.fillStyle = 'rgba(255,211,77,0.16)';
      rr(ctx, 340, y - 34, 600, 52, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.stroke();
    }
    ctx.fillStyle = sel === i ? PALETTE.gold : PALETTE.text;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(label, 640, y);
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 17px ${FONT}`;
  ctx.fillText('Arrows / WASD drive  •  SPACE boost  •  P pause  •  M mute', 640, 520);
  ctx.fillText('↑ ↓ choose  •  ENTER start  •  click also works', 640, 550);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.font = `400 14px ${FONT}`;
  ctx.fillText('An original game — no commercial names, art or music.', 640, 690);
}

function drawCarSelect(ctx, cars, sel) {
  ctx.fillStyle = '#0d1626';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('PICK YOUR CAR', 640, 110);
  ctx.font = `400 18px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('← → to choose  •  ENTER to confirm', 640, 146);
  cars.forEach((car, i) => {
    const x = 190 + i * 300;
    const y = 210;
    if (sel === i) {
      ctx.fillStyle = 'rgba(255,211,77,0.14)';
      rr(ctx, x - 130, y - 30, 260, 300, 14);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Car silhouette, drawn large.
    ctx.save();
    ctx.translate(x, y + 90);
    ctx.rotate(0);
    ctx.scale(2.4, 2.4);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    if (car.shape === 'wedge') {
      ctx.moveTo(18, 0);
      ctx.lineTo(8, -10);
      ctx.lineTo(-18, -8);
      ctx.lineTo(-18, 8);
      ctx.lineTo(8, 10);
    } else if (car.shape === 'longnose') {
      ctx.moveTo(18, -5);
      ctx.lineTo(14, -10);
      ctx.lineTo(-10, -10);
      ctx.lineTo(-18, -6);
      ctx.lineTo(-18, 6);
      ctx.lineTo(-10, 10);
      ctx.lineTo(14, 10);
      ctx.lineTo(18, 5);
    } else if (car.shape === 'pickup') {
      ctx.moveTo(16, -10);
      ctx.lineTo(-18, -10);
      ctx.lineTo(-18, 10);
      ctx.lineTo(16, 10);
      ctx.lineTo(18, 6);
      ctx.lineTo(18, -6);
    } else {
      rr(ctx, -18, -10, 36, 20, 6);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(16,22,34,0.9)';
    ctx.fillRect(-2, -6, 12, 12);
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(car.name, x, y + 190);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText(car.blurb, x, y + 218);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`TOP ${Math.round(car.top * 268)} km/h   ACCEL ${Math.round(car.accel * 100)}   GRIP ${Math.round(car.grip * 100)}`, x, y + 244);
  });
}

function drawTrackSelect(ctx, tracks, sel) {
  ctx.fillStyle = '#0d1626';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('PICK YOUR TRACK', 640, 110);
  ctx.font = `400 18px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('← → to choose  •  ENTER to race  •  BACKSPACE to go back', 640, 146);
  tracks.forEach((t, i) => {
    const x = 190 + i * 300;
    const y = 210;
    if (sel === i) {
      ctx.fillStyle = 'rgba(255,211,77,0.14)';
      rr(ctx, x - 130, y - 30, 260, 320, 14);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Miniature of the circuit shape.
    ctx.save();
    ctx.translate(x, y + 90);
    ctx.scale(0.16, 0.16);
    ctx.strokeStyle = t.road;
    ctx.lineWidth = 60;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    t.points.forEach(([px, py], k) => {
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 8;
    ctx.setLineDash([20, 24]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(t.name, x, y + 240);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 15px ${FONT}`;
    ctx.fillText(t.place, x, y + 266);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 15px ${FONT}`;
    const words = t.blurb.split(' ');
    let line = '';
    let ly = y + 292;
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 26) {
        ctx.fillText(line.trim(), x, ly);
        ly += 20;
        line = w;
      } else line += ' ' + w;
    }
    ctx.fillText(line.trim(), x, ly);
  });
}

function drawResults(ctx, world, champ) {
  ctx.fillStyle = 'rgba(6,10,18,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const results = world.results;
  const lead = results[0].time;
  panel(ctx, 240, 60, 800, 600);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText('RACE COMPLETE', 640, 120);
  const playerRow = results.find((r) => r.isPlayer);
  const playerPos = results.indexOf(playerRow) + 1;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(`YOU finished ${playerPos}${playerPos === 1 ? 'ST' : playerPos === 2 ? 'ND' : playerPos === 3 ? 'RD' : 'TH'} — ${fmtTime(playerRow.time)}`, 640, 156);
  // Table header.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('POS', 280, 200);
  ctx.fillText('DRIVER', 340, 200);
  ctx.fillText('TIME', 640, 200);
  ctx.fillText('GAP', 800, 200);
  ctx.fillText('PTS', 920, 200);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(280, 210, 720, 1);
  results.forEach((r, i) => {
    const y = 244 + i * 44;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,211,77,0.12)';
      rr(ctx, 268, y - 26, 744, 38, 8);
      ctx.fill();
    }
    ctx.fillStyle = r.color;
    ctx.fillRect(280, y - 12, 14, 14);
    ctx.fillStyle = i === 0 ? PALETTE.gold : PALETTE.text;
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText(`${i + 1}`, 304, y + 2);
    ctx.fillStyle = r.isPlayer ? PALETTE.gold : PALETTE.text;
    ctx.fillText(r.name, 340, y + 2);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 20px ${FONT}`;
    ctx.fillText(fmtTime(r.time), 640, y + 2);
    ctx.fillText(fmtGap(r.time, lead), 800, y + 2);
    ctx.fillText(String(r.points), 920, y + 2);
  });
  if (champ) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText('CHAMPIONSHIP', 280, 540);
    const order = [...champ].sort((a, b) => b.pts - a.pts);
    order.slice(0, 3).forEach((c, i) => {
      ctx.fillStyle = c.isPlayer ? PALETTE.gold : PALETTE.text;
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(`${i + 1}. ${c.name} — ${c.pts} pts`, 340, 566 + i * 24);
    });
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 17px ${FONT}`;
  ctx.fillText(champ ? 'ENTER — next race in the championship' : 'ENTER — race again  •  BACKSPACE — title', 640, 636);
}

/** Draw one frame. `ui` carries the menu state; `world` is null on menus. */
export function render(ctx, canvas, ui, world, order, flash) {
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const ox = (canvas.width - FIELD.width * scale) / 2;
  const oy = (canvas.height - FIELD.height * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a0f18';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  if (ui.screen === SCREEN_TITLE) drawTitle(ctx, ui.menuSel);
  else if (ui.screen === SCREEN_CAR) drawCarSelect(ctx, ui.cars, ui.carSel);
  else if (ui.screen === SCREEN_TRACK) drawTrackSelect(ctx, ui.tracks, ui.trackSel);
  else if (world) {
    drawTrack(ctx, world.track, world);
    for (const r of world.racers) drawCar(ctx, r);
    drawHUD(ctx, world, order, flash);
    if (world.state === 'results') drawResults(ctx, world, ui.champ);
    if (ui.paused) {
      ctx.fillStyle = 'rgba(6,10,18,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 48px ${FONT}`;
      ctx.fillText('PAUSED', 640, 350);
      ctx.font = `400 18px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('P to resume  •  M mute', 640, 390);
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export { fmtTime, POINTS };
