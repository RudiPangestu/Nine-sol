// Musuh: Grunt (melee bertelegraf) & Drone (penembak) + segel talisman.
import * as THREE from 'three';
import {
  G, GRAV, GROUND_Y, LEVEL_W, COL, CSS, toWorld,
  clamp, lerp, sgn, rnd, dist2, hbOverlap, collideSolids,
} from './config.js';
import { AudioSys } from './audio.js';
import * as fx from './fx.js';
import * as ui from './ui.js';
import { buildGrunt, buildDrone, glyphTexture } from './characters.js';
import { player, attackPlayer, gainQi, gainTalis } from './player.js';
import { spawnBolt } from './projectiles.js';

export function makeGrunt(scene, x) {
  const e = {
    type: 'grunt', x, y: GROUND_Y - 25, w: 30, h: 50, vx: 0, vy: 0, face: -1,
    hp: 45, maxHp: 45, state: 'patrol', t: rnd(0, 2), flash: 0, grounded: false,
    sealed: false, rig: buildGrunt(),
  };
  scene.add(e.rig.group);
  return e;
}

export function makeDrone(scene, x, y) {
  const e = {
    type: 'drone', x, y, w: 30, h: 26, vx: 0, vy: 0, face: -1,
    hp: 26, maxHp: 26, state: 'hover', t: rnd(0.5, 2), flash: 0,
    homeY: y, ph: rnd(0, 6.28), sealed: false, rig: buildDrone(),
  };
  scene.add(e.rig.group);
  return e;
}

export function damageEnemy(e, dmg, kbx = 0) {
  if (e.state === 'dead' || e.state === 'dormant') return;
  if (e.type === 'boss' && e.state === 'stagger') dmg = Math.round(dmg * 1.5);
  e.hp -= dmg;
  e.flash = 0.1;
  fx.spark(e.x, e.y, COL.white, 6, 240);
  ui.floater(e.x + rnd(-10, 10), e.y - e.h / 2 - 6, `${dmg}`, CSS.white, 13);
  G.hitstop = Math.max(G.hitstop, 0.03);
  AudioSys.hit();
  if (e.type !== 'boss') {
    e.vx += kbx;
    if (e.state !== 'strike') { e.state = 'stagger'; e.t = Math.max(e.t, 0.18); }
    if (e.hp <= 0) killEnemy(e);
  } else if (e.hp <= 0 && e.state !== 'dying') {
    e.requestDie = true;
  }
}

export function killEnemy(e) {
  e.state = 'dead';
  e.rig.group.visible = false;
  fx.spark(e.x, e.y, COL.red, 18, 380, 0.6);
  fx.spark(e.x, e.y, COL.cyan, 8, 260, 0.4);
  fx.ring(e.x, e.y, COL.red, 70, 0.35);
  fx.flash(e.x, e.y, COL.red, 6, 260, 0.3);
  G.shake = Math.max(G.shake, 4);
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
      if (adx < 380 && Math.abs(player.y - e.y) < 120 && !player.dead) e.state = 'chase';
      break;
    case 'chase':
      e.face = sgn(dx);
      e.vx = lerp(e.vx, e.face * 130, 8 * dt);
      if (player.dead) { e.state = 'patrol'; e.t = 2; break; }
      if (adx < 72 && Math.abs(player.y - e.y) < 54) { e.state = 'windup'; e.t = 0.45; e.vx = 0; }
      break;
    case 'windup': // telegraf — momen pemain bersiap menangkis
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
  e.y = lerp(e.y, e.homeY + Math.sin(e.ph) * 14, 3 * dt);
  switch (e.state) {
    case 'hover': {
      const want = Math.abs(dx) < 200 ? -sgn(dx) * 60 : (Math.abs(dx) > 330 ? sgn(dx) * 60 : 0);
      e.vx = lerp(e.vx, want, 4 * dt);
      e.x += e.vx * dt;
      e.face = sgn(dx) || e.face;
      if (e.t <= 0 && Math.abs(dx) < 480 && !player.dead) { e.state = 'aim'; e.t = 0.4; }
      break;
    }
    case 'aim':
      if (e.t <= 0) {
        const a = Math.atan2(player.y - e.y, player.x - e.x);
        spawnBolt(e.x, e.y, Math.cos(a) * 380, Math.sin(a) * 380, 10);
        AudioSys.shoot();
        e.state = 'hover'; e.t = rnd(1.8, 2.6);
      }
      break;
    case 'stagger':
      if (e.t <= 0) { e.state = 'hover'; e.t = 1; }
      break;
  }
  e.x = clamp(e.x, 30, LEVEL_W - 30);
}

export function updateEnemies(dt, rawDt) {
  for (const e of G.enemies) {
    if (e.state === 'dead' || e.type === 'boss') continue;
    if (e.type === 'grunt') updateGrunt(e, dt);
    else if (e.type === 'drone') updateDrone(e, dt);
    // sinkron rig
    const [wx, wy] = toWorld(e.x, e.y);
    e.rig.group.position.set(wx, wy, 0);
    e.rig.flip.scale.x = e.face;
    e.rig.pose(e, rawDt, G.time);
    ui.hpPip(e);
  }
}

// ---------- segel talisman (符) ----------
let sealScene = null;
export function initSeals(scene) { sealScene = scene; }

function makeSealMesh() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.42, 0.05),
    new THREE.MeshStandardMaterial({ color: COL.red, emissive: COL.red, emissiveIntensity: 1.8 })
  );
  g.add(box);
  const glyph = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.36),
    new THREE.MeshBasicMaterial({ map: glyphTexture('符', '#ffffff'), transparent: true, depthWrite: false })
  );
  glyph.position.z = 0.04;
  g.add(glyph);
  return g;
}

export function updateSeals(dt) {
  for (let i = G.seals.length - 1; i >= 0; i--) {
    const s = G.seals[i];
    s.t += dt;
    if (!s.mesh) { s.mesh = makeSealMesh(); sealScene.add(s.mesh); }
    if (s.enemy.state !== 'dead') { s.x = s.enemy.x; s.y = s.enemy.y - 8; }
    const [wx, wy] = toWorld(s.x, s.y);
    s.mesh.position.set(wx, wy, 0.6);
    s.mesh.rotation.z = s.t * 3;
    const pulse = 1 + Math.sin(s.t * 22) * 0.15 * (s.t * 2);
    s.mesh.scale.setScalar(pulse);

    if (s.t >= 1.0) {
      // ===== LEDAKAN FU =====
      G.seals.splice(i, 1);
      sealScene.remove(s.mesh);
      s.enemy.sealed = false;
      fx.spark(s.x, s.y, COL.red, 26, 460, 0.7);
      fx.spark(s.x, s.y, COL.gold, 14, 360, 0.5);
      fx.ring(s.x, s.y, COL.red, 130, 0.45);
      fx.flash(s.x, s.y, COL.red, 12, 420, 0.4);
      G.shake = Math.max(G.shake, 10);
      G.hitstop = Math.max(G.hitstop, 0.07);
      AudioSys.explode();
      for (const e of G.enemies) {
        if (e.state === 'dead' || e.state === 'dormant') continue;
        const d2 = dist2(e.x, e.y, s.x, s.y);
        if (e === s.enemy) damageEnemy(e, 55, 0);
        else if (d2 < 95 * 95) damageEnemy(e, 35, sgn(e.x - s.x) * 200);
      }
    }
  }
}

export function clearSeals() {
  for (const s of G.seals) if (s.mesh) sealScene.remove(s.mesh);
  G.seals.length = 0;
}
