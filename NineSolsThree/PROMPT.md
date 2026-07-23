# PROMPT: Game 2.5D "Nine Sols — Fan Tribute" dengan Three.js

> Prompt ini bisa disalin utuh ke tool AI mana pun (Claude, Antigravity/Gemini, dll.)
> untuk menghasilkan game yang sama. Implementasi di folder ini mengikuti prompt ini.

---

Kamu adalah game developer senior yang ahli Three.js, game feel, dan combat design.
Buatkan saya **game 2.5D side-scroller action-platformer** yang merupakan *fan tribute*
dari game **Nine Sols** (Red Candle Games), berjalan di browser dengan **Three.js murni**
(tanpa framework lain, tanpa build step, tanpa aset eksternal). Kualitas harus setinggi
mungkin: game feel tajam, visual atmosferik, dan setia pada desain game aslinya.

## 1. Konteks & Arah Seni

Nine Sols adalah action-platformer 2D bergaya **"taopunk"** — perpaduan Taoisme,
mitologi Tiongkok, dan cyberpunk — dengan kombat menangkis presisi ala Sekiro.
Game tribute ini harus menangkap identitas itu:

- **Palet warna**: latar biru-hitam pekat `#0a0d16`, merah neon `#ff4a3d`,
  cyan `#3ce6d0`, putih tulang `#f2ede4`, baja gelap `#39454e`, emas `#ffd166`.
- **Mood**: malam melankolis, bulan merah raksasa, hutan bambu, arsitektur kuil
  Tionghoa yang menyatu dengan pilon/kabel teknologi, bara api melayang, kabut tipis.
- **Semua aset dibuat prosedural dari kode** (geometri primitif Three.js, CanvasTexture
  untuk glyph, WebAudio untuk suara). DILARANG memakai aset hasil ekstrak dari game
  aslinya atau file eksternal apa pun.

## 2. Arsitektur Teknis (wajib)

- **2.5D**: seluruh logika gameplay berjalan di bidang 2D (sumbu X-Y, koordinat piksel,
  y ke bawah seperti canvas), dirender di dunia 3D (1 unit = 32 px, y dibalik).
  Gameplay di z=0; dekorasi berlapis di z negatif (parallax alami dari kamera perspektif).
- **Kamera**: `PerspectiveCamera` fov ±52° di z ≈ 15.5 unit, mengikuti pemain di sumbu X
  dengan lerp + *lookahead* searah hadap; terkunci saat boss fight; *screen shake* saat impak.
- **Post-processing**: `EffectComposer` + `RenderPass` + `UnrealBloomPass`
  (strength ±0.9, threshold ±0.55) + `OutputPass`; tone mapping ACES Filmic.
  Bloom adalah kunci estetika neon — semua elemen penting punya material emissive.
- **Modul ES** dengan importmap, Three.js di-vendor lokal di `lib/`; jalan lewat
  `python3 -m http.server` (dokumentasikan).
- **Game loop**: `requestAnimationFrame`, dt di-clamp 1/30 s, dukung **hitstop**
  (dt=0 sesaat) dan **slow-motion** (dt×0.35) — keduanya wajib untuk game feel.
- **UI**: overlay HTML/CSS (bukan render 3D) — lebih tajam dan mudah diberi glow CSS.
- Ekspos objek game ke `window.__game` untuk debugging/pengujian otomatis.

## 3. Mekanik Gameplay (angka konkret, jangan diubah tanpa alasan)

### Pemain (Yi)
- Fisika: gravitasi 2300 px/s², lari 340 px/s, lompat -760 (potong ke -200 saat tombol
  dilepas), **lompat ganda** -700, *coyote time* 0.1 s, *jump buffer* 0.12 s.
- **Dash**: 720 px/s selama 0.18 s, cooldown 0.5 s, **kebal penuh (i-frames)**,
  tinggalkan *afterimage*.
- **Serangan**: kombo 3-hit (damage 12/12/18), durasi swing 0.24 s, jendela hitbox
  0.07–0.15 s, input hit berikutnya bisa di-*queue* setelah t>0.13 s. Saat menyerang,
  kecepatan gerak ×0.35.
- **TANGKIS (mekanik inti)**: jendela aktif **0.16 s** + recovery 0.24 s, cooldown 0.5 s.
  - Tangkis sempurna: **0 damage**, +1 Qi, +34 meter talisman, hitstop 0.09 s,
    slow-mo 0.22 s, percikan emas + cincin cyan, musuh biasa terhuyung 1 s,
    jendela tangkis di-reset (bisa dirantai).
  - Serangan bertanda **MERAH (危) tidak bisa ditangkis** — harus dash.
  - **Proyektil yang ditangkis memantul balik** ke musuh terdekat (damage 30, +20 talisman).
- **Talisman / Fu (符)**: meter 0–100 (serangan +18, tangkis +34, bunuh +15).
  Saat penuh: tombol talisman → Yi melesat 950 px/s selama 0.17 s, **menempelkan segel
  符** ke musuh pertama yang tersentuh; segel meledak setelah 1 s (55 damage target,
  35 damage area radius 95 px). Meleset = refund 50 meter.
- **Qi & heal**: maks 3 orb Qi (dari tangkis sempurna & membunuh). Heal = 1 Qi,
  channel 0.55 s (rentan), +35 HP. HP pemain 100. Setelah kena hit: kebal 0.9 s.

### Musuh
- **Grunt** (HP 45, damage 14): patroli → kejar (130 px/s, deteksi 380 px) →
  **ancang-ancang 0.45 s dengan kedip putih** (momen tangkis) → tebas → recovery 0.7 s.
  Kena hit saat tidak menebas = terhuyung singkat.
- **Drone** (HP 26): melayang menjaga jarak, telegraf inti menyala 0.4 s, tembak bolt
  380 px/s (damage 10, bisa dipantulkan), cooldown 1.8–2.6 s.

### Boss: "Jian, Panglima Perbatasan" (HP 340, 2 fase)
- Pemicu: pemain melewati gerbang arena; dinding energi merah menutup; bar HP boss muncul.
- Pola fase 1: **kombo 2 tebasan** (bisa ditangkis, damage 18, kadang diakhiri
  **tusukan merah unblockable** damage 26), **lompatan** ke posisi pemain + hantaman
  (unblockable, damage 24) + **2 gelombang kejut** menyusur tanah (damage 12, bisa
  ditangkis/dipantulkan), **volley 3 bolt** menyebar.
- **Fase 2 (HP ≤ 50%)**: kecepatan ×1.3, kombo 3 tebasan + selalu tusukan merah,
  volley 5 bolt, gelombang kejut ekstra lebih cepat.
- **Posture**: 4 tangkisan sempurna terhadap boss = **posture pecah** — boss terhuyung
  1.6 s dan menerima damage ×1.5. Saat terhuyung bar HP berubah cyan.
- Kalah → slow-mo, ledakan emas, layar kemenangan setelah 1.6 s.

### Level & progresi
- Level 3400 px, tanah di y=460, 8 platform melayang **satu arah** (bisa dilompati dari
  bawah), musuh tersebar (6 grunt, 3 drone), checkpoint di x=2520, gerbang boss x=2660,
  arena boss 2600–3400. Mati = respawn di checkpoint (boss di-reset penuh).
  Teks petunjuk kontrol melayang di sepanjang area awal.

### Kontrol
`A/D`/panah = gerak · `Space/W/↑` = lompat · `J/Z` = serang · `K/X` = tangkis ·
`L/Shift/C` = dash · `I/V` = talisman · `H` = heal · `P/Esc` = jeda · `M` = bisu ·
`Enter/R` = mulai/bangkit. Semua input punya *edge detection* yang benar (tanpa auto-repeat).

## 4. Aset Karakter (fan-art orisinal, setia ke desain asli, berartikulasi)

Setiap karakter adalah **rig hirarkis** dari primitif (capsule/sphere/box/cone/cylinder)
dengan sendi yang dianimasikan prosedural dari state gameplay — BUKAN satu bentuk statis.
Arah hadap = flip `scale.x` pada grup root.

- **Yi (pemain)**: kucing humanoid **berbulu putih** — kepala bulat bermoncong pendek,
  **dua telinga kucing runcing**, marking mata **cyan emissive**, ekor melengkung;
  **jaket/mantel merah berkerah tinggi**, celana gelap; **syal merah panjang** sebagai
  *ribbon trail* (strip quad yang dibangun ulang tiap frame dari riwayat posisi — melambai
  saat lari/dash); **pedang bilah tipis cyan-hijau emissive**. Animasi: idle bernapas,
  run cycle (kaki/lengan mengayun, badan condong), pose per hit kombo (pedang menyapu +
  busur slash emissive), sikap tangkis (pedang melintang + busur cyan di depan),
  dash membungkuk rendah, channel heal (aura cyan).
- **Grunt**: mesin prajurit bungkuk — lempeng logam gelap kusam, **satu mata merah
  emissive**, lengan kanan berupa bilah, kabel di punggung, **strip kertas jimat** putih
  bertulisan merah menggantung (CanvasTexture). Ancang-ancang = bilah terangkat tinggi +
  badan berkedip putih.
- **Drone**: oktahedron gelap, **inti merah emissive berdenyut**, dua sayap tipis
  bergetar, strip jimat menggantung; inti membesar/memutih saat membidik.
- **Boss Jian**: jenderal cyborg ±2.2× tinggi grunt — **helm bertanduk dua**, strip mata
  merah emissive, zirah gelap dengan **garis ukiran emissive merah** (menyala lebih terang
  di fase 2), **cape merah robek** (ribbon trail dari bahu), **halberd panjang** dengan
  mata bilah besar; glyph **危** merah berkedip di atas kepala saat serangan unblockable.

## 5. Dunia & Efek

- **Lapisan kedalaman**: gameplay z=0 → bambu (silinder melengkung + daun) z=-5..-9 →
  siluet pagoda & pilon teknologi (dengan lampu merah berkedip) z=-16..-24 →
  **bulan merah raksasa** + glow z=-40 → bintang (Points). `FogExp2` biru-gelap.
- **Elemen New Kunlun**: spanduk kain gantung ber-glyph (CanvasTexture), gerbang paifang,
  pipa/kabel di bawah platform, panel segel merah berdenyut, lampion (3–4 dengan
  PointLight redup), tepi platform bergaris **cyan emissive**, bara api melayang (Points).
- **Efek kombat** (semuanya wajib): slash arc emissive yang menyapu & memudar; percikan
  dengan gravitasi; cincin kejut membesar; flash cahaya saat tangkis; *ghost* dash
  transparan memudar; segel 符 berputar & berdenyut sebelum meledak; angka damage
  melayang (div HTML diproyeksikan dari dunia); ledakan = burst + ring + light pulse.

## 6. Audio (100% prosedural, WebAudio)

SFX disintesis: tebasan (noise+saw), tangkis (dua sine tinggi — "ting"), kena hit,
dash (noise), lompat, ledakan (noise low-pass + sub), segel, heal (dua nada naik),
Qi, mati, raungan boss. Musik: **petikan pentatonik** acak (triangle + gema) dengan
drone rendah 55 Hz; interval petikan memendek saat boss fight. Tombol M untuk bisu.
Audio context di-unlock pada input pertama.

## 7. UI/UX

- HUD kiri-atas: bar HP merah, 3 orb Qi cyan, meter 符 (emas + label "SIAP" saat penuh).
- Bar HP boss di bawah-tengah dengan nama; berubah cyan saat posture pecah.
- Overlay: **menu** (judul besar "九日 / NINE SOLS — FAN TRIBUTE", daftar kontrol,
  disclaimer fan project), **mati** ("倒 — KAU GUGUR", R untuk bangkit), **menang**
  ("勝 — PANGLIMA JIAN TELAH TUMBANG"), **jeda**. Tipografi ber-glow CSS, bahasa Indonesia.
- Vignette CSS di atas canvas.

## 8. Kriteria Kualitas (checklist akhir)

1. 60 fps stabil di laptop biasa (jumlah draw call & light dijaga).
2. Tangkis terasa *earned*: telegraf musuh terbaca, hitstop+slow-mo memuaskan.
3. Tanpa error di console; game bisa dimenangkan dan dikalahkan; respawn benar.
4. Kode modular ES (config/input/audio/world/characters/player/enemies/boss/
   projectiles/fx/ui/main), berkomentar seperlunya, konstanta terpusat.
5. Sertakan README cara menjalankan.

Kerjakan sampai tuntas — jangan berhenti di kerangka. Uji sendiri semua mekanik
sebelum menyatakan selesai.
