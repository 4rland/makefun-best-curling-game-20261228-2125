// Sunbreak Curling Club — a bright lakeside curling game, top-down on one sheet.
// Coral (you) plays Teal (the club AI) over 4 ends, 4 stones each per end.
// Aim with the mouse, Q/E choose the curl, hold to charge power, release to
// throw, then sweep in front of your stone to stretch its slide. Stones curl
// harder as they slow, knock each other about, and only the team owning the
// stone closest to the button scores — one point per stone beating the
// opponent's best. The team that did not score holds the hammer (last stone).
import { ClubAudio } from './audio.js';
import { drawScene } from './render.js';

export const W = 1280;
export const H = 720;
// The sheet: hack on the left, house on the right, seen from directly above.
export const SHEET = { x: 56, y: 148, w: 1168, h: 452 };
export const HACK = { x: 168, y: SHEET.y + SHEET.h / 2 };
export const HOUSE = { x: 1012, y: SHEET.y + SHEET.h / 2, r: 158 };
export const HOG_X = 372;          // a stone stopping short of here is removed
export const BACK_X = 1196;        // ...and one crossing here is out of play
export const STONE_R = 21;
export const ENDS = 4;
export const STONES_PER_END = 4;

export const TEAMS = [
  { id: 0, name: 'CORAL', short: 'You', color: '#ff5a36', dark: '#c73e1f', light: '#ffb59f' },
  { id: 1, name: 'TEAL', short: 'AI', color: '#0d9aa7', dark: '#076b75', light: '#9fe3e8' },
];

const FRICTION = 62;               // px/s^2 of plain ice drag
const SWEEP_RELIEF = 0.55;         // sweeping can cut drag by up to this share
const CURL = 13;                   // lateral accel at full spin, grows as stone slows
const STOP_SPEED = 7;

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, touched: false, out: false, fade: 1,
  };
}

export class SunbreakGame {
  constructor() {
    this.audio = new ClubAudio();
    this.resetMatch();
    this.mouse = { x: HOUSE.x, y: HOUSE.y, down: false, speed: 0, lastX: 0, lastY: 0 };
    this.keys = new Set();
    this.time = 0;
    this.shotMode = 0;             // >0 freezes a staged scene for screenshots
    this.message = '';
    this.messageUntil = 0;
  }

  resetMatch() {
    this.end = 1;
    this.hammer = 0;               // Coral throws last in the opening end
    this.scores = [0, 0];
    this.endScores = [];           // [{coral, teal}] per finished end
    this.phase = 'aim';            // aim | charging | sliding | aiWait | endDone | matchDone
    this.startEnd();
  }

  startEnd() {
    this.stones = [];
    this.thrown = [0, 0];
    this.trail = [];               // polished brush-trail points {x,y,age,team}
    this.bursts = [];              // impact sparkles {x,y,age}
    this.active = null;
    this.sweep = 0;
    this.power = 0;
    this.spinChoice = 1;           // -2..2, sign = curl direction
    this.aim = { x: HOUSE.x - 30, y: HOUSE.y };
    this.phase = 'aim';
    this.turn = this.hammer === 0 ? 1 : 0;   // hammer team throws last
    this.say(`End ${this.end} — ${TEAMS[this.hammer].name} holds the hammer`, 3.2);
    this.maybeAiTurn(1.1);
  }

  say(text, seconds = 2.4) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  stonesLeft(team) { return STONES_PER_END - this.thrown[team]; }
  liveStones() { return this.stones.filter(s => !s.out); }

  // Whose stone is counting right now, and how many — the live "shot" read.
  counting() {
    const inHouse = this.liveStones()
      .map(s => ({ s, d: Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) }))
      .filter(e => e.d <= HOUSE.r + STONE_R)
      .sort((a, b) => a.d - b.d);
    if (!inHouse.length) return { team: -1, count: 0, best: null };
    const team = inHouse[0].s.team;
    let count = 0;
    for (const e of inHouse) {
      if (e.s.team !== team) break;
      count++;
    }
    return { team, count, best: inHouse[0].s };
  }

  maybeAiTurn(delay = 0.9) {
    if (this.phase === 'aim' && this.turn === 1 && this.stonesLeft(1) > 0) {
      this.phase = 'aiWait';
      this.aiTimer = delay;
    }
  }

  // --- throwing -----------------------------------------------------------
  throwStone(team, aimX, aimY, power, spin) {
    const stone = makeStone(team, HACK.x, HACK.y);
    const dx = aimX - HACK.x;
    const dy = aimY - HACK.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Power 0..100 maps to release speed against 62 px/s^2 of ice drag:
    // ~47 lays a guard, ~62 draws to the button, ~84 is takeout weight.
    const speed = 120 + power * 3.27;
    stone.vx = (dx / dist) * speed;
    stone.vy = (dy / dist) * speed;
    stone.spin = spin;
    stone.moving = true;
    this.stones.push(stone);
    this.thrown[team]++;
    this.active = stone;
    this.sweep = 0;
    this.phase = 'sliding';
    this.audio.release();
    return stone;
  }

  playerRelease() {
    if (this.phase !== 'charging') return;
    this.throwStone(0, this.aim.x, this.aim.y, this.power, this.spinChoice);
    this.power = 0;
  }

  // The club AI picks a shot the way a skip would: take out the counting
  // stone when behind in the house, guard a good one, otherwise draw in.
  aiChooseShot() {
    const read = this.counting();
    const jitter = (amt) => (Math.random() * 2 - 1) * amt;
    if (read.team === 0 && read.best && Math.random() < 0.78) {
      // Takeout weight: firm power straight at the counting coral stone.
      return {
        x: read.best.x + jitter(9), y: read.best.y + jitter(11),
        power: 84 + jitter(6), spin: Math.random() < 0.5 ? -1 : 1,
        label: 'Teal calls the takeout',
      };
    }
    if (read.team === 1 && read.count >= 1 && this.stonesLeft(1) > 1 && Math.random() < 0.45) {
      return {
        x: HOUSE.x - 235 + jitter(16), y: HOUSE.y + jitter(46),
        power: 47 + jitter(4), spin: Math.random() < 0.5 ? -1 : 1,
        label: 'Teal lays a guard',
      };
    }
    // Draw: aim a touch wide of the button and let the curl bring it home.
    const spin = Math.random() < 0.5 ? -1 : 1;
    return {
      x: HOUSE.x + jitter(38), y: HOUSE.y - spin * 58 + jitter(20),
      power: 61 + jitter(5.5), spin,
      label: 'Teal draws to the house',
    };
  }

  // --- simulation ---------------------------------------------------------
  update(dt) {
    this.time += dt;
    for (const p of this.trail) p.age += dt;
    this.trail = this.trail.filter(p => p.age < 2.6);
    for (const b of this.bursts) b.age += dt;
    this.bursts = this.bursts.filter(b => b.age < 0.55);
    for (const s of this.stones) if (s.out && s.fade > 0) s.fade = Math.max(0, s.fade - dt * 1.6);

    if (this.phase === 'charging') {
      this.power = Math.min(100, this.power + dt * 62);
    }
    if (this.phase === 'aiWait') {
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        const shot = this.aiChooseShot();
        this.say(shot.label, 2.0);
        this.throwStone(1, shot.x, shot.y, shot.power, shot.spin);
      }
    }
    if (this.phase === 'sliding') this.stepStones(dt);
    const fastest = this.liveStones().reduce((m, s) => Math.max(m, Math.hypot(s.vx, s.vy)), 0);
    this.audio.setRumble(Math.min(1, fastest / 520), this.sweep);
    this.mouse.speed *= Math.pow(0.02, dt);   // mouse-stroke energy decays fast
  }

  // Sweeping effort 0..1: held Space/mouse plus frantic mouse strokes, and
  // the AI's own brooms while a teal stone runs.
  sweepEffort() {
    if (this.phase !== 'sliding' || !this.active) return 0;
    if (this.active.team === 1) return 0.55 + 0.3 * Math.sin(this.time * 9);
    const held = (this.mouse.down || this.keys.has(' ')) ? 0.55 : 0;
    const strokes = Math.min(0.65, this.mouse.speed / 2600);
    return Math.min(1, held + strokes);
  }

  stepStones(dt) {
    const sub = 4;
    const h = dt / sub;
    this.sweep = this.sweepEffort();
    if (this.sweep > 0.35 && this.active && Math.random() < dt * 7) this.audio.swish();
    for (let i = 0; i < sub; i++) {
      for (const s of this.liveStones()) {
        const speed = Math.hypot(s.vx, s.vy);
        if (speed <= 0) continue;
        const isActive = s === this.active;
        const drag = FRICTION * (isActive ? 1 - SWEEP_RELIEF * this.sweep : 1);
        // Curl: lateral push across the travel direction, stronger late.
        const late = Math.min(1.6, 190 / Math.max(60, speed));
        const curlAccel = s.spin * CURL * late * (isActive ? 1 - 0.45 * this.sweep : 1);
        const px = -s.vy / speed;
        const py = s.vx / speed;
        s.vx += px * curlAccel * h;
        s.vy += py * curlAccel * h;
        const slowed = Math.max(0, speed - drag * h);
        const scale = speed > 0 ? slowed / speed : 0;
        s.vx *= scale;
        s.vy *= scale;
        s.x += s.vx * h;
        s.y += s.vy * h;
        s.angle += (s.spin * 0.9 + speed * 0.004) * h;
        if (slowed < STOP_SPEED && speed >= STOP_SPEED) { s.vx = 0; s.vy = 0; }
        // Off the sheet sideways or through the back line: out of play.
        if (s.y < SHEET.y + 6 || s.y > SHEET.y + SHEET.h - 6 || s.x > BACK_X) {
          s.out = true; s.vx = 0; s.vy = 0;
          if (s === this.active) this.say('Through the house — stone removed', 2.0);
        }
      }
      this.collide();
    }
    // Brush trail: polished streaks laid just ahead of the running stone.
    const a = this.active;
    if (a && !a.out && Math.hypot(a.vx, a.vy) > 40) {
      const sp = Math.hypot(a.vx, a.vy);
      const ux = a.vx / sp, uy = a.vy / sp;
      if (this.sweep > 0.12) {
        this.trail.push({
          x: a.x + ux * (STONE_R + 16), y: a.y + uy * (STONE_R + 16),
          ux, uy, age: 0, strength: this.sweep, team: a.team,
        });
        if (this.trail.length > 240) this.trail.splice(0, this.trail.length - 240);
      }
    }
    const anyMoving = this.liveStones().some(s => Math.hypot(s.vx, s.vy) > 0);
    if (!anyMoving) this.finishThrow();
  }

  collide() {
    const stones = this.liveStones();
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i], b = stones[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d === 0 || d >= STONE_R * 2) continue;
        const nx = dx / d, ny = dy / d;
        const overlap = STONE_R * 2 - d;
        a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
        b.x += nx * overlap / 2; b.y += ny * overlap / 2;
        // Equal masses: swap the normal components, keep a little energy loss.
        const avn = a.vx * nx + a.vy * ny;
        const bvn = b.vx * nx + b.vy * ny;
        const impulse = (bvn - avn) * 0.94;
        a.vx += impulse * nx; a.vy += impulse * ny;
        b.vx -= impulse * nx; b.vy -= impulse * ny;
        a.touched = b.touched = true;
        const hit = Math.abs(impulse);
        if (hit > 26) {
          this.audio.clack(Math.min(1, hit / 320));
          this.bursts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, age: 0, power: Math.min(1, hit / 300) });
        }
      }
    }
  }

  finishThrow() {
    const a = this.active;
    this.active = null;
    this.sweep = 0;
    // Hog-line rule: an untouched stone stopping short never counts.
    if (a && !a.out && !a.touched && a.x < HOG_X) {
      a.out = true;
      this.say('Short of the hog line — stone removed', 2.2);
    }
    const read = this.counting();
    if (read.team >= 0) {
      this.say(`${TEAMS[read.team].name} lying ${read.count}`, 1.8);
    }
    if (this.stonesLeft(0) === 0 && this.stonesLeft(1) === 0) {
      this.finishEnd(read);
      return;
    }
    this.turn = 1 - this.turn;
    if (this.stonesLeft(this.turn) === 0) this.turn = 1 - this.turn;
    this.phase = 'aim';
    this.power = 0;
    this.maybeAiTurn(1.0);
  }

  finishEnd(read = this.counting()) {
    const gained = [0, 0];
    if (read.team >= 0) gained[read.team] = read.count;
    this.scores[0] += gained[0];
    this.scores[1] += gained[1];
    this.endScores.push({ coral: gained[0], teal: gained[1] });
    // Hammer passes to the team that did not score; a blank end keeps it.
    if (read.team >= 0) this.hammer = 1 - read.team;
    this.audio.chime(read.team === 0);
    if (this.end >= ENDS) {
      this.phase = 'matchDone';
      this.say(this.scores[0] === this.scores[1] ? 'A drawn match under the palms'
        : this.scores[0] > this.scores[1] ? 'Coral takes the Sunbreak Cup!'
        : 'Teal takes the Sunbreak Cup', 6);
    } else {
      this.phase = 'endDone';
      this.say(read.team < 0 ? `Blank end — hammer stays with ${TEAMS[this.hammer].name}`
        : `${TEAMS[read.team].name} scores ${read.count} in end ${this.end}`, 4);
    }
  }

  nextEnd() {
    if (this.phase === 'matchDone') { this.resetMatch(); return; }
    if (this.phase !== 'endDone') return;
    this.end++;
    this.startEnd();
  }
}

// --- staged scenes --------------------------------------------------------
// ?shot=1..4 freezes a representative moment (cover, aim, takeout, final
// scoreboard) so screenshots are repeatable real renders of this same code.
function stageShot(game, n) {
  game.shotMode = n;
  const put = (team, x, y, vx = 0, vy = 0) => {
    const s = makeStone(team, x, y);
    s.vx = vx; s.vy = vy; s.moving = vx !== 0 || vy !== 0; s.touched = true;
    game.stones.push(s);
    return s;
  };
  const brushTrail = (stone, length, strength = 0.95) => {
    const sp = Math.hypot(stone.vx, stone.vy) || 1;
    const ux = stone.vx / sp, uy = stone.vy / sp;
    for (let d = -length; d < 60; d += 13) {
      game.trail.push({
        x: stone.x + ux * d, y: stone.y + uy * d, ux, uy,
        age: Math.max(0, (60 - d) / 260), strength, team: stone.team,
      });
    }
  };
  if (n === 1) {
    // Cover: end 3, hammer Coral, a crowded house and a draw being swept in.
    game.end = 3; game.hammer = 0; game.scores = [3, 2];
    game.endScores = [{ coral: 3, teal: 0 }, { coral: 0, teal: 2 }];
    game.thrown = [4, 4]; game.turn = 0; game.phase = 'sliding';
    put(1, HOUSE.x - 18, HOUSE.y - 34);
    put(0, HOUSE.x + 42, HOUSE.y + 26);
    put(1, HOUSE.x + 88, HOUSE.y - 58);
    put(0, HOUSE.x - 96, HOUSE.y + 74);
    put(1, HOUSE.x - 238, HOUSE.y - 96);
    put(0, HOUSE.x - 196, HOUSE.y + 128);
    put(1, HOUSE.x + 128, HOUSE.y + 92);
    const runner = put(0, HOUSE.x - 288, HOUSE.y + 38, 265, -34);
    runner.spin = -1;
    game.active = runner;
    game.sweep = 0.95;
    brushTrail(runner, 330);
    game.say('SWEEP! Coral drawing for two — hammer stone running', 99);
  } else if (n === 2) {
    // Aim: opening end, dotted curl line, power charged, spin chosen.
    game.end = 1; game.hammer = 0; game.scores = [0, 0]; game.endScores = [];
    game.thrown = [1, 1]; game.turn = 0; game.phase = 'charging';
    game.power = 60; game.spinChoice = -1;
    game.aim = { x: HOUSE.x + 6, y: HOUSE.y + 62 };
    put(1, HOUSE.x - 44, HOUSE.y - 52);
    put(0, HOUSE.x - 268, HOUSE.y + 104);
    game.say('Aim wide, curl it home — release to throw', 99);
  } else if (n === 3) {
    // Takeout: coral stone arriving with pace, impact burst, long brush trail.
    game.end = 2; game.hammer = 1; game.scores = [2, 0];
    game.endScores = [{ coral: 2, teal: 0 }];
    game.thrown = [3, 2]; game.turn = 0; game.phase = 'sliding';
    put(1, HOUSE.x - 8, HOUSE.y + 6);
    put(1, HOUSE.x + 74, HOUSE.y - 66);
    put(0, HOUSE.x - 118, HOUSE.y - 88);
    put(0, HOUSE.x - 252, HOUSE.y + 118);
    const hitter = put(0, HOUSE.x - 128, HOUSE.y + 14, 430, -18);
    hitter.spin = 1;
    game.active = hitter;
    game.sweep = 0.8;
    brushTrail(hitter, 430, 0.85);
    game.bursts.push({ x: HOUSE.x - 92, y: HOUSE.y + 10, age: 0.08, power: 1 });
    game.say('Takeout weight! Coral clearing the button', 99);
  } else if (n === 4) {
    // Final: match over, per-end scoreboard over the settled house.
    game.end = 4; game.hammer = 1; game.scores = [7, 5];
    game.endScores = [
      { coral: 4, teal: 0 }, { coral: 0, teal: 3 },
      { coral: 3, teal: 0 }, { coral: 0, teal: 2 },
    ];
    game.thrown = [4, 4]; game.turn = 0; game.phase = 'matchDone';
    put(0, HOUSE.x - 14, HOUSE.y + 18);
    put(0, HOUSE.x + 56, HOUSE.y - 44);
    put(1, HOUSE.x - 84, HOUSE.y - 62);
    put(1, HOUSE.x + 104, HOUSE.y + 70);
    put(0, HOUSE.x - 190, HOUSE.y + 96);
    put(1, HOUSE.x - 300, HOUSE.y - 110);
    game.say('Coral takes the Sunbreak Cup!', 99);
  }
}

// --- browser wiring -------------------------------------------------------
function boot() {
  const canvas = document.getElementById('rink');
  const ctx = canvas.getContext('2d');
  const game = new SunbreakGame();
  const params = new URLSearchParams(location.search);
  const shot = Number(params.get('shot') || 0);
  if (shot >= 1 && shot <= 4) { stageShot(game, shot); document.getElementById('hint').style.display = 'none'; }
  window.__sunbreak = game;

  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * W / rect.width,
      y: (event.clientY - rect.top) * H / rect.height,
    };
  };

  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event);
    const dx = p.x - game.mouse.lastX;
    const dy = p.y - game.mouse.lastY;
    game.mouse.speed = Math.min(5200, game.mouse.speed + Math.hypot(dx, dy) * 22);
    game.mouse.lastX = p.x;
    game.mouse.lastY = p.y;
    game.mouse.x = p.x;
    game.mouse.y = p.y;
    if ((game.phase === 'aim' || game.phase === 'charging') && game.turn === 0) {
      game.aim.x = Math.max(HACK.x + 60, Math.min(W - 30, p.x));
      game.aim.y = Math.max(SHEET.y + 24, Math.min(SHEET.y + SHEET.h - 24, p.y));
    }
  });

  const press = () => {
    game.audio.ensure();
    game.mouse.down = true;
    if (game.phase === 'aim' && game.turn === 0) {
      game.phase = 'charging';
      game.power = 0;
    } else if (game.phase === 'endDone' || game.phase === 'matchDone') {
      game.nextEnd();
    }
  };
  const release = () => {
    game.mouse.down = false;
    if (game.phase === 'charging') game.playerRelease();
  };
  canvas.addEventListener('pointerdown', press);
  window.addEventListener('pointerup', release);

  window.addEventListener('keydown', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    game.audio.ensure();
    game.keys.add(key);
    if (key === 'q') game.spinChoice = Math.max(-2, game.spinChoice - 1);
    if (key === 'e') game.spinChoice = Math.min(2, game.spinChoice + 1);
    if (key === 'ArrowUp') game.aim.y = Math.max(SHEET.y + 24, game.aim.y - 14);
    if (key === 'ArrowDown') game.aim.y = Math.min(SHEET.y + SHEET.h - 24, game.aim.y + 14);
    if (key === 'ArrowLeft') game.aim.x = Math.max(HACK.x + 60, game.aim.x - 18);
    if (key === 'ArrowRight') game.aim.x = Math.min(W - 30, game.aim.x + 18);
    if (key === ' ' && game.phase === 'aim' && game.turn === 0) {
      game.phase = 'charging';
      game.power = 0;
    }
    if (key === 'Enter' && (game.phase === 'endDone' || game.phase === 'matchDone')) game.nextEnd();
    if (key === 'r') { game.resetMatch(); game.say('New match — good curling!', 2.4); }
    if (key === 'm') game.say(game.audio.toggleMute() ? 'Sound off' : 'Sound on', 1.4);
    if (key === 'h') game.helpUntil = game.time + 6;
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    game.keys.delete(key);
    if (key === ' ' && game.phase === 'charging') game.playerRelease();
  });

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!game.shotMode) game.update(dt);
    else game.time += dt;    // staged scenes still shimmer, but never advance
    drawScene(ctx, game);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') boot();
