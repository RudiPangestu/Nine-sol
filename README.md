# 九日 — Nine Sols: Analisis & Fan Tribute Game

Proyek ini terdiri dari empat bagian:

1. **Analisis** game *Nine Sols* (dokumen ini).
2. **Game tribute versi web** yang bisa dimainkan langsung di browser (`index.html`), dibangun dari nol dengan HTML5 Canvas + JavaScript murni tanpa library.
3. **Game tribute versi Unity** (`NineSolsUnity/`, Unity **6000.0.75f1**) — port lengkap mekanik yang sama ke C#, siap dibuka di Unity Editor. Mendukung aset gambar dari Nano Banana (lihat `PROMPTS.md`).
4. **Game tribute versi Three.js** (`NineSolsThree/`) — **2.5D**: gameplay 2D menyamping dirender penuh 3D (kedalaman berlapis, pencahayaan, kabut, bloom neon) dengan karakter berartikulasi & animasi prosedural. Lihat `NineSolsThree/README.md` dan `NineSolsThree/PROMPT.md`.

> ⚠️ **Disclaimer**: Ini adalah proyek penggemar (fan tribute) untuk tujuan edukasi. *Nine Sols* adalah karya dan merek dagang **Red Candle Games**. Semua kode dan aset visual/audio di repo ini dibuat orisinal secara prosedural — tidak ada aset dari game aslinya yang digunakan.

---

## Bagian 1 — Analisis Game *Nine Sols*

### Gambaran Umum

| | |
|---|---|
| **Developer / Publisher** | Red Candle Games (Taiwan) — studio di balik *Detention* dan *Devotion* |
| **Rilis** | 29 Mei 2024 (PC), 2024–2025 (konsol) |
| **Genre** | Action-platformer 2D / Metroidvania dengan kombat ala *Sekiro* ("Sekiro-lite") |
| **Gaya dunia** | **"Taopunk"** — perpaduan Taoisme, mitologi Tiongkok, dan cyberpunk fiksi ilmiah |
| **Protagonis** | **Yi (羿)**, Solarian (ras kucing humanoid) yang bangkit untuk membalas dendam |

### Cerita (tanpa spoiler besar)

Dunia New Kunlun dahulu dipimpin oleh sembilan penguasa yang disebut **Nine Sols** (九日, "sembilan matahari" — merujuk legenda pemanah Houyi yang memanah jatuh sembilan matahari). Yi, yang dikhianati dan dibangkitkan kembali, memburu kesembilan Sol satu per satu. Narasinya menggabungkan tema pengorbanan, keluarga, keabadian, dan harga dari kemajuan teknologi.

### Pilar Desain & Mekanik Inti

Hasil pembedahan desain *Nine Sols* — inilah yang membuatnya terasa unik:

1. **Deflect / Tangkis presisi (mekanik paling sentral).**
   Hampir semua serangan musuh bisa ditangkis dengan *timing window* yang ketat. Tangkis sempurna: tanpa damage, memberi sumber daya (Qi), dan membuka peluang serangan balik. Tangkis telat/awal: masih memblok tapi kena *chip damage*. Gagal total: kena damage penuh. Serangan bertanda **merah** (*unblockable*) tidak bisa ditangkis biasa — pemain harus menghindar/dash. Ini memaksa pemain "membaca" telegraf serangan, bukan sekadar menekan tombol.

2. **Talisman / Fu (符) — jurus khas Yi.**
   Menyerang mengisi *charge* talisman. Saat penuh, Yi bisa **menempelkan jimat** ke tubuh musuh, lalu **meledakkannya** untuk damage besar. Ritme kombatnya jadi: serang → tangkis → tempel → ledakkan. Ini pembeda terbesar dari Sekiro.

3. **Ekonomi Qi (氣).**
   Qi adalah mata uang kombat: didapat dari tangkis sempurna dan membunuh musuh, dipakai untuk **heal** dan jurus. Pemain agresif yang menangkis dengan baik dihadiahi sustain — desain "risk = reward".

4. **Platforming Metroidvania.**
   Dash, lompat ganda, wall-run, grapple; peta saling terhubung dengan kemampuan yang membuka area baru. Eksplorasi dihargai dengan upgrade (root/jade system untuk kustomisasi build).

5. **Boss sebagai ujian akhir tiap bab.**
   Boss multi-fase dengan pola telegraf yang jelas; kemenangan datang dari hafalan pola + eksekusi tangkis, bukan grinding stat.

6. **Presentasi.**
   Art 2D gambar-tangan dengan siluet kuat, palet gelap beraksen **merah–cyan neon**, arsitektur Asia Timur bercampur mesin; musik memadukan instrumen tradisional Tiongkok dengan synth. Atmosfernya melankolis dan menekan.

### Resepsi Singkat

Dirilis dengan ulasan "Overwhelmingly Positive" di Steam; dipuji untuk sistem deflect, desain boss (terutama boss-boss akhir), dan naskah ceritanya. Kritik umum: lonjakan kesulitan dan beberapa segmen platforming yang menghukum.

---

## Bagian 2 — Game Tribute: *Nine Sols — Fan Tribute*

Game 2D action-platformer satu level + boss fight yang menerjemahkan pilar-pilar di atas ke dalam satu file JavaScript.

### Pemetaan mekanik: analisis → implementasi

| Mekanik Nine Sols | Implementasi di game ini |
|---|---|
| Deflect presisi | Tombol tangkis dengan jendela aktif ±0.16 detik. Tangkis sempurna: 0 damage, +1 Qi, *hitstop* + *slow-motion*, musuh terhuyung. Telat: kena damage. |
| Serangan merah (unblockable) | Boss punya serangan bertanda **merah (危)** yang tidak bisa ditangkis — wajib dash (dash punya *i-frames*). |
| Talisman / Fu | Menyerang & menangkis mengisi meter Talisman. Saat penuh: tombol Talisman membuat Yi melesat dan **menempelkan segel 符** ke musuh, yang meledak sesaat kemudian (damage area besar). |
| Ekonomi Qi | Tangkis sempurna & membunuh musuh memberi Qi (maks 3 orb). Heal menukar 1 Qi → 35 HP dengan animasi channel (rentan saat heal). |
| Platforming | Lari, lompat ganda, dash ber-i-frame, platform satu-arah, coyote time & jump buffering. |
| Boss multi-fase | **Jian, Panglima Perbatasan**: kombo tebasan (bisa ditangkis), tusukan merah (unblockable), lompatan + gelombang kejut, rentetan proyektil. Fase 2 di 50% HP: lebih cepat & pola lebih panjang. Menangkis 4 serangannya = *posture break* (boss terhuyung lama). |
| Posture / balas dendam tangkis | Proyektil musuh bisa **dipantulkan balik** dengan tangkis tepat waktu. |
| Estetika taopunk | Palet merah–cyan di kegelapan, bulan merah, siluet pagoda + pilon teknologi, bambu, kabut, bara api melayang — semua digambar prosedural di canvas. |
| Musik | Sistem audio prosedural (WebAudio): petikan pentatonik bergema + drone rendah; tempo naik saat boss fight. Semua SFX disintesis (tanpa file audio). |

### Cara Menjalankan

Tidak butuh build/instalasi apa pun:

```bash
# opsi 1: buka langsung
buka index.html di browser (Chrome/Firefox/Edge)

# opsi 2: lewat server lokal
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

### Kontrol

| Aksi | Tombol utama | Alternatif |
|---|---|---|
| Gerak | `A` / `D` | `←` / `→` |
| Lompat (2x) | `Space` | `W` / `↑` |
| Serang (kombo 3-hit) | `J` | `Z` |
| **Tangkis / Deflect** | `K` | `X` |
| Dash (i-frames) | `L` | `Shift` / `C` |
| **Talisman (Fu)** | `I` | `V` |
| Heal (1 Qi) | `H` | — |
| Jeda | `P` / `Esc` — Bisu: `M` | |
| Mulai / bangkit | `Enter` / `R` | |

### Tips (sesuai filosofi desain aslinya)

- **Jangan spam tangkis** — ada *recovery* kalau menangkis angin. Baca kedipan putih musuh, tangkis tepat saat serangan mendarat.
- Kilat **merah** = tidak bisa ditangkis. Dash menembusnya.
- Proyektil yang ditangkis akan **memantul balik** ke musuh.
- Isi Talisman lewat agresi, tempel segel ke boss, ledakkan — itulah ritme Nine Sols.

### Struktur Kode

```
index.html      — shell halaman + canvas (versi web)
game.js         — seluruh game web (input, fisika, kombat, AI musuh & boss,
                  partikel, kamera, parallax, audio prosedural, UI, state)
PROMPTS.md      — prompt Nano Banana untuk membuat aset gambar
NineSolsUnity/  — proyek Unity 6000.0.75f1 (lihat di bawah)
README.md       — dokumen ini
```

`game.js` diorganisir per-seksi: konstanta → util → input → audio → level → partikel → pemain → musuh → boss → proyektil & segel → kamera → render → game loop.

---

## Bagian 3 — Versi Unity (6000.0.75f1)

Port lengkap game yang sama ke Unity di folder `NineSolsUnity/`, dengan mekanik identik: tangkis presisi (hitstop + slow-mo via `Time.timeScale`), talisman tempel-ledak, ekonomi Qi, pantulan proyektil, boss 2 fase dengan posture break.

### Cara membuka & main

1. Buka **Unity Hub** → *Add project from disk* → pilih folder `NineSolsUnity/` (butuh editor **6000.0.75f1**; versi 6000.0.x lain umumnya juga bisa).
2. Tunggu impor selesai, buka scene apa pun (scene kosong/Untitled juga bisa — seluruh dunia dibangun dari kode lewat `Bootstrap.cs`).
3. Tekan **Play**. Kontrol sama dengan versi web.

Untuk build standalone: simpan scene kosong (File → Save As), masukkan ke *Build Profiles*, lalu build seperti biasa.

### Arsitektur

```
Assets/Scripts/
  Bootstrap.cs         — titik masuk: membangun game di scene apa pun
  GameManager.cs       — state machine, level, latar paralaks, UI (IMGUI), waktu & musik
  PlayerController.cs  — Yi: gerak, lompat ganda, dash, kombo, TANGKIS, talisman, heal
  Foe.cs               — kelas dasar musuh (visual, HP bar, damage, telegraf)
  Enemy.cs             — Grunt (melee bertelegraf) & Drone (penembak)
  Boss.cs              — Jian: kombo/tusukan merah/lompatan/rentetan, 2 fase, posture
  Projectile.cs        — bolt & gelombang kejut; bisa dipantulkan dengan tangkis
  TalismanSeal.cs      — segel 符 tempel-ledak
  Fx.cs                — percikan, cincin, teks melayang, sabetan
  Sfx.cs               — seluruh audio disintesis prosedural (tanpa file audio)
  SpriteBank.cs        — sprite prosedural + auto-load aset Nano Banana
  CameraRig.cs         — kamera ikut/terkunci arena, goyangan, paralaks, ghost dash
Assets/Editor/
  SpriteImportSettings.cs — PNG di Resources/Sprites otomatis diimpor sebagai Sprite
Assets/Resources/Sprites/ — taruh aset Nano Banana di sini (lihat PROMPTS.md)
```

**Aset Nano Banana bersifat opsional**: tanpa file PNG, game memakai grafis prosedural; begitu file dengan nama yang tepat ada di `Resources/Sprites/`, game otomatis memakainya (karakter, boss, layar judul, latar).

---

## Bagian 4 — Versi Three.js (2.5D)

Port ketiga di folder `NineSolsThree/`: gameplay 2D menyamping yang sama, tapi dirender **penuh 3D** dengan Three.js untuk visual "sebagus mungkin" — kedalaman berlapis (bambu → pagoda/pilon → bulan merah → bintang), pencahayaan + kabut, dan **bloom neon** khas taopunk. Karakter adalah model 3D **berartikulasi** dengan animasi prosedural per state (idle/lari/serang/tangkis/dash), dibuat setia ke desain aslinya: Yi si kucing humanoid berjaket merah bermata cyan, grunt mesin bermata merah, drone, dan boss Jian bertanduk dengan zirah berukir garis merah.

### Cara membuka & main

Butuh server lokal (ES module tidak jalan dari `file://`):

```bash
cd NineSolsThree
python3 -m http.server 8000
# buka http://localhost:8000
```

Three.js sudah di-*vendor* lokal (`lib/`) — tanpa build step, tanpa `npm install`, tanpa CDN. Kontrol sama dengan versi web.

### Arsitektur

```
NineSolsThree/
  PROMPT.md      — prompt detail untuk membuat ulang game ini (deliverable terpisah)
  index.html     — importmap + HUD/overlay HTML/CSS + entry module
  lib/           — Three.js r185 + addon post-processing (bloom)
  src/           — main, config, input, audio, world, characters,
                   player, enemies, boss, projectiles, fx, ui
```

Logika gameplay memakai koordinat piksel identik dengan versi Canvas 2D, dipetakan ke dunia 3D lewat `toWorld()` (1 unit = 32 px); gameplay di z=0, dekorasi di z negatif untuk parallax alami dari kamera perspektif. `PROMPT.md` berisi spek lengkap yang bisa dipakai ulang di tool AI lain (mis. Antigravity).
