// HUD (HTML/CSS overlay) + teks damage melayang (div diproyeksikan dari dunia)
// + bar HP musuh (div kecil di atas kepala).
import * as THREE from 'three';
import { G, CSS, toWorld, clamp } from './config.js';
import { BOSS_NAME } from './boss.js';

let root, hud, overlay;
let hpFill, qiWrap, talFill, talLabel, bossWrap, bossFill, bossNameEl;
let floaterLayer, pipLayer;
const floaters = [];
const pips = new Map(); // enemy -> {el, fill}
const _v = new THREE.Vector3();

export function initUI(container) {
  root = document.createElement('div');
  root.id = 'ui';
  root.innerHTML = `
    <div id="hud">
      <div class="hpbox"><div class="hpfill"></div></div>
      <div class="qiwrap"></div>
      <div class="talbox"><div class="talfill"></div></div>
      <div class="tallabel">符 talisman</div>
      <div class="hint">P jeda · M bisu</div>
    </div>
    <div class="bosswrap">
      <div class="bossname"></div>
      <div class="bossbar"><div class="bossfill"></div></div>
    </div>
    <div class="pips"></div>
    <div class="floaters"></div>
    <div class="vignette"></div>
    <div id="overlay"></div>`;
  container.appendChild(root);

  hud = root.querySelector('#hud');
  hpFill = root.querySelector('.hpfill');
  qiWrap = root.querySelector('.qiwrap');
  talFill = root.querySelector('.talfill');
  talLabel = root.querySelector('.tallabel');
  bossWrap = root.querySelector('.bosswrap');
  bossFill = root.querySelector('.bossfill');
  bossNameEl = root.querySelector('.bossname');
  floaterLayer = root.querySelector('.floaters');
  pipLayer = root.querySelector('.pips');
  overlay = root.querySelector('#overlay');

  for (let i = 0; i < 3; i++) {
    const orb = document.createElement('div');
    orb.className = 'qiorb';
    qiWrap.appendChild(orb);
  }
  bossNameEl.textContent = BOSS_NAME;
}

// ---------- teks damage melayang ----------
export function floater(px, py, txt, color = CSS.white, size = 14) {
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = txt;
  el.style.color = color;
  el.style.fontSize = size + 'px';
  floaterLayer.appendChild(el);
  floaters.push({ el, x: px, y: py, t: 0.9 });
}

function worldToScreen(px, py) {
  const [wx, wy] = toWorld(px, py);
  _v.set(wx, wy, 0).project(G.camera);
  return [(_v.x * 0.5 + 0.5) * window.innerWidth, (-_v.y * 0.5 + 0.5) * window.innerHeight];
}

// ---------- bar HP musuh ----------
export function hpPip(e) {
  if (e.type === 'boss') return; // boss punya bar khusus
  if (e.state === 'dead' || e.hp >= e.maxHp) {
    const p = pips.get(e);
    if (p) { p.el.style.display = 'none'; }
    return;
  }
  let p = pips.get(e);
  if (!p) {
    const el = document.createElement('div');
    el.className = 'pip';
    const fill = document.createElement('div');
    fill.className = 'pipfill';
    el.appendChild(fill);
    pipLayer.appendChild(el);
    p = { el, fill };
    pips.set(e, p);
  }
  p.el.style.display = 'block';
  const [sx, sy] = worldToScreen(e.x, e.y - e.h / 2 - 14);
  p.el.style.left = (sx - 18) + 'px';
  p.el.style.top = sy + 'px';
  p.fill.style.width = clamp(e.hp / e.maxHp, 0, 1) * 100 + '%';
}

// ---------- update per frame ----------
export function updateUI(dt) {
  // floaters
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.t -= dt; f.y -= 34 * dt;
    if (f.t <= 0) { f.el.remove(); floaters.splice(i, 1); continue; }
    const [sx, sy] = worldToScreen(f.x, f.y);
    f.el.style.left = sx + 'px';
    f.el.style.top = sy + 'px';
    f.el.style.opacity = clamp(f.t / 0.4, 0, 1);
  }

  if (G.state === 'menu') { hud.style.display = 'none'; bossWrap.style.display = 'none'; return; }
  hud.style.display = 'block';

  const p = G.player;
  if (p) {
    hpFill.style.width = clamp(p.hp / p.maxHp, 0, 1) * 100 + '%';
    const orbs = qiWrap.children;
    for (let i = 0; i < orbs.length; i++) orbs[i].classList.toggle('on', i < p.qi);
    const full = p.talis >= 100;
    talFill.style.width = p.talis + '%';
    talFill.classList.toggle('full', full);
    talLabel.textContent = full ? '符 SIAP — tekan I' : '符 talisman';
    talLabel.classList.toggle('full', full);
  }

  // bar boss
  const b = G.boss;
  if (G.bossFight && b && b.state !== 'dead' && b.state !== 'dormant') {
    bossWrap.style.display = 'block';
    bossFill.style.width = clamp(b.hp / b.maxHp, 0, 1) * 100 + '%';
    bossFill.classList.toggle('stagger', b.state === 'stagger');
  } else {
    bossWrap.style.display = 'none';
  }
}

// ---------- overlay layar (menu/mati/menang/jeda) ----------
export function setOverlay(state) {
  if (state === 'play' || state === 'pause') {
    overlay.style.display = state === 'pause' ? 'flex' : 'none';
    if (state === 'pause') overlay.innerHTML = `
      <div class="panel">
        <h1 class="big">JEDA</h1>
        <p class="sub">Tekan P untuk lanjut</p>
      </div>`;
    return;
  }
  overlay.style.display = 'flex';
  if (state === 'menu') {
    overlay.innerHTML = `
      <div class="panel">
        <div class="title-cn">九日</div>
        <div class="title-en">NINE SOLS</div>
        <div class="title-tag">— FAN TRIBUTE · THREE.JS —</div>
        <div class="lines">
          <div>A/D gerak · SPACE lompat (2×) · L dash</div>
          <div>J serang · <b>K TANGKIS</b> presisi · I talisman 符 · H heal (Qi)</div>
          <div>Tangkis sempurna = tanpa damage + Qi. Kilat <span class="rd">MERAH</span>: dash!</div>
        </div>
        <div class="start">Tekan ENTER / klik untuk mulai</div>
        <div class="disc">Proyek penggemar untuk edukasi — Nine Sols © Red Candle Games</div>
      </div>`;
  } else if (state === 'dead') {
    overlay.innerHTML = `
      <div class="panel">
        <div class="glyph rd">倒</div>
        <h1 class="big">KAU GUGUR</h1>
        <p class="sub gold">Tekan R untuk bangkit di checkpoint</p>
      </div>`;
  } else if (state === 'win') {
    overlay.innerHTML = `
      <div class="panel">
        <div class="glyph cy">勝</div>
        <h1 class="big">PANGLIMA JIAN TELAH TUMBANG</h1>
        <p class="sub">Satu Sol jatuh. Delapan menanti di New Kunlun…</p>
        <p class="sub gold">Tekan R untuk bermain lagi</p>
      </div>`;
  }
}

// bersihkan pip yang tersisa saat reset dunia
export function clearPips() {
  for (const [, p] of pips) p.el.remove();
  pips.clear();
  for (const f of floaters) f.el.remove();
  floaters.length = 0;
}
