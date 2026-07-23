// Dunia New Kunlun: level, dekorasi berlapis, pencahayaan, kabut.
// Semua geometri prosedural. Dibangun sekali; entitas di-reset terpisah.
import * as THREE from 'three';
import {
  G, COL, S, toWorld, LEVEL_W, GROUND_Y, PLATFORMS, HINTS, ARENA_L, rnd,
} from './config.js';
import { glyphTexture } from './characters.js';

const anim = []; // {update(dt,t)} — elemen dunia yang beranimasi

function mStd(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: o.rough ?? 0.85, metalness: o.metal ?? 0.1,
    emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1,
  });
}

export function buildWorld(scene) {
  // ---------- atmosfer ----------
  scene.fog = new THREE.FogExp2(COL.bg, 0.016);
  scene.background = new THREE.Color(COL.bg);

  scene.add(new THREE.AmbientLight(0x2a3448, 1.4));
  const hemi = new THREE.HemisphereLight(0x27324a, 0x0c0f16, 0.9);
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(0xff5040, 1.6); // rim merah dari bulan
  moonLight.position.set(-6, 10, -8);
  scene.add(moonLight);
  const cyanRim = new THREE.DirectionalLight(0x3ce6d0, 0.5);
  cyanRim.position.set(4, 3, 10);
  scene.add(cyanRim);

  // ---------- solids (logika, px) ----------
  G.solids = [
    { x: -60, y: GROUND_Y, w: LEVEL_W + 120, h: 200 },
    { x: -60, y: -400, w: 60, h: 1100 },
    { x: LEVEL_W, y: -400, w: 60, h: 1100 },
    ...PLATFORMS.map(p => ({ x: p[0], y: p[1], w: p[2], h: p[3], oneWay: true })),
  ];

  // ---------- tanah ----------
  const groundW = (LEVEL_W + 120) * S;
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(groundW, 4, 7),
    mStd(COL.steelDark, { rough: 0.9 })
  );
  ground.position.set((LEVEL_W / 2) * S, -2, -0.5);
  scene.add(ground);
  // permukaan batu-teknologi + garis tepi cyan
  const top = new THREE.Mesh(new THREE.BoxGeometry(groundW, 0.14, 7.02), mStd(0x26333b, { rough: 0.8 }));
  top.position.set((LEVEL_W / 2) * S, -0.07, -0.5);
  scene.add(top);
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(groundW, 0.035, 0.06),
    new THREE.MeshStandardMaterial({ color: COL.cyan, emissive: COL.cyan, emissiveIntensity: 1.1 })
  );
  edge.position.set((LEVEL_W / 2) * S, -0.02, 2.03);
  scene.add(edge);
  // panel garis vertikal di muka tanah
  const panelMat = mStd(0x161e25, { rough: 0.9 });
  for (let x = 0; x < LEVEL_W; x += 180) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.6, 0.05), panelMat);
    p.position.set(x * S, -1.9, 2.01);
    scene.add(p);
  }

  // ---------- platform satu-arah ----------
  for (const [px, py, pw] of PLATFORMS) {
    const [cx, cy] = toWorld(px + pw / 2, py + 7);
    const w = pw * S;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, 1.4), mStd(COL.steelDark, { rough: 0.8, metal: 0.25 }));
    slab.position.set(cx, cy - 0.1, 0);
    scene.add(slab);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.08, 0.03, 0.05),
      new THREE.MeshStandardMaterial({ color: COL.cyan, emissive: COL.cyan, emissiveIntensity: 1.2 })
    );
    strip.position.set(cx, cy + 0.11, 0.71);
    scene.add(strip);
    // pipa di bawah platform
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, w * 0.85, 8), mStd(0x2c363e, { metal: 0.6, rough: 0.4 }));
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(cx, cy - 0.38, 0.4);
    scene.add(pipe);
    // kabel menggantung ke tanah
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, cy + 0.1, 5), mStd(0x141b21));
    cable.position.set(cx + w * 0.3, (cy - 0.1) / 2 - 0.1, -0.3);
    scene.add(cable);
  }

  // ---------- bambu (instanced, z -5..-9) ----------
  const bambooCount = 70;
  const stalkGeo = new THREE.CylinderGeometry(0.06, 0.085, 9, 6);
  const stalkMat = mStd(0x13262e, { rough: 0.9 });
  const stalks = new THREE.InstancedMesh(stalkGeo, stalkMat, bambooCount);
  const leafGeo = new THREE.ConeGeometry(0.5, 0.16, 5);
  const leafMat = mStd(0x16303a, { rough: 0.9 });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, bambooCount * 2);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SV = new THREE.Vector3();
  for (let i = 0; i < bambooCount; i++) {
    const x = rnd(-8, LEVEL_W * S + 8), z = rnd(-9, -4.5);
    const h = rnd(0.6, 1.15), tilt = rnd(-0.09, 0.09);
    Q.setFromEuler(new THREE.Euler(0, 0, tilt));
    M.compose(V.set(x, 4.5 * h - 0.5, z), Q, SV.set(1, h, 1));
    stalks.setMatrixAt(i, M);
    for (let j = 0; j < 2; j++) {
      Q.setFromEuler(new THREE.Euler(0, rnd(0, 6.28), tilt));
      M.compose(V.set(x + tilt * 6, rnd(4, 8.6) * h, z), Q, SV.set(rnd(0.7, 1.3), 1, rnd(0.7, 1.3)));
      leaves.setMatrixAt(i * 2 + j, M);
    }
  }
  scene.add(stalks, leaves);

  // ---------- pagoda & pilon (z -16..-24) ----------
  const towerMat = mStd(0x0d141f, { rough: 1 });
  const roofMat = mStd(0x0a1018, { rough: 1 });
  const lampMat = new THREE.MeshStandardMaterial({ color: COL.red, emissive: COL.red, emissiveIntensity: 1.5 });
  const lamps = [];
  for (let i = 0; i < 13; i++) {
    const x = rnd(-15, LEVEL_W * S + 15), z = rnd(-24, -15);
    const w = rnd(1.6, 4.2), h = rnd(4, 12);
    const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), towerMat);
    t.position.set(x, h / 2 - 0.5, z);
    scene.add(t);
    if (Math.random() < 0.45) { // pagoda: atap bertingkat
      for (let r = 0; r < 3; r++) {
        const roof = new THREE.Mesh(new THREE.ConeGeometry(w * (1.1 - r * 0.22), 0.9, 4), roofMat);
        roof.position.set(x, h + r * 1.15, z);
        roof.rotation.y = Math.PI / 4;
        scene.add(roof);
      }
    } else { // pilon teknologi: lampu merah berkedip
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), lampMat.clone());
      lamp.position.set(x, h + 0.2, z);
      scene.add(lamp);
      lamps.push({ m: lamp, ph: rnd(0, 6.28) });
    }
  }
  anim.push({ update: (dt, t) => lamps.forEach(l => { l.m.material.emissiveIntensity = 1 + Math.sin(t * 2 + l.ph) * 0.9; }) });

  // ---------- bulan merah + glow + bintang ----------
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(7, 40),
    new THREE.MeshBasicMaterial({ color: COL.moon })
  );
  moon.position.set(60, 16, -40);
  scene.add(moon);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(11, 40),
    new THREE.MeshBasicMaterial({ color: COL.red, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  glow.position.set(60, 16, -40.5);
  scene.add(glow);
  const crater = new THREE.MeshBasicMaterial({ color: 0xa52c22 });
  const c1 = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), crater); c1.position.set(58, 17.2, -39.9); scene.add(c1);
  const c2 = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), crater); c2.position.set(62.4, 14.6, -39.9); scene.add(c2);

  const starN = 320;
  const starPos = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) {
    starPos[i * 3] = rnd(-30, LEVEL_W * S + 30);
    starPos[i * 3 + 1] = rnd(4, 34);
    starPos[i * 3 + 2] = rnd(-48, -34);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x8fa3b8, size: 0.09, transparent: true, opacity: 0.7 })));

  // ---------- lampion ----------
  const lanternBody = new THREE.SphereGeometry(0.16, 8, 8);
  for (let i = 0; i < 11; i++) {
    const x = rnd(2, LEVEL_W * S - 2), y = rnd(4, 9), z = rnd(-4, -1.5);
    const grp = new THREE.Group();
    const b = new THREE.Mesh(lanternBody, new THREE.MeshStandardMaterial({
      color: 0xff7a50, emissive: 0xff5a35, emissiveIntensity: 1.3,
    }));
    b.scale.y = 1.25;
    grp.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.06, 6), mStd(0x22150c));
    cap.position.y = 0.21;
    grp.add(cap);
    grp.position.set(x, y, z);
    scene.add(grp);
    if (i % 4 === 0) { // sebagian memancarkan cahaya nyata
      const pl = new THREE.PointLight(0xff6a40, 2.2, 6, 1.8);
      grp.add(pl);
    }
    const ph = rnd(0, 6.28);
    anim.push({ update: (dt, t) => { grp.position.y = y + Math.sin(t * 0.7 + ph) * 0.25; } });
  }

  // ---------- spanduk kain ber-glyph ----------
  const bannerChars = ['道', '氣', '心', '劍'];
  for (let i = 0; i < 4; i++) {
    const x = [420, 1180, 1930, 2540][i] * S;
    const tex = glyphTexture(bannerChars[i], '#7c1a14', '#1a2129', 256);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 2.6),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide })
    );
    banner.position.set(x, 8.2, -3);
    scene.add(banner);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 5), mStd(0x11181e));
    rod.rotation.z = Math.PI / 2;
    rod.position.set(x, 9.55, -3);
    scene.add(rod);
    const ph = rnd(0, 6.28);
    anim.push({ update: (dt, t) => { banner.rotation.y = Math.sin(t * 0.9 + ph) * 0.18; } });
  }

  // ---------- gerbang paifang (awal level & gerbang boss) ----------
  buildPaifang(scene, 210 * S, 0.8);
  buildPaifang(scene, ARENA_L * S, 1.0);

  // ---------- panel segel merah berdenyut ----------
  for (const px of [860, 1560, 2260]) {
    const tex = glyphTexture('封', '#ff3a2c', null, 128);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, depthWrite: false });
    const seal = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), mat);
    seal.position.set(px * S, 1.6, -1.2);
    scene.add(seal);
    const ph = rnd(0, 6.28);
    anim.push({ update: (dt, t) => {
      mat.opacity = 0.5 + 0.35 * Math.sin(t * 2.2 + ph);
      seal.rotation.z = Math.sin(t * 0.6 + ph) * 0.08;
    } });
  }

  // ---------- teks petunjuk melayang ----------
  for (const h of HINTS) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 64;
    const c = cv.getContext('2d');
    c.fillStyle = 'rgba(242,237,228,0.85)';
    c.font = '600 30px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(h.txt, 256, 32);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 0.8),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.55, depthWrite: false })
    );
    const [wx, wy] = toWorld(h.x, 250);
    m.position.set(wx, wy, -0.8);
    scene.add(m);
    anim.push({ update: (dt, t) => { m.position.y = wy + Math.sin(t + h.x) * 0.1; } });
  }
}

function buildPaifang(scene, x, scale) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a1512, roughness: 0.85 });
  const trim = new THREE.MeshStandardMaterial({ color: COL.red, emissive: COL.red, emissiveIntensity: 0.7 });
  const g = new THREE.Group();
  const pillarGeo = new THREE.CylinderGeometry(0.16 * scale, 0.2 * scale, 6 * scale, 8);
  for (const dx of [-2.1 * scale, 2.1 * scale]) {
    const p = new THREE.Mesh(pillarGeo, wood);
    p.position.set(dx, 3 * scale, 0);
    g.add(p);
  }
  const beam1 = new THREE.Mesh(new THREE.BoxGeometry(5.4 * scale, 0.3 * scale, 0.45 * scale), wood);
  beam1.position.y = 5.7 * scale;
  g.add(beam1);
  const beam2 = new THREE.Mesh(new THREE.BoxGeometry(6.2 * scale, 0.34 * scale, 0.5 * scale), wood);
  beam2.position.y = 6.4 * scale;
  g.add(beam2);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6 * scale, 1 * scale, 4), new THREE.MeshStandardMaterial({ color: 0x141a20, roughness: 0.9 }));
  roof.position.y = 7.2 * scale;
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = 0.4;
  g.add(roof);
  const line = new THREE.Mesh(new THREE.BoxGeometry(5.4 * scale, 0.05, 0.52 * scale), trim);
  line.position.y = 5.9 * scale;
  g.add(line);
  g.position.set(x, 0, -2.2);
  scene.add(g);
}

export function updateWorld(dt, t) {
  for (const a of anim) a.update(dt, t);
}
