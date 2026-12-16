## Implementation Plan: Block Blast Neon Arena (Skin Dibuka Lewat Misi)

### Summary
Skin sekarang dibuka berdasarkan jumlah misi yang sudah diselesaikan, bukan lagi dari lencana. Glass dibuka setelah misi 5 selesai, Pixel setelah misi 8, Chrome setelah misi 12, Plasma setelah misi 15, dan Nebula setelah misi 20. Neon Grid tetap gratis.

Saya mengartikan "melewati level 5" sebagai menyelesaikan misi 5, jadi skin terbuka saat jumlah misi selesai sudah 5 atau lebih.

### Architecture
- Blockchain: tidak berubah. Jumlah misi selesai dibaca dari kontrak misi yang sudah ada (`missionsCompleted`), yang sudah dibaca aplikasi untuk panel Misi. Tidak ada deploy ulang dan tidak ada transaksi tambahan.
- Contract: tidak ada perubahan. Lencana tetap bisa di-mint satu per misi, tapi sekarang hanya jadi koleksi dan tidak lagi dipakai untuk membuka skin.
- Frontend: tiap skin menyimpan `unlockMission` (nomor misi yang harus diselesaikan) menggantikan `tokenId`. Skin dianggap terbuka jika `missions.completed >= unlockMission`.
- Syarat buka skin:

| Skin | Terbuka setelah |
| --- | --- |
| Neon Grid | gratis |
| Glass | misi 5 selesai |
| Pixel | misi 8 selesai |
| Chrome | misi 12 selesai |
| Plasma | misi 15 selesai |
| Nebula | misi 20 selesai |

- Wallet: tidak berubah. Tanpa wallet terhubung, hanya Neon Grid yang aktif.

### Files to Create/Modify
1. `src/game/skins.ts`: ganti `tokenId` dengan `unlockMission` (5, 8, 12, 15, 20) dan sesuaikan komentarnya.
2. `src/App.tsx`: ganti pengecekan skin terbuka dari `badges.owned.has(tokenId)` menjadi `missions.completed >= unlockMission`. Kalau skin yang tersimpan di browser belum terbuka, tampilan kembali ke Neon Grid tanpa menghapus pilihannya.
3. `src/components/Achievements.tsx`: kartu skin terkunci menampilkan "Selesaikan misi n" dan progres `x/n`, bukan "Mint badge n". Skin terbuka tidak butuh langkah mint. Hapus teks "Unlocks ... skin" dari baris lencana (lencana jadi koleksi).
4. `src/lib/useAchievements.ts`: hapus pembacaan saldo lencana 1 sampai 5 (`owned`) karena tidak dipakai lagi.
5. `README.md` dan `AGENTS.md`: ganti keterangan "lencana 1 sampai 5 membuka skin" dengan tabel syarat misi di atas.

### Build Sequence
1. Ubah definisi skin di `skins.ts` ke `unlockMission`.
2. Ubah logika terbuka di `App.tsx` dan hapus `owned` dari `useAchievements.ts`.
3. Perbarui kartu skin di `Achievements.tsx`: teks syarat, progres, dan label terbuka.
4. Update dokumen, lalu jalankan lint dan typecheck.

### Done When
- [ ] Neon Grid selalu bisa dipilih.
- [ ] Glass, Pixel, Chrome, Plasma, dan Nebula terkunci sampai jumlah misi selesai mencapai 5, 8, 12, 15, dan 20.
- [ ] Skin terbuka otomatis saat syaratnya tercapai, tanpa perlu mint lencana.
- [ ] Kartu skin terkunci menampilkan "Selesaikan misi n" dan progresnya.
- [ ] Pilihan skin yang tersimpan tetap aman, dan tampilan kembali ke Neon Grid selama skin itu belum terbuka.
- [ ] Mint lencana per misi tetap berfungsi sebagai koleksi.
- [ ] Lint dan typecheck lolos, dan kontrak tidak berubah.

## Ready to build?
