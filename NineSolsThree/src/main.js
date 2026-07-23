// Bootstrap: renderer, kamera, post-processing, game loop, state machine.
import * as THREE from 'three';
import { EffectComposer } from '../lib/postprocessing/EffectComposer.js';
import { RenderPass } from '../lib/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../lib/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../lib/postprocessing/OutputPass.js';

import {
  G, VIEW_W, VIEW_H, LEVEL_W, ARENA_L, S, toWorld,
  GRUNT_XS, DRONES, BOSS_X, PLAYER_SPAWN_X, clamp, lerp, damp, rnd,
} from './config.js';
import { wasPressed, wasClicked, clearPressed, onFirstInput } from './input.js';
import { AudioSys } from './audio.js';
import { buildWorld, updateWorld } from './world.js';
import * as fx from './fx.js';
import * as ui from './ui.js';
import {
  player, initPlayer, resetPlayer, updatePlayer,
  attackPlayer, parryActive, playerEvasive, gainTalis,
} from './player.js';
import {
  makeGrunt, makeDrone, updateEnemies, damageEnemy,
  initSeals, updateSeals, clearSeals,
} from './enemies.js';
import { makeBoss, updateBoss, resetBoss, removeBossWall } from './boss.js';
import { initProjectiles, updateProjectiles, clearProjectiles } from './projectiles.js';

// ---------- renderer ----------
const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 200);
const CAM_Y = 3.3, CAM_LOOK_Y = 2.1, CAM_Z = 12.5;
camera.position.set(VIEW_W / 2 * S, CAM_Y, CAM_Z);

G.scene = scene;
G.camera = camera;

// hook lintas-modul (hindari impor melingkar)
G.damageEnemy = damageEnemy;
G.attackPlayer = attackPlayer;
G.parryActive = parryActive;
G.playerEvasive = playerEvasive;
G.gainTalis = gainTalis;

// ---------- post-processing ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight), 0.82, 0.55, 0.62
);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- dunia + entitas ----------
ui.initUI(container);
fx.initFx(scene);
initSeals(scene);
initProjectiles(scene);
buildWorld(scene);
initPlayer(scene);
G.player = player;

function spawnEntities() {
  G.enemies = [];
  for (const x of GRUNT_XS) G.enemies.push(makeGrunt(scene, x));
  for (const [x, y] of DRONES) G.enemies.push(makeDrone(scene, x, y));
  G.boss = makeBoss(scene, BOSS_X);
  G.enemies.push(G.boss);
}
spawnEntities();

function resetWorld() {
  // buang entitas lama
  for (const e of G.enemies) e.rig?.dispose();
  if (G.boss) { G.boss.cape.dispose(scene); }
  player.scarf && player.scarf.hist.splice(0);
  removeBossWall();
  clearProjectiles();
  clearSeals();
  fx.clearFx();
  ui.clearPips();

  Object.assign(G, {
    spawnX: PLAYER_SPAWN_X, checkpointHit: false, bossFight: false,
    winTimer: 0, hitstop: 0, slowmo: 0,
  });
  player.qi = 1; player.talis = 0;
  spawnEntities();
  resetPlayer(PLAYER_SPAWN_X);
  G.camX = VIEW_W / 2;
  G.shake = 0;
}

function respawn() {
  if (G.bossFight) {
    removeBossWall();
    G.bossFight = false;
    resetBoss(scene, BOSS_X);
  }
  clearProjectiles();
  clearSeals();
  for (const e of G.enemies) e.sealed = false;
  G.winTimer = 0; G.hitstop = 0; G.slowmo = 0;
  resetPlayer(G.spawnX);
  G.state = 'play';
  ui.setOverlay('play');
}

// ---------- kamera ----------
function updateCamera(dt) {
  let lo = VIEW_W / 2, hi = LEVEL_W - VIEW_W / 2;
  if (G.bossFight) { lo = ARENA_L + VIEW_W / 2 - 60; hi = lo; } // arena boss: terkunci
  const target = clamp(player.x - 0 + player.face * 40, lo, hi);
  G.camX = damp(G.camX, target, 6, dt);
  G.shake = Math.max(0, G.shake - 40 * dt);
  const sh = G.shake * S;
  const shx = sh ? rnd(-sh, sh) : 0, shy = sh ? rnd(-sh, sh) * 0.6 : 0;
  const [wx] = toWorld(G.camX, 0);
  camera.position.x = wx + shx;
  camera.position.y = CAM_Y + shy;
  camera.lookAt(wx, CAM_LOOK_Y, 0);
}

// ---------- state machine + input global ----------
onFirstInput(() => AudioSys.init());

function handleState() {
  if (G.state === 'menu') {
    if (wasPressed('start') || wasClicked()) { resetWorld(); G.state = 'play'; ui.setOverlay('play'); }
  } else if (G.state === 'play') {
    if (wasPressed('pause')) { G.state = 'pause'; ui.setOverlay('pause'); }
  } else if (G.state === 'pause') {
    if (wasPressed('pause') || wasPressed('start')) { G.state = 'play'; ui.setOverlay('play'); }
  } else if (G.state === 'dead') {
    if (wasPressed('start')) respawn();
  } else if (G.state === 'win') {
    if (wasPressed('start')) { resetWorld(); G.state = 'play'; ui.setOverlay('play'); }
  }
  if (wasPressed('mute')) AudioSys.toggleMute();
}

// ---------- game loop ----------
let last = performance.now();
let prevState = null;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  G.time += dt;

  handleState();
  if (G.state !== prevState) {
    if (['menu', 'dead', 'win', 'pause'].includes(G.state)) ui.setOverlay(G.state);
    else ui.setOverlay('play');
    prevState = G.state;
  }

  // hitstop & slow-motion
  let wdt = dt;
  if (G.hitstop > 0) { G.hitstop -= dt; wdt = 0; }
  else if (G.slowmo > 0) { G.slowmo -= dt; wdt = dt * 0.35; }

  if (G.state === 'play' || G.state === 'dead' || G.state === 'win') {
    if (G.state === 'play') updatePlayer(wdt, dt);
    updateEnemies(wdt, dt);
    updateBoss(wdt, dt);
    updateProjectiles(wdt);
    updateSeals(wdt);
    updateCamera(dt);
    if (G.winTimer > 0) {
      G.winTimer -= dt;
      if (G.winTimer <= 0 && G.state === 'play') { G.state = 'win'; ui.setOverlay('win'); }
    }
  } else {
    updateCamera(dt);
  }

  updateWorld(dt, G.time);
  fx.updateFx(dt, G.camX);
  ui.updateUI(dt);
  AudioSys.updateMusic(dt, G.bossFight && G.boss && G.boss.state !== 'dead');

  // bloom lebih kuat saat boss fight
  bloom.strength = damp(bloom.strength, G.bossFight ? 1.0 : 0.82, 2, dt);

  composer.render();
  clearPressed();
}

// ---------- resize ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloom.setSize(window.innerWidth, window.innerHeight);
});

// ---------- mulai ----------
ui.setOverlay('menu');
G.state = 'menu';
requestAnimationFrame(frame);

// ekspos untuk debug/pengujian
window.__game = { G, player, camera, scene, resetWorld, respawn };
