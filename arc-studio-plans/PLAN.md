## Implementation Plan: Block Blast Neon Arena

### Summary
Block Blast di Arc Testnet: puzzle blok 8x8 bergaya gelap dengan efek neon, untuk mobile (sentuh dan seret) dan desktop (mouse). Pemain bisa main latihan gratis. Mode kompetisi memakai biaya masuk USDC testnet. Skor dicek server dan ditandatangani, lalu dikirim ke leaderboard onchain. Skor tertinggi tiap ronde memenangkan seluruh pool hadiah. Pemain juga bisa mint NFT pencapaian yang sekaligus membuka skin blok.

### Architecture
- Blockchain: Arc Testnet (chain ID 5042002). USDC jadi biaya masuk, hadiah, dan gas. Alamat USDC dan data chain dibaca dari `src/onchain-facts.ts`.
- Contract 1, `BlockBlastArena.sol`:
  - Ronde berbasis waktu. Durasi 1 jam dan masa tenggang submit 10 menit, keduanya parameter constructor.
  - `enter()` menarik biaya masuk 1 USDC lewat approve dan transferFrom, lalu menerbitkan `ticketId` yang terikat ke pemain dan ronde.
  - `submitScore(ticketId, score, deadline, signature)` memverifikasi tanda tangan EIP-712 dari `scoreSigner`. Satu tiket hanya bisa dipakai sekali, dan hanya pemilik tiket yang boleh mengirim.
  - Kontrak menyimpan top 10 per ronde (satu entri per pemain, skor seri dimenangkan yang lebih dulu) dan skor terbaik sepanjang masa per pemain.
  - `claimPrize(round)`: pemenang mengambil seluruh pool setelah ronde dan masa tenggang berakhir. `rollover(round)` memindahkan pool ke ronde berjalan kalau tidak ada skor yang masuk.
  - Fungsi view: `currentRound`, `getTopScores`, `roundPool`, `bestScore`, `roundWinner`, `ticketInfo`.
  - Admin lewat Ownable2Step: `setScoreSigner` dan pause. Memakai ReentrancyGuard dan SafeERC20.
- Contract 2, `AchievementNFT.sol`:
  - ERC-1155 dengan metadata onchain (data URI JSON + SVG), tanpa IPFS.
  - Mint gratis, hanya gas. Syaratnya dicek langsung ke `BlockBlastArena.bestScore(msg.sender)`.
  - Id 1 sampai 3 adalah tier skor: Rookie 1.000, Pro 3.000, Legend 8.000. Ambangnya parameter constructor.
  - Id 4 adalah "Round Champion", hanya untuk pemenang ronde (`roundWinner(round) == msg.sender`).
  - Tiap NFT membuka satu skin warna blok di game.
- Server skor (anti-curang):
  - Middleware dev-server Vite di `server/score-api.ts`, dengan dua endpoint:
    - `POST /api/session`: memeriksa onchain bahwa tiket milik alamat itu dan belum dipakai. Server mengembalikan seed deterministik `keccak(SEED_SECRET, ticketId)` dan token sesi HMAC yang memuat waktu mulai.
    - `POST /api/finish`: menerima daftar langkah, memutar ulang game dengan engine yang sama, memvalidasi setiap langkah, menghitung skor, lalu menandatangani EIP-712 `Score(player, ticketId, score, deadline)`.
  - Server juga menolak run yang terlalu cepat dibanding jumlah langkahnya.
  - Kunci penanda tangan dan seed secret hanya ada di `.env` tanpa awalan `VITE_`, jadi tidak pernah masuk bundle browser. Kunci penanda tangan khusus testnet dan dibuat baru.
  - Batasan: server ini hanya berjalan di dev server atau preview Studio. Untuk hosting produksi, logika yang sama harus dipindah ke backend sungguhan. Replay server mencegah skor palsu, tetapi tidak mencegah bot yang bermain dengan baik.
- Frontend:
  - React + Tailwind + framer-motion untuk animasi bersih-baris dan glow neon.
  - Drag-and-drop memakai Pointer Events. Di sentuhan, blok yang diseret diangkat sedikit di atas jari dan ada preview penempatan.
  - Engine game murni TypeScript dengan PRNG berseed, dipakai bersama oleh klien dan server.
  - Layout: dua kolom di desktop (game di tengah, panel ronde dan leaderboard di sisi). Di mobile ada tab Main, Peringkat, dan Hadiah.
- Wallet: ConnectKit + wagmi (injected) yang sudah ada di `src/config.ts`. Mode latihan bisa dimainkan tanpa wallet.

### Files to Create/Modify
1. `contracts/BlockBlastArena.sol`: tiket berbayar, ronde, verifikasi skor EIP-712, top 10 onchain, pool dan klaim hadiah, rollover.
2. `contracts/AchievementNFT.sol`: ERC-1155 pencapaian dan skin, mint bersyarat skor atau kemenangan, metadata SVG onchain.
3. `contracts/test/BlockBlastArena.t.sol` dan `contracts/test/AchievementNFT.t.sol`: unit test untuk alur biaya, tanda tangan, top 10, klaim, dan mint.
4. `src/game/engine.ts`: aturan game murni (papan 8x8, kumpulan bentuk blok, PRNG berseed, penempatan, clear baris/kolom, combo, skor, game over, `replay(seed, moves)`).
5. `src/game/useGame.ts`: hook state game, drag-and-drop, riwayat langkah, dan pemulihan dari localStorage.
6. `src/game/skins.ts`: palet warna neon per skin (default gratis + 4 skin NFT).
7. `src/components/Board.tsx`: papan 8x8 dengan glow, preview penempatan, dan animasi clear.
8. `src/components/PieceTray.tsx`: tiga blok yang bisa diseret.
9. `src/components/GameHud.tsx` dan `src/components/GameOverModal.tsx`: skor, combo, skor terbaik, dan layar akhir dengan tombol kirim skor.
10. `src/components/RoundPanel.tsx`: ronde berjalan, hitung mundur, pool hadiah, tombol Masuk (approve lalu enter), tombol Klaim hadiah.
11. `src/components/Leaderboard.tsx`: top 10 ronde ini, pemenang ronde lalu, skor terbaik sendiri.
12. `src/components/Achievements.tsx`: progres ke tiap tier, tombol Mint, pemilih skin.
13. `src/components/WalletButton.tsx`: tombol ConnectKit, saldo USDC, dan pemeriksaan jaringan Arc Testnet.
14. `src/lib/contracts.ts`: alamat deploy dan ABI kedua kontrak (hasil deploy).
15. `src/lib/scoreApi.ts`: klien untuk `/api/session` dan `/api/finish`.
16. `server/score-api.ts`: middleware Vite untuk sesi, replay, dan penandatanganan skor.
17. `vite.config.ts` (ubah): pasang middleware `server/score-api.ts`.
18. `.env` (ubah): tambah `SCORE_SIGNER_PRIVATE_KEY` dan `SCORE_SEED_SECRET`, tanpa `VITE_`.
19. `src/App.tsx` (ubah, saat ini masih placeholder): layout utama, tab mobile, dan alur mode latihan vs kompetisi.
20. `src/index.css` dan `tailwind.config.js` (ubah): warna neon, bayangan glow, animasi, dan latar gelap.
21. `src/main.tsx` (periksa): pastikan provider wagmi dan ConnectKit membungkus `App`, dan `installShareSync()` tetap ada.
22. `AGENTS.md` (ubah): isi nama app, deskripsi, dan file kunci.

### Build Sequence
1. Tulis `engine.ts` dan uji replay dengan beberapa game contoh. Tentukan rumus skor: poin per sel yang ditempatkan, plus poin clear yang naik dengan jumlah baris dan streak combo.
2. Bangun UI game lokal (Board, PieceTray, HUD, drag-and-drop mobile dan mouse) dengan tema neon. Mode latihan harus sudah bisa dimainkan penuh tanpa wallet.
3. Tulis `BlockBlastArena.sol` dan `AchievementNFT.sol`. Kontrak lalu ditinjau keamanannya dan dites dengan Foundry sebelum deploy. Fokus tinjauan: replay tanda tangan, akuntansi pool, dan tiket ganda.
4. Buat kunci penanda tangan testnet dan seed secret di `.env`. Deploy `BlockBlastArena` dengan alamat penanda tangan, USDC Arc Testnet, biaya 1 USDC, dan durasi 1 jam. Lalu deploy `AchievementNFT` dengan alamat arena dan ambang tier. Simpan alamat di `src/lib/contracts.ts`.
5. Bangun `server/score-api.ts` dan pasang di `vite.config.ts`. Uji: sesi valid, langkah ilegal ditolak, skor yang dimanipulasi ditolak.
6. Bangun RoundPanel dan alur kompetisi: Connect, approve USDC, `enter()`, `/api/session`, main, `/api/finish`, `submitScore`, lalu leaderboard diperbarui. Simpan sesi dan langkah di localStorage supaya refresh tidak menghanguskan tiket yang sudah dibayar.
7. Bangun Leaderboard dan alur Klaim hadiah (termasuk rollover).
8. Bangun Achievements: progres, mint, dan penerapan skin dari saldo NFT.
9. Poles mobile: ukuran papan responsif, tab bawah, dan target sentuh. Poles efek neon dan animasi.
10. Uji end-to-end dengan dua wallet di Arc Testnet (danai lewat faucet), lalu rapikan `AGENTS.md`.

### Done When
- [ ] Mode latihan bisa dimainkan tanpa wallet di desktop (mouse) dan mobile (sentuh), dengan clear baris/kolom, combo, dan game over.
- [ ] Wallet terhubung ke Arc Testnet, dan saldo USDC tampil sebagai satu angka.
- [ ] Masuk ronde menarik 1 USDC dan menerbitkan tiket onchain.
- [ ] Server menolak langkah ilegal dan skor yang tidak cocok dengan hasil replay.
- [ ] `submitScore` gagal untuk tanda tangan palsu, tiket milik orang lain, dan tiket yang sudah dipakai.
- [ ] Top 10 ronde berjalan tampil dan berubah setelah submit, dan skor seri dimenangkan yang lebih dulu.
- [ ] Pemenang ronde bisa klaim seluruh pool setelah masa tenggang. Ronde tanpa skor bisa di-rollover.
- [ ] NFT tier hanya bisa di-mint kalau skor terbaik memenuhi ambang, dan Round Champion hanya untuk pemenang ronde.
- [ ] Skin yang terbuka bisa dipilih dan langsung mengubah warna blok.
- [ ] Kunci penanda tangan dan seed secret tidak muncul di bundle browser.
- [ ] Kontrak lolos tinjauan keamanan dan unit test, dan alamatnya tercatat di `src/lib/contracts.ts`.

## Ready to build?
