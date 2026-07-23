// Pabrik model karakter berartikulasi (fan-art orisinal, prosedural).
// Setiap rig: { group, flip, pose(entity, dt, t), setFlash(a), dispose() }
// Semua dibangun dari primitif; arah hadap = flip.scale.x.
import * as THREE from 'three';
import { COL, damp, clamp } from './config.js';

// ---------- material ----------
function mStd(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: o.rough ?? 0.75, metalness: o.metal ?? 0.15,
    emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1,
    flatShading: o.flat ?? false,
  });
}
function mGlow(color, ei = 1.6) {
  return new THREE.MeshStandardMaterial({
    color, roughness: 0.4, metalness: 0,
    emissive: color, emissiveIntensity: ei,
  });
}

// ---------- tekstur glyph via canvas ----------
export function glyphTexture(char, fg = '#c0281e', bg = null, size = 128) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d');
  if (bg) { c.fillStyle = bg; c.fillRect(0, 0, size, size); }
  c.fillStyle = fg;
  c.font = `900 ${size * 0.72}px serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(char, size / 2, size / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// strip kertas jimat menggantung
function paperStrip(parent, x, y, z, w = 0.13, h = 0.34) {
  const tex = glyphTexture('符', '#b8261c', '#e6dcc4');
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide })
  );
  m.position.set(x, y - h / 2, z);
  parent.add(m);
  return m;
}

function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function disposeGroup(root) {
  root.traverse(o => {
    if (o.isMesh) {
      o.geometry?.dispose();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(mm => { mm.map?.dispose(); mm.dispose(); });
    }
  });
  root.parent?.remove(root);
}

// ============================================================
// Ribbon — syal / cape sebagai strip quad yang dibangun tiap frame
// ============================================================
export class Ribbon {
  constructor(scene, { segs = 12, width = 0.11, color = COL.red } = {}) {
    this.segs = segs;
    this.width = width;
    this.hist = [];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segs * 2 * 3), 3));
    const idx = [];
    for (let i = 0; i < segs - 1; i++) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      idx.push(a, b, c, b, d, c);
    }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color, roughness: 0.85, side: THREE.DoubleSide,
      emissive: color, emissiveIntensity: 0.12,
    }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this._tmp = new THREE.Vector3();
  }

  update(anchorObj) {
    anchorObj.getWorldPosition(this._tmp);
    const p = this._tmp;
    const h = this.hist;
    if (h.length === 0 || h[0].distanceToSquared(p) > 0.0004) h.unshift(p.clone());
    else h[0].copy(p);
    while (h.length > this.segs) h.pop();

    const pos = this.mesh.geometry.attributes.position;
    const n = this.segs;
    for (let i = 0; i < n; i++) {
      const a = h[Math.min(i, h.length - 1)] || p;
      const b = h[Math.min(i + 1, h.length - 1)] || a;
      // tegak lurus arah segmen di bidang XY
      let dx = a.x - b.x, dy = a.y - b.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const w = this.width * (1 - i / n) * 0.5 + 0.012;
      const px = -dy * w, py = dx * w;
      pos.array[i * 6 + 0] = a.x + px; pos.array[i * 6 + 1] = a.y + py; pos.array[i * 6 + 2] = a.z;
      pos.array[i * 6 + 3] = a.x - px; pos.array[i * 6 + 4] = a.y - py; pos.array[i * 6 + 5] = a.z - 0.01;
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }

  dispose(scene) {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

// ============================================================
// YI — kucing humanoid berbulu putih, jaket merah, pedang cyan
// ============================================================
export function buildYi() {
  const root = new THREE.Group();
  const flip = group(root);

  const furMat = mStd(0xf2ede4, { rough: 0.65 });
  const jacketMat = mStd(0xb03028, { rough: 0.7, emissive: 0x30110d, ei: 0.5 });
  const darkMat = mStd(0x1a2026, { rough: 0.8 });

  // kaki (pivot di pinggul)
  const legL = group(flip, -0.075, -0.14);
  mesh(legL, new THREE.CylinderGeometry(0.05, 0.042, 0.5, 8), darkMat, 0, -0.25);
  mesh(legL, new THREE.BoxGeometry(0.14, 0.05, 0.09), furMat, 0.03, -0.5);
  const legR = group(flip, 0.075, -0.14);
  mesh(legR, new THREE.CylinderGeometry(0.05, 0.042, 0.5, 8), darkMat, 0, -0.25);
  mesh(legR, new THREE.BoxGeometry(0.14, 0.05, 0.09), furMat, 0.03, -0.5);

  // torso: jaket merah berkerah
  const torso = group(flip, 0, 0.1);
  mesh(torso, new THREE.CapsuleGeometry(0.165, 0.3, 4, 10), jacketMat, 0, 0.05);
  mesh(torso, new THREE.CylinderGeometry(0.145, 0.185, 0.12, 10, 1, true),
    mStd(0x8c221d, { rough: 0.75 }), 0, 0.3);                       // kerah tinggi
  mesh(torso, new THREE.BoxGeometry(0.1, 0.2, 0.06), furMat, 0.1, 0.08, 0.1); // dada putih

  // kepala kucing
  const head = group(torso, 0, 0.44);
  mesh(head, new THREE.SphereGeometry(0.17, 14, 12), furMat);
  mesh(head, new THREE.SphereGeometry(0.075, 10, 8), furMat, 0.13, -0.045);   // moncong
  mesh(head, new THREE.ConeGeometry(0.02, 0.03, 6), mStd(0x2a3038), 0.2, -0.05); // hidung
  const earGeo = new THREE.ConeGeometry(0.055, 0.17, 6);
  const earL = mesh(head, earGeo, furMat, -0.09, 0.17); earL.rotation.z = 0.25;
  const earR = mesh(head, earGeo, furMat, 0.07, 0.18); earR.rotation.z = -0.2;
  // marking mata cyan menyala (ciri Yi)
  mesh(head, new THREE.BoxGeometry(0.1, 0.032, 0.02), mGlow(COL.cyan, 2.2), 0.11, 0.02, 0.135);
  mesh(head, new THREE.BoxGeometry(0.05, 0.022, 0.02), mGlow(COL.cyan, 1.4), 0.02, 0.06, 0.15);

  // ekor
  const tail = group(flip, -0.14, -0.1);
  const tail1 = mesh(tail, new THREE.CylinderGeometry(0.028, 0.038, 0.3, 6), furMat, 0, -0.13);
  const tail2Grp = group(tail, 0, -0.27);
  mesh(tail2Grp, new THREE.CylinderGeometry(0.018, 0.028, 0.24, 6), furMat, 0, -0.11);
  tail.rotation.z = 0.9;

  // lengan (pivot di bahu)
  const armL = group(torso, -0.17, 0.24);
  mesh(armL, new THREE.CylinderGeometry(0.048, 0.04, 0.42, 8), jacketMat, 0, -0.2);
  mesh(armL, new THREE.SphereGeometry(0.05, 8, 8), furMat, 0, -0.42);
  const armR = group(torso, 0.17, 0.24);
  mesh(armR, new THREE.CylinderGeometry(0.048, 0.04, 0.42, 8), jacketMat, 0, -0.2);
  mesh(armR, new THREE.SphereGeometry(0.05, 8, 8), furMat, 0, -0.42);

  // pedang di tangan kanan — bilah tipis cyan-hijau emissive
  const sword = group(armR, 0, -0.45);
  mesh(sword, new THREE.BoxGeometry(0.05, 0.14, 0.03), darkMat, 0, 0.02);       // gagang
  mesh(sword, new THREE.BoxGeometry(0.16, 0.028, 0.045), mStd(0x4a565f), 0, 0.09); // pelindung
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xdafff2, roughness: 0.25, metalness: 0.4,
    emissive: COL.blade, emissiveIntensity: 0.9,
  });
  mesh(sword, new THREE.BoxGeometry(0.035, 0.85, 0.014), bladeMat, 0, 0.52);

  // jangkar syal (Ribbon dikelola pemain)
  const scarfAnchor = new THREE.Object3D();
  scarfAnchor.position.set(-0.1, 0.34, 0.06);
  torso.add(scarfAnchor);

  const parts = { flip, torso, head, earL, earR, legL, legR, armL, armR, sword, tail, tail2Grp, scarfAnchor, bladeMat };

  // ---------- animasi prosedural ----------
  function pose(p, dt, t) {
    const k = 14;
    const moving = Math.abs(p.vx) > 40 && p.grounded;
    const air = !p.grounded;
    const ph = p.runPhase || 0;

    let torsoRot = -p.vx / 340 * 0.18;
    let headRot = 0.04 * Math.sin(t * 2);
    let lL = 0.06, lR = -0.06, aL = 0.12, aR = -0.15, armRx = 0;
    let swordRot = 2.6; // disarungkan ke belakang saat santai

    if (moving) {
      lL = Math.sin(ph) * 0.62;
      lR = Math.sin(ph + Math.PI) * 0.62;
      aL = Math.sin(ph + Math.PI) * 0.5;
      aR = Math.sin(ph) * 0.5;
      torsoRot -= 0.12;
    } else if (air) {
      lL = -0.45; lR = 0.3;
      aL = 0.35; aR = -0.4;
    }

    if (p.dashT > 0) {           // dash: membungkuk rendah
      torsoRot = -0.85; lL = -0.9; lR = 0.7; aL = 0.9; aR = -1.1;
      headRot = 0.5;
    }
    if (p.atk) {                  // kombo serang: lengan pedang menyapu
      const prog = clamp(p.atk.t / 0.24, 0, 1);
      const from = p.atk.idx % 2 === 0 ? -2.4 : 0.9;
      const to = p.atk.idx % 2 === 0 ? 0.9 : -2.4;
      armRx = from + (to - from) * Math.min(1, prog * 1.8);
      swordRot = 0;
      torsoRot += (p.atk.idx % 2 === 0 ? -0.18 : 0.18);
      aL = 0.6;
    } else if (p.parryT > 0) {    // tangkis: pedang melintang di depan
      armRx = -1.5; swordRot = 1.35; aL = 0.45;
    } else if (p.healT > 0) {
      armRx = -0.5; aL = 0.5; headRot = -0.25;
    }
    if (p.hurtT > 0) { torsoRot = 0.4; headRot = 0.3; }
    const armBusy = p.atk || p.parryT > 0 || p.healT > 0;
    if (!armBusy) armRx = aR; // lengan pedang ikut ayunan lari saat tidak sibuk

    parts.torso.rotation.z = damp(parts.torso.rotation.z, torsoRot, k, dt);
    parts.head.rotation.z = damp(parts.head.rotation.z, headRot, k, dt);
    parts.legL.rotation.z = damp(parts.legL.rotation.z, lL, k, dt);
    parts.legR.rotation.z = damp(parts.legR.rotation.z, lR, k, dt);
    parts.armL.rotation.z = damp(parts.armL.rotation.z, aL, k, dt);
    parts.armR.rotation.z = damp(parts.armR.rotation.z, armRx, p.atk ? 60 : k, dt);
    parts.sword.rotation.z = damp(parts.sword.rotation.z, swordRot, p.atk ? 60 : k, dt);
    parts.tail.rotation.z = 0.9 + Math.sin(t * 3 + 1) * 0.18 - p.vx / 340 * 0.3;
    parts.tail2Grp.rotation.z = Math.sin(t * 3) * 0.3;
    parts.bladeMat.emissiveIntensity = p.talis >= 100 ? 1.6 + Math.sin(t * 10) * 0.5 : 0.9;
    // napas halus saat idle
    parts.torso.position.y = 0.1 + (moving || air ? 0 : Math.sin(t * 2) * 0.012);
  }

  return { group: root, flip, parts, pose, scarfAnchor, dispose: () => disposeGroup(root) };
}

// ============================================================
// GRUNT — mesin prajurit bungkuk bermata merah, lengan bilah
// ============================================================
export function buildGrunt() {
  const root = new THREE.Group();
  const flip = group(root);

  const plate = mStd(0x2c363e, { rough: 0.6, metal: 0.5 });
  const plateDark = mStd(0x1d262c, { rough: 0.7, metal: 0.4 });

  // kaki
  const legL = group(flip, -0.1, -0.38);
  mesh(legL, new THREE.CylinderGeometry(0.06, 0.05, 0.42, 7), plateDark, 0, -0.2);
  const legR = group(flip, 0.1, -0.38);
  mesh(legR, new THREE.CylinderGeometry(0.06, 0.05, 0.42, 7), plateDark, 0, -0.2);

  // torso bungkuk condong ke depan
  const torso = group(flip, 0, 0.05);
  torso.rotation.z = -0.3;
  const t1 = mesh(torso, new THREE.BoxGeometry(0.52, 0.6, 0.36), plate, 0, 0.1);
  mesh(torso, new THREE.BoxGeometry(0.56, 0.2, 0.4), plateDark, 0, 0.34);   // punuk bahu
  mesh(torso, new THREE.BoxGeometry(0.3, 0.12, 0.38), plateDark, 0, -0.2);
  mesh(torso, new THREE.BoxGeometry(0.06, 0.4, 0.02), mGlow(COL.red, 0.5), 0.02, 0.05, 0.19); // garis inti

  // kabel punggung
  const cableGeo = new THREE.TorusGeometry(0.14, 0.02, 5, 10, Math.PI);
  const cb1 = mesh(torso, cableGeo, plateDark, -0.28, 0.15); cb1.rotation.z = 1.4;
  const cb2 = mesh(torso, cableGeo, plateDark, -0.26, -0.05); cb2.rotation.z = 1.7;

  // kepala dome + mata merah
  const head = group(torso, 0.2, 0.5);
  const dome = mesh(head, new THREE.SphereGeometry(0.16, 12, 10), plate);
  dome.scale.y = 0.8;
  const eye = mesh(head, new THREE.BoxGeometry(0.14, 0.05, 0.03), mGlow(COL.red, 2.4), 0.12, 0, 0.1);

  // lengan bilah (pivot bahu)
  const bladeArm = group(torso, 0.24, 0.25);
  mesh(bladeArm, new THREE.SphereGeometry(0.08, 8, 8), plateDark);
  mesh(bladeArm, new THREE.CylinderGeometry(0.05, 0.04, 0.3, 7), plate, 0, -0.15);
  const blade = mesh(bladeArm, new THREE.BoxGeometry(0.07, 0.62, 0.025), mStd(0x8a939b, { metal: 0.7, rough: 0.35 }), 0, -0.55);
  blade.rotation.z = 0; // bilah lurus dari lengan
  bladeArm.rotation.z = -0.5;

  // lengan kiri pendek
  const armL = group(torso, -0.2, 0.2);
  mesh(armL, new THREE.CylinderGeometry(0.045, 0.04, 0.3, 6), plateDark, 0, -0.15);

  paperStrip(torso, 0.16, -0.02, 0.2);

  // shell flash untuk telegraf — pucat, siluet tetap terbaca
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffe6d6, transparent: true, opacity: 0, depthWrite: false });
  const shell = mesh(torso, new THREE.BoxGeometry(0.5, 0.62, 0.34), flashMat, 0, 0.1);

  const parts = { flip, torso, head, eye, bladeArm, legL, legR };

  function setFlash(a) { flashMat.opacity = a * 0.42; }

  function pose(e, dt, t) {
    const k = 12;
    const moving = Math.abs(e.vx) > 20;
    const ph = t * 9;
    let armRot = -0.5, torsoRot = -0.3;
    let lL = moving ? Math.sin(ph) * 0.4 : 0.03;
    let lR = moving ? Math.sin(ph + Math.PI) * 0.4 : -0.03;

    if (e.state === 'windup') { armRot = -2.0; torsoRot = -0.05; }
    else if (e.state === 'strike') { armRot = 0.7; torsoRot = -0.55; }
    else if (e.state === 'stagger') { armRot = -0.2; torsoRot = 0.25; }

    parts.bladeArm.rotation.z = damp(parts.bladeArm.rotation.z, armRot, e.state === 'strike' ? 40 : k, dt);
    parts.torso.rotation.z = damp(parts.torso.rotation.z, torsoRot, k, dt);
    parts.legL.rotation.z = damp(parts.legL.rotation.z, lL, k, dt);
    parts.legR.rotation.z = damp(parts.legR.rotation.z, lR, k, dt);
    setFlash(e.state === 'windup' ? (Math.sin(t * 28) > 0 ? 1 : 0.15) : Math.max(0, e.flash || 0) * 6);
    eye.material.emissiveIntensity = e.state === 'windup' ? 4 : 2.4;
  }

  return { group: root, flip, parts, pose, setFlash, dispose: () => disposeGroup(root) };
}

// ============================================================
// DRONE — mesin pengawas oktahedron, inti merah berdenyut
// ============================================================
export function buildDrone() {
  const root = new THREE.Group();
  const flip = group(root);

  const shellMat = mStd(0x2c363e, { rough: 0.5, metal: 0.6, flat: true });
  const body = mesh(flip, new THREE.OctahedronGeometry(0.3, 0), shellMat);
  body.scale.set(1.25, 0.85, 0.85);

  const coreMat = mGlow(COL.red, 2.2);
  const core = mesh(flip, new THREE.SphereGeometry(0.1, 10, 8), coreMat, 0.12, 0, 0.12);

  const wingGeo = new THREE.PlaneGeometry(0.4, 0.1);
  const wingMat = mStd(0x4a565f, { rough: 0.5, metal: 0.4 });
  wingMat.side = THREE.DoubleSide;
  const wingL = mesh(flip, wingGeo, wingMat, -0.32, 0.12);
  const wingR = mesh(flip, wingGeo, wingMat, 0.32, 0.12);
  wingR.rotation.y = Math.PI;

  paperStrip(flip, -0.05, -0.22, 0.05, 0.11, 0.3);

  function pose(e, dt, t) {
    const fl = Math.sin(t * 16 + (e.ph || 0)) * 0.45;
    wingL.rotation.z = 0.5 + fl;
    wingR.rotation.z = -0.5 - fl;
    body.rotation.y = Math.sin(t * 1.4) * 0.25;
    const aiming = e.state === 'aim';
    coreMat.emissiveIntensity = aiming ? 4.5 : 2.2 + Math.sin(t * 5) * 0.5;
    core.scale.setScalar(aiming ? 1.5 + Math.sin(t * 24) * 0.15 : 1);
  }

  return { group: root, flip, parts: { body, core }, pose, setFlash: () => {}, dispose: () => disposeGroup(root) };
}

// ============================================================
// BOSS JIAN — jenderal cyborg bertanduk, halberd, cape merah
// ============================================================
export function buildBoss() {
  const root = new THREE.Group();
  const flip = group(root);

  const armor = mStd(0x28323a, { rough: 0.55, metal: 0.55 });
  const armorDark = mStd(0x1a2229, { rough: 0.65, metal: 0.45 });
  const lineMat = mGlow(COL.red, 0.7); // garis ukiran — menyala di fase 2

  // kaki
  const legL = group(flip, -0.28, -0.75);
  mesh(legL, new THREE.BoxGeometry(0.3, 0.85, 0.32), armorDark, 0, -0.42);
  const legR = group(flip, 0.28, -0.75);
  mesh(legR, new THREE.BoxGeometry(0.3, 0.85, 0.32), armorDark, 0, -0.42);

  // torso besar + pelindung dada
  const torso = group(flip, 0, 0.15);
  mesh(torso, new THREE.BoxGeometry(0.95, 1.45, 0.6), armor, 0, 0.25);
  mesh(torso, new THREE.BoxGeometry(0.8, 0.75, 0.16), armorDark, 0, 0.5, 0.34);
  mesh(torso, new THREE.BoxGeometry(0.55, 0.3, 0.5), armorDark, 0, -0.55);
  // bahu
  mesh(torso, new THREE.BoxGeometry(0.5, 0.32, 0.55), armorDark, -0.6, 0.85);
  mesh(torso, new THREE.BoxGeometry(0.5, 0.32, 0.55), armorDark, 0.6, 0.85);
  // garis ukiran emissive
  const lines = [
    mesh(torso, new THREE.BoxGeometry(0.05, 1.1, 0.02), lineMat, -0.28, 0.2, 0.31),
    mesh(torso, new THREE.BoxGeometry(0.05, 0.9, 0.02), lineMat, 0.26, 0.1, 0.31),
    mesh(torso, new THREE.BoxGeometry(0.5, 0.05, 0.02), lineMat, 0, 0.72, 0.43),
    mesh(legL, new THREE.BoxGeometry(0.04, 0.6, 0.02), lineMat, 0.05, -0.4, 0.17),
    mesh(legR, new THREE.BoxGeometry(0.04, 0.6, 0.02), lineMat, -0.05, -0.4, 0.17),
  ];

  // kepala: helm bertanduk + strip mata merah
  const head = group(torso, 0.05, 1.25);
  const helm = mesh(head, new THREE.SphereGeometry(0.28, 12, 10), armor);
  helm.scale.set(1, 0.9, 0.9);
  const hornGeo = new THREE.ConeGeometry(0.09, 0.55, 7);
  const hornL = mesh(head, hornGeo, armorDark, -0.16, 0.32); hornL.rotation.z = 0.5;
  const hornR = mesh(head, hornGeo, armorDark, 0.13, 0.36); hornR.rotation.z = -0.35;
  const eye = mesh(head, new THREE.BoxGeometry(0.3, 0.06, 0.03), mGlow(COL.red, 2.8), 0.14, 0.02, 0.2);

  // lengan kiri
  const armL = group(torso, -0.62, 0.6);
  mesh(armL, new THREE.CylinderGeometry(0.11, 0.09, 0.75, 8), armor, 0, -0.35);

  // lengan kanan + halberd
  const armR = group(torso, 0.62, 0.6);
  mesh(armR, new THREE.CylinderGeometry(0.12, 0.1, 0.7, 8), armor, 0, -0.32);
  const halberd = group(armR, 0, -0.68);
  const shaft = mesh(halberd, new THREE.CylinderGeometry(0.045, 0.045, 3.0, 8), mStd(0x5a646d, { metal: 0.7, rough: 0.35 }));
  shaft.rotation.z = Math.PI / 2;
  const hbBlade = mesh(halberd, new THREE.ConeGeometry(0.3, 0.75, 4),
    mStd(0xaab2b9, { metal: 0.8, rough: 0.25, emissive: 0x2a0805, ei: 1 }), 1.6, 0);
  hbBlade.rotation.z = -Math.PI / 2;
  hbBlade.scale.z = 0.25;
  mesh(halberd, new THREE.ConeGeometry(0.07, 0.25, 6), armorDark, -1.55, 0).rotation.z = Math.PI / 2;
  halberd.rotation.z = -0.5;

  // jangkar cape (Ribbon dikelola boss)
  const capeAnchor = new THREE.Object3D();
  capeAnchor.position.set(-0.45, 0.85, -0.2);
  torso.add(capeAnchor);

  // glyph 危 di atas kepala saat serangan unblockable
  const warnMat = new THREE.MeshBasicMaterial({
    map: glyphTexture('危', '#ff2a1e'), transparent: true, opacity: 0,
    depthWrite: false, side: THREE.DoubleSide,
  });
  const warn = mesh(flip, new THREE.PlaneGeometry(0.75, 0.75), warnMat, 0, 2.55, 0.3);

  // shell flash (telegraf tebasan biasa) — pucat, siluet tetap terbaca
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffe6d6, transparent: true, opacity: 0, depthWrite: false });
  mesh(torso, new THREE.BoxGeometry(0.92, 1.44, 0.58), flashMat, 0, 0.25);

  const parts = { flip, torso, head, armR, armL, halberd, legL, legR, lines, eye, capeAnchor, warnMat };

  function setFlash(a) { flashMat.opacity = a * 0.4; }

  function pose(b, dt, t) {
    const k = 10;
    let halRot = -0.5, torsoRot = 0, armLRot = 0.15;
    let lL = 0.03, lR = -0.03;
    let warnOn = false;

    const c = b.cmb;
    if (b.state === 'combo' && c) {
      const thrust = c.steps[c.i].kind === 'thrust';
      if (c.sub === 'windup') { halRot = thrust ? 0.35 : -2.1; torsoRot = thrust ? -0.25 : 0.2; warnOn = thrust; }
      else if (c.sub === 'hit') { halRot = thrust ? 0.05 : 1.2; torsoRot = thrust ? -0.45 : -0.3; }
      else { halRot = 0.3; }
    } else if (b.state === 'leap') {
      if (b.sub === 'crouch') { torsoRot = -0.3; halRot = -1.3; lL = -0.5; lR = 0.4; warnOn = true; }
      else { halRot = -2.2; lL = -0.7; lR = 0.55; }
    } else if (b.state === 'volley') { halRot = -1.0; armLRot = -1.4; }
    else if (b.state === 'stagger') { torsoRot = 0.4; halRot = 0.9; }
    else if (b.state === 'dying') { torsoRot = 0.6; halRot = 1.2; }
    else if (b.state === 'walk') {
      const ph = t * 6;
      lL = Math.sin(ph) * 0.45; lR = Math.sin(ph + Math.PI) * 0.45;
      torsoRot = -0.08;
    }

    parts.halberd.rotation.z = damp(parts.halberd.rotation.z, halRot, (b.cmb && b.cmb.sub === 'hit') ? 45 : k, dt);
    parts.torso.rotation.z = damp(parts.torso.rotation.z, torsoRot, k, dt);
    parts.armL.rotation.z = damp(parts.armL.rotation.z, armLRot, k, dt);
    parts.legL.rotation.z = damp(parts.legL.rotation.z, lL, k, dt);
    parts.legR.rotation.z = damp(parts.legR.rotation.z, lR, k, dt);

    // telegraf
    warnMat.opacity = warnOn ? 0.55 + 0.45 * Math.sin(t * 18) : Math.max(0, warnMat.opacity - dt * 6);
    const whiteTele = b.state === 'combo' && c && c.sub === 'windup' && c.steps[c.i].kind !== 'thrust';
    setFlash(whiteTele ? (Math.sin(t * 26) > 0 ? 1 : 0.1) : Math.max(0, b.flash || 0) * 6);

    // garis zirah menyala sesuai fase; cyan saat posture pecah
    const staggered = b.state === 'stagger';
    for (const ln of lines) {
      ln.material.emissiveIntensity = staggered ? 2.6 : (b.phase === 2 ? 2.2 + Math.sin(t * 6) * 0.4 : 0.7);
    }
    eye.material.emissiveIntensity = staggered ? 0.6 : (b.phase === 2 ? 4 : 2.8);
  }

  return { group: root, flip, parts, pose, setFlash, capeAnchor, dispose: () => disposeGroup(root) };
}
