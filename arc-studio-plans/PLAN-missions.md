## Implementation Plan: Block Blast Neon Arena (Missions)

### Summary
Round, tiket USDC, dan prize pool dihapus. Gantinya misi tanpa batas. Misi 1 menuntut skor 300 dalam satu game, dan target naik terus di misi berikutnya. Skor tiap run diverifikasi server, lalu dikirim ke kontrak baru untuk mencatat misi selesai. Setiap misi yang selesai bisa di-mint sebagai NFT lencana, dan lima lencana pertama membuka skin blok.

### Architecture
- Blockchain: Arc Testnet. Tidak ada USDC yang ditarik dari pemain. USDC hanya dipakai sebagai gas.
- Contract 1, `MissionArena.sol` (menggantikan `BlockBlastArena`):
  - Target misi dihitung di kontrak: `target(n) = 300 + 150*(n-1) + 25*(n-1)*(n-2)`. Urutannya 300, 450, 650, 900, 1200, dan seterusnya. Ketiga angka itu parameter constructor.
  - `completeMission(score, deadline, signature)`: misi yang dikerjakan selalu `selesai + 1`. Kontrak mewajibkan `score >= target`, memeriksa tanda tangan EIP-712 `Mission(player, mission, score, deadline)` dari server, lalu menaikkan `missionsCompleted[player]` dan memperbarui `bestScore[player]`.
  - Tanda tangan terikat ke nomor misi, jadi tidak bisa dipakai ulang untuk misi lain.
  - Leaderboard top 10 permanen, urut berdasarkan misi selesai, lalu skor terbaik, dan satu entri per pemain. Tidak ada round, biaya masuk, pool, klaim, atau rollover.
  - Admin: Ownable2Step, `setScoreSigner`, renounce dinonaktifkan. Tidak ada fungsi pause karena tidak ada dana yang disimpan.
- Contract 2, `MissionBadge.sol` (menggantikan `AchievementNFT`):
  - ERC-1155 dengan token id sama dengan nomor misi.
  - `mintBadge(mission)` hanya boleh jika `missionsCompleted(msg.sender) >= mission`, dan satu per wallet per misi (ada penanda `claimed`). `mintBadges(ids[])` membatasi maksimal 20 id sekali panggil.
  - Metadata onchain (SVG + JSON) menampilkan "MISSION n" dan target skornya. Warna lencana bergilir di antara 5 palet: palet = (n-1) mod 5.
  - Skin: lencana misi 1 sampai 5 masing-masing membuka satu skin. Lencana misi 6 ke atas hanya jadi koleksi.
- Server skor (`server/score-api.ts`, ditulis ulang):
  - `POST /api/session`: pemain menandatangani pesan wallet (gratis, tanpa gas). Server membaca `missionsCompleted` dari chain, membuat run baru dengan seed turunan dari rahasia server, dan mengembalikan `{seed, token, mission, target}`. Satu pemain hanya punya satu run aktif. Pemanggilan ulang memberi run yang sama.
  - `POST /api/finish`: replay langkah, cek kecepatan minimum, hitung skor. Kalau skor >= target dan misi di chain masih sama, server menandatangani `Mission(...)`. Kalau tidak, server mengembalikan skor tanpa tanda tangan, dan pemain bisa mencoba lagi dengan run baru. Hasil satu run hanya final sekali, dan tanda tangan diperbarui kalau pemain mencoba lagi.
  - Mesin game `engine.ts` tetap dipakai bersama klien dan server, tanpa perubahan aturan.
- Frontend: tiga menu terpisah.
  - Game: papan dan panel Misi.
  - Leaderboard: peringkat berdasarkan misi selesai.
  - Achievements: daftar lencana, mint, dan pemilih skin.
  - Mode Practice tetap gratis tanpa wallet.
- Wallet: ConnectKit + wagmi (sudah ada). Saldo USDC di header tetap tampil, diberi label gas.

### Files to Create/Modify
1. `contracts/MissionArena.sol` (baru): misi tanpa batas, target onchain, verifikasi tanda tangan, top 10.
2. `contracts/MissionBadge.sol` (baru): ERC-1155 lencana per misi dengan metadata SVG onchain.
3. `contracts/test/MissionArena.t.sol`, `contracts/test/MissionBadge.t.sol` (baru): unit test target, tanda tangan, urutan misi, leaderboard, mint.
4. `contracts/BlockBlastArena.sol`, `contracts/AchievementNFT.sol`, `contracts/test-helpers/MockERC20.sol` dan semua tes lamanya di `contracts/test/` (hapus): sudah tidak dipakai. Kontrak lama yang sudah di-deploy tetap ada di chain tapi tidak dipakai lagi.
5. `server/score-api.ts` (tulis ulang): sesi per pemain, verifikasi misi, penandatanganan skor.
6. `src/lib/contracts.ts` (ubah): ABI dan alamat kontrak baru, tanpa ABI USDC, tiket, atau ronde.
7. `src/lib/scoreApi.ts` (ubah): pesan sesi dan tipe data misi.
8. `src/lib/useMissions.ts` (baru, menggantikan `useArena.ts`): misi selesai, target saat ini dan berikutnya, skor terbaik, dan top 10.
9. `src/lib/useRankedRun.ts` (tulis ulang): alur misi (masuk dengan tanda tangan, main, verifikasi, kirim `completeMission`). Run yang belum selesai tetap tersimpan di localStorage.
10. `src/lib/useAchievements.ts` (tulis ulang): saldo lencana dan penanda `claimed` untuk misi yang sudah selesai.
11. `src/lib/tickets.ts`, `src/lib/useArena.ts`, `src/lib/useUsdc.ts` (hapus).
12. `src/components/MissionPanel.tsx` (baru, menggantikan `RoundPanel.tsx`): misi saat ini, target, progres skor terbaik, tombol "Mainkan misi", dan 3 misi berikutnya sebagai pratinjau terkunci.
13. `src/components/RoundPanel.tsx` (hapus).
14. `src/components/Leaderboard.tsx` (ubah): kolom misi selesai dan skor terbaik, tanpa nomor ronde.
15. `src/components/Achievements.tsx` (ubah): daftar lencana per misi (mint, status dimiliki) dan pemilih skin.
16. `src/components/GameOverModal.tsx` dan `src/components/GameView.tsx` (ubah): banner "Target misi tercapai" saat skor melewati target, tombol selesaikan misi, dan status "Misi selesai, mint lencana".
17. `src/game/skins.ts` (ubah): tambah skin kelima "Violet Surge", dan petakan skin ke lencana misi 1 sampai 5.
18. `src/App.tsx` (ubah): buang logika tiket, ronde, dan klaim; pasang MissionPanel.
19. `src/components/WalletBar.tsx` (ubah): label saldo menjadi "USDC (gas)".
20. `.env` (ubah): `VITE_ARENA_ADDRESS` dan `VITE_NFT_ADDRESS` diganti alamat baru, `VITE_ARENA_DEPLOY_BLOCK` dihapus. Kunci penanda tangan dan seed secret tetap dipakai.
21. `README.md` dan `AGENTS.md` (ubah): deskripsi misi, alamat baru, dan batasan.

### Build Sequence
1. Tulis `MissionArena.sol` dan `MissionBadge.sol`. Kontrak ditinjau keamanannya dan dites dengan Foundry. Fokus: pemakaian ulang tanda tangan, urutan misi, dan pembulatan target.
2. Deploy `MissionArena` dengan alamat penanda tangan yang sama, lalu `MissionBadge` dengan alamat arena. Simpan alamat baru di `.env`.
3. Tulis ulang server skor (sesi per pemain, verifikasi misi, tanda tangan EIP-712 domain baru). Uji end to end di chain lokal: tanda tangan wallet lain ditolak, run terlalu cepat ditolak, skor di bawah target tidak ditandatangani, skor di atas target diterima kontrak, dan misi tidak bisa dilompati.
4. Ganti hook onchain di frontend (`useMissions`, `useAchievements`, `useRankedRun`, `scoreApi`) dan hapus kode tiket, ronde, serta USDC.
5. Bangun MissionPanel, banner target tercapai, dan modal selesai misi. Update Leaderboard dan Achievements. Tambah skin kelima.
6. Bersihkan kontrak, tes, dan komponen lama. Update README dan AGENTS.md.
7. Jalankan lint dan typecheck, lalu uji alur lengkap dengan satu wallet di Arc Testnet (gas dari tombol Get test USDC).

### Done When
- [ ] Menu Game berisi papan dan panel Misi. Leaderboard dan Achievements tetap terpisah. Tidak ada lagi tampilan round, prize pool, tiket, atau klaim hadiah.
- [ ] Panel Misi menampilkan misi saat ini (mulai dari 300), target skornya, dan skor terbaik pemain, plus 3 misi berikutnya sebagai pratinjau.
- [ ] Mode Practice tetap bisa dimainkan tanpa wallet.
- [ ] Run ranked hanya butuh tanda tangan pesan, tanpa biaya USDC.
- [ ] Skor di bawah target tidak mendapat tanda tangan, dan pemain bisa mencoba lagi.
- [ ] Skor yang mencapai target dan dikirim onchain menaikkan misi selesai tepat satu, dan tanda tangan lama tidak bisa dipakai untuk misi lain.
- [ ] Target naik terus tanpa batas, dan dihitung di kontrak.
- [ ] Setiap misi selesai bisa di-mint sebagai lencana, hanya satu per wallet per misi.
- [ ] Lencana misi 1 sampai 5 membuka skin yang sesuai dan bisa dipilih.
- [ ] Leaderboard top 10 berubah setelah misi selesai.
- [ ] Kunci penanda tangan dan seed secret tidak ada di bundle browser.
- [ ] Kontrak baru lolos tinjauan keamanan dan unit test, dan alamatnya tercatat di `.env`.

## Ready to build?
