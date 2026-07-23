// Boss: "Jian, Panglima Perbatasan" — 2 fase, kombo tebasan (bisa ditangkis),
// tusukan merah unblockable, lompatan + gelombang kejut, volley, posture break.
import * as THREE from 'three';
import {
  G, GRAV, GROUND_Y, LEVEL_W, ARENA_L, COL, CSS, toWorld, S,
  clamp, lerp, sgn, rnd, collideSolids,
} from './config.js';
import { AudioSys } from './audio.js';
import * as fx from './fx.js';
import * as ui from './ui.js';
import { buildBoss, Ribbon } from './characters.js';
import { player, attackPlayer } from './player.js';
import { spawnBolt } from './projectiles.js';

export const BOSS_NAME = '將 · JIAN, PANGLIMA PERBATASAN';

export function makeBoss(scene, x) {
  const b = {
    type: 'boss', name: BOSS_NAME,
    x, y: GROUND_Y - 55, w: 52, h: 110, vx: 0, vy: 0, face: -1, grounded: true,
    hp: 340, maxHp: 340, state: 'dormant', t: 0, posture: 0, phase: 1,
    flash: 0, cmb: null, sub: null, fired: false, sealed: false,
    requestStagger: false, requestDie: false,
    rig: buildBoss(), cape: new Ribbon(scene, { segs: 11, width: 0.3, color: 0x8c221d }),
  };
  scene.add(b.rig.group);
  return b;
}

export function startBossFight() {
  const b = G.boss;
  G.bossFight = true;
  b.state = 'intro'; b.t = 1.4;

  // dinding energi merah menutup arena
  const solid = { x: ARENA_L - 20, y: GROUND_Y - 320, w: 20, h: 320 };
  G.solids.push(solid);
  const mesh = new THREE.Group();
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(20 * S, 320 * S),
    new THREE.MeshBasicMaterial({ color: COL.red, transparent: true, opacity: 0.3, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  mesh.add(glow);
  const core = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 320 * S, 0.08),
    new THREE.MeshStandardMaterial({ color: COL.red, emissive: COL.red, emissiveIntensity: 2 })
  );
  mesh.add(core);
  const [wx, wy] = toWorld(ARENA_L - 10, GROUND_Y - 160);
  mesh.position.set(wx, wy, 0);
  G.scene.add(mesh);
  G.bossWall = { solid, mesh, glowMat: glow.material };

  G.shake = 10;
  AudioSys.roar();
  ui.floater(b.x, b.y - 90, b.name, CSS.red, 17);
}

export function removeBossWall() {
  if (!G.bossWall) return;
  const i = G.solids.indexOf(G.bossWall.solid);
  if (i >= 0) G.solids.splice(i, 1);
  G.scene.remove(G.bossWall.mesh);
  G.bossWall = null;
}

function bossStagger(b) {
  b.state = 'stagger'; b.t = 1.6; b.posture = 0; b.cmb = null; b.vx = 0;
  fx.ring(b.x, b.y, COL.cyan, 110, 0.4);
  fx.flash(b.x, b.y, COL.cyan, 8, 360, 0.4);
  ui.floater(b.x, b.y - b.h / 2 - 20, 'POSTURE PECAH!', CSS.cyan, 17);
  G.shake = 8;
  AudioSys.roar();
}

function bossDie(b) {
  b.state = 'dying'; b.t = 1.8; b.cmb = null; b.vx = 0;
  G.slowmo = 0.9;
  G.shake = 14;
  AudioSys.explode();
}

function pickMove(b) {
  const adx = Math.abs(player.x - b.x);
  b.face = sgn(player.x - b.x) || b.face;
  const r = Math.random();
  if (adx > 300) b.state = r < 0.55 ? 'leap' : 'volley';
  else if (adx > 180) b.state = r < 0.4 ? 'walk' : (r < 0.75 ? 'volley' : 'leap');
  else b.state = r < 0.72 ? 'combo' : 'leap';

  if (b.state === 'combo') {
    const steps = [{ kind: 'slash' }, { kind: 'slash' }];
    if (b.phase === 2) steps.push({ kind: 'slash' });
    if (b.phase === 2 || Math.random() < 0.5) steps.push({ kind: 'thrust' });
    b.cmb = { i: 0, steps, sub: 'windup', t: steps[0].kind === 'thrust' ? 0.55 : 0.42 };
  }
  if (b.state === 'leap') { b.t = 0.35; b.sub = 'crouch'; }
  if (b.state === 'volley') { b.t = 0.45; b.fired = false; }
  if (b.state === 'walk') b.t = rnd(0.5, 0.9);
}

export function updateBoss(dt, rawDt) {
  const b = G.boss;
  if (!b || b.state === 'dead') return;

  b.flash = Math.max(0, b.flash - dt);
  const spd = b.phase === 2 ? 1.3 : 1;
  const dx = player.x - b.x;
  if (b.state !== 'combo') b.t -= dt;

  // permintaan tertunda dari sistem kombat (hindari impor melingkar saat resolve)
  if (b.requestStagger) { b.requestStagger = false; if (b.state !== 'dying') bossStagger(b); }
  if (b.requestDie) { b.requestDie = false; if (b.state !== 'dying') bossDie(b); }

  // fase 2
  if (b.phase === 1 && b.hp <= b.maxHp / 2 && b.state !== 'dying') {
    b.phase = 2;
    fx.ring(b.x, b.y, COL.red, 140, 0.5);
    fx.spark(b.x, b.y, COL.red, 24, 420, 0.6);
    fx.flash(b.x, b.y, COL.red, 10, 500, 0.5);
    ui.floater(b.x, b.y - 90, 'FASE 2 — 怒', CSS.red, 19);
    G.shake = 10;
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
      if (b.t <= 0 && !player.dead) pickMove(b);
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
          fx.slash(b.rig.flip, -1.5, 1.2, 100, 0.15, step.kind === 'thrust' ? COL.red : 0xffd2c0);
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
          if (b.requestStagger) break; // posture pecah di tengah kombo
        }
        if (c.t <= 0) { c.sub = 'gap'; c.t = 0.26; b.vx *= 0.2; }
      } else if (c.sub === 'gap') {
        b.vx = lerp(b.vx, 0, 10 * dt);
        if (c.t <= 0) {
          c.i++;
          if (c.i >= c.steps.length) { b.cmb = null; b.state = 'idle'; b.t = rnd(0.5, 0.9) / spd; }
          else { c.sub = 'windup'; c.t = c.steps[c.i].kind === 'thrust' ? 0.55 : 0.38; }
        }
      }
      break;
    }
    case 'leap':
      if (b.sub === 'crouch') {
        b.vx = 0;
        if (b.t <= 0) {
          b.sub = 'air';
          b.vy = -820;
          const T = 0.72;
          b.vx = clamp((player.x - b.x) / T, -560, 560);
          b.face = sgn(b.vx) || b.face;
        }
      } else if (b.sub === 'air') {
        if (b.grounded && b.vy >= 0) {
          b.sub = null;
          b.state = 'idle'; b.t = 0.7 / spd;
          // hantaman mendarat (unblockable) + gelombang kejut yang bisa ditangkis
          G.shake = 11;
          fx.spark(b.x, GROUND_Y, COL.red, 16, 330, 0.5);
          fx.ring(b.x, GROUND_Y - 10, COL.red, 90, 0.3);
          fx.flash(b.x, GROUND_Y - 20, COL.red, 9, 400, 0.35);
          AudioSys.explode();
          attackPlayer({ x: b.x, y: GROUND_Y - 40, w: 170, h: 80 }, 24, { attacker: b, sx: b.x, unblockable: true });
          for (const d of [-1, 1]) {
            spawnBolt(b.x + d * 40, GROUND_Y - 14, d * 340, 0, 12, { wave: true });
            if (b.phase === 2) spawnBolt(b.x + d * 40, GROUND_Y - 14, d * 520, 0, 12, { wave: true });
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
          spawnBolt(b.x + b.face * 30, b.y - 20, Math.cos(a) * 430, Math.sin(a) * 430, 12);
        }
        AudioSys.shoot();
        b.t = 0.5;
      } else if (b.fired && b.t <= 0) { b.state = 'idle'; b.t = 0.4 / spd; }
      break;
    case 'stagger':
      b.vx = lerp(b.vx, 0, 6 * dt);
      if (b.t <= 0) { b.state = 'idle'; b.t = 0.3; }
      break;
    case 'dying':
      if (Math.random() < 0.3) {
        fx.spark(b.x + rnd(-30, 30), b.y + rnd(-50, 50), Math.random() < 0.5 ? COL.red : COL.gold, 6, 300, 0.5);
      }
      if (b.t <= 0) {
        b.state = 'dead';
        b.rig.group.visible = false;
        fx.ring(b.x, b.y, COL.white, 200, 0.6);
        fx.spark(b.x, b.y, COL.gold, 40, 520, 0.9);
        fx.flash(b.x, b.y, COL.gold, 14, 600, 0.6);
        AudioSys.explode();
        removeBossWall();
        G.winTimer = 1.6;
      }
      break;
  }

  if (b.state !== 'dead') {
    b.vy += GRAV * dt;
    collideSolids(b, dt);
    b.x = clamp(b.x, ARENA_L + 40, LEVEL_W - 40);
  }

  // sinkron rig
  const [wx, wy] = toWorld(b.x, b.y);
  b.rig.group.position.set(wx, wy, 0);
  b.rig.flip.scale.x = b.face;
  b.rig.pose(b, rawDt, G.time);
  b.cape.update(b.rig.capeAnchor);
  if (G.bossWall) G.bossWall.glowMat.opacity = 0.22 + 0.12 * Math.sin(G.time * 6);
  ui.hpPip(b);
}

export function resetBoss(scene, x) {
  const b = G.boss;
  Object.assign(b, {
    hp: b.maxHp, state: 'dormant', t: 0, posture: 0, phase: 1, cmb: null, sub: null,
    x, y: GROUND_Y - 55, vx: 0, vy: 0, sealed: false, face: -1,
    requestStagger: false, requestDie: false,
  });
  b.rig.group.visible = true;
}
