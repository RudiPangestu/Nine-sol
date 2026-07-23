// Efek visual: percikan, cincin kejut, slash arc, ghost dash, bara, flash cahaya.
import * as THREE from 'three';
import { toWorld, S, COL, rnd, clamp } from './config.js';

let scene = null;
const bursts = [];   // percikan Points
const rings = [];    // cincin kejut
const slashes = [];  // busur sabetan
const ghosts = [];   // afterimage dash
const lights = [];   // flash PointLight (pool terbatas)
let emberPts = null, emberData = null;

export function initFx(sc) {
  scene = sc;

  // bara api ambient: satu sistem Points yang didaur ulang
  const N = 110;
  emberData = [];
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    emberData.push({ x: rnd(0, 3400), y: rnd(80, 460), vy: rnd(18, 48), ph: rnd(0, 6.28) });
    pos[i * 3 + 2] = rnd(-2, 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: COL.red, size: 0.075, transparent: true, opacity: 0.75,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  emberPts = new THREE.Points(geo, mat);
  emberPts.frustumCulled = false;
  scene.add(emberPts);
}

// ---------- percikan ----------
export function spark(px, py, color, n = 8, speed = 260, life = 0.35) {
  const [wx, wy] = toWorld(px, py);
  const pos = new Float32Array(n * 3);
  const vel = [];
  for (let i = 0; i < n; i++) {
    pos[i * 3] = wx; pos[i * 3 + 1] = wy; pos[i * 3 + 2] = rnd(-0.1, 0.35);
    const a = rnd(0, Math.PI * 2), sp = rnd(speed * 0.3, speed) * S;
    vel.push([Math.cos(a) * sp, Math.sin(a) * sp]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color, size: 0.14, transparent: true, opacity: 1,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  bursts.push({ pts, vel, t: life, max: life });
}

// ---------- cincin kejut ----------
export function ring(px, py, color, maxRpx = 60, life = 0.3) {
  const [wx, wy] = toWorld(px, py);
  const geo = new THREE.RingGeometry(0.82, 1, 40);
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(wx, wy, 0.4);
  scene.add(m);
  rings.push({ m, t: life, max: life, maxR: maxRpx * S });
}

// ---------- flash cahaya (pool maks 4) ----------
export function flash(px, py, color, intensity = 6, distPx = 260, life = 0.22) {
  const [wx, wy] = toWorld(px, py);
  if (lights.length >= 4) {
    const old = lights.shift();
    scene.remove(old.l);
    old.l.dispose?.();
  }
  const l = new THREE.PointLight(color, intensity, distPx * S, 1.6);
  l.position.set(wx, wy, 1.6);
  scene.add(l);
  lights.push({ l, t: life, max: life, base: intensity });
}

// ---------- busur sabetan pedang ----------
// parent: Object3D lokal karakter (ikut flip); from/to dalam radian, radius px
export function slash(parent, fromA, toA, radiusPx = 46, dur = 0.13, color = COL.white) {
  const r = radiusPx * S;
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  m.position.z = 0.32;
  parent.add(m);
  slashes.push({ m, parent, fromA, toA, r, t: 0, dur });
  rebuildSlash(slashes[slashes.length - 1], 0);
}

function rebuildSlash(sl, k) {
  const sweep = Math.min(1, k * 1.8);
  const a0 = sl.fromA, a1 = sl.fromA + (sl.toA - sl.fromA) * sweep;
  const start = Math.min(a0, a1), len = Math.max(0.05, Math.abs(a1 - a0));
  sl.m.geometry.dispose();
  sl.m.geometry = new THREE.RingGeometry(sl.r * 0.62, sl.r, 28, 1, start, len);
  sl.m.material.opacity = 0.85 * (1 - k);
}

// ---------- ghost dash ----------
const ghostMat = new THREE.MeshBasicMaterial({
  color: COL.cyan, transparent: true, opacity: 0.35, depthWrite: false,
});
export function ghost(sourceGroup) {
  const g = sourceGroup.clone(true);
  g.traverse(o => {
    if (o.isMesh) o.material = ghostMat;
    if (o.isPoints || o.isLine) o.visible = false;
  });
  scene.add(g);
  ghosts.push({ g, t: 0.25, max: 0.25 });
}

// ---------- update ----------
export function updateFx(dt, camXpx) {
  // percikan
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.t -= dt;
    if (b.t <= 0) {
      scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose();
      bursts.splice(i, 1); continue;
    }
    const p = b.pts.geometry.attributes.position;
    for (let j = 0; j < b.vel.length; j++) {
      b.vel[j][1] -= 700 * S * dt; // gravitasi (dunia render y ke atas)
      p.array[j * 3] += b.vel[j][0] * dt;
      p.array[j * 3 + 1] += b.vel[j][1] * dt;
    }
    p.needsUpdate = true;
    b.pts.material.opacity = clamp(b.t / b.max, 0, 1);
  }

  // cincin
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.t -= dt;
    if (r.t <= 0) {
      scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose();
      rings.splice(i, 1); continue;
    }
    const k = 1 - r.t / r.max;
    const s = Math.max(0.001, r.maxR * k);
    r.m.scale.set(s, s, 1);
    r.m.material.opacity = 0.9 * (1 - k);
  }

  // sabetan
  for (let i = slashes.length - 1; i >= 0; i--) {
    const sl = slashes[i];
    sl.t += dt;
    const k = sl.t / sl.dur;
    if (k >= 1) {
      sl.parent.remove(sl.m); sl.m.geometry.dispose(); sl.m.material.dispose();
      slashes.splice(i, 1); continue;
    }
    rebuildSlash(sl, k);
  }

  // ghost
  for (let i = ghosts.length - 1; i >= 0; i--) {
    const g = ghosts[i];
    g.t -= dt;
    if (g.t <= 0) { scene.remove(g.g); ghosts.splice(i, 1); continue; }
    // satu material bersama — opacity diatur global per frame di bawah
  }
  ghostMat.opacity = ghosts.length ? 0.35 * clamp(ghosts[0].t / ghosts[0].max, 0, 1) + 0.08 : 0.35;

  // flash cahaya
  for (let i = lights.length - 1; i >= 0; i--) {
    const f = lights[i];
    f.t -= dt;
    if (f.t <= 0) { scene.remove(f.l); lights.splice(i, 1); continue; }
    f.l.intensity = f.base * (f.t / f.max);
  }

  // bara api — daur ulang di sekitar kamera
  if (emberPts) {
    const p = emberPts.geometry.attributes.position;
    for (let i = 0; i < emberData.length; i++) {
      const e = emberData[i];
      e.y -= e.vy * dt;
      e.x += Math.sin(e.ph + performance.now() * 0.001) * 12 * dt;
      if (e.y < 40 || Math.abs(e.x - camXpx) > 700) {
        e.x = camXpx + rnd(-560, 560);
        e.y = rnd(300, 470);
        e.vy = rnd(18, 48);
      }
      const [wx, wy] = toWorld(e.x, e.y);
      p.array[i * 3] = wx; p.array[i * 3 + 1] = wy;
    }
    p.needsUpdate = true;
  }
}

// bersihkan semua efek sementara (saat reset dunia)
export function clearFx() {
  for (const b of bursts) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); }
  for (const r of rings) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); }
  for (const sl of slashes) { sl.parent.remove(sl.m); sl.m.geometry.dispose(); sl.m.material.dispose(); }
  for (const g of ghosts) scene.remove(g.g);
  for (const f of lights) scene.remove(f.l);
  bursts.length = rings.length = slashes.length = ghosts.length = lights.length = 0;
}
