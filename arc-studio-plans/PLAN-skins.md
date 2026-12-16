## Implementation Plan: Block Blast Neon Arena (Skin Bertema)

### Summary
Tiap skin yang bisa dibuka sekarang punya tampilan papan dan latar sendiri: bingkai, pola grid sel kosong, dan cahaya latar. Skin juga diganti nama sesuai gayanya. Neon Grid (skin gratis) tetap seperti sekarang. Tidak ada perubahan di kontrak, server skor, atau aturan main.

### Architecture
- Blockchain: tidak berubah. Lencana misi 1 sampai 5 tetap membuka skin 1 sampai 5, dibaca dari kontrak lencana yang sudah ada.
- Contract: tidak ada perubahan dan tidak ada deploy ulang.
- Frontend: tiap skin mendapat objek `theme` berisi gaya bingkai papan, gaya sel kosong, pola grid, dan cahaya latar halaman. Semuanya CSS murni, tanpa gambar atau library baru. Warna blok tetap dari palet skin.
- Lima tema baru:

| Skin | Lencana | Bingkai | Pola grid sel kosong | Cahaya latar |
| --- | --- | --- | --- | --- |
| Neon Grid (gratis, tidak diubah) | gratis | bingkai neon cyan yang sekarang | kotak halus | cyan dan magenta yang sekarang |
| Glass | 1 | kaca buram: border terang tipis, sudut sangat bulat, sorotan di tepi atas | kotak kaca buram, lembut | bola cahaya magenta yang blur |
| Pixel | 2 | bingkai tebal bertingkat ala arcade, sudut siku | kotak siku dengan pola titik dan scanline | latar gelap dengan garis scanline hangat (amber) |
| Chrome | 3 | bingkai logam dengan gradasi dan bevel | sel cekung seperti pelat baja | gradasi baja dingin dengan kilau cyan |
| Plasma | 4 | bingkai dengan cahaya conic yang berputar pelan | pola titik bulat | blob cahaya lime yang bergerak pelan |
| Nebula | 5 | garis tipis dengan siku sudut | sel berupa lingkaran garis tipis | bintang-bintang kecil di latar ungu |

  Animasi (Plasma dan latar bergerak) otomatis mati bila pengguna memilih reduced motion.
- Wallet: tidak berubah.

### Files to Create/Modify
1. `src/game/skins.ts`: ganti nama skin (Glass, Pixel, Chrome, Plasma, Nebula), ubah id lama (`rookie`, `pro`, `legend`, `aurora`, `violet`) ke id baru, dan tambah objek `theme` per skin. Tambah pemetaan id lama ke id baru supaya pilihan skin yang tersimpan di browser tidak hilang.
2. `src/components/Board.tsx`: pakai `theme` untuk bingkai papan, sel kosong, dan pola grid. Bentuk blok tetap kotak neon.
3. `src/components/GameView.tsx`: teruskan `theme` ke papan.
4. `src/App.tsx`: render lapisan latar di belakang halaman sesuai `theme.background`, dengan transisi halus saat skin diganti.
5. `src/components/Achievements.tsx`: kartu pilihan skin menampilkan pratinjau papan mini 3x3 dengan tema masing-masing, plus nama dan keterangan gaya. Teks "Badge n" untuk skin terkunci tetap ada.
6. `src/index.css`: keyframes dan pola CSS (scanline, titik, bintang, conic), dibatasi dengan `prefers-reduced-motion`.
7. `README.md` dan `AGENTS.md`: catat daftar skin dan tema barunya.

### Build Sequence
1. Definisikan struktur `theme` dan lima tema di `skins.ts`, termasuk pemetaan id lama ke id baru.
2. Perbarui `Board.tsx` dan `GameView.tsx` agar bingkai, sel kosong, dan pola grid mengikuti tema. Uji tiap tema lewat pemilih skin.
3. Tambah lapisan latar di `App.tsx` dan CSS pendukung di `index.css`, termasuk fallback reduced motion.
4. Buat pratinjau papan mini di `Achievements.tsx`.
5. Jalankan lint dan typecheck, lalu cek kontras garis sel kosong di tiap tema supaya tetap terlihat jelas di layar gelap.
6. Update README dan AGENTS.md.

### Done When
- [ ] Neon Grid terlihat sama seperti sebelumnya.
- [ ] Glass, Pixel, Chrome, Plasma, dan Nebula masing-masing punya bingkai, pola grid, dan cahaya latar yang jelas berbeda, bukan hanya beda warna.
- [ ] Garis sel kosong terlihat jelas di semua tema.
- [ ] Kartu pilihan skin menampilkan pratinjau tema, dan skin yang terkunci tetap menunjukkan lencana yang dibutuhkan.
- [ ] Pilihan skin yang sudah tersimpan sebelumnya tetap berfungsi setelah nama diganti.
- [ ] Animasi mati saat reduced motion aktif.
- [ ] Gameplay, skor, dan alur misi tidak berubah, dan lint serta typecheck lolos.

## Ready to build?
