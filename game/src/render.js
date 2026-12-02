// DUSTLINE RUSH — all canvas drawing: track, cars, dust, HUD, minimap
// and the title / countdown / pause / results screens.
// Browser-only: main.js calls into here; the headless stager never imports it.

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, TOTAL_LAPS, TRACK_HALF_WIDTH,
  KMH_PER_UNIT, PLAYER_CARS, fmtTime, clamp,
} from './config.js';

function sandPattern(ctx) {
  // Cheap procedural sand: warm base plus a fixed scatter of darker dots
  // baked once into an offscreen tile so the frame cost stays flat.
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 256;
  const t = tile.getContext('2d');
  t.fillStyle = '#e2c184';
  t.fillRect(0, 0, 256, 256);
  let s = 987654321;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < 900; i++) {
    const v = 150 + Math.floor(rnd() * 70);
    t.fillStyle = `rgba(${v}, ${Math.floor(v * 0.78)}, ${Math.floor(v * 0.45)}, 0.5)`;
    t.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  return ctx.createPattern(tile, 'repeat');
}

let sand = null;

export function drawWorld(ctx, race, cam) {
  if (!sand) sand = sandPattern(ctx);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = sand;
  ctx.fillRect(cam.x - 40, cam.y - 40, VIEW_W + 80, VIEW_H + 80);

  drawDecor(ctx, race);
  drawTrack(ctx, race);
  drawBoostPads(ctx, race);
  drawStartLine(ctx, race);
  drawDust(ctx, race);
  for (const car of race.racers) drawCar(ctx, car);
  ctx.restore();
}

function drawDecor(ctx, race) {
  const track = race.track;
  for (const d of track.decor) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    const s = d.size;
    if (d.kind === 'cactus') {
      ctx.fillStyle = '#3f8f4f';
      ctx.fillRect(-4 * s, -26 * s, 8 * s, 30 * s);
      ctx.fillRect(-16 * s, -16 * s, 8 * s, 12 * s);
      ctx.fillRect(8 * s, -20 * s, 8 * s, 12 * s);
      ctx.fillRect(-16 * s, -16 * s, 20 * s, 6 * s);
      ctx.fillRect(8 * s, -20 * s, 20 * s, 6 * s);
      ctx.fillStyle = '#2c6b38';
      ctx.fillRect(-2 * s, -26 * s, 3 * s, 30 * s);
    } else if (d.kind === 'rock') {
      ctx.fillStyle = '#a08a6a';
      ctx.beginPath();
      ctx.moveTo(-14 * s, 6 * s);
      ctx.lineTo(-8 * s, -10 * s);
      ctx.lineTo(8 * s, -12 * s);
      ctx.lineTo(15 * s, 4 * s);
      ctx.lineTo(6 * s, 10 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c4ac86';
      ctx.beginPath();
      ctx.moveTo(-8 * s, -10 * s);
      ctx.lineTo(8 * s, -12 * s);
      ctx.lineTo(4 * s, -2 * s);
      ctx.closePath();
      ctx.fill();
    } else if (d.kind === 'tuft') {
      ctx.strokeStyle = '#7da05c';
      ctx.lineWidth = 2;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(k * 4 * s, 0);
        ctx.quadraticCurveTo(k * 6 * s, -12 * s, k * 9 * s, -16 * s);
        ctx.stroke();
      }
    } else if (d.kind === 'oasis') {
      // Sand ring first, water on top — both with normal compositing so the
      // ring stays visible over the desert underneath.
      ctx.fillStyle = '#e8d193';
      ctx.beginPath();
      ctx.ellipse(0, 0, 78 * s, 46 * s, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5fb7c9';
      ctx.beginPath();
      ctx.ellipse(0, 0, 62 * s, 34 * s, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7fd0de';
      ctx.beginPath();
      ctx.ellipse(-8 * s, -4 * s, 40 * s, 20 * s, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'palm') {
      ctx.strokeStyle = '#8a6a42';
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6 * s, -18 * s, 14 * s, -30 * s);
      ctx.stroke();
      ctx.strokeStyle = '#3f8f4f';
      ctx.lineWidth = 3 * s;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(14 * s, -30 * s);
        ctx.quadraticCurveTo(
          14 * s + Math.cos(a) * 22 * s,
          -30 * s + Math.sin(a) * 22 * s - 8 * s,
          14 * s + Math.cos(a) * 30 * s,
          -30 * s + Math.sin(a) * 30 * s + 6 * s,
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function strokeCentreline(ctx, track, width, style) {
  const pts = track.points;
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
}

function drawTrack(ctx, race) {
  const track = race.track;
  // Sandy shoulder, then asphalt, then a pale centre dash.
  strokeCentreline(ctx, track, TRACK_HALF_WIDTH * 2 + 26, '#c9a86a');
  strokeCentreline(ctx, track, TRACK_HALF_WIDTH * 2, '#4a4640');
  strokeCentreline(ctx, track, TRACK_HALF_WIDTH * 2 - 14, '#55504a');
  ctx.setLineDash([26, 34]);
  strokeCentreline(ctx, track, 5, 'rgba(240, 230, 200, 0.55)');
  ctx.setLineDash([]);
  // Edge lines.
  const pts = track.points;
  ctx.strokeStyle = '#e8e2d2';
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const h = track.headings[i];
      const x = pts[i][0] + -Math.sin(h) * TRACK_HALF_WIDTH * side;
      const y = pts[i][1] + Math.cos(h) * TRACK_HALF_WIDTH * side;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
}

function drawBoostPads(ctx, race) {
  const track = race.track;
  for (const pad of track.boosts) {
    const p = track.points[pad.index];
    const h = track.headings[pad.index];
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(h);
    ctx.fillStyle = 'rgba(64, 224, 255, 0.85)';
    ctx.fillRect(-pad.radius, -TRACK_HALF_WIDTH + 12, pad.radius * 2, TRACK_HALF_WIDTH * 2 - 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 22 - 8, -34);
      ctx.lineTo(k * 22 + 10, 0);
      ctx.lineTo(k * 22 - 8, 34);
      ctx.lineTo(k * 22 - 22, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStartLine(ctx, race) {
  const track = race.track;
  const p = track.points[0];
  const h = track.headings[0];
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(h);
  const cell = 14;
  for (let r = -5; r < 5; r++) {
    for (let c = -1; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f5f5f5';
      ctx.fillRect(c * cell * 2, r * cell, cell * 2, cell);
    }
  }
  ctx.restore();
}

function drawDust(ctx, race) {
  for (const p of race.dustParticles) {
    const a = clamp(p.life / p.max, 0, 1) * 0.45;
    ctx.fillStyle = `rgba(214, 186, 138, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.max * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(-20, -11, 44, 26);
  // Body.
  ctx.fillStyle = car.dark;
  ctx.fillRect(-22, -13, 44, 26);
  ctx.fillStyle = car.color;
  ctx.fillRect(-20, -11, 40, 22);
  // Nose + cabin.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.moveTo(20, -11);
  ctx.lineTo(28, 0);
  ctx.lineTo(20, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d2733';
  ctx.fillRect(-6, -8, 14, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-4, -8, 5, 16);
  // Rear wing and wheels.
  ctx.fillStyle = car.dark;
  ctx.fillRect(-24, -13, 5, 26);
  ctx.fillStyle = '#141414';
  ctx.fillRect(-14, -14, 10, 5);
  ctx.fillRect(-14, 9, 10, 5);
  ctx.fillRect(10, -14, 10, 5);
  ctx.fillRect(10, 9, 10, 5);
  if (car.boosting) {
    ctx.fillStyle = 'rgba(90, 220, 255, 0.8)';
    ctx.beginPath();
    ctx.moveTo(-24, -7);
    ctx.lineTo(-40 - Math.random() * 10, 0);
    ctx.lineTo(-24, 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Name tag for rivals so the player can tell them apart at a glance.
  if (!car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - 26);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(car.name).width + 12;
    ctx.fillRect(-w / 2, -11, w, 16);
    ctx.fillStyle = '#fff';
    ctx.fillText(car.name, 0, 2);
    ctx.restore();
  }
}

export function drawHUD(ctx, race) {
  const p = race.player;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Top-left: lap / position / time.
  ctx.fillStyle = 'rgba(12, 10, 8, 0.62)';
  roundRect(ctx, 14, 12, 250, 96, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 28, 44);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`POS ${p.place}/${race.racers.length}`, 28, 74);
  ctx.fillStyle = '#fff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`TIME ${fmtTime(race.time)}`, 28, 98);
  ctx.fillText(`BEST ${fmtTime(p.bestLap)}`, 150, 98);

  // Top-right: minimap.
  drawMinimap(ctx, race, VIEW_W - 214, 12, 200, 132);

  // Bottom-right: big speedo + surface status.
  const kmh = Math.round(Math.abs(p.speed) * KMH_PER_UNIT);
  ctx.fillStyle = 'rgba(12, 10, 8, 0.62)';
  roundRect(ctx, VIEW_W - 214, VIEW_H - 108, 200, 94, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), VIEW_W - 58, VIEW_H - 46);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('km/h', VIEW_W - 28, VIEW_H - 46);
  const status = p.boosting ? 'BOOST!' : p.offTrack ? 'OFF TRACK' : 'ON TRACK';
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = p.boosting ? '#5adcff' : p.offTrack ? '#ff8a5d' : '#7dff6a';
  ctx.fillText(status, VIEW_W - 114, VIEW_H - 24);

  // Countdown lights, drawn over the world.
  if (race.state === 'countdown') {
    const lit = 3 - Math.floor(race.countdown);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(VIEW_W / 2 - 70 + i * 70, 130, 26, 0, Math.PI * 2);
      ctx.fillStyle = i < lit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (lit <= 0) {
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillStyle = '#7dff6a';
      ctx.textAlign = 'center';
      ctx.fillText('GO!', VIEW_W / 2, 230);
    }
  }
  ctx.restore();
}

function drawMinimap(ctx, race, x, y, w, h) {
  const track = race.track;
  ctx.fillStyle = 'rgba(12, 10, 8, 0.62)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  const sx = (w - 16) / WORLD_W;
  const sy = (h - 16) / WORLD_H;
  ctx.save();
  ctx.translate(x + 8, y + 8);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.points.forEach((pt, i) => {
    const px = pt[0] * sx;
    const py = pt[1] * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.racers) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(car.x * sx, car.y * sy, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function dimScreen(ctx) {
  ctx.fillStyle = 'rgba(10, 8, 6, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawTitle(ctx, race, selected, buttons) {
  dimScreen(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('DUSTLINE RUSH', VIEW_W / 2, 108);
  ctx.fillStyle = '#fff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Top-down desert circuit racing — 3 laps, 4 cars, no mercy.', VIEW_W / 2, 146);

  // Car cards.
  PLAYER_CARS.forEach((car, i) => {
    const bx = VIEW_W / 2 - 480 + i * 330;
    const by = 190;
    const bw = 300;
    const bh = 210;
    const sel = selected === i;
    ctx.fillStyle = sel ? 'rgba(255, 210, 62, 0.22)' : 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, bx, by, bw, bh, 14);
    ctx.fill();
    ctx.strokeStyle = sel ? '#ffd23e' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = sel ? 4 : 2;
    ctx.stroke();
    // Card car, drawn facing right.
    ctx.save();
    ctx.translate(bx + bw / 2, by + 74);
    ctx.fillStyle = car.dark;
    ctx.fillRect(-52, -26, 104, 52);
    ctx.fillStyle = car.color;
    ctx.fillRect(-48, -22, 96, 44);
    ctx.fillStyle = '#1d2733';
    ctx.fillRect(-12, -16, 32, 32);
    ctx.fillStyle = car.dark;
    ctx.fillRect(-56, -26, 10, 52);
    ctx.fillStyle = '#141414';
    ctx.fillRect(-32, -30, 20, 10);
    ctx.fillRect(-32, 20, 20, 10);
    ctx.fillRect(24, -30, 20, 10);
    ctx.fillRect(24, 20, 20, 10);
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(car.name, bx + bw / 2, by + 148);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#e8e2d2';
    ctx.fillText(car.blurb, bx + bw / 2, by + 176);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(
      `TOP ${Math.round(car.topSpeed * KMH_PER_UNIT)} km/h  ·  ACC ${car.accel}  ·  GRIP ${car.grip}`,
      bx + bw / 2,
      by + 198,
    );
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Press ${i + 1}`, bx + bw / 2, by + 26);
  });

  // START button + hints.
  const st = buttons.start;
  ctx.fillStyle = '#ffd23e';
  roundRect(ctx, st.x, st.y, st.w, st.h, 12);
  ctx.fill();
  ctx.fillStyle = '#1a1408';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('START RACE', VIEW_W / 2, st.y + 42);
  ctx.fillStyle = '#fff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('W / ↑ accelerate · S / ↓ brake / reverse · Space handbrake drift · P pause · M mute · R restart', VIEW_W / 2, 560);
  ctx.fillStyle = '#e8e2d2';
  ctx.fillText('Click a card or press 1–3 to pick your car. Player starts last on the grid.', VIEW_W / 2, 590);
  ctx.restore();
}

export function drawPause(ctx, buttons) {
  dimScreen(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 250);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Take a breath. The desert waits.', VIEW_W / 2, 292);
  const rs = buttons.resume;
  ctx.fillStyle = '#ffd23e';
  roundRect(ctx, rs.x, rs.y, rs.w, rs.h, 12);
  ctx.fill();
  ctx.fillStyle = '#1a1408';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('RESUME  (P)', VIEW_W / 2, rs.y + 38);
  ctx.restore();
}

export function drawResults(ctx, race, buttons) {
  dimScreen(ctx);
  const order = [...race.racers].sort((a, b) => a.place - b.place);
  const p = race.player;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = p.place === 1 ? '#7dff6a' : '#fff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText(p.place === 1 ? 'YOU WIN!' : `P${p.place} — RACE OVER`, VIEW_W / 2, 120);
  ctx.fillStyle = '#fff';
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText(
    `Your time ${fmtTime(p.finishTime)}   ·   Best lap ${fmtTime(p.bestLap)}   ·   Last lap ${fmtTime(p.lastLap)}`,
    VIEW_W / 2,
    162,
  );
  order.forEach((r, i) => {
    const y = 220 + i * 52;
    const isP = r.isPlayer;
    ctx.fillStyle = isP ? 'rgba(255, 210, 62, 0.2)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, VIEW_W / 2 - 320, y - 30, 640, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${r.name}`, VIEW_W / 2 - 300, y);
    ctx.textAlign = 'center';
    ctx.fillText(r.spec.name, VIEW_W / 2, y);
    ctx.textAlign = 'right';
    ctx.fillText(fmtTime(r.finishTime), VIEW_W / 2 + 300, y);
  });
  const again = buttons.again;
  ctx.fillStyle = '#ffd23e';
  roundRect(ctx, again.x, again.y, again.w, again.h, 12);
  ctx.fill();
  ctx.fillStyle = '#1a1408';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RACE AGAIN  (R)', VIEW_W / 2, again.y + 38);
  ctx.restore();
}

export function cameraFor(player) {
  return {
    x: clamp(player.x - VIEW_W / 2, -60, WORLD_W - VIEW_W + 60),
    y: clamp(player.y - VIEW_H / 2, -60, WORLD_H - VIEW_H + 60),
  };
}
