# Prompt Nano Banana untuk Aset Game

API key dari akun AI Studio Anda tidak punya kuota gratis untuk model gambar
(`limit: 0` — jatah gratis Nano Banana hanya berlaku di **antarmuka web** AI Studio /
aplikasi Gemini, bukan lewat API). Jadi alurnya:

1. Buka https://aistudio.google.com → pilih model **Nano Banana** (gemini image)
2. Jalankan prompt-prompt di bawah satu per satu
3. Unduh hasilnya, beri nama file **persis** seperti tertulis
4. Kirim file-nya ke chat Claude — saya yang akan menghapus latar magenta menjadi
   transparan (pipeline chroma-key sudah siap), lalu memasangnya ke proyek Unity
   dan meng-commit-nya

   *Atau* proses sendiri lalu taruh di `NineSolsUnity/Assets/Resources/Sprites/`.
   Game otomatis memakainya; tanpa file ini game tetap jalan dengan grafis prosedural.

> Alternatif: aktifkan billing di salah satu akun (biaya ±$0.04/gambar, total ±$0.35),
> kirim key-nya, dan saya generate semuanya otomatis dari sini.

**Gaya global** — setiap prompt sudah menyertakan ini agar konsisten:
palet merah neon `#ff4a3d`, cyan `#3ce6d0`, putih tulang `#f2ede4`, gelap taopunk.

---

## 1. `yi_idle.png` — Yi berdiri

> 2D game character sprite, hand-drawn animation style like the game Nine Sols. A slim humanoid feline warrior with white cat ears, wearing a bone-white and pale gray taoist tunic, a long flowing crimson red scarf, glowing teal cyan eyes, a sword sheathed on his back. Standing idle pose, relaxed but alert, full body, strict side view facing right, feet at bottom. Colors: bone white #f2ede4, neon red #ff4a3d, teal cyan #3ce6d0 accents, dark steel details. Clean bold silhouette, cel shaded with rim light. The character is COMPLETELY ISOLATED on a pure solid magenta background #FF00FF filling the entire frame, no ground, no shadow, no text, no border, no watermark.

## 2. `yi_run.png` — Yi berlari

> Prompt sama dengan #1, ganti pose: **Running pose, leaning forward, scarf trailing behind, one leg extended** — tetap side view facing right, magenta background #FF00FF.

## 3. `yi_attack.png` — Yi menebas

> Prompt sama dengan #1, ganti pose: **Mid sword-slash pose, sword swung forward in a wide arc, dynamic action stance** — tetap side view facing right, magenta background #FF00FF.

## 4. `grunt.png` — prajurit musuh

> 2D game enemy sprite, hand-drawn style like Nine Sols. A hunched robotic soldier with dark gunmetal armor plates, a single glowing red eye, a blade for one arm, worn taoist cloth scraps. Full body, strict side view facing right. Colors: dark steel #39454e, neon red #ff4a3d eye glow. Cel shaded, bold silhouette. COMPLETELY ISOLATED on pure solid magenta background #FF00FF, no ground, no shadow, no text, no watermark.

## 5. `drone.png` — drone penembak

> 2D game enemy sprite, hand-drawn style like Nine Sols. A small hovering diamond-shaped drone with thin insect-like wings, a glowing red core in its center, dark gunmetal shell with taoist talisman paper strips attached. Side view facing right. Colors: dark steel #39454e, neon red #ff4a3d core. Cel shaded. COMPLETELY ISOLATED on pure solid magenta background #FF00FF, no ground, no shadow, no text, no watermark.

## 6. `boss.png` — Jian, Panglima Perbatasan

> 2D game boss sprite, hand-drawn style like Nine Sols. A towering armored cyborg general with a horned demon helmet, glowing red eyes, a massive halberd polearm, a tattered crimson cape, heavy dark armor with taoist seal inscriptions. Full body, imposing stance, strict side view facing right. Colors: dark steel #39454e, neon red #ff4a3d accents, crimson cape #8c221d. Cel shaded, dramatic rim light. COMPLETELY ISOLATED on pure solid magenta background #FF00FF, no ground, no shadow, no text, no watermark.

## 7. `title.png` — artwork layar judul (16:9)

> Atmospheric 2D game key art, hand-drawn style like Nine Sols, taopunk aesthetic (Taoist cyberpunk). A giant blood-red moon over a dark bamboo forest, silhouettes of pagoda towers fused with sci-fi pylons and cables, drifting embers, low mist. A small silhouette of a cat-eared warrior with a red scarf stands on a rooftop. Dark palette: deep blue-black #0a0d16, neon red #ff4a3d, teal cyan #3ce6d0 accents. Melancholic, cinematic, no text, no watermark, no logo.

## 8. `backdrop.png` — latar paralaks (16:9)

> Seamless horizontal 2D game background layer, hand-drawn style like Nine Sols, taopunk. Dark bamboo forest silhouettes with distant pagoda-tech towers, red lanterns floating, thin mist bands, deep blue-black night sky #0a0d16 — NO moon (moon is drawn separately), soft red and teal rim light. Muted, dark, atmospheric, designed to sit behind gameplay without distracting. The left and right edges must match seamlessly for horizontal tiling. No text, no watermark.

---

## Penempatan file

| File | Web (`assets/`) | Unity (`NineSolsUnity/Assets/Resources/Sprites/`) |
|---|---|---|
| Semua 8 file | opsional (belum di-wire) | ✅ otomatis terpakai saat Play |

Sprite karakter (1–6) butuh latar transparan — kirimkan mentahnya (latar magenta)
ke Claude untuk diproses, atau hapus sendiri latarnya dengan tool pilihan Anda.
`title.png` dan `backdrop.png` dipakai apa adanya, tanpa perlu transparansi.
