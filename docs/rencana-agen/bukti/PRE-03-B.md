# PRE-03-B · Build cloud mandiri

28 Desember 2026, 13:56 WIB. Revisi awal `f5ccd4717c8847240245b20cdbe22cc230c9b654`. Cabang `cursor/pre03-b-6e36`. Build cloud mandiri lulus.

Salinan Git baru tidak memuat `node_modules`, `dist`, atau `.env.local`. Cache lama juga tidak ada. Node `v24.24.0`. npm `11.21.3`. Nilai konfigurasi mengikuti `.env.example`. Tes memblokir akses produksi.

## Hasil perintah wajib

Setiap perintah berjalan sebelum suntingan. Jika satu tahap gagal, tahap lain tetap berjalan. Semua tahap wajib lulus.

`git rev-parse HEAD` keluar 0. SHA sama dengan kontrak.

`git status --short --branch` keluar 0. Cabang kerja bersih.

`node --version` keluar 0. Hasilnya `v24.24.0`.

`npm --version` keluar 0. Hasilnya `11.21.3`.

`npm ci` keluar 0. Sistem memasang 376 paket.

`node docs/rencana-agen/periksa.mjs` keluar 0. Pemeriksa menerima 179 butir.

`node docs/rencana-agen/periksa.mjs PRE-03` keluar 0. Status kartu Siap.

`node docs/rencana-agen/periksa.mjs S01` keluar 0. Kartu terbuka. Prasyarat S00 masih tertunda.

`npm run verify` keluar 0. Dua puluh enam tes lulus. Build selesai. Simulasi kemasan selesai.

`git status --short` sesudah verify keluar 0. Tidak ada berkas terlacak yang berubah.

`npm ci` mencatat satu kerentanan tinggi pada audit npm. Itu catatan dependensi. Verify tidak gagal karena catatan itu.

## Kemasan Worker

Skrip `verify` di `package.json` berakhir dengan `wrangler deploy --dry-run`. Keluaran Wrangler memuat `--dry-run: exiting now.` Perintah `npx --no-install wrangler deploy --dry-run` keluar dengan kode 0.

Tidak ada unggah Worker. Jika skrip berubah menjadi rilis nyata, pekerjaan ini berhenti.

## Akses dari Git

Kartu PRE-03 terbuka dari Git. Bukti PRE-01, PRE-02 dan S00 juga terbuka. Skill `simple-indonesia` terbuka dari Git. Dua JSON kurikulum di `public/` terbuka dengan `git cat-file` pada SHA kontrak.

`package.json` dan `package-lock.json` tidak memakai paket `file:`. Layanan `src/services/kurikulum.ts` membaca dua jalur publik. Tidak ada jalur wajib ke komputer asal.

## Tes baru

Jalankan `node --test tests/PRE-03/b/*.test.mjs`. Kode keluar 0. Delapan tes lulus.

B1 lulus. Dua JSON kurikulum terbuka dari `dist/` atau `public/`. Katalog memuat 581 ID unik. Alokasi memuat 58 baris.

B2 lulus. Isi `dist/` sama dengan `public/` sesudah build. SHA-256 cocok.

B3 lulus. Jalur sumber lama yang hilang gagal. Penjaga menolak akses. Skrip migrasi tidak berjalan.

B4 lulus. Kartu, bukti, skill dan kurikulum terbuka dari Git.

B5 lulus. `verify` hanya menjalankan dry-run.

`npm test` tetap menjalankan 26 tes di `tests/*.test.mjs`. Tes PRE-03-B berada di subfolder. Perintah terpisah di atas yang menjalankannya.

## Lingkungan dan sisa cacat

Lingkungan awal memuat variabel `VITE_FIREBASE_*` yang berbeda dari `.env.example`. Perintah memakai nilai rekaan. Token Cloudflare dan kredensial Google tidak dipakai.

Jika shell memuat `.env.example`, beri kutipan pada `VITE_FIREBASE_DATABASE_ID`. Nilai itu memuat tanda kurung.

`oxlint` memberi dua peringatan lama di `worker/data.ts` dan `src/App.tsx`. Vite memberi peringatan ukuran bundel. Kedua peringatan tidak menggagalkan verify.

Tidak ada cacat produk yang menggagalkan verify. S00 tetap pemilik integrasi Worker, CI, dan rilis. Tidak ada perubahan jarak jauh. Tidak ada PR.

Untuk mengulang, buka SHA kontrak pada salinan bersih. Pasang Node 24. Jalankan perintah wajib. Lalu jalankan tes PRE-03-B.
