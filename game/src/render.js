// DUSTLINE RUSH — everything the eye sees: the desert circuit, the cars,
// the dust, and the HUD (lap counter, speed, position, minimap, countdown,
// title and results screens). The camera follows the player with a lookahead.
import { CARS, TOTAL_LAPS } from './config.js';
import { CAR_LENGTH, CAR_WIDTH } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

function fmtTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function kmh(speed) {
  return Math.max(0, Math.round(Math.abs(speed) * 0.42));
}

export function createRenderer(canvas, track) {
  const ctx = canvas.getContext('2d');
  let viewW = 0;
  let viewH = 0;
  let scale = 1;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.max(0.62, Math.min(1.15, viewW / 1280));
  }
  resize();
  window.addEventListener('resize', resize);

  function drawCarShape(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.fillRect(-CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH);
    // Body: a long nose, a cabin, a spoiler — one silhouette per livery.
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.moveTo(-CAR_LENGTH / 2, -CAR_WIDTH / 2 + 3);
    ctx.lineTo(CAR_LENGTH / 2 - 8, -CAR_WIDTH / 2);
    ctx.lineTo(CAR_LENGTH / 2, -CAR_WIDTH / 2 + 5);
    ctx.lineTo(CAR_LENGTH / 2, CAR_WIDTH / 2 - 5);
    ctx.lineTo(CAR_LENGTH / 2 - 8, CAR_WIDTH / 2);
    ctx.lineTo(-CAR_LENGTH / 2, CAR_WIDTH / 2 - 3);
    ctx.closePath();
    ctx.fill();
    // Spoiler and cabin.
    ctx.fillStyle = car.spec.trim;
    ctx.fillRect(-CAR_LENGTH / 2 - 1, -CAR_WIDTH / 2 - 2, 5, CAR_WIDTH + 4);
    ctx.fillStyle = 'rgba(20,24,32,0.85)';
    ctx.fillRect(-2, -CAR_WIDTH / 2 + 4, 12, CAR_WIDTH - 8);
    // Headlights and boost glow.
    ctx.fillStyle = '#fff8c9';
    ctx.fillRect(CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 2, 2, 4);
    ctx.fillRect(CAR_LENGTH / 2 - 2, CAR_WIDTH / 2 - 6, 2, 4);
    if (car.boost > 0) {
      ctx.fillStyle = 'rgba(255,180,60,0.85)';
      ctx.beginPath();
      ctx.moveTo(-CAR_LENGTH / 2 - 2, -6);
      ctx.lineTo(-CAR_LENGTH / 2 - 16 - Math.random() * 10, 0);
      ctx.lineTo(-CAR_LENGTH / 2 - 2, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTrack(camX, camY) {
    const pts = track.centreline;
    // Sand.
    ctx.fillStyle = '#c99a5b';
    ctx.fillRect(camX - 80, camY - 80, viewW / scale + 160, viewH / scale + 160);
    // Speckles of dust and pebbles.
    ctx.fillStyle = 'rgba(120,80,40,0.25)';
    for (const d of track.dust) {
      if (Math.abs(d.x - (camX + viewW / scale / 2)) > viewW / scale || Math.abs(d.y - (camY + viewH / scale / 2)) > viewH / scale) continue;
      ctx.fillRect(d.x, d.y, d.s * 3, d.s * 3);
    }
    // Grass infield patches (the oasis corners) — flat colour, no assets.
    ctx.fillStyle = '#7fae5a';
    ctx.beginPath();
    ctx.ellipse(1250, 880, 420, 300, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(700, 1150, 220, 150, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Asphalt: wide dark stroke, then a narrower lighter inner stroke, then the centre dashes.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = '#3a3d46';
    ctx.lineWidth = track.width;
    ctx.stroke();
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = '#43464f';
    ctx.lineWidth = track.width - 10;
    ctx.stroke();
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = '#f2efe6';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Red-white curbs on the outer edge.
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = '#c93a2e';
    ctx.lineWidth = track.width + 12;
    ctx.globalAlpha = 0.9;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = '#3a3d46';
    ctx.lineWidth = track.width;
    ctx.stroke();
    // Start / finish line: checkers across the road at index 0.
    const s = pts[0];
    const nx = Math.cos(s.angle + Math.PI / 2);
    const ny = Math.sin(s.angle + Math.PI / 2);
    const cell = track.width / 8;
    for (let row = -4; row < 4; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        const dark = (row + col) % 2 === 0;
        ctx.fillStyle = dark ? '#141414' : '#f5f5f5';
        const cx = s.x + nx * row * cell + Math.cos(s.angle) * (col * 9 - 9);
        const cy = s.y + ny * row * cell + Math.sin(s.angle) * (col * 9 - 9);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(s.angle);
        ctx.fillRect(-4.5, -cell / 2, 9, cell);
        ctx.restore();
      }
    }
    // Boost pads: chevrons of amber light.
    for (const pad of track.boostPads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.fillStyle = 'rgba(255,176,32,0.9)';
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(-14 + k * 26, -30);
        ctx.lineTo(2 + k * 26, 0);
        ctx.lineTo(-14 + k * 26, 30);
        ctx.lineTo(-4 + k * 26, 30);
        ctx.lineTo(12 + k * 26, 0);
        ctx.lineTo(-4 + k * 26, -30);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // Scenery: cacti, rocks, tyre stacks by the corners.
    for (const c of track.cacti) {
      ctx.strokeStyle = '#3f7d3a';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x, c.y - 26 * c.s);
      ctx.moveTo(c.x, c.y - 12 * c.s);
      ctx.lineTo(c.x - 10 * c.s, c.y - 12 * c.s);
      ctx.lineTo(c.x - 10 * c.s, c.y - 20 * c.s);
      ctx.moveTo(c.x, c.y - 16 * c.s);
      ctx.lineTo(c.x + 10 * c.s, c.y - 16 * c.s);
      ctx.lineTo(c.x + 10 * c.s, c.y - 24 * c.s);
      ctx.stroke();
    }
    ctx.fillStyle = '#8d8578';
    for (const r of track.rocks) {
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 9 * r.s, 6 * r.s, r.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      ctx.fillStyle = `rgba(214,178,128,${(p.life / p.max) * 0.55})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.max), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawMinimap(race, player) {
    const mw = 190;
    const mh = 118;
    const mx = viewW - mw - 16;
    const my = viewH - mh - 16;
    const sx = mw / 2600;
    const sy = mh / 1700;
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.roundRect(mx - 8, my - 8, mw + 16, mh + 16, 10);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#5a5f6e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    track.centreline.forEach((p, i) => {
      const x = mx + p.x * sx;
      const y = my + p.y * sy;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of race.state.cars) {
      ctx.fillStyle = car.isPlayer ? '#ffcf3d' : car.spec.color;
      ctx.beginPath();
      ctx.arc(mx + car.x * sx, my + car.y * sy, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function panel(x, y, w, h, alpha = 0.82) {
    ctx.fillStyle = `rgba(16,18,26,${alpha})`;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function drawHud(race, position, muted) {
    const { player, time } = race.state;
    // Lap counter, top left.
    panel(14, 14, 210, 86);
    ctx.fillStyle = '#ffcf3d';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 28, 48);
    ctx.fillStyle = '#fff';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(`POS ${position}/4    TIME ${fmtTime(time)}`, 28, 74);
    ctx.fillText(`BEST LAP ${fmtTime(player.bestLap)}`, 28, 92);
    // Speed readout, bottom left — big, impossible to miss.
    panel(14, viewH - 108, 220, 94);
    ctx.fillStyle = '#fff';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillText(String(kmh(player.speed)), 30, viewH - 48);
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillStyle = '#ffcf3d';
    ctx.fillText('km/h', 118, viewH - 48);
    ctx.fillStyle = player.offTrack ? '#ff7a5c' : '#9fe08a';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(player.offTrack ? 'OFF TRACK — SLOW' : (player.boost > 0 ? 'BOOST!' : 'ON TRACK'), 30, viewH - 26);
    // Message flash (boost / lap).
    if (race.state.message && time < race.state.messageUntil) {
      ctx.font = '800 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb020';
      ctx.fillText(race.state.message, viewW / 2, 120);
      ctx.textAlign = 'left';
    }
    // Mute + pause hints, top right.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(muted ? 'M — sound OFF' : 'M — mute   P — pause', viewW - 16, 30);
    ctx.textAlign = 'left';
    drawMinimap(race, player);
  }

  function drawCountdown(secondsLeft) {
    const n = Math.ceil(secondsLeft);
    ctx.save();
    ctx.textAlign = 'center';
    // Three lights.
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(viewW / 2 - 70 + i * 70, viewH / 2 - 110, 24, 0, Math.PI * 2);
      ctx.fillStyle = i < 3 - n + 1 && n <= 3 ? '#ff3b30' : '#3a3d46';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.font = '800 92px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 8;
    const label = n > 0 ? String(n) : 'GO!';
    ctx.strokeText(label, viewW / 2, viewH / 2 + 40);
    ctx.fillText(label, viewW / 2, viewH / 2 + 40);
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Hold W / ↑ to launch — brake early for the hairpins', viewW / 2, viewH / 2 + 84);
    ctx.restore();
  }

  function drawTitle(carIndex, bestMs) {
    ctx.fillStyle = 'rgba(12,10,8,0.72)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf3d';
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.fillText('DUSTLINE RUSH', viewW / 2, 120);
    ctx.fillStyle = '#fff';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText('Three laps of desert circuit. Brake early, cut the dust, beat Vex, Mira and Kobo.', viewW / 2, 158);
    // Car cards — click one, or press 1 / 2 / 3.
    const cardW = 250;
    const gap = 24;
    const total = cardW * 3 + gap * 2;
    const startX = (viewW - total) / 2;
    const cardY = 210;
    const cardH = 210;
    const boxes = [];
    CARS.forEach((car, i) => {
      const x = startX + i * (cardW + gap);
      boxes.push({ x, y: cardY, w: cardW, h: cardH, index: i });
      ctx.fillStyle = i === carIndex ? 'rgba(255,207,61,0.22)' : 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.roundRect(x, cardY, cardW, cardH, 14);
      ctx.fill();
      ctx.strokeStyle = i === carIndex ? '#ffcf3d' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = i === carIndex ? 3 : 1.5;
      ctx.stroke();
      // Car silhouette, drawn big.
      ctx.save();
      ctx.translate(x + cardW / 2, cardY + 74);
      ctx.scale(2.4, 2.4);
      ctx.rotate(0);
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.moveTo(-18, -7);
      ctx.lineTo(10, -10);
      ctx.lineTo(18, -5);
      ctx.lineTo(18, 5);
      ctx.lineTo(10, 10);
      ctx.lineTo(-18, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(20,24,32,0.85)';
      ctx.fillRect(-2, -6, 12, 12);
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.fillText(car.name, x + cardW / 2, cardY + 138);
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillStyle = '#ffd98a';
      ctx.fillText(`Top ${Math.round(car.topSpeed * 0.42)} km/h`, x + cardW / 2, cardY + 164);
      ctx.fillStyle = '#cfd3dd';
      ctx.fillText(car.blurb, x + cardW / 2, cardY + 188);
    });
    ctx.fillStyle = '#fff';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText('Click a car, then press ENTER or click START', viewW / 2, cardY + cardH + 52);
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillStyle = '#cfd3dd';
    ctx.fillText('Drive: W A S D or arrow keys  •  S: brake / reverse  •  Space: handbrake  •  P: pause  •  R: restart  •  M: mute', viewW / 2, cardY + cardH + 84);
    if (bestMs > 0) {
      ctx.fillStyle = '#ffcf3d';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText(`Your best race: ${fmtTime(bestMs / 1000)}`, viewW / 2, cardY + cardH + 114);
    }
    // START button box, so clicks can find it.
    const bw = 260;
    const bh = 56;
    const bx = viewW / 2 - bw / 2;
    const by = cardY + cardH + 140;
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('▶  START RACE', viewW / 2, by + 37);
    ctx.textAlign = 'left';
    return { boxes, startButton: { x: bx, y: by, w: bw, h: bh } };
  }

  function drawResults(race, position) {
    const { player, results } = race.state;
    ctx.fillStyle = 'rgba(12,10,8,0.78)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf3d';
    ctx.font = '800 56px system-ui, sans-serif';
    ctx.fillText(position === 1 ? '🏆 YOU WIN!' : `FINISH — P${position}`, viewW / 2, 130);
    ctx.fillStyle = '#fff';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(`Total time ${fmtTime(player.finishTime)}   •   Best lap ${fmtTime(player.bestLap)}`, viewW / 2, 172);
    // Standings, in finish order.
    const order = [...results].sort((a, b) => a.finishTime - b.finishTime);
    const others = race.state.cars.filter((c) => !c.finished).sort((a, b) => b.progress - a.progress);
    const rows = [...order, ...others];
    ctx.font = '700 24px system-ui, sans-serif';
    rows.forEach((car, i) => {
      const y = 230 + i * 44;
      ctx.fillStyle = car.isPlayer ? '#ffcf3d' : '#fff';
      ctx.fillText(
        `${i + 1}.  ${car.name} — ${car.spec.name}   ${car.finished ? fmtTime(car.finishTime) : 'still racing'}`,
        viewW / 2, y,
      );
    });
    ctx.fillStyle = '#cfd3dd';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('Press R or click to race again — try another car (keys 1 / 2 / 3 on the title screen).', viewW / 2, 240 + rows.length * 44);
    ctx.textAlign = 'left';
  }

  return {
    resize,
    /** Paint one frame. Returns the title screen's clickable boxes. */
    draw(race, screen, carIndex, bestMs, muted) {
      const { player } = race.state;
      const lookX = player.x + Math.cos(player.angle) * 90;
      const lookY = player.y + Math.sin(player.angle) * 90;
      const camX = lookX - viewW / scale / 2;
      const camY = lookY - viewH / scale / 2;
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(-camX, -camY);
      drawTrack(camX, camY);
      drawParticles(race.state.particles);
      // Rivals behind, player on top.
      for (const car of race.state.cars) if (!car.isPlayer) drawCarShape(car);
      drawCarShape(player);
      ctx.restore();
      let boxes = null;
      if (screen === SCREEN_TITLE) boxes = drawTitle(carIndex, bestMs);
      else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        const position = race.positionOf(player);
        drawHud(race, position, muted);
        if (race.state.phase === 'countdown') drawCountdown(race.state.countdown);
        if (screen === SCREEN_PAUSED) {
          ctx.fillStyle = 'rgba(12,10,8,0.6)';
          ctx.fillRect(0, 0, viewW, viewH);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fff';
          ctx.font = '800 52px system-ui, sans-serif';
          ctx.fillText('PAUSED', viewW / 2, viewH / 2);
          ctx.font = '600 20px system-ui, sans-serif';
          ctx.fillText('P or click to resume — R to restart', viewW / 2, viewH / 2 + 40);
          ctx.textAlign = 'left';
        }
      } else if (screen === SCREEN_RESULTS) {
        drawResults(race, race.positionOf(player));
      }
      return boxes;
    },
  };
}
