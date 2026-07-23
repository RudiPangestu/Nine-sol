// Proyektil: bolt musuh & gelombang kejut boss.
// Bolt bisa DITANGKIS untuk dipantulkan balik ke musuh terdekat.
import * as THREE from 'three';
import { G, COL, toWorld, S, sgn, dist2, hbOverlap, pointInSolid } from './config.js';
import { AudioSys } from './audio.js';
import * as fx from './fx.js';
import * as ui from './ui.js';
import { CSS } from './config.js';

let scene = null;
let boltGeo = null, waveGeo = null;

export function initProjectiles(sc) {
  scene = sc;
  boltGeo = new THREE.SphereGeometry(0.2, 10, 8);
  waveGeo = new THREE.ConeGeometry(0.28, 0.5, 4);
}

export function spawnBolt(x, y, vx, vy, dmg, opts = {}) {
  const wave = !!opts.wave;
  const mat = new THREE.MeshStandardMaterial({
    color: COL.red, emissive: COL.red, emissiveIntensity: 2, roughness: 0.4,
  });
  const mesh = new THREE.Mesh(wave ? waveGeo : boltGeo, mat);
  if (wave) { mesh.rotation.z = -Math.PI / 2 * sgn(vx); mesh.scale.z = 0.5; }
  scene.add(mesh);
  G.projectiles.push({
    x, y, vx, vy, r: wave ? 9 : 6, friendly: false, wave,
    life: wave ? 2.2 : 3.5, dmg, mesh, mat,
  });
}

function setFriendly(pr) {
  pr.friendly = true;
  pr.mat.color.setHex(COL.cyan);
  pr.mat.emissive.setHex(COL.cyan);
}

export function updateProjectiles(dt) {
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const pr = G.projectiles[i];
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    pr.life -= dt;
    let dead = pr.life <= 0;

    if (!dead && !pr.wave && pointInSolid(pr.x, pr.y)) {
      dead = true; fx.spark(pr.x, pr.y, COL.steel, 5, 150, 0.2);
    }

    if (!dead && pr.friendly) {
      for (const e of G.enemies) {
        if (e.state === 'dead' || e.state === 'dormant') continue;
        if (hbOverlap({ x: pr.x, y: pr.y, w: pr.r * 2, h: pr.r * 2 }, e)) {
          // impor dinamis dihindari: damageEnemy diakses via G hook
          G.damageEnemy(e, 30, sgn(pr.vx) * 120);
          dead = true;
          break;
        }
      }
    } else if (!dead && !pr.friendly && G.player && !G.player.dead) {
      const hb = { x: pr.x, y: pr.y, w: pr.r * 2, h: pr.r * 2 };
      if (hbOverlap(hb, G.player)) {
        if (G.parryActive() && !G.playerEvasive()) {
          // PANTULKAN — cari musuh terdekat
          let tgt = null, best = 1e12;
          for (const e of G.enemies) {
            if (e.state === 'dead' || e.state === 'dormant') continue;
            const d = dist2(pr.x, pr.y, e.x, e.y);
            if (d < best) { best = d; tgt = e; }
          }
          const spd = 620;
          if (tgt) {
            const a = Math.atan2(tgt.y - pr.y, tgt.x - pr.x);
            pr.vx = Math.cos(a) * spd; pr.vy = Math.sin(a) * spd;
          } else { pr.vx = -pr.vx * 1.5; pr.vy = -pr.vy * 1.5; }
          setFriendly(pr); pr.wave = false; pr.life = 3;
          fx.spark(pr.x, pr.y, COL.gold, 10, 300);
          G.gainTalis(20);
          G.hitstop = Math.max(G.hitstop, 0.05);
          AudioSys.parry();
          ui.floater(pr.x, pr.y - 20, 'PANTUL!', CSS.gold, 14);
        } else {
          const res = G.attackPlayer(hb, pr.dmg, { sx: pr.x - pr.vx });
          if (res === 'hit') dead = true;
        }
      }
    }

    if (dead) {
      scene.remove(pr.mesh); pr.mesh.geometry = null; pr.mat.dispose();
      G.projectiles.splice(i, 1);
    } else {
      const [wx, wy] = toWorld(pr.x, pr.y);
      pr.mesh.position.set(wx, wy, 0.2);
    }
  }
}

export function clearProjectiles() {
  for (const pr of G.projectiles) { scene.remove(pr.mesh); pr.mat.dispose(); }
  G.projectiles.length = 0;
}
