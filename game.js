'use strict';
/* ============================================================
   九日 NINE SOLS — Fan Tribute
   Action-platformer 2D terinspirasi "Nine Sols" (Red Candle Games)
   Mekanik inti: Deflect presisi · Talisman (Fu) · Ekonomi Qi
   Semua aset digambar & disintesis prosedural. Tanpa library.
   ============================================================ */

// ------------------------------------------------------------
// Konstanta
// ------------------------------------------------------------
const VIEW_W = 960, VIEW_H = 540;
const LEVEL_W = 3400;
const GRAV = 2300;
const GROUND_Y = 460;

const PARRY_ACTIVE = 0.16;   // jendela tangkis sempurna
const PARRY_RECOV  = 0.24;   // recovery setelah jendela
const DASH_TIME    = 0.18;
const DASH_CD      = 0.5;

const COL = {
  bg0: '#080b13', bg1: '#101823',
  red: '#ff4a3d', redDim: '#8c221d', redGlow: 'rgba(255,74,61,0.55)',
  cyan: '#3ce6d0', cyanDim: '#1d6f66', cyanGlow: 'rgba(60,230,208,0.5)',
  white: '#f2ede4', gold: '#ffd166',
  steel: '#39454e', steelDark: '#1d262c',
};

// ------------------------------------------------------------
// Kanvas
// ------------------------------------------------------------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// polyfill roundRect untuk browser lama
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
    return this;
  };
}
let DPR = 1;

function fitCanvas() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW_W * DPR;
  canvas.height = VIEW_H * DPR;
  const s = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = (VIEW_W * s) + 'px';
  canvas.style.height = (VIEW_H * s) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ------------------------------------------------------------
// Util
// ------------------------------------------------------------
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const sgn = v => v < 0 ? -1 : 1;
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

// entitas pakai titik pusat (x,y) + w,h
function entOverlap(a, b) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
}
// hb: {x,y,w,h} pusat — sama dengan entitas
const hbOverlap = entOverlap;

function entHitsSolid(e, s) { // s: {x,y,w,h} pojok kiri-atas
  return e.x - e.w / 2 < s.x + s.w && e.x + e.w / 2 > s.x &&
         e.y - e.h / 2 < s.y + s.h && e.y + e.h / 2 > s.y;
}

// ------------------------------------------------------------
// Input
// ------------------------------------------------------------
const held = {};
const pressed = {};
const KEYMAP = {
  left:  ['a', 'arrowleft'],
  right: ['d', 'arrowright'],
  jump:  [' ', 'w', 'arrowup'],
  attack:['j', 'z'],
  parry: ['k', 'x'],
  dash:  ['l', 'shift', 'c'],
  talis: ['i', 'v'],
  heal:  ['h'],
  start: ['enter', 'r'],
  pause: ['p', 'escape'],
  mute:  ['m'],
};
const GAME_KEYS = new Set(Object.values(KEYMAP).flat());

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (GAME_KEYS.has(k)) e.preventDefault();
  if (!held[k]) pressed[k] = true;
  held[k] = true;
  AudioSys.init(); // unlock audio pada input pertama
});
window.addEventListener('keyup', e => { held[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { for (const k in held) held[k] = false; });
canvas.addEventListener('pointerdown', () => {
  AudioSys.init();
  if (game.state === 'menu') pressed['enter'] = true;
});

const isHeld = act => KEYMAP[act].some(k => held[k]);
const wasPressed = act => KEYMAP[act].some(k => pressed[k]);

// ------------------------------------------------------------
// Audio prosedural (WebAudio)
// ------------------------------------------------------------
const AudioSys = {
  ctx: null, master: null, muted: false, nextPluck: 0,
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.45;
      this.master.connect(this.ctx.destination);
      // drone rendah
      for (const [f, v] of [[55, 0.035], [110.3, 0.018]]) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.value = f; g.gain.value = v;
        o.connect(g); g.connect(this.master); o.start();
      }
    } catch (e) { /* audio tidak tersedia */ }
  },
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.45;
  },
  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  },
  noise(dur, vol = 0.2, filterFreq = 2000, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0);
  },
  slash()  { this.noise(0.08, 0.14, 4500); this.tone(700, 0.07, 'sawtooth', 0.05, 180); },
  hit()    { this.noise(0.06, 0.2, 1200); this.tone(170, 0.08, 'square', 0.1, 90); },
  parry()  { this.tone(1320, 0.16, 'sine', 0.22); this.tone(1980, 0.12, 'sine', 0.12, null, 0.02); this.noise(0.05, 0.1, 6000); },
  hurt()   { this.tone(140, 0.22, 'sawtooth', 0.2, 60); this.noise(0.12, 0.18, 900); },
  dash()   { this.noise(0.12, 0.1, 2400); },
  jump()   { this.tone(300, 0.09, 'triangle', 0.07, 520); },
  explode(){ this.noise(0.5, 0.42, 500); this.tone(70, 0.4, 'sine', 0.3, 35); },
  seal()   { this.tone(880, 0.18, 'square', 0.09, 440); this.tone(1760, 0.1, 'sine', 0.07); },
  heal()   { this.tone(523, 0.2, 'sine', 0.12); this.tone(659, 0.25, 'sine', 0.12, null, 0.12); },
  qi()     { this.tone(987, 0.12, 'sine', 0.1, 1320); },
  kill()   { this.noise(0.2, 0.22, 800); this.tone(220, 0.2, 'sawtooth', 0.1, 60); },
  roar()   { this.tone(85, 0.7, 'sawtooth', 0.28, 45); this.noise(0.6, 0.25, 350); },
  pluck() {
    const notes = [220, 246.9, 293.7, 329.6, 392, 440, 523.3];
    const f = notes[Math.floor(Math.random() * notes.length)];
    this.tone(f, 1.3, 'triangle', 0.075);
    this.tone(f, 1.0, 'triangle', 0.035, null, 0.22); // gema
  },
  updateMusic(dt, bossActive) {
    if (!this.ctx || this.muted) return;
    this.nextPluck -= dt;
    if (this.nextPluck <= 0) {
      this.pluck();
      this.nextPluck = bossActive ? rnd(0.35, 0.75) : rnd(0.9, 2.0);
    }
  },
};

// ------------------------------------------------------------
// State global game
// ------------------------------------------------------------
const game = {
  state: 'menu',       // menu | play | pause | dead | win
  time: 0,
  hitstop: 0,
  slowmo: 0,           // sisa durasi slow-motion
  spawnX: 120,
  checkpointHit: false,
  bossFight: false,
  winTimer: 0,
};

const cam = { x: 0, shake: 0 };
let solids = [];
let enemies = [];
let projectiles = [];
let seals = [];
let particles = [];
let floaters = [];
let boss = null;
let bossWall = null;

const ARENA_L = 2600, ARENA_R = LEVEL_W - 40;
const BOSS_TRIGGER_X = 2660;

// ------------------------------------------------------------
// Level
// ------------------------------------------------------------
const PLATFORMS = [
  [450, 360, 150, 14], [720, 298, 130, 14], [1040, 342, 150, 14],
  [1330, 300, 120, 14], [1560, 352, 140, 14], [1790, 282, 130, 14],
  [2060, 350, 150, 14], [2320, 300, 130, 14],
];

function buildSolids() {
  solids = [
    { x: -60, y: GROUND_Y, w: LEVEL_W + 120, h: 200 },        // tanah utama
    { x: -60, y: -200, w: 60, h: 900 },                        // dinding kiri dunia
    { x: LEVEL_W, y: -200, w: 60, h: 900 },                    // dinding kanan dunia
    ...PLATFORMS.map(p => ({ x: p[0], y: p[1], w: p[2], h: p[3], oneWay: true })),
  ];
}

const HINTS = [
  { x: 150,  txt: 'A/D gerak · SPACE lompat 2x' },
  { x: 520,  txt: 'J serang · L dash (kebal)' },
  { x: 900,  txt: 'K TANGKIS saat musuh menebas!' },
  { x: 1300, txt: 'Meter 符 penuh → I: tempel & ledak' },
  { x: 1750, txt: 'H heal (1 Qi) · Qi dari tangkis sempurna' },
  { x: 2460, txt: 'MERAH tak tertangkis — dash! Boss →' },
];

// dekorasi prosedural (dibuat sekali)
const deco = { farTowers: [], bamboo: [], lanterns: [], stars: [] };
(function buildDeco() {
  let x = -100;
  while (x < LEVEL_W * 0.35 + 400) {
    const w = rnd(50, 130), h = rnd(90, 300);
    deco.farTowers.push({ x, w, h, pagoda: Math.random() < 0.4 });
    x += w + rnd(20, 90);
  }
  for (let i = 0; i < 90; i++) {
    deco.bamboo.push({ x: rnd(0, LEVEL_W), h: rnd(140, 330), sway: rnd(0, 6.28), w: rnd(5, 11) });
  }
  for (let i = 0; i < 16; i++) {
    deco.lanterns.push({ x: rnd(100, LEVEL_W - 200), y: rnd(120, 320), ph: rnd(0, 6.28) });
  }
  for (let i = 0; i < 110; i++) {
    deco.stars.push({ x: rnd(0, VIEW_W), y: rnd(0, 300), r: rnd(0.4, 1.4), tw: rnd(0, 6.28) });
  }
})();

// ------------------------------------------------------------
// Partikel & teks melayang
// ------------------------------------------------------------
function spark(x, y, color, n = 8, speed = 260, life = 0.35) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2), s = rnd(speed * 0.3, speed);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: rnd(life * 0.5, life), max: life, color, kind: 'spark' });
  }
}
function ring(x, y, color, maxR = 60, life = 0.3) {
  particles.push({ x, y, t: life, max: life, maxR, color, kind: 'ring' });
}
function ember(x, y) {
  particles.push({ x, y, vx: rnd(-12, 12), vy: rnd(-45, -20), t: rnd(2, 4), max: 4, color: COL.red, kind: 'ember' });
}
function floater(x, y, txt, color = COL.white, size = 13) {
  floaters.push({ x, y, txt, color, size, t: 0.9 });
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.t -= dt;
    if (p.t <= 0) { particles.splice(i, 1); continue; }
    if (p.kind === 'spark') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 700 * dt; }
    else if (p.kind === 'ember') { p.x += p.vx * dt + Math.sin(p.t * 3) * 18 * dt; p.y += p.vy * dt; }
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.t -= dt; f.y -= 34 * dt;
    if (f.t <= 0) floaters.splice(i, 1);
  }
  if (Math.random() < 0.06) ember(cam.x + rnd(0, VIEW_W), rnd(200, GROUND_Y));
}

// ------------------------------------------------------------
// Pemain — Yi
// ------------------------------------------------------------
const player = {
  x: 120, y: GROUND_Y - 24, w: 26, h: 46, vx: 0, vy: 0,
  face: 1, grounded: false, jumpsLeft: 2,
  hp: 100, maxHp: 100, qi: 1, maxQi: 3, talis: 0,
  atk: null, parryT: 0, parryCd: 0,
  dashT: 0, dashCd: 0, lungeT: 0,
  healT: 0, hurtT: 0, invulnT: 0,
  coyote: 0, jumpBuf: 0, runPhase: 0,
  dead: false, trail: [], ghosts: [],
};

function resetPlayer(x) {
  Object.assign(player, {
    x, y: GROUND_Y - 24, vx: 0, vy: 0, face: 1, grounded: false, jumpsLeft: 2,
    hp: player.maxHp, qi: Math.max(player.qi, 1), atk: null, parryT: 0, parryCd: 0,
    dashT: 0, dashCd: 0, lungeT: 0, healT: 0, hurtT: 0, invulnT: 1.2,
    coyote: 0, jumpBuf: 0, dead: false, trail: [], ghosts: [],
  });
}

const parryActive = () => player.parryT > PARRY_RECOV;
const playerEvasive = () => player.dashT > 0 || player.lungeT > 0 || player.invulnT > 0;

function collideSolids(e, dt) {
  e.x += e.vx * dt;
  for (const s of solids) {
    if (s.oneWay) continue;
    if (entHitsSolid(e, s)) {
      if (e.vx > 0) e.x = s.x - e.w / 2;
      else if (e.vx < 0) e.x = s.x + s.w + e.w / 2;
      e.vx = 0;
    }
  }
  const prevBottom = e.y + e.h / 2;
  e.y += e.vy * dt;
  e.grounded = false;
  for (const s of solids) {
    if (!entHitsSolid(e, s)) continue;
    if (s.oneWay) {
      if (e.vy > 0 && prevBottom <= s.y + 6) { e.y = s.y - e.h / 2; e.vy = 0; e.grounded = true; }
      continue;
    }
    if (e.vy > 0) { e.y = s.y - e.h / 2; e.vy = 0; e.grounded = true; }
    else if (e.vy < 0) { e.y = s.y + s.h + e.h / 2; e.vy = 0; }
  }
}

function gainQi(n = 1) {
  if (player.qi < player.maxQi) {
    player.qi = Math.min(player.maxQi, player.qi + n);
    floater(player.x, player.y - 40, '+氣 Qi', COL.cyan);
    AudioSys.qi();
  }
}
function gainTalis(n) {
  player.talis = clamp(player.talis + n, 0, 100);
}

// resolusi semua serangan musuh terhadap pemain
// return: 'hit' | 'deflect' | false
function attackPlayer(hb, dmg, opts = {}) {
  if (player.dead || game.state !== 'play') return false;
  if (!hbOverlap(hb, player)) return false;
  if (playerEvasive()) return false;
  if (parryActive() && !opts.unblockable) {
    // TANGKIS SEMPURNA
    const cx = (hb.x + player.x) / 2, cy = (hb.y + player.y) / 2;
    spark(cx, cy, COL.gold, 14, 380);
    ring(cx, cy, COL.cyan, 70, 0.25);
    game.hitstop = Math.max(game.hitstop, 0.09);
    game.slowmo = 0.22;
    cam.shake = Math.max(cam.shake, 5);
    gainQi(1);
    gainTalis(34);
    player.parryT = PARRY_ACTIVE + PARRY_RECOV; // rantai tangkis
    player.parryCd = 0;
    AudioSys.parry();
    floater(cx, cy - 30, 'TANGKIS!', COL.gold, 15);
    if (opts.attacker) {
      const a = opts.attacker;
      if (a.type === 'boss') {
        a.posture++;
        floater(a.x, a.y - a.h / 2 - 16, `posture ${a.posture}/4`, COL.cyan, 11);
        if (a.posture >= 4 && a.state !== 'stagger' && a.state !== 'dying') bossStagger(a);
      } else {
        a.state = 'stagger'; a.t = 1.0; a.vx = sgn(a.x - player.x) * 160;
      }
    }
    return 'deflect';
  }
  // KENA
  player.hp -= dmg;
  player.hurtT = 0.28;
  player.invulnT = 0.9;
  player.atk = null; player.healT = 0; player.parryT = 0;
  player.vx = sgn(player.x - (opts.sx ?? hb.x)) * 260;
  player.vy = -180;
  spark(player.x, player.y, COL.red, 10, 300);
  cam.shake = Math.max(cam.shake, 8);
  game.hitstop = Math.max(game.hitstop, 0.06);
  AudioSys.hurt();
  floater(player.x, player.y - 40, `-${dmg}`, COL.red, 14);
  if (player.hp <= 0) killPlayer();
  return 'hit';
}

function killPlayer() {
  player.hp = 0;
  player.dead = true;
  spark(player.x, player.y, COL.red, 26, 420, 0.7);
  spark(player.x, player.y, COL.white, 12, 300, 0.5);
  ring(player.x, player.y, COL.red, 120, 0.5);
  cam.shake = 14;
  game.slowmo = 0.6;
  AudioSys.explode();
  setTimeout(() => { if (player.dead) game.state = 'dead'; }, 900);
}

function updatePlayer(dt) {
  const p = player;
  if (p.dead) { p.vy += GRAV * dt; collideSolids(p, dt); return; }

  // timer
  p.parryCd = Math.max(0, p.parryCd - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.invulnT = Math.max(0, p.invulnT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.coyote = Math.max(0, p.coyote - dt);
  p.jumpBuf = Math.max(0, p.jumpBuf - dt);
  if (p.parryT > 0) p.parryT -= dt;

  const inRecov = p.parryT > 0 && p.parryT <= PARRY_RECOV;
  const locked = p.hurtT > 0 || p.healT > 0 || inRecov || p.lungeT > 0;

  // --- heal channel ---
  if (p.healT > 0) {
    p.healT -= dt;
    p.vx = lerp(p.vx, 0, 12 * dt);
    if (Math.random() < 0.4) spark(p.x + rnd(-12, 12), p.y + rnd(-20, 20), COL.cyan, 1, 60, 0.5);
    if (p.healT <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 35);
      ring(p.x, p.y, COL.cyan, 55, 0.35);
      floater(p.x, p.y - 44, '+35', COL.cyan, 15);
    }
  }

  // --- dash / lunge talisman ---
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vy = 0;
    p.ghosts.push({ x: p.x, y: p.y, face: p.face, t: 0.25 });
  } else if (p.lungeT > 0) {
    p.lungeT -= dt;
    p.vy = 0;
    p.ghosts.push({ x: p.x, y: p.y, face: p.face, t: 0.25 });
    // tempel segel ke musuh pertama yang tersentuh
    const lungeHb = { x: p.x + p.face * 20, y: p.y, w: 60, h: 50 };
    for (const e of enemies) {
      if (e.state === 'dead' || e.sealed) continue;
      if (hbOverlap(lungeHb, e)) {
        e.sealed = true;
        seals.push({ enemy: e, t: 0, x: e.x, y: e.y });
        p.lungeT = 0; p.vx = p.face * 120;
        game.hitstop = Math.max(game.hitstop, 0.08);
        spark(e.x, e.y, COL.red, 10, 260);
        floater(e.x, e.y - e.h / 2 - 14, '符 tertempel!', COL.red, 13);
        AudioSys.seal();
        break;
      }
    }
    if (p.lungeT <= 0 && !seals.some(s => s.t < 0.05)) gainTalis(50); // meleset: refund separuh
  } else if (!locked) {
    // --- gerak horizontal ---
    const dir = (isHeld('right') ? 1 : 0) - (isHeld('left') ? 1 : 0);
    const spd = 340 * (p.atk ? 0.35 : 1);
    p.vx = lerp(p.vx, dir * spd, (p.grounded ? 14 : 8) * dt);
    if (dir !== 0 && !p.atk) p.face = dir;
    if (dir !== 0 && p.grounded) p.runPhase += dt * 11;

    // --- lompat (buffer + coyote + double) ---
    if (wasPressed('jump')) p.jumpBuf = 0.12;
    if (p.jumpBuf > 0) {
      if (p.grounded || p.coyote > 0) {
        p.vy = -760; p.jumpBuf = 0; p.coyote = 0; p.jumpsLeft = 1;
        AudioSys.jump();
      } else if (p.jumpsLeft > 0) {
        p.vy = -700; p.jumpBuf = 0; p.jumpsLeft--;
        spark(p.x, p.y + 20, COL.cyan, 6, 160, 0.25);
        AudioSys.jump();
      }
    }
    if (p.vy < -200 && !isHeld('jump')) p.vy = -200; // potong lompatan

    // --- dash ---
    if (wasPressed('dash') && p.dashCd <= 0) {
      p.dashT = DASH_TIME; p.dashCd = DASH_CD;
      p.vx = (dir !== 0 ? dir : p.face) * 720;
      p.face = sgn(p.vx);
      p.atk = null;
      AudioSys.dash();
    }

    // --- serang ---
    if (wasPressed('attack')) {
      if (!p.atk) p.atk = { t: 0, idx: 0, hitSet: new Set(), queued: false };
      else if (p.atk.t > 0.13 && p.atk.idx < 2) p.atk.queued = true;
    }

    // --- tangkis ---
    if (wasPressed('parry') && p.parryCd <= 0 && !p.atk) {
      p.parryT = PARRY_ACTIVE + PARRY_RECOV;
      p.parryCd = 0.5;
    }

    // --- talisman ---
    if (wasPressed('talis') && p.talis >= 100 && !p.atk) {
      p.talis = 0;
      p.lungeT = 0.17;
      p.vx = p.face * 950;
      spark(p.x, p.y, COL.red, 8, 200, 0.3);
      AudioSys.dash();
    }

    // --- heal ---
    if (wasPressed('heal') && p.grounded && p.qi > 0 && !p.atk && p.hp < p.maxHp) {
      p.qi--; p.healT = 0.55; p.atk = null;
      AudioSys.heal();
    }
  }

  // --- update swing serangan ---
  if (p.atk) {
    const a = p.atk;
    a.t += dt;
    const DUR = 0.24;
    if (a.t >= 0.07 && a.t <= 0.15) {
      const hb = { x: p.x + p.face * 38, y: p.y - 2, w: 80, h: 60 };
      for (const e of enemies) {
        if (e.state === 'dead' || a.hitSet.has(e)) continue;
        if (hbOverlap(hb, e)) {
          a.hitSet.add(e);
          const dmg = a.idx === 2 ? 18 : 12;
          damageEnemy(e, dmg, p.face * (a.idx === 2 ? 220 : 120));
          gainTalis(18);
        }
      }
    }
    if (a.t === dt) AudioSys.slash(); // frame pertama
    if (a.t >= DUR) {
      if (a.queued) p.atk = { t: 0, idx: a.idx + 1, hitSet: new Set(), queued: false };
      else p.atk = null;
      if (p.atk) AudioSys.slash();
    }
  }

  // --- fisika ---
  if (p.dashT <= 0 && p.lungeT <= 0) p.vy += GRAV * dt;
  p.vy = Math.min(p.vy, 1100);
  const wasGrounded = p.grounded;
  collideSolids(p, dt);
  if (wasGrounded && !p.grounded) p.coyote = 0.1;
  if (p.grounded) p.jumpsLeft = 2;
  p.x = clamp(p.x, 20, LEVEL_W - 20);

  // jejak syal & ghost dash
  p.trail.unshift({ x: p.x - p.face * 8, y: p.y - 16 });
  if (p.trail.length > 12) p.trail.pop();
  for (let i = p.ghosts.length - 1; i >= 0; i--) {
    p.ghosts[i].t -= dt;
    if (p.ghosts[i].t <= 0) p.ghosts.splice(i, 1);
  }

  // checkpoint gerbang boss
  if (!game.checkpointHit && p.x > 2520) {
    game.checkpointHit = true;
    game.spawnX = 2520;
    floater(p.x, p.y - 60, '— Checkpoint —', COL.gold, 15);
  }
  // pemicu boss
  if (!game.bossFight && boss && p.x > BOSS_TRIGGER_X) startBossFight();
}

// ------------------------------------------------------------
// Musuh
// ------------------------------------------------------------
function makeGrunt(x, opts = {}) {
  return {
    type: 'grunt', x, y: GROUND_Y - 25, w: 30, h: 50, vx: 0, vy: 0, face: -1,
    hp: 45, maxHp: 45, state: 'patrol', t: rnd(0, 2), flash: 0, grounded: false,
    home: x, sealed: false, ...opts,
  };
}
function makeDrone(x, y, opts = {}) {
  return {
    type: 'drone', x, y, w: 30, h: 26, vx: 0, vy: 0, face: -1,
    hp: 26, maxHp: 26, state: 'hover', t: rnd(0.5, 2), flash: 0,
    homeY: y, ph: rnd(0, 6.28), sealed: false, ...opts,
  };
}

function damageEnemy(e, dmg, kbx = 0) {
  if (e.state === 'dead' || e.state === 'dormant') return;
  if (e.type === 'boss' && e.state === 'stagger') dmg = Math.round(dmg * 1.5);
  e.hp -= dmg;
  e.flash = 0.1;
  spark(e.x, e.y, COL.white, 6, 240);
  floater(e.x + rnd(-10, 10), e.y - e.h / 2 - 6, `${dmg}`, COL.white, 12);
  game.hitstop = Math.max(game.hitstop, 0.03);
  AudioSys.hit();
  if (e.type !== 'boss') {
    e.vx += kbx;
    if (e.state !== 'strike') { e.state = 'stagger'; e.t = Math.max(e.t, 0.18); }
    if (e.hp <= 0) killEnemy(e);
  } else if (e.hp <= 0 && e.state !== 'dying') {
    bossDie(e);
  }
}

function killEnemy(e) {
  e.state = 'dead';
  spark(e.x, e.y, COL.red, 18, 380, 0.6);
  spark(e.x, e.y, COL.cyan, 8, 260, 0.4);
  ring(e.x, e.y, COL.red, 70, 0.35);
  cam.shake = Math.max(cam.shake, 4);
  gainQi(1);
  gainTalis(15);
  AudioSys.kill();
}

function updateGrunt(e, dt) {
  e.flash = Math.max(0, e.flash - dt);
  const dx = player.x - e.x, adx = Math.abs(dx);
  e.t -= dt;
  switch (e.state) {
    case 'patrol':
      e.vx = lerp(e.vx, 0, 10 * dt);
      if (e.t <= 0) { e.face *= -1; e.t = rnd(1.5, 3); }
      if (adx < 380 && Math.abs(player.y - e.y) < 120 && !player.dead) { e.state = 'chase'; }
      break;
    case 'chase':
      e.face = sgn(dx);
      e.vx = lerp(e.vx, e.face * 130, 8 * dt);
      if (player.dead) { e.state = 'patrol'; e.t = 2; break; }
      if (adx < 72 && Math.abs(player.y - e.y) < 54) { e.state = 'windup'; e.t = 0.45; e.vx = 0; }
      break;
    case 'windup': // telegraf — kedip putih, saat inilah pemain bersiap menangkis
      e.vx = lerp(e.vx, 0, 14 * dt);
      e.face = sgn(dx) || e.face;
      if (e.t <= 0) { e.state = 'strike'; e.t = 0.12; e.struck = false; e.vx = e.face * 160; }
      break;
    case 'strike':
      if (!e.struck) {
        e.struck = true;
        attackPlayer({ x: e.x + e.face * 34, y: e.y, w: 62, h: 46 }, 14, { attacker: e, sx: e.x });
      }
      if (e.t <= 0) { e.state = 'recover'; e.t = 0.7; }
      break;
    case 'recover':
      e.vx = lerp(e.vx, 0, 10 * dt);
      if (e.t <= 0) e.state = 'chase';
      break;
    case 'stagger':
      e.vx = lerp(e.vx, 0, 6 * dt);
      if (e.t <= 0) e.state = 'chase';
      break;
  }
  e.vy += GRAV * dt;
  collideSolids(e, dt);
}

function updateDrone(e, dt) {
  e.flash = Math.max(0, e.flash - dt);
  e.ph += dt * 2;
  const dx = player.x - e.x;
  e.t -= dt;
  const targetY = e.homeY + Math.sin(e.ph) * 14;
  e.y = lerp(e.y, targetY, 3 * dt);
  switch (e.state) {
    case 'hover': {
      const want = Math.abs(dx) < 200 ? -sgn(dx) * 60 : (Math.abs(dx) > 330 ? sgn(dx) * 60 : 0);
      e.vx = lerp(e.vx, want, 4 * dt);
      e.x += e.vx * dt;
      e.face = sgn(dx) || e.face;
      if (e.t <= 0 && Math.abs(dx) < 480 && !player.dead) { e.state = 'aim'; e.t = 0.4; }
      break;
    }
    case 'aim': // telegraf: inti menyala
      if (e.t <= 0) {
        const a = Math.atan2(player.y - e.y, player.x - e.x);
        projectiles.push({ x: e.x, y: e.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, r: 6, friendly: false, life: 3.5, dmg: 10 });
        AudioSys.tone(520, 0.1, 'square', 0.08, 220);
        e.state = 'hover'; e.t = rnd(1.8, 2.6);
      }
      break;
    case 'stagger':
      if (e.t <= 0) { e.state = 'hover'; e.t = 1; }
      break;
  }
  e.x = clamp(e.x, 30, LEVEL_W - 30);
}

// ------------------------------------------------------------
// Boss — "Jian, Panglima Perbatasan"
// ------------------------------------------------------------
function makeBoss(x) {
  return {
    type: 'boss', name: '將 · JIAN, PANGLIMA PERBATASAN',
    x, y: GROUND_Y - 55, w: 52, h: 110, vx: 0, vy: 0, face: -1, grounded: true,
    hp: 340, maxHp: 340, state: 'dormant', t: 0, flash: 0,
    posture: 0, phase: 1, cmb: null, struck: false, airborne: false, sealed: false,
  };
}

function startBossFight() {
  game.bossFight = true;
  boss.state = 'intro'; boss.t = 1.4;
  bossWall = { x: ARENA_L - 20, y: GROUND_Y - 320, w: 20, h: 320 };
  solids.push(bossWall);
  cam.shake = 10;
  AudioSys.roar();
  floater(boss.x, boss.y - 90, boss.name, COL.red, 16);
}

function bossStagger(b) {
  b.state = 'stagger'; b.t = 1.6; b.posture = 0; b.cmb = null; b.vx = 0;
  ring(b.x, b.y, COL.cyan, 110, 0.4);
  floater(b.x, b.y - b.h / 2 - 20, 'POSTURE PECAH!', COL.cyan, 16);
  cam.shake = 8;
  AudioSys.roar();
}

function bossDie(b) {
  b.state = 'dying'; b.t = 1.8; b.cmb = null; b.vx = 0;
  game.slowmo = 0.9;
  cam.shake = 14;
  AudioSys.explode();
}

function bossPickMove(b) {
  const adx = Math.abs(player.x - b.x);
  b.face = sgn(player.x - b.x) || b.face;
  const r = Math.random();
  if (adx > 300) {
    b.state = r < 0.55 ? 'leap' : 'volley';
  } else if (adx > 180) {
    b.state = r < 0.4 ? 'walk' : (r < 0.75 ? 'volley' : 'leap');
  } else {
    b.state = r < 0.72 ? 'combo' : 'leap';
  }
  if (b.state === 'combo') {
    // fase 2: kombo lebih panjang, selalu diakhiri tusukan merah
    const steps = [{ kind: 'slash' }, { kind: 'slash' }];
    if (b.phase === 2) steps.push({ kind: 'slash' });
    if (b.phase === 2 || Math.random() < 0.5) steps.push({ kind: 'thrust' });
    b.cmb = { i: 0, steps, sub: 'windup', t: steps[0].kind === 'thrust' ? 0.55 : 0.42 };
  }
  if (b.state === 'leap') { b.t = 0.35; b.sub = 'crouch'; }
  if (b.state === 'volley') { b.t = 0.45; b.fired = false; }
  if (b.state === 'walk') b.t = rnd(0.5, 0.9);
}

function updateBoss(b, dt) {
  b.flash = Math.max(0, b.flash - dt);
  const spd = b.phase === 2 ? 1.3 : 1;
  const dx = player.x - b.x;
  b.t -= dt * (b.state === 'combo' ? 0 : 1); // combo pakai timer sendiri

  // pemicu fase 2
  if (b.phase === 1 && b.hp <= b.maxHp / 2 && b.state !== 'dying') {
    b.phase = 2;
    ring(b.x, b.y, COL.red, 140, 0.5);
    spark(b.x, b.y, COL.red, 24, 420, 0.6);
    floater(b.x, b.y - 90, 'FASE 2 — 怒', COL.red, 18);
    cam.shake = 10;
    AudioSys.roar();
  }

  switch (b.state) {
    case 'dormant':
      b.face = -1;
      break;
    case 'intro':
      if (b.t <= 0) { b.state = 'idle'; b.t = 0.6; }
      break;
    case 'idle':
      b.vx = lerp(b.vx, 0, 8 * dt);
      b.face = sgn(dx) || b.face;
      if (b.t <= 0 && !player.dead) bossPickMove(b);
      break;
    case 'walk':
      b.face = sgn(dx) || b.face;
      b.vx = lerp(b.vx, b.face * 150 * spd, 6 * dt);
      if (b.t <= 0 || Math.abs(dx) < 160) { b.state = 'idle'; b.t = 0.15; }
      break;
    case 'combo': {
      const c = b.cmb;
      if (!c) { b.state = 'idle'; b.t = 0.5; break; }
      c.t -= dt * spd;
      const step = c.steps[c.i];
      if (c.sub === 'windup') {
        b.vx = lerp(b.vx, 0, 10 * dt);
        b.face = sgn(dx) || b.face;
        if (c.t <= 0) {
          c.sub = 'hit'; c.t = step.kind === 'thrust' ? 0.22 : 0.1;
          c.hitDone = false;
          b.vx = b.face * (step.kind === 'thrust' ? 780 : 200);
          AudioSys.slash();
        }
      } else if (c.sub === 'hit') {
        const reach = step.kind === 'thrust' ? 70 : 95;
        if (!c.hitDone) {
          const res = attackPlayer(
            { x: b.x + b.face * reach * 0.7, y: b.y - 6, w: reach + 60, h: 90 },
            step.kind === 'thrust' ? 26 : 18,
            { attacker: b, sx: b.x, unblockable: step.kind === 'thrust' }
          );
          if (res) c.hitDone = true;
          if (b.state !== 'combo') break; // posture pecah di tengah kombo
        }
        if (c.t <= 0) { c.sub = 'gap'; c.t = 0.26; b.vx *= 0.2; }
      } else if (c.sub === 'gap') {
        b.vx = lerp(b.vx, 0, 10 * dt);
        if (c.t <= 0) {
          c.i++;
          if (c.i >= c.steps.length) { b.cmb = null; b.state = 'idle'; b.t = rnd(0.5, 0.9) / spd; }
          else {
            c.sub = 'windup';
            c.t = c.steps[c.i].kind === 'thrust' ? 0.55 : 0.38;
          }
        }
      }
      break;
    }
    case 'leap':
      if (b.sub === 'crouch') {
        b.vx = 0;
        if (b.t <= 0) {
          b.sub = 'air'; b.airborne = true;
          b.vy = -820;
          const T = 0.72;
          b.vx = clamp((player.x - b.x) / T, -560, 560);
          b.face = sgn(b.vx) || b.face;
        }
      } else if (b.sub === 'air') {
        if (b.grounded && b.vy >= 0) {
          b.sub = null; b.airborne = false;
          b.state = 'idle'; b.t = 0.7 / spd;
          // hantaman mendarat (merah) + gelombang kejut yang bisa ditangkis
          cam.shake = 11;
          spark(b.x, GROUND_Y, COL.red, 16, 330, 0.5);
          ring(b.x, GROUND_Y - 10, COL.red, 90, 0.3);
          AudioSys.explode();
          attackPlayer({ x: b.x, y: GROUND_Y - 40, w: 170, h: 80 }, 24, { attacker: b, sx: b.x, unblockable: true });
          for (const d of [-1, 1]) {
            projectiles.push({ x: b.x + d * 40, y: GROUND_Y - 14, vx: d * 340, vy: 0, r: 9, friendly: false, life: 2.2, dmg: 12, wave: true });
          }
          if (b.phase === 2) {
            for (const d of [-1, 1]) {
              projectiles.push({ x: b.x + d * 40, y: GROUND_Y - 14, vx: d * 520, vy: 0, r: 9, friendly: false, life: 2.2, dmg: 12, wave: true });
            }
          }
        }
      }
      break;
    case 'volley':
      b.vx = lerp(b.vx, 0, 10 * dt);
      b.face = sgn(dx) || b.face;
      if (b.t <= 0 && !b.fired) {
        b.fired = true;
        const n = b.phase === 2 ? 5 : 3;
        const base = Math.atan2(player.y - (b.y - 20), player.x - b.x);
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * 0.16;
          projectiles.push({ x: b.x + b.face * 30, y: b.y - 20, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, r: 7, friendly: false, life: 3, dmg: 12 });
        }
        AudioSys.tone(420, 0.15, 'square', 0.1, 160);
        b.t = 0.5;
      } else if (b.fired && b.t <= 0) { b.state = 'idle'; b.t = 0.4 / spd; }
      break;
    case 'stagger':
      b.vx = lerp(b.vx, 0, 6 * dt);
      if (b.t <= 0) { b.state = 'idle'; b.t = 0.3; }
      break;
    case 'dying':
      if (Math.random() < 0.3) {
        spark(b.x + rnd(-30, 30), b.y + rnd(-50, 50), Math.random() < 0.5 ? COL.red : COL.gold, 6, 300, 0.5);
      }
      if (b.t <= 0) {
        b.state = 'dead';
        ring(b.x, b.y, COL.white, 200, 0.6);
        spark(b.x, b.y, COL.gold, 40, 520, 0.9);
        AudioSys.explode();
        game.winTimer = 1.6;
      }
      break;
  }

  if (b.state !== 'dead') {
    b.vy += GRAV * dt;
    collideSolids(b, dt);
    b.x = clamp(b.x, ARENA_L + 40, ARENA_R - 40);
  }
}

// ------------------------------------------------------------
// Proyektil & Segel Talisman
// ------------------------------------------------------------
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    pr.life -= dt;
    let dead = pr.life <= 0;

    if (!dead && !pr.wave) {
      for (const s of solids) {
        if (s.oneWay) continue;
        if (pr.x > s.x && pr.x < s.x + s.w && pr.y > s.y && pr.y < s.y + s.h) {
          dead = true; spark(pr.x, pr.y, COL.steel, 5, 150, 0.2);
          break;
        }
      }
    }

    if (!dead && pr.friendly) {
      for (const e of enemies) {
        if (e.state === 'dead' || e.state === 'dormant') continue;
        if (hbOverlap({ x: pr.x, y: pr.y, w: pr.r * 2, h: pr.r * 2 }, e)) {
          damageEnemy(e, 30, sgn(pr.vx) * 120);
          dead = true;
          break;
        }
      }
    } else if (!dead && !pr.friendly && !player.dead) {
      const hb = { x: pr.x, y: pr.y, w: pr.r * 2, h: pr.r * 2 };
      if (hbOverlap(hb, player)) {
        if (parryActive() && !playerEvasive()) {
          // PANTULKAN — cari musuh terdekat
          let tgt = null, best = 1e12;
          for (const e of enemies) {
            if (e.state === 'dead' || e.state === 'dormant') continue;
            const d = dist2(pr.x, pr.y, e.x, e.y);
            if (d < best) { best = d; tgt = e; }
          }
          const spd2 = 620;
          if (tgt) {
            const a = Math.atan2(tgt.y - pr.y, tgt.x - pr.x);
            pr.vx = Math.cos(a) * spd2; pr.vy = Math.sin(a) * spd2;
          } else { pr.vx = -pr.vx * 1.5; pr.vy = -pr.vy * 1.5; }
          pr.friendly = true; pr.wave = false; pr.life = 3;
          spark(pr.x, pr.y, COL.gold, 10, 300);
          gainTalis(20);
          game.hitstop = Math.max(game.hitstop, 0.05);
          AudioSys.parry();
          floater(pr.x, pr.y - 20, 'PANTUL!', COL.gold, 13);
        } else {
          const res = attackPlayer(hb, pr.dmg, { sx: pr.x - pr.vx });
          if (res === 'hit') dead = true;
        }
      }
    }
    if (dead) projectiles.splice(i, 1);
  }
}

function updateSeals(dt) {
  for (let i = seals.length - 1; i >= 0; i--) {
    const s = seals[i];
    s.t += dt;
    if (s.enemy.state !== 'dead') { s.x = s.enemy.x; s.y = s.enemy.y - 8; }
    if (s.t >= 1.0) {
      // LEDAKAN FU
      seals.splice(i, 1);
      s.enemy.sealed = false;
      spark(s.x, s.y, COL.red, 26, 460, 0.7);
      spark(s.x, s.y, COL.gold, 14, 360, 0.5);
      ring(s.x, s.y, COL.red, 130, 0.45);
      cam.shake = Math.max(cam.shake, 10);
      game.hitstop = Math.max(game.hitstop, 0.07);
      AudioSys.explode();
      for (const e of enemies) {
        if (e.state === 'dead' || e.state === 'dormant') continue;
        const d2 = dist2(e.x, e.y, s.x, s.y);
        if (e === s.enemy) damageEnemy(e, 55, 0);
        else if (d2 < 95 * 95) damageEnemy(e, 35, sgn(e.x - s.x) * 200);
      }
    }
  }
}

// ------------------------------------------------------------
// Reset dunia / respawn
// ------------------------------------------------------------
function resetWorld() {
  buildSolids();
  enemies = [
    makeGrunt(700), makeGrunt(1150), makeDrone(1260, 300),
    makeGrunt(1620), makeGrunt(1720), makeDrone(1880, 260),
    makeGrunt(2160), makeDrone(2260, 290), makeGrunt(2380),
  ];
  boss = makeBoss(3080);
  enemies.push(boss);
  projectiles = []; seals = []; particles = []; floaters = [];
  bossWall = null;
  Object.assign(game, { spawnX: 120, checkpointHit: false, bossFight: false, winTimer: 0, hitstop: 0, slowmo: 0 });
  player.qi = 1; player.talis = 0;
  resetPlayer(120);
  cam.x = 0; cam.shake = 0;
}

function respawn() {
  // musuh yang mati tetap mati; boss di-reset kalau fight sedang berjalan
  if (game.bossFight) {
    const idx = solids.indexOf(bossWall);
    if (idx >= 0) solids.splice(idx, 1);
    bossWall = null;
    game.bossFight = false;
    Object.assign(boss, { hp: boss.maxHp, state: 'dormant', t: 0, posture: 0, phase: 1, cmb: null, x: 3080, y: GROUND_Y - 55, vx: 0, vy: 0, sealed: false });
  }
  projectiles = []; seals = [];
  for (const e of enemies) e.sealed = false;
  game.winTimer = 0; game.hitstop = 0; game.slowmo = 0;
  resetPlayer(game.spawnX);
  game.state = 'play';
}

// ------------------------------------------------------------
// Kamera
// ------------------------------------------------------------
function updateCamera(dt) {
  let lo = 0, hi = LEVEL_W - VIEW_W;
  if (game.bossFight) lo = hi; // arena boss: kamera terkunci menampilkan seluruh arena
  const target = clamp(player.x - VIEW_W / 2 + player.face * 40, lo, hi);
  cam.x = lerp(cam.x, target, 6 * dt);
  cam.shake = Math.max(0, cam.shake - 40 * dt);
}

// ------------------------------------------------------------
// Render — latar
// ------------------------------------------------------------
function drawBackground(t) {
  // langit
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, COL.bg0); g.addColorStop(0.6, COL.bg1); g.addColorStop(1, '#0c1119');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // bintang
  for (const s of deco.stars) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 1.5 + s.tw);
    ctx.fillStyle = COL.white;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  // bulan merah — ikon Nine Sols
  const mx = 700 - cam.x * 0.05, my = 120;
  ctx.save();
  ctx.shadowColor = COL.redGlow; ctx.shadowBlur = 60;
  ctx.fillStyle = '#c93a2e';
  ctx.beginPath(); ctx.arc(mx, my, 55, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#a52c22';
  ctx.beginPath(); ctx.arc(mx - 14, my - 8, 12, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 18, my + 14, 8, 0, 7); ctx.fill();
  ctx.restore();

  // menara / pagoda jauh
  const par1 = cam.x * 0.18;
  ctx.fillStyle = '#0d141f';
  for (const tw of deco.farTowers) {
    const x = ((tw.x - par1) % (LEVEL_W * 0.4) + LEVEL_W * 0.4) % (LEVEL_W * 0.4) - 100;
    if (x < -160 || x > VIEW_W + 40) continue;
    const top = GROUND_Y - 60 - tw.h;
    ctx.fillRect(x, top, tw.w, tw.h + 60);
    if (tw.pagoda) {
      for (let r2 = 0; r2 < 3; r2++) {
        const rw = tw.w + 26 - r2 * 8, ry = top - 16 - r2 * 20;
        ctx.beginPath();
        ctx.moveTo(x + tw.w / 2 - rw / 2, ry + 14);
        ctx.lineTo(x + tw.w / 2 + rw / 2, ry + 14);
        ctx.lineTo(x + tw.w / 2, ry - 6);
        ctx.closePath(); ctx.fill();
      }
    } else {
      // pilon teknologi: lampu merah berkedip
      ctx.fillStyle = `rgba(255,74,61,${0.4 + 0.4 * Math.sin(t * 2 + tw.x)})`;
      ctx.fillRect(x + tw.w / 2 - 2, top - 8, 4, 4);
      ctx.fillStyle = '#0d141f';
    }
  }

  // lentera melayang
  for (const l of deco.lanterns) {
    const x = l.x - cam.x * 0.35;
    if (x < -20 || x > VIEW_W + 20) continue;
    const y = l.y + Math.sin(t * 0.7 + l.ph) * 8;
    ctx.save();
    ctx.shadowColor = COL.redGlow; ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(255,120,80,0.75)';
    ctx.fillRect(x - 3, y - 5, 6, 10);
    ctx.restore();
  }

  // bambu
  const par2 = cam.x * 0.55;
  for (const b of deco.bamboo) {
    const x = b.x - par2;
    if (x < -30 || x > VIEW_W + 30) continue;
    const sway = Math.sin(t * 0.8 + b.sway) * 5;
    ctx.strokeStyle = '#11212a';
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 10);
    ctx.quadraticCurveTo(x + sway * 0.4, GROUND_Y - b.h * 0.6, x + sway, GROUND_Y - b.h);
    ctx.stroke();
    ctx.fillStyle = '#132631';
    for (let i2 = 1; i2 <= 3; i2++) {
      const ly = GROUND_Y - b.h * (0.55 + i2 * 0.15);
      ctx.beginPath();
      ctx.ellipse(x + sway * 0.7 + i2 * 6 - 9, ly, 16, 3.5, (i2 % 2 ? 0.5 : -0.5), 0, 7);
      ctx.fill();
    }
  }

  // kabut
  for (let i = 0; i < 3; i++) {
    const fy = 330 + i * 55;
    ctx.fillStyle = `rgba(60,90,110,${0.05 + i * 0.02})`;
    ctx.beginPath();
    for (let x = -20; x <= VIEW_W + 20; x += 40) {
      const y = fy + Math.sin((x + cam.x * 0.7) * 0.01 + t * 0.4 + i * 2) * 14;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.lineTo(VIEW_W + 20, VIEW_H); ctx.lineTo(-20, VIEW_H);
    ctx.closePath(); ctx.fill();
  }
}

function drawSolids() {
  for (const s of solids) {
    if (s === bossWall) {
      // penghalang energi merah
      ctx.fillStyle = `rgba(255,74,61,${0.25 + 0.12 * Math.sin(game.time * 6)})`;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = COL.red;
      ctx.fillRect(s.x + s.w / 2 - 1, s.y, 2, s.h);
      continue;
    }
    if (s.x < -50 || s.w > LEVEL_W) {
      if (s.y >= GROUND_Y - 10) {
        // tanah
        ctx.fillStyle = COL.steelDark;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = '#26333b';
        ctx.fillRect(s.x, s.y, s.w, 6);
        ctx.strokeStyle = 'rgba(60,230,208,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(s.x, s.y + 1); ctx.lineTo(s.x + s.w, s.y + 1); ctx.stroke();
        // panel garis
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1;
        for (let x = Math.floor(s.x / 90) * 90; x < s.x + s.w; x += 90) {
          ctx.beginPath(); ctx.moveTo(x, s.y + 6); ctx.lineTo(x, s.y + s.h); ctx.stroke();
        }
      }
      continue; // dinding dunia tidak digambar
    }
    // platform melayang
    ctx.fillStyle = COL.steelDark;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#2a3841';
    ctx.fillRect(s.x, s.y, s.w, 4);
    ctx.strokeStyle = 'rgba(60,230,208,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(s.x + 2, s.y + 1); ctx.lineTo(s.x + s.w - 2, s.y + 1); ctx.stroke();
  }
}

// ------------------------------------------------------------
// Render — entitas
// ------------------------------------------------------------
function drawYi(p) {
  // ghost dash
  for (const g of p.ghosts) {
    ctx.save();
    ctx.globalAlpha = g.t * 1.6;
    ctx.translate(g.x, g.y);
    ctx.scale(g.face, 1);
    ctx.fillStyle = COL.cyanDim;
    ctx.fillRect(-8, -18, 16, 36);
    ctx.restore();
  }

  // syal merah — jejak
  if (p.trail.length > 2) {
    ctx.save();
    ctx.strokeStyle = COL.red;
    ctx.lineCap = 'round';
    for (let i = 0; i < p.trail.length - 1; i++) {
      const a = p.trail[i], b = p.trail[i + 1];
      ctx.globalAlpha = (1 - i / p.trail.length) * 0.9;
      ctx.lineWidth = Math.max(1, 5 - i * 0.4);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.invulnT > 0 && !p.dead && Math.floor(game.time * 18) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.scale(p.face, 1);
  if (p.hurtT > 0) { ctx.rotate(-0.15); }

  const bob = p.grounded && Math.abs(p.vx) > 40 ? Math.sin(p.runPhase) * 2 : 0;

  // kaki
  ctx.strokeStyle = '#c9c2b4';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  const legA = p.grounded && Math.abs(p.vx) > 40 ? Math.sin(p.runPhase) * 8 : (p.grounded ? 3 : 6);
  ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(-3 - legA * 0.6, 22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 6); ctx.lineTo(4 + legA * 0.6, 22); ctx.stroke();

  // tubuh
  ctx.fillStyle = COL.white;
  ctx.beginPath();
  ctx.roundRect(-9, -14 + bob, 18, 26, 7);
  ctx.fill();
  // dada garis merah
  ctx.strokeStyle = COL.red;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-4, -10 + bob); ctx.lineTo(4, -2 + bob); ctx.stroke();

  // kepala + telinga kucing (ciri Yi si Solarian)
  ctx.fillStyle = '#e8e2d5';
  ctx.beginPath(); ctx.arc(2, -22 + bob, 8.5, 0, 7); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, -28 + bob); ctx.lineTo(-7, -37 + bob); ctx.lineTo(0, -30 + bob); ctx.closePath();
  ctx.moveTo(4, -29 + bob); ctx.lineTo(8, -38 + bob); ctx.lineTo(9, -29 + bob); ctx.closePath();
  ctx.fill();
  // garis mata cyan
  ctx.strokeStyle = COL.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(4, -23 + bob); ctx.lineTo(10, -23 + bob); ctx.stroke();

  // pedang
  if (p.atk) {
    const a = p.atk;
    const prog = clamp(a.t / 0.24, 0, 1);
    const from = a.idx % 2 === 0 ? -1.9 : 1.2;
    const to = a.idx % 2 === 0 ? 1.2 : -1.9;
    const ang = lerp(from, to, Math.min(1, prog * 1.8));
    ctx.save();
    ctx.translate(6, -8 + bob);
    ctx.rotate(ang);
    ctx.strokeStyle = COL.white;
    ctx.shadowColor = COL.cyanGlow; ctx.shadowBlur = 10;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(38, 0); ctx.stroke();
    ctx.restore();
    // busur sabit
    ctx.save();
    ctx.strokeStyle = `rgba(242,237,228,${0.75 * (1 - prog)})`;
    ctx.shadowColor = COL.cyanGlow; ctx.shadowBlur = 14;
    ctx.lineWidth = 5 * (1 - prog * 0.5);
    ctx.beginPath();
    ctx.arc(8, -6 + bob, 44, from + 0.2, ang, from > to);
    ctx.stroke();
    ctx.restore();
  } else {
    // pedang di punggung
    ctx.strokeStyle = '#b9b2a2';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-10, -20 + bob); ctx.lineTo(-24, 2 + bob); ctx.stroke();
  }

  // visual tangkis
  if (p.parryT > 0) {
    const active = parryActive();
    ctx.save();
    ctx.strokeStyle = active ? COL.cyan : COL.cyanDim;
    ctx.shadowColor = COL.cyanGlow; ctx.shadowBlur = active ? 16 : 4;
    ctx.lineWidth = active ? 4 : 2;
    ctx.beginPath();
    ctx.arc(4, -6 + bob, 26, -1.15, 1.15);
    ctx.stroke();
    ctx.restore();
  }

  // heal glow
  if (p.healT > 0) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = COL.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -6, 20 + Math.sin(game.time * 20) * 4, 0, 7); ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawGrunt(e) {
  if (e.state === 'dead') return;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.scale(e.face, 1);
  const flash = e.flash > 0 || e.state === 'windup' && Math.floor(game.time * 16) % 2 === 0;
  // tubuh bungkuk
  ctx.fillStyle = flash ? COL.white : COL.steel;
  ctx.beginPath();
  ctx.roundRect(-12, -18, 24, 36, 8);
  ctx.fill();
  // kepala
  ctx.fillStyle = flash ? COL.white : '#2c373e';
  ctx.beginPath(); ctx.arc(7, -22, 8, 0, 7); ctx.fill();
  // mata merah
  ctx.fillStyle = e.state === 'windup' ? '#ffffff' : COL.red;
  ctx.shadowColor = COL.redGlow; ctx.shadowBlur = 8;
  ctx.fillRect(8, -24, 6, 3);
  ctx.shadowBlur = 0;
  // lengan bilah
  const armAng = e.state === 'windup' ? -1.4 : (e.state === 'strike' ? 0.5 : -0.4);
  ctx.save();
  ctx.translate(8, -6);
  ctx.rotate(armAng);
  ctx.strokeStyle = flash ? COL.white : '#8a939b';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, 0); ctx.stroke();
  ctx.restore();
  // kaki
  ctx.strokeStyle = '#2c373e';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-5, 16); ctx.lineTo(-7, 25); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, 16); ctx.lineTo(7, 25); ctx.stroke();
  ctx.restore();
  drawHpPip(e);
}

function drawDrone(e) {
  if (e.state === 'dead') return;
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0;
  // sayap
  ctx.strokeStyle = flash ? COL.white : '#4a565f';
  ctx.lineWidth = 3;
  const w = Math.sin(game.time * 14 + e.ph) * 4;
  ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-24, -10 + w); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(24, -10 - w); ctx.stroke();
  // badan berlian
  ctx.fillStyle = flash ? COL.white : COL.steel;
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(14, 0); ctx.lineTo(0, 13); ctx.lineTo(-14, 0);
  ctx.closePath(); ctx.fill();
  // inti
  const aiming = e.state === 'aim';
  ctx.fillStyle = aiming ? '#ffffff' : COL.red;
  ctx.shadowColor = COL.redGlow; ctx.shadowBlur = aiming ? 18 : 8;
  ctx.beginPath(); ctx.arc(0, 0, aiming ? 6 : 4, 0, 7); ctx.fill();
  ctx.restore();
  drawHpPip(e);
}

function drawBossFig(b) {
  if (b.state === 'dead') return;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(b.face, 1);
  const flash = b.flash > 0;
  const winding = b.cmb && b.cmb.sub === 'windup';
  const redTele = winding && b.cmb.steps[b.cmb.i].kind === 'thrust';
  const whiteTele = winding && !redTele && Math.floor(game.time * 14) % 2 === 0;
  const staggered = b.state === 'stagger';

  if (staggered) ctx.rotate(0.18);

  // jubah
  ctx.fillStyle = flash || whiteTele ? '#d8d2c6' : COL.redDim;
  ctx.beginPath();
  ctx.moveTo(-16, -40);
  ctx.quadraticCurveTo(-34, 0, -22, 52);
  ctx.lineTo(-4, 48);
  ctx.lineTo(-6, -36);
  ctx.closePath(); ctx.fill();

  // tubuh besar
  ctx.fillStyle = flash || whiteTele ? COL.white : '#333f47';
  ctx.beginPath();
  ctx.roundRect(-16, -42, 34, 84, 10);
  ctx.fill();
  // pelindung dada
  ctx.fillStyle = flash || whiteTele ? '#eee' : '#222b31';
  ctx.beginPath();
  ctx.roundRect(-12, -34, 26, 30, 6);
  ctx.fill();
  ctx.strokeStyle = staggered ? COL.cyan : COL.red;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-8, -28); ctx.lineTo(10, -14); ctx.stroke();

  // kepala bertanduk
  ctx.fillStyle = flash || whiteTele ? COL.white : '#28323a';
  ctx.beginPath(); ctx.arc(6, -50, 11, 0, 7); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, -58); ctx.lineTo(-8, -74) ; ctx.lineTo(2, -60); ctx.closePath();
  ctx.moveTo(10, -59); ctx.lineTo(18, -73); ctx.lineTo(15, -57); ctx.closePath();
  ctx.fill();
  // mata
  ctx.fillStyle = staggered ? COL.cyan : (redTele ? '#fff' : COL.red);
  ctx.shadowColor = COL.redGlow; ctx.shadowBlur = 12;
  ctx.fillRect(8, -52, 8, 3.5);
  ctx.shadowBlur = 0;

  // tombak / halberd
  const thrusting = b.cmb && b.cmb.sub === 'hit' && b.cmb.steps[b.cmb.i].kind === 'thrust';
  const slashing = b.cmb && b.cmb.sub === 'hit' && !thrusting;
  let polAng = -0.5;
  if (winding) polAng = redTele ? 0.15 : -2.0;
  if (slashing) polAng = 1.1;
  if (thrusting) polAng = 0.05;
  ctx.save();
  ctx.translate(10, -18);
  ctx.rotate(polAng);
  ctx.strokeStyle = '#7c858d';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(66, 0); ctx.stroke();
  ctx.fillStyle = flash || whiteTele ? COL.white : '#aab2b9';
  ctx.beginPath();
  ctx.moveTo(66, -12); ctx.lineTo(88, 0); ctx.lineTo(66, 12);
  ctx.quadraticCurveTo(74, 0, 66, -12);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // busur tebasan
  if (slashing) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,190,0.7)';
    ctx.shadowColor = COL.redGlow; ctx.shadowBlur = 16;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(10, -14, 88, -1.5, 1.2); ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // telegraf merah 危 untuk serangan tak tertangkis
  if (redTele || (b.state === 'leap' && b.sub === 'crouch')) {
    ctx.save();
    const a = 0.6 + 0.4 * Math.sin(game.time * 18);
    ctx.globalAlpha = a;
    ctx.fillStyle = COL.red;
    ctx.shadowColor = COL.redGlow; ctx.shadowBlur = 18;
    ctx.font = '900 26px serif';
    ctx.textAlign = 'center';
    ctx.fillText('危', b.x, b.y - b.h / 2 - 26);
    ctx.restore();
  }
}

function drawHpPip(e) {
  if (e.hp >= e.maxHp || e.state === 'dead') return;
  const w = 34;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(e.x - w / 2, e.y - e.h / 2 - 10, w, 4);
  ctx.fillStyle = COL.red;
  ctx.fillRect(e.x - w / 2, e.y - e.h / 2 - 10, w * clamp(e.hp / e.maxHp, 0, 1), 4);
}

function drawProjectiles() {
  for (const pr of projectiles) {
    ctx.save();
    ctx.shadowBlur = 12;
    if (pr.wave) {
      ctx.shadowColor = COL.redGlow;
      ctx.fillStyle = COL.red;
      ctx.beginPath();
      ctx.moveTo(pr.x - 12 * sgn(pr.vx), pr.y + 8);
      ctx.lineTo(pr.x + 10 * sgn(pr.vx), pr.y + 8);
      ctx.lineTo(pr.x + 4 * sgn(pr.vx), pr.y - 14);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.shadowColor = pr.friendly ? COL.cyanGlow : COL.redGlow;
      ctx.fillStyle = pr.friendly ? COL.cyan : COL.red;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
}

function drawSeals() {
  for (const s of seals) {
    const pulse = 1 + Math.sin(s.t * 22) * 0.15 * (s.t * 2);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.t * 3);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = COL.redGlow; ctx.shadowBlur = 14;
    ctx.fillStyle = COL.red;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = COL.white;
    ctx.font = '700 11px serif';
    ctx.textAlign = 'center';
    ctx.fillText('符', s.x, s.y + 4);
    ctx.restore();
  }
}

function drawParticles() {
  for (const p of particles) {
    const a = clamp(p.t / p.max, 0, 1);
    if (p.kind === 'spark') {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'ring') {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3 * a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.maxR * (1 - a), 0, 7);
      ctx.stroke();
      ctx.restore();
    } else { // ember
      ctx.save();
      ctx.globalAlpha = a * 0.7;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 2, 2);
      ctx.restore();
    }
  }
  ctx.save();
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.globalAlpha = clamp(f.t / 0.4, 0, 1);
    ctx.fillStyle = f.color;
    ctx.font = `800 ${f.size}px system-ui, sans-serif`;
    ctx.fillText(f.txt, f.x, f.y);
  }
  ctx.restore();
}

function drawHints() {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '600 13px system-ui, sans-serif';
  for (const h of HINTS) {
    if (h.x < cam.x - 200 || h.x > cam.x + VIEW_W + 200) continue;
    ctx.fillStyle = 'rgba(242,237,228,0.5)';
    ctx.fillText(h.txt, h.x, 250 + Math.sin(game.time + h.x) * 3);
  }
  ctx.restore();
}

// ------------------------------------------------------------
// Render — UI
// ------------------------------------------------------------
function drawUI() {
  ctx.save();
  // HP
  const hpw = 220;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(18, 18, hpw + 4, 18);
  ctx.fillStyle = '#3a1512';
  ctx.fillRect(20, 20, hpw, 14);
  const hpFrac = clamp(player.hp / player.maxHp, 0, 1);
  const hg = ctx.createLinearGradient(20, 0, 20 + hpw, 0);
  hg.addColorStop(0, '#ff6a5e'); hg.addColorStop(1, COL.red);
  ctx.fillStyle = hg;
  ctx.fillRect(20, 20, hpw * hpFrac, 14);
  ctx.strokeStyle = 'rgba(242,237,228,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(18.5, 18.5, hpw + 3, 17);

  // Qi orbs
  for (let i = 0; i < player.maxQi; i++) {
    const x = 30 + i * 26, y = 52;
    ctx.beginPath(); ctx.arc(x, y, 8, 0, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
    if (i < player.qi) {
      ctx.save();
      ctx.shadowColor = COL.cyanGlow; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(x, y, 6, 0, 7);
      ctx.fillStyle = COL.cyan; ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = COL.cyanDim; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.stroke();
  }

  // Meter talisman
  const tw = 150, tx = 20, ty = 68;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(tx - 2, ty - 2, tw + 4, 10);
  ctx.fillStyle = '#3a1512';
  ctx.fillRect(tx, ty, tw, 6);
  const full = player.talis >= 100;
  ctx.fillStyle = full ? COL.gold : COL.red;
  if (full) { ctx.save(); ctx.shadowColor = COL.gold; ctx.shadowBlur = 8; }
  ctx.fillRect(tx, ty, tw * player.talis / 100, 6);
  if (full) ctx.restore();
  ctx.fillStyle = full ? COL.gold : 'rgba(242,237,228,0.6)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(full ? '符 SIAP — tekan I' : '符 talisman', tx + tw + 8, ty + 7);

  // bar HP boss
  if (game.bossFight && boss && boss.state !== 'dead' && boss.state !== 'dormant') {
    const bw = 480, bx = (VIEW_W - bw) / 2, by = VIEW_H - 48;
    ctx.textAlign = 'center';
    ctx.fillStyle = COL.white;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(boss.name, VIEW_W / 2, by - 8);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 14);
    ctx.fillStyle = '#3a1512';
    ctx.fillRect(bx, by, bw, 10);
    ctx.fillStyle = boss.state === 'stagger' ? COL.cyan : COL.red;
    ctx.fillRect(bx, by, bw * clamp(boss.hp / boss.maxHp, 0, 1), 10);
    ctx.textAlign = 'left';
  }

  // petunjuk kanan atas
  ctx.fillStyle = 'rgba(242,237,228,0.35)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('P jeda · M bisu', VIEW_W - 16, 26);
  ctx.restore();
}

function overlayBase(alpha = 0.65) {
  ctx.fillStyle = `rgba(5,7,12,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawMenu() {
  overlayBase(0.55);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = COL.redGlow; ctx.shadowBlur = 30;
  ctx.fillStyle = COL.red;
  ctx.font = '900 92px serif';
  ctx.fillText('九日', VIEW_W / 2, 175);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COL.white;
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText('NINE SOLS', VIEW_W / 2, 222);
  ctx.fillStyle = COL.cyan;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('— FAN TRIBUTE —', VIEW_W / 2, 246);

  ctx.fillStyle = 'rgba(242,237,228,0.85)';
  ctx.font = '600 14px system-ui, sans-serif';
  const lines = [
    'A/D gerak · SPACE lompat (2x) · L dash',
    'J serang · K TANGKIS presisi · I talisman 符 · H heal (Qi)',
    'Tangkis sempurna = tanpa damage + Qi. Kilat MERAH: dash!',
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 300 + i * 24));

  const blink = Math.sin(game.time * 4) > -0.3;
  if (blink) {
    ctx.fillStyle = COL.gold;
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('Tekan ENTER / klik untuk mulai', VIEW_W / 2, 408);
  }
  ctx.fillStyle = 'rgba(242,237,228,0.4)';
  ctx.font = '500 11px system-ui, sans-serif';
  ctx.fillText('Proyek penggemar untuk edukasi — Nine Sols © Red Candle Games', VIEW_W / 2, 505);
  ctx.restore();
}

function drawDead() {
  overlayBase(0.6);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = COL.redGlow; ctx.shadowBlur = 26;
  ctx.fillStyle = COL.red;
  ctx.font = '900 72px serif';
  ctx.fillText('倒', VIEW_W / 2, 230);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COL.white;
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText('KAU GUGUR', VIEW_W / 2, 280);
  ctx.fillStyle = COL.gold;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Tekan R untuk bangkit di checkpoint', VIEW_W / 2, 330);
  ctx.restore();
}

function drawWin() {
  overlayBase(0.6);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = COL.cyanGlow; ctx.shadowBlur = 26;
  ctx.fillStyle = COL.cyan;
  ctx.font = '900 84px serif';
  ctx.fillText('勝', VIEW_W / 2, 220);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COL.white;
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText('PANGLIMA JIAN TELAH TUMBANG', VIEW_W / 2, 272);
  ctx.fillStyle = 'rgba(242,237,228,0.8)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Satu Sol jatuh. Delapan menanti di New Kunlun…', VIEW_W / 2, 304);
  ctx.fillStyle = COL.gold;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Tekan R untuk bermain lagi', VIEW_W / 2, 356);
  ctx.restore();
}

function drawPause() {
  overlayBase(0.5);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = COL.white;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText('JEDA', VIEW_W / 2, 250);
  ctx.fillStyle = 'rgba(242,237,228,0.7)';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Tekan P untuk lanjut', VIEW_W / 2, 285);
  ctx.restore();
}

// ------------------------------------------------------------
// Render utama
// ------------------------------------------------------------
function render() {
  const shx = cam.shake > 0 ? rnd(-cam.shake, cam.shake) : 0;
  const shy = cam.shake > 0 ? rnd(-cam.shake, cam.shake) * 0.6 : 0;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBackground(game.time);

  // transform kamera: geser dunia
  ctx.setTransform(DPR, 0, 0, DPR, (-cam.x + shx) * DPR, shy * DPR);

  drawSolids();
  if (game.state !== 'menu') drawHints();
  for (const e of enemies) {
    if (e.type === 'grunt') drawGrunt(e);
    else if (e.type === 'drone') drawDrone(e);
    else if (e.type === 'boss') drawBossFig(e);
  }
  if (!player.dead || game.state === 'play') drawYi(player);
  drawSeals();
  drawProjectiles();
  drawParticles();

  // UI & overlay dalam ruang layar
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (game.state !== 'menu') drawUI();

  // vignette
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (game.state === 'menu') drawMenu();
  else if (game.state === 'dead') drawDead();
  else if (game.state === 'win') drawWin();
  else if (game.state === 'pause') drawPause();
}

// ------------------------------------------------------------
// Game loop
// ------------------------------------------------------------
let lastT = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min((now - lastT) / 1000, 1 / 30);
  lastT = now;
  game.time += dt;

  // state machine
  if (game.state === 'menu') {
    if (wasPressed('start')) { resetWorld(); game.state = 'play'; }
  } else if (game.state === 'play') {
    if (wasPressed('pause')) game.state = 'pause';
  } else if (game.state === 'pause') {
    if (wasPressed('pause') || wasPressed('start')) game.state = 'play';
    dt = 0;
  } else if (game.state === 'dead') {
    if (wasPressed('start')) respawn();
  } else if (game.state === 'win') {
    if (wasPressed('start')) { resetWorld(); game.state = 'play'; }
  }
  if (wasPressed('mute')) AudioSys.toggleMute();

  // hitstop & slow-motion
  let wdt = dt;
  if (game.hitstop > 0) { game.hitstop -= dt; wdt = 0; }
  else if (game.slowmo > 0) { game.slowmo -= dt; wdt = dt * 0.35; }

  if (game.state === 'play' || game.state === 'dead' || game.state === 'win') {
    if (game.state === 'play') updatePlayer(wdt);
    for (const e of enemies) {
      if (e.state === 'dead') continue;
      if (e.type === 'grunt') updateGrunt(e, wdt);
      else if (e.type === 'drone') updateDrone(e, wdt);
      else if (e.type === 'boss') updateBoss(e, wdt);
    }
    updateProjectiles(wdt);
    updateSeals(wdt);
    updateCamera(dt);
    if (game.winTimer > 0) {
      game.winTimer -= dt;
      if (game.winTimer <= 0 && game.state === 'play') game.state = 'win';
    }
  }
  updateParticles(dt);
  AudioSys.updateMusic(dt, game.bossFight && boss && boss.state !== 'dead');

  render();
  for (const k in pressed) pressed[k] = false;
}

resetWorld();
game.state = 'menu';
requestAnimationFrame(frame);
