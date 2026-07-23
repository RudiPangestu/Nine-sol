# 九日 Nine Sols — Fan Tribute (Three.js, 2.5D)

Versi ketiga game tribute *Nine Sols* di repo ini: **2.5D side-scroller** — gameplay
tetap 2D menyamping (setia ke game aslinya), tapi dirender penuh 3D dengan Three.js:
kedalaman berlapis, pencahayaan, kabut, dan **bloom neon** khas taopunk.

> ⚠️ Proyek penggemar untuk edukasi. *Nine Sols* adalah karya & merek dagang
> **Red Candle Games**. Semua aset di sini dibuat orisinal secara prosedural
> (geometri Three.js + CanvasTexture + WebAudio) — tidak ada aset dari game aslinya.

## Cara Menjalankan

Game memakai ES module, jadi **harus lewat server lokal** (tidak bisa `file://`):

```bash
cd NineSolsThree
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

Alternatif: `npx serve`, ekstensi "Live Server" di VS Code, atau server statis apa pun.
Butuh browser dengan WebGL2 (Chrome/Firefox/Edge modern).

Three.js sudah di-*vendor* lokal di `lib/` (r0.185) — **tidak ada langkah build,
tidak ada `npm install`, tanpa CDN**.

## Kontrol

| Aksi | Tombol |
|---|---|
| Gerak | `A` / `D` (atau ← →) |
| Lompat (2×) | `Space` / `W` / ↑ |
| Serang (kombo 3-hit) | `J` / `Z` |
| **TANGKIS / deflect** | `K` / `X` |
| Dash (kebal) | `L` / `Shift` / `C` |
| **Talisman 符** | `I` / `V` |
| Heal (1 Qi) | `H` |
| Jeda · Bisu | `P` / `Esc` · `M` |
| Mulai / bangkit | `Enter` / `R` / klik |

Tangkis sempurna = tanpa damage, +Qi, +meter talisman, hitstop + slow-mo. Kilat/serangan
bertanda **merah (危)** tidak bisa ditangkis — **dash** menembusnya. Proyektil yang
ditangkis **memantul balik** ke musuh. Isi meter 符, tekan `I` untuk menempelkan segel
ke musuh, lalu meledak.

## Aset Karakter (fan-art orisinal)

Karakter adalah model 3D **berartikulasi** dari primitif dengan **animasi prosedural**
per state (bukan sprite statis), dibuat setia ke desain aslinya:

- **Yi** — kucing humanoid berbulu putih, telinga runcing, mata cyan menyala,
  jaket merah + syal (ribbon trail), pedang bilah cyan; animasi idle/lari/serang/tangkis/dash.
- **Grunt** — mesin prajurit bungkuk bermata merah + lengan bilah + strip jimat.
- **Drone** — oktahedron dengan inti merah berdenyut & sayap bergetar.
- **Boss Jian** — jenderal cyborg bertanduk, zirah berukir garis merah (menyala di fase 2),
  cape merah (ribbon), halberd, glyph 危 saat serangan unblockable.

## Struktur Kode

```
index.html          — importmap, HUD/overlay HTML+CSS, entry module
lib/                — Three.js r185 (vendor lokal) + addon post-processing
src/
  main.js           — renderer, kamera, bloom (EffectComposer), game loop, state machine
  config.js         — konstanta fisika/palet/level + util & fisika AABB (koordinat px)
  input.js          — keyboard edge-detection
  audio.js          — SFX & musik pentatonik prosedural (WebAudio)
  world.js          — level New Kunlun: latar berlapis, cahaya, kabut, dekorasi
  characters.js     — pabrik model + animasi: Yi, Grunt, Drone, Boss, Ribbon
  player.js         — Yi: gerak, kombo, TANGKIS, talisman, heal, resolusi damage
  enemies.js        — Grunt & Drone + segel talisman
  boss.js           — Jian: 2 fase, kombo/tusukan/lompatan/volley, posture break
  projectiles.js    — bolt & gelombang kejut, pantulan saat ditangkis
  fx.js             — percikan, cincin, slash arc, ghost dash, bara, flash cahaya
  ui.js             — HUD, bar HP musuh, teks damage melayang, overlay layar
PROMPT.md           — prompt detail untuk membuat ulang game ini di tool AI lain
```

## Catatan Teknis

- **2.5D**: logika gameplay dalam koordinat piksel (identik dengan versi Canvas 2D),
  dipetakan ke dunia 3D lewat `toWorld()` (1 unit = 32 px). Gameplay di z=0; dekorasi
  di z negatif untuk parallax alami dari kamera perspektif.
- **Game feel**: hitstop (dt=0 sesaat) & slow-motion (dt×0.35) untuk tangkis/impak.
- **Post-processing**: UnrealBloomPass + tone mapping ACES Filmic.
- Objek game diekspos ke `window.__game` untuk debugging.
