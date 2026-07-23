// Yi — pemain: gerak, lompat ganda, dash i-frame, kombo 3-hit,
// TANGKIS presisi, Talisman (Fu), heal berbasis Qi.
import {
  G, GRAV, LEVEL_W, GROUND_Y, PARRY_ACTIVE, PARRY_RECOV, DASH_TIME, DASH_CD,
  CHECKPOINT_X, BOSS_TRIGGER_X, COL, CSS, toWorld,
  clamp, lerp, sgn, hbOverlap, collideSolids,
} from './config.js';
import { isHeld, wasPressed } from './input.js';
import { AudioSys } from './audio.js';
import * as fx from './fx.js';
import * as ui from './ui.js';
import { buildYi, Ribbon } from './characters.js';
import { damageEnemy } from './enemies.js';
import { startBossFight } from './boss.js';

export const player = {
  x: 120, y: GROUND_Y - 24, w: 26, h: 46, vx: 0, vy: 0,
  face: 1, grounded: false, jumpsLeft: 2,
  hp: 100, maxHp: 100, qi: 1, maxQi: 3, talis: 0,
  atk: null, parryT: 0, parryCd: 0,
  dashT: 0, dashCd: 0, lungeT: 0,
  healT: 0, hurtT: 0, invulnT: 0,
  coyote: 0, jumpBuf: 0, runPhase: 0,
  dead: false,
  rig: null, scarf: null,
};

let deathTimer = -1;

export function initPlayer(scene) {
  player.rig = buildYi();
  scene.add(player.rig.group);
  player.scarf = new Ribbon(scene, { segs: 13, width: 0.12, color: 0xd83a2e });
}

export function resetPlayer(x) {
  Object.assign(player, {
    x, y: GROUND_Y - 24, vx: 0, vy: 0, face: 1, grounded: false, jumpsLeft: 2,
    hp: player.maxHp, qi: Math.max(player.qi, 1), atk: null, parryT: 0, parryCd: 0,
    dashT: 0, dashCd: 0, lungeT: 0, healT: 0, hurtT: 0, invulnT: 1.2,
    coyote: 0, jumpBuf: 0, dead: false,
  });
  deathTimer = -1;
  player.rig.group.visible = true;
}

export const parryActive = () => player.parryT > PARRY_RECOV && !player.dead;
export const playerEvasive = () => player.dashT > 0 || player.lungeT > 0 || player.invulnT > 0;

export function gainQi(n = 1) {
  if (player.qi < player.maxQi) {
    player.qi = Math.min(player.maxQi, player.qi + n);
    ui.floater(player.x, player.y - 40, '+氣 Qi', CSS.cyan);
    AudioSys.qi();
  }
}
export function gainTalis(n) {
  player.talis = clamp(player.talis + n, 0, 100);
}

// Resolusi semua serangan musuh terhadap pemain.
// return: 'hit' | 'deflect' | false
export function attackPlayer(hb, dmg, opts = {}) {
  if (player.dead || G.state !== 'play') return false;
  if (!hbOverlap(hb, player)) return false;
  if (playerEvasive()) return false;

  if (parryActive() && !opts.unblockable) {
    // ===== TANGKIS SEMPURNA =====
    const cx = (hb.x + player.x) / 2, cy = (hb.y + player.y) / 2;
    fx.spark(cx, cy, COL.gold, 14, 380);
    fx.ring(cx, cy, COL.cyan, 70, 0.25);
    fx.flash(cx, cy, COL.gold, 8, 300, 0.2);
    G.hitstop = Math.max(G.hitstop, 0.09);
    G.slowmo = 0.22;
    G.shake = Math.max(G.shake, 5);
    gainQi(1);
    gainTalis(34);
    player.parryT = PARRY_ACTIVE + PARRY_RECOV; // rantai tangkis
    player.parryCd = 0;
    AudioSys.parry();
    ui.floater(cx, cy - 30, 'TANGKIS!', CSS.gold, 17);
    if (opts.attacker) {
      const a = opts.attacker;
      if (a.type === 'boss') {
        a.posture++;
        ui.floater(a.x, a.y - a.h / 2 - 16, `posture ${a.posture}/4`, CSS.cyan, 12);
        if (a.posture >= 4 && a.state !== 'stagger' && a.state !== 'dying') a.requestStagger = true;
      } else {
        a.state = 'stagger'; a.t = 1.0; a.vx = sgn(a.x - player.x) * 160;
      }
    }
    return 'deflect';
  }

  // ===== KENA =====
  player.hp -= dmg;
  player.hurtT = 0.28;
  player.invulnT = 0.9;
  player.atk = null; player.healT = 0; player.parryT = 0;
  player.vx = sgn(player.x - (opts.sx ?? hb.x)) * 260;
  player.vy = -180;
  fx.spark(player.x, player.y, COL.red, 10, 300);
  G.shake = Math.max(G.shake, 8);
  G.hitstop = Math.max(G.hitstop, 0.06);
  AudioSys.hurt();
  ui.floater(player.x, player.y - 40, `-${dmg}`, CSS.red, 15);
  if (player.hp <= 0) killPlayer();
  return 'hit';
}

export function killPlayer() {
  player.hp = 0;
  player.dead = true;
  fx.spark(player.x, player.y, COL.red, 26, 420, 0.7);
  fx.spark(player.x, player.y, COL.white, 12, 300, 0.5);
  fx.ring(player.x, player.y, COL.red, 120, 0.5);
  fx.flash(player.x, player.y, COL.red, 10, 400, 0.5);
  G.shake = 14;
  G.slowmo = 0.6;
  AudioSys.explode();
  player.rig.group.visible = false;
  deathTimer = 0.9;
}

export function updatePlayer(dt, rawDt) {
  const p = player;

  if (deathTimer > 0) {
    deathTimer -= rawDt;
    if (deathTimer <= 0 && p.dead) G.state = 'dead';
  }
  if (p.dead) { p.vy += GRAV * dt; collideSolids(p, dt); syncRig(dt || rawDt); return; }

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
    if (Math.random() < 0.4) fx.spark(p.x + (Math.random() * 24 - 12), p.y + (Math.random() * 40 - 20), COL.cyan, 1, 60, 0.5);
    if (p.healT <= 0) {
      p.hp = Math.min(p.maxHp, p.hp + 35);
      fx.ring(p.x, p.y, COL.cyan, 55, 0.35);
      ui.floater(p.x, p.y - 44, '+35', CSS.cyan, 16);
    }
  }

  // --- dash / lunge talisman ---
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vy = 0;
    if (Math.random() < 0.8) fx.ghost(p.rig.flip.parent);
  } else if (p.lungeT > 0) {
    p.lungeT -= dt;
    p.vy = 0;
    fx.ghost(p.rig.flip.parent);
    const lungeHb = { x: p.x + p.face * 20, y: p.y, w: 60, h: 50 };
    for (const e of G.enemies) {
      if (e.state === 'dead' || e.sealed || e.state === 'dormant') continue;
      if (hbOverlap(lungeHb, e)) {
        e.sealed = true;
        G.seals.push({ enemy: e, t: 0, x: e.x, y: e.y, mesh: null });
        p.lungeT = 0; p.vx = p.face * 120;
        G.hitstop = Math.max(G.hitstop, 0.08);
        fx.spark(e.x, e.y, COL.red, 10, 260);
        ui.floater(e.x, e.y - e.h / 2 - 14, '符 tertempel!', CSS.red, 14);
        AudioSys.seal();
        break;
      }
    }
    if (p.lungeT <= 0 && !G.seals.some(s => s.t < 0.05)) gainTalis(50); // meleset: refund
  } else if (!locked) {
    // --- gerak horizontal ---
    const dir = (isHeld('right') ? 1 : 0) - (isHeld('left') ? 1 : 0);
    const spd = 340 * (p.atk ? 0.35 : 1);
    p.vx = lerp(p.vx, dir * spd, (p.grounded ? 14 : 8) * dt);
    if (dir !== 0 && !p.atk) p.face = dir;
    if (dir !== 0 && p.grounded) p.runPhase += dt * 11;

    // --- lompat (buffer + coyote + ganda) ---
    if (wasPressed('jump')) p.jumpBuf = 0.12;
    if (p.jumpBuf > 0) {
      if (p.grounded || p.coyote > 0) {
        p.vy = -760; p.jumpBuf = 0; p.coyote = 0; p.jumpsLeft = 1;
        AudioSys.jump();
      } else if (p.jumpsLeft > 0) {
        p.vy = -700; p.jumpBuf = 0; p.jumpsLeft--;
        fx.spark(p.x, p.y + 20, COL.cyan, 6, 160, 0.25);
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
      if (!p.atk) startSwing(0);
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
      fx.spark(p.x, p.y, COL.red, 8, 200, 0.3);
      AudioSys.dash();
    }

    // --- heal ---
    if (wasPressed('heal') && p.grounded && p.qi > 0 && !p.atk && p.hp < p.maxHp) {
      p.qi--; p.healT = 0.55;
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
      for (const e of G.enemies) {
        if (e.state === 'dead' || e.state === 'dormant' || a.hitSet.has(e)) continue;
        if (hbOverlap(hb, e)) {
          a.hitSet.add(e);
          const dmg = a.idx === 2 ? 18 : 12;
          damageEnemy(e, dmg, p.face * (a.idx === 2 ? 220 : 120));
          gainTalis(18);
        }
      }
    }
    if (a.t >= DUR) {
      if (a.queued) startSwing(a.idx + 1);
      else p.atk = null;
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

  // checkpoint & pemicu boss
  if (!G.checkpointHit && p.x > CHECKPOINT_X + 40) {
    G.checkpointHit = true;
    G.spawnX = CHECKPOINT_X;
    ui.floater(p.x, p.y - 60, '— Checkpoint —', CSS.gold, 16);
  }
  if (!G.bossFight && G.boss && G.boss.state === 'dormant' && p.x > BOSS_TRIGGER_X) startBossFight();

  syncRig(rawDt);
}

function startSwing(idx) {
  player.atk = { t: 0, idx, hitSet: new Set(), queued: false };
  const from = idx % 2 === 0 ? -1.9 : 1.2;
  const to = idx % 2 === 0 ? 1.2 : -1.9;
  fx.slash(player.rig.flip, from, to, 48, 0.13, idx === 2 ? COL.blade : COL.white);
  AudioSys.slash();
}

// sinkronkan rig 3D dengan state logika
function syncRig(dt) {
  const p = player;
  const [wx, wy] = toWorld(p.x, p.y);
  p.rig.group.position.set(wx, wy, 0);
  p.rig.flip.scale.x = p.face;
  p.rig.pose(p, dt, G.time);
  p.scarf.update(p.rig.scarfAnchor);
  // kedip saat kebal
  p.rig.group.visible = p.dead ? false
    : !(p.invulnT > 0 && Math.floor(G.time * 18) % 2 === 0);
}
