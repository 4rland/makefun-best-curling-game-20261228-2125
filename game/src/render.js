// Sunbreak Curling Club — canvas rendering. Bright midday at a lakeside club:
// pale-blue pebbled ice on a sun-warmed wooden deck, a big blue/white/yellow/
// red house, coral and teal granite stones, and a HUD that always shows the
// END, the HAMMER and the SCORE in large type. Everything is drawn with
// canvas primitives — no images, no fonts to load, no network.
import { W, H, SHEET, HACK, HOUSE, HOG_X, BACK_X, STONE_R, ENDS, STONES_PER_END, TEAMS } from './main.js';

const INK = '#173a3f';
const CREAM = '#fff8e6';

// Deterministic pseudo-random for ice pebbling and deck grain, so every
// frame (and every screenshot) shows the same sheet.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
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

function pill(ctx, x, y, w, h, fill) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(23,58,63,.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawBackdrop(ctx, game) {
  // Sunlit deck boards around the sheet, lake glints along the very top.
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#ffe3a3');
  grad.addColorStop(0.55, '#f7c873');
  grad.addColorStop(1, '#e8a95c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  const rnd = seeded(77);
  ctx.strokeStyle = 'rgba(146,90,32,.35)';
  ctx.lineWidth = 2;
  for (let y = 138; y < H; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y + rnd() * 3);
    ctx.lineTo(W, y + rnd() * 3);
    ctx.stroke();
  }
  // Palm-frond shadows sweeping in from the corners.
  ctx.save();
  ctx.strokeStyle = 'rgba(38,110,74,.30)';
  ctx.lineCap = 'round';
  for (const [cx, cy, flip] of [[-30, 120, 1], [1310, 96, -1], [-20, 730, 1]]) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 0.9 * flip + (flip > 0 ? -0.2 : Math.PI + 0.2);
      ctx.lineWidth = 9 - i * 0.7;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(
        cx + Math.cos(a) * 150, cy + Math.sin(a) * 90 - 26,
        cx + Math.cos(a) * 270, cy + Math.sin(a) * 150 + 44);
      ctx.stroke();
    }
  }
  ctx.restore();
  // The sun, top-left, with slow rays.
  ctx.save();
  ctx.translate(58, 58);
  ctx.rotate(game.time * 0.05);
  ctx.fillStyle = 'rgba(255,183,49,.55)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(34, -6); ctx.lineTo(56, 0); ctx.lineTo(34, 6);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(58, 58, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#ffb731';
  ctx.fill();
  ctx.strokeStyle = '#e07f13';
  ctx.lineWidth = 4;
  ctx.stroke();
}

function drawHud(ctx, game) {
  // Cream scoreboard bar: club name, then END / HAMMER / SCORE, huge.
  roundRect(ctx, 96, 14, W - 112, 116, 18);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.strokeStyle = 'rgba(146,90,32,.5)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 31px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('SUNBREAK', 118, 48);
  ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#b23a1d';
  ctx.fillText('CURLING CLUB', 119, 82);
  ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#7a5a28';
  ctx.fillText('lakeside sheet · est. today', 119, 108);

  // END pill
  pill(ctx, 330, 30, 196, 84, '#e8f6f7');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5b7d80';
  ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('END', 428, 52);
  ctx.fillStyle = INK;
  ctx.font = '900 46px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${Math.min(game.end, ENDS)} / ${ENDS}`, 428, 90);

  // HAMMER pill, tinted with the hammer team's colour, mallet drawn by hand.
  const hammerTeam = TEAMS[game.hammer];
  pill(ctx, 542, 30, 252, 84, hammerTeam.light);
  ctx.fillStyle = '#5b4a3a';
  ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('HAMMER', 668, 52);
  ctx.fillStyle = hammerTeam.dark;
  ctx.font = '900 40px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(hammerTeam.name, 650, 90);
  drawMallet(ctx, 748, 88, hammerTeam.dark);

  // SCORE pill: CORAL 4 — 3 TEAL, the biggest numbers on screen.
  pill(ctx, 810, 30, 438, 84, '#173a3f');
  ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('SCORE', 1029, 50);
  ctx.font = '900 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = TEAMS[0].light;
  ctx.textAlign = 'right';
  ctx.fillText('CORAL', 962, 90);
  ctx.fillStyle = TEAMS[1].light;
  ctx.textAlign = 'left';
  ctx.fillText('TEAL', 1096, 90);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${game.scores[0]}–${game.scores[1]}`, 1029, 90);
}

function drawMallet(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-4, -4, 8, 34);
  ctx.fillStyle = color;
  roundRect(ctx, -17, -22, 34, 20, 5);
  ctx.fill();
  ctx.restore();
}

function drawSheet(ctx, game) {
  // Ice slab with a soft shadow on the deck.
  ctx.save();
  ctx.shadowColor = 'rgba(90,45,0,.35)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 26);
  const ice = ctx.createLinearGradient(SHEET.x, SHEET.y, SHEET.x + SHEET.w, SHEET.y + SHEET.h);
  ice.addColorStop(0, '#eaf7fb');
  ice.addColorStop(0.5, '#d6eef7');
  ice.addColorStop(1, '#c3e4f2');
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 26);
  ctx.strokeStyle = '#7fb8c9';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.save();
  roundRect(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 26);
  ctx.clip();
  // Pebbled ice texture.
  const rnd = seeded(4242);
  for (let i = 0; i < 900; i++) {
    const x = SHEET.x + rnd() * SHEET.w;
    const y = SHEET.y + rnd() * SHEET.h;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(120,180,205,.35)';
    ctx.beginPath();
    ctx.arc(x, y, 1 + rnd() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(23,58,63,.28)';
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.moveTo(SHEET.x + 10, HOUSE.y);
  ctx.lineTo(SHEET.x + SHEET.w - 10, HOUSE.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(HOUSE.x, SHEET.y + 12);
  ctx.lineTo(HOUSE.x, SHEET.y + SHEET.h - 12);
  ctx.stroke();
  // Hog line (must cross) and back line (must not).
  ctx.strokeStyle = '#e23b2e';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(HOG_X, SHEET.y + 8);
  ctx.lineTo(HOG_X, SHEET.y + SHEET.h - 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(BACK_X, SHEET.y + 8);
  ctx.lineTo(BACK_X, SHEET.y + SHEET.h - 8);
  ctx.stroke();
  ctx.fillStyle = '#b23a1d';
  ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', HOG_X, SHEET.y + 26);
  ctx.save();
  ctx.translate(BACK_X + 16, HOUSE.y);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('BACK LINE', 0, 0);
  ctx.restore();
  // The hack: two footholds the thrower pushes from.
  ctx.fillStyle = '#33565e';
  roundRect(ctx, HACK.x - 34, HACK.y - 30, 16, 60, 6); ctx.fill();
  roundRect(ctx, HACK.x - 10, HACK.y - 30, 16, 60, 6); ctx.fill();
  ctx.fillStyle = '#5b7d80';
  ctx.font = '800 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('HACK', HACK.x - 12, HACK.y + 58);
  ctx.restore();

  drawHouse(ctx, game);
}

function drawHouse(ctx, game) {
  // Concentric house: blue, white, sunny yellow, white, red button.
  const rings = [
    [HOUSE.r, '#1d6fb8'],
    [HOUSE.r * 0.72, '#ffffff'],
    [HOUSE.r * 0.47, '#ffc61a'],
    [HOUSE.r * 0.26, '#ffffff'],
    [17, '#e23b2e'],
  ];
  ctx.save();
  ctx.shadowColor = 'rgba(23,58,63,.25)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  for (const [r, color] of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
  for (const [r] of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(23,58,63,.35)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  // Cross hairs through the button.
  ctx.strokeStyle = 'rgba(23,58,63,.30)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(HOUSE.x - HOUSE.r, HOUSE.y);
  ctx.lineTo(HOUSE.x + HOUSE.r, HOUSE.y);
  ctx.moveTo(HOUSE.x, HOUSE.y - HOUSE.r);
  ctx.lineTo(HOUSE.x, HOUSE.y + HOUSE.r);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE HOUSE', HOUSE.x, HOUSE.y - HOUSE.r - 12);
  void game;
}

// The brush trail: a polished, lighter streak the brooms leave on the ice,
// drawn as overlapping glossy dabs that fade over a couple of seconds.
function drawTrail(ctx, game) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const p of game.trail) {
    const fade = Math.max(0, 1 - p.age / 2.6);
    const px = -p.uy, py = p.ux;
    for (const side of [-1, 1]) {
      ctx.strokeStyle = `rgba(255,255,255,${0.75 * fade * p.strength})`;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(p.x + px * side * 17 - p.ux * 12, p.y + py * side * 17 - p.uy * 12);
      ctx.lineTo(p.x + px * side * 17 + p.ux * 12, p.y + py * side * 17 + p.uy * 12);
      ctx.stroke();
      ctx.strokeStyle = `rgba(140,220,235,${0.5 * fade * p.strength})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(p.x + px * side * 17 - p.ux * 12, p.y + py * side * 17 - p.uy * 12);
      ctx.lineTo(p.x + px * side * 17 + p.ux * 12, p.y + py * side * 17 + p.uy * 12);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Two brooms scrubbing just ahead of the running stone, heads wiggling with
// sweep effort — the visible half of the brush trail.
function drawBrooms(ctx, game) {
  const a = game.active;
  if (!a || a.out || game.phase !== 'sliding') return;
  const sp = Math.hypot(a.vx, a.vy);
  if (sp < 30) return;
  const ux = a.vx / sp, uy = a.vy / sp;
  const px = -uy, py = ux;
  const effort = Math.max(0.25, game.sweep);
  for (const side of [-1, 1]) {
    const wiggle = Math.sin(game.time * 26 + side * 2.2) * 13 * effort;
    const hx = a.x + ux * (STONE_R + 30) + px * (side * 28 + wiggle);
    const hy = a.y + uy * (STONE_R + 30) + py * (side * 28 + wiggle);
    // Handle angling back toward an unseen sweeper beside the stone.
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx - ux * 58 + px * side * 66, hy - uy * 58 + py * side * 66);
    ctx.stroke();
    // Brush head: a bright pad with bristle ticks.
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.atan2(uy, ux));
    roundRect(ctx, -10, -26, 20, 52, 7);
    ctx.fillStyle = TEAMS[a.team].color;
    ctx.fill();
    ctx.strokeStyle = TEAMS[a.team].dark;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 3;
    for (let i = -20; i <= 20; i += 8) {
      ctx.beginPath();
      ctx.moveTo(4, i);
      ctx.lineTo(13, i + 3);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawStone(ctx, stone, game) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.globalAlpha = stone.fade;
  // Shadow, then the granite body with a polished running band.
  ctx.beginPath();
  ctx.ellipse(stone.x + 5, stone.y + 8, STONE_R, STONE_R * 0.86, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(23,58,63,.30)';
  ctx.fill();
  const body = ctx.createRadialGradient(
    stone.x - 7, stone.y - 8, 4, stone.x, stone.y, STONE_R + 2);
  body.addColorStop(0, '#f4f6f7');
  body.addColorStop(0.55, '#b9c6cb');
  body.addColorStop(1, '#71868e');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = '#4c6068';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R - 5.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.65)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Coloured handle: a gooseneck arc the thrower grips, turning with spin.
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, 6);
  ctx.quadraticCurveTo(0, -15, 13, -3);
  ctx.stroke();
  ctx.strokeStyle = team.color;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-11, 6);
  ctx.quadraticCurveTo(0, -15, 13, -3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 3, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = team.color;
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  void game;
}

function drawAim(ctx, game) {
  if (game.turn !== 0 || (game.phase !== 'aim' && game.phase !== 'charging')) return;
  // Ghost stone waiting at the hack.
  drawStone(ctx, { team: 0, x: HACK.x, y: HACK.y, angle: 0.4, fade: 0.95 }, game);
  // Predicted path: integrate the same drag + curl the physics will apply,
  // at the charged power (or a draw-weight preview while just aiming).
  const power = game.phase === 'charging' ? Math.max(18, game.power) : 62;
  const dx = game.aim.x - HACK.x, dy = game.aim.y - HACK.y;
  const dist = Math.hypot(dx, dy) || 1;
  let x = HACK.x, y = HACK.y;
  let vx = dx / dist * (120 + power * 3.27);
  let vy = dy / dist * (120 + power * 3.27);
  ctx.save();
  for (let i = 0; i < 260; i++) {
    const speed = Math.hypot(vx, vy);
    if (speed < 9) break;
    const h = 1 / 30;
    const late = Math.min(1.6, 190 / Math.max(60, speed));
    const curl = game.spinChoice * 13 * late;
    vx += (-vy / speed) * curl * h;
    vy += (vx / speed) * curl * h;
    const slowed = Math.max(0, speed - 62 * h);
    vx *= slowed / speed;
    vy *= slowed / speed;
    x += vx * h;
    y += vy * h;
    if (i % 4 === 0) {
      ctx.beginPath();
      ctx.arc(x, y, 4.6 - i / 90, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(194,58,29,${0.85 - i / 340})`;
      ctx.fill();
    }
    if (x > BACK_X || y < SHEET.y + 8 || y > SHEET.y + SHEET.h - 8) break;
  }
  // Resting-spot ring and the aim crosshair.
  ctx.beginPath();
  ctx.arc(x, y, STONE_R, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(194,58,29,.8)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#c73e1f';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(game.aim.x, game.aim.y, 13, 0, Math.PI * 2);
  ctx.moveTo(game.aim.x - 20, game.aim.y); ctx.lineTo(game.aim.x - 6, game.aim.y);
  ctx.moveTo(game.aim.x + 6, game.aim.y); ctx.lineTo(game.aim.x + 20, game.aim.y);
  ctx.moveTo(game.aim.x, game.aim.y - 20); ctx.lineTo(game.aim.x, game.aim.y - 6);
  ctx.moveTo(game.aim.x, game.aim.y + 6); ctx.lineTo(game.aim.x, game.aim.y + 20);
  ctx.stroke();
  ctx.restore();
}

function drawBursts(ctx, game) {
  for (const b of game.bursts) {
    const t = b.age / 0.55;
    ctx.save();
    ctx.strokeStyle = `rgba(255,183,49,${1 - t})`;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const r0 = 12 + t * 34 * b.power;
      ctx.beginPath();
      ctx.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0);
      ctx.lineTo(b.x + Math.cos(a) * (r0 + 15), b.y + Math.sin(a) * (r0 + 15));
      ctx.stroke();
    }
    ctx.restore();
  }
}

function meter(ctx, x, y, w, label, frac, color, text) {
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(label, x, y - 13);
  roundRect(ctx, x, y, w, 22, 11);
  ctx.fillStyle = 'rgba(23,58,63,.18)';
  ctx.fill();
  if (frac > 0.01) {
    roundRect(ctx, x + 3, y + 3, Math.max(16, (w - 6) * Math.min(1, frac)), 16, 8);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.font = '900 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(text, x + w + 12, y + 12);
}

function drawBottom(ctx, game) {
  roundRect(ctx, 56, 614, W - 112, 94, 16);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.strokeStyle = 'rgba(146,90,32,.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textBaseline = 'middle';

  // Message / instruction line.
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '900 25px "Trebuchet MS", Verdana, sans-serif';
  let msg = game.message;
  if (game.time > game.messageUntil || !msg) {
    msg = game.phase === 'aim' && game.turn === 0 ? 'Your stone — aim, then hold to charge'
      : game.phase === 'charging' ? 'Release to throw!'
      : game.phase === 'sliding' && game.active?.team === 0 ? 'SWEEP! Fast mouse strokes stretch the slide'
      : game.phase === 'sliding' ? 'Teal stone running…'
      : game.phase === 'aiWait' ? 'Teal skip is reading the house…'
      : game.phase === 'endDone' ? 'End complete — click or press Enter'
      : game.phase === 'matchDone' ? 'Match complete — click for a rematch'
      : '';
  }
  ctx.fillText(msg, 82, 636);

  // Power meter with a draw-weight sweet-spot marker, sweep meter beside it.
  meter(ctx, 82, 680, 330, 'POWER', game.power / 100,
    game.power > 86 ? '#e23b2e' : '#ff8a3c',
    game.phase === 'charging' ? `${Math.round(game.power)}` : 'hold mouse / Space');
  const sweetX = 82 + 330 * 0.62;
  ctx.fillStyle = '#0d9aa7';
  ctx.beginPath();
  ctx.moveTo(sweetX, 678); ctx.lineTo(sweetX - 7, 666); ctx.lineTo(sweetX + 7, 666);
  ctx.closePath(); ctx.fill();
  ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('draw', sweetX + 10, 667);

  meter(ctx, 640, 680, 220, 'SWEEP', game.phase === 'sliding' ? game.sweep : 0,
    '#0d9aa7', game.phase === 'sliding' ? `${Math.round(game.sweep * 100)}%` : '—');

  // Spin readout: arrows showing curl direction and strength.
  ctx.fillStyle = INK;
  ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('CURL  Q/E', 1010, 667);
  ctx.font = '900 28px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#c73e1f';
  const spin = game.spinChoice;
  const arrows = spin === 0 ? 'straight' : (spin < 0 ? '◀'.repeat(-spin) : '▶'.repeat(spin));
  ctx.fillText(arrows, 1010, 693);

  // Stones remaining, as pips for both teams at the far right of the bar.
  for (const team of TEAMS) {
    const y = team.id === 0 ? 636 : 668;
    ctx.fillStyle = team.dark;
    ctx.font = '800 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(team.name, 1160, y);
    for (let i = 0; i < STONES_PER_END; i++) {
      ctx.beginPath();
      ctx.arc(1180 + i * 22, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < game.stonesLeft(team.id) ? team.color : 'rgba(23,58,63,.18)';
      ctx.fill();
      ctx.strokeStyle = team.dark;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.textAlign = 'left';
}

function drawScoreboard(ctx, game) {
  if (game.phase !== 'endDone' && game.phase !== 'matchDone') return;
  const x = 250, y = 184, w = 470, h = 362;
  ctx.save();
  ctx.shadowColor = 'rgba(90,45,0,.4)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = 'rgba(255,248,230,.96)';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 20);
  ctx.strokeStyle = '#b23a1d';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.font = '900 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(game.phase === 'matchDone' ? 'FINAL SCORE' : `END ${game.end} SCORED`, x + w / 2, y + 42);

  // Per-end table.
  const colX = [x + 90, x + 225, x + 355];
  ctx.font = '800 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#5b7d80';
  ctx.fillText('END', colX[0], y + 88);
  ctx.fillStyle = TEAMS[0].dark;
  ctx.fillText('CORAL', colX[1], y + 88);
  ctx.fillStyle = TEAMS[1].dark;
  ctx.fillText('TEAL', colX[2], y + 88);
  ctx.font = '900 27px "Trebuchet MS", Verdana, sans-serif';
  for (let i = 0; i < ENDS; i++) {
    const rowY = y + 126 + i * 40;
    if (i % 2 === 0) {
      roundRect(ctx, x + 26, rowY - 18, w - 52, 36, 9);
      ctx.fillStyle = 'rgba(23,58,63,.07)';
      ctx.fill();
    }
    const row = game.endScores[i];
    ctx.fillStyle = INK;
    ctx.fillText(String(i + 1), colX[0], rowY);
    ctx.fillText(row ? String(row.coral) : '·', colX[1], rowY);
    ctx.fillText(row ? String(row.teal) : '·', colX[2], rowY);
  }
  ctx.strokeStyle = 'rgba(23,58,63,.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 26, y + 282);
  ctx.lineTo(x + w - 26, y + 282);
  ctx.stroke();
  ctx.font = '900 40px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = TEAMS[0].dark;
  ctx.fillText(String(game.scores[0]), colX[1], y + 306);
  ctx.fillStyle = TEAMS[1].dark;
  ctx.fillText(String(game.scores[1]), colX[2], y + 306);
  ctx.fillStyle = INK;
  ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(game.phase === 'matchDone'
    ? (game.scores[0] > game.scores[1] ? 'Coral wins — click for a rematch'
      : game.scores[1] > game.scores[0] ? 'Teal wins — click for a rematch' : 'Drawn match — click to replay')
    : `Hammer next: ${TEAMS[game.hammer].name} — click to continue`, x + w / 2, y + h - 24);
}

function drawHelp(ctx, game) {
  if (!game.helpUntil || game.time > game.helpUntil) return;
  const x = 340, y = 210, w = 600, h = 300;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = 'rgba(23,58,63,.94)';
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.textAlign = 'center';
  ctx.font = '900 32px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('HOW TO PLAY', x + w / 2, y + 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 21px "Trebuchet MS", Verdana, sans-serif';
  const lines = [
    'Mouse aims · Arrow keys nudge · Q/E set the curl',
    'Hold mouse or Space to charge power, release to throw',
    'While your stone runs, sweep: fast mouse strokes',
    'or held Space cut the drag and straighten the curl',
    'Closest stone to the button scores for its team —',
    'one point per stone beating the opponent\'s best',
    'Short of the hog line or through the back: removed',
    '4 ends · 4 stones each · loser of an end gets hammer',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + w / 2, y + 92 + i * 27));
}

export function drawScene(ctx, game) {
  ctx.clearRect(0, 0, W, H);
  drawBackdrop(ctx, game);
  drawHud(ctx, game);
  drawSheet(ctx, game);
  drawTrail(ctx, game);
  drawAim(ctx, game);
  // Counting stones get a pulsing halo so the score read is obvious.
  const read = game.counting();
  if (read.team >= 0 && game.phase !== 'aim') {
    const sorted = game.liveStones()
      .map(s => ({ s, d: Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) }))
      .filter(e => e.d <= HOUSE.r + STONE_R)
      .sort((a, b) => a.d - b.d);
    let shown = 0;
    for (const e of sorted) {
      if (e.s.team !== read.team || shown >= read.count) break;
      shown++;
      ctx.beginPath();
      ctx.arc(e.s.x, e.s.y, STONE_R + 7 + Math.sin(game.time * 4) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = TEAMS[read.team].color;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    pill(ctx, HOUSE.x - 86, SHEET.y + SHEET.h - 44, 172, 34, TEAMS[read.team].color);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`${TEAMS[read.team].name} LYING ${read.count}`, HOUSE.x, SHEET.y + SHEET.h - 26);
  }
  for (const stone of game.stones) drawStone(ctx, stone, game);
  drawBrooms(ctx, game);
  drawBursts(ctx, game);
  drawBottom(ctx, game);
  drawScoreboard(ctx, game);
  drawHelp(ctx, game);
}
