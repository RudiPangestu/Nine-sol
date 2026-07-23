// ============================================================
// Konfigurasi & state global — 九日 Nine Sols Fan Tribute (Three.js)
// Logika gameplay berjalan dalam KOORDINAT PIKSEL (y ke bawah,
// identik dengan versi Canvas 2D). Renderer mengubahnya ke dunia
// 3D lewat toWorld(): 1 unit = 32 px, y dibalik.
// ============================================================

export const VIEW_W = 960, VIEW_H = 540;
export const LEVEL_W = 3400;
export const GROUND_Y = 460;
export const GRAV = 2300;

export const PARRY_ACTIVE = 0.16;   // jendela tangkis sempurna (detik)
export const PARRY_RECOV  = 0.24;   // recovery setelah jendela
export const DASH_TIME    = 0.18;
export const DASH_CD      = 0.5;

export const ARENA_L = 2600;
export const BOSS_TRIGGER_X = 2660;
export const CHECKPOINT_X = 2520;

export const S = 1 / 32; // piksel -> unit dunia render

// px -> koordinat render [x, y]
export const toWorld = (x, y) => [x * S, (GROUND_Y - y) * S];

// Palet taopunk (angka untuk Three.js, string untuk CSS/canvas)
export const COL = {
  bg: 0x0a0d16, bgLight: 0x141c28,
  red: 0xff4a3d, redDim: 0x8c221d, moon: 0xc93a2e,
  cyan: 0x3ce6d0, cyanDim: 0x1d6f66,
  white: 0xf2ede4, gold: 0xffd166,
  steel: 0x39454e, steelDark: 0x1d262c,
  blade: 0x9fffe0, // bilah pedang Yi: cyan-hijau
};
export const CSS = {
  bg: '#0a0d16', red: '#ff4a3d', redDim: '#8c221d',
  cyan: '#3ce6d0', cyanDim: '#1d6f66',
  white: '#f2ede4', gold: '#ffd166',
};

// Platform satu-arah: [x, y, w, h] (px, pojok kiri-atas)
export const PLATFORMS = [
  [450, 360, 150, 14], [720, 298, 130, 14], [1040, 342, 150, 14],
  [1330, 300, 120, 14], [1560, 352, 140, 14], [1790, 282, 130, 14],
  [2060, 350, 150, 14], [2320, 300, 130, 14],
];

export const HINTS = [
  { x: 150,  txt: 'A/D gerak · SPACE lompat 2x' },
  { x: 520,  txt: 'J serang · L dash (kebal)' },
  { x: 900,  txt: 'K TANGKIS saat musuh menebas!' },
  { x: 1300, txt: 'Meter 符 penuh → I: tempel & ledak' },
  { x: 1750, txt: 'H heal (1 Qi) · Qi dari tangkis sempurna' },
  { x: 2460, txt: 'MERAH tak tertangkis — dash! Boss →' },
];

// Posisi spawn musuh (px)
export const GRUNT_XS = [700, 1150, 1620, 1720, 2160, 2380];
export const DRONES = [[1260, 300], [1880, 260], [2260, 290]];
export const BOSS_X = 3080;
export const PLAYER_SPAWN_X = 120;

// ---------- state global mutable ----------
export const G = {
  state: 'menu',        // menu | play | pause | dead | win
  time: 0,
  hitstop: 0,
  slowmo: 0,
  spawnX: PLAYER_SPAWN_X,
  checkpointHit: false,
  bossFight: false,
  winTimer: 0,

  player: null,
  enemies: [],
  boss: null,
  projectiles: [],
  seals: [],
  solids: [],           // {x,y,w,h,oneWay} dalam px
  bossWall: null,       // {solid, mesh}

  scene: null,
  camera: null,
  camX: VIEW_W / 2,     // pusat kamera dalam px
  shake: 0,
};

// ---------- util ----------
export const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rnd = (a, b) => a + Math.random() * (b - a);
export const sgn = v => v < 0 ? -1 : 1;
export const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;

// entitas pakai titik pusat (x,y) + w,h — AABB
export function entOverlap(a, b) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
}
export const hbOverlap = entOverlap;

export function entHitsSolid(e, s) { // s: pojok kiri-atas
  return e.x - e.w / 2 < s.x + s.w && e.x + e.w / 2 > s.x &&
         e.y - e.h / 2 < s.y + s.h && e.y + e.h / 2 > s.y;
}

export function collideSolids(e, dt) {
  e.x += e.vx * dt;
  for (const s of G.solids) {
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
  for (const s of G.solids) {
    if (!entHitsSolid(e, s)) continue;
    if (s.oneWay) {
      if (e.vy > 0 && prevBottom <= s.y + 6) { e.y = s.y - e.h / 2; e.vy = 0; e.grounded = true; }
      continue;
    }
    if (e.vy > 0) { e.y = s.y - e.h / 2; e.vy = 0; e.grounded = true; }
    else if (e.vy < 0) { e.y = s.y + s.h + e.h / 2; e.vy = 0; }
  }
}

export function pointInSolid(x, y) {
  for (const s of G.solids) {
    if (s.oneWay) continue;
    if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return true;
  }
  return false;
}
