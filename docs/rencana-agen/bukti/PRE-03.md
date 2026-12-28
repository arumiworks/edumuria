# PRE-03 · Kemandirian cloud

[Kartu PRE-03](../sesi/PRE-03.md) · [Status](../status.md) · [Serah terima S00](S00.md)

28 Desember 2026. Revisi awal cabang kerja `30724b3`. Revisi `main` `01fe7f2`. Revisi kontrak `f5ccd4717c8847240245b20cdbe22cc230c9b654` pada cabang `cursor/pre03-s00-gate-6e36`. Status **Lanjut**.

Build cloud mandiri lulus. Uji rekaan A, B, dan C lulus. PRE-03 belum Lulus. Isi dan pemulihan belum lengkap. Antrean harian Firestore masih berjalan. S00 boleh mulai di cabang. Jangan nyatakan S00 lulus.

## Keputusan

Syarat Lulus meminta seluruh data aplikasi tersedia dari cloud.

Syarat itu juga meminta bukti isi dan pemulihan lengkap, serta nol data belum selesai.

Syarat itu belum terpenuhi.

Integrator mencoba `npm run pre02:status`. Perintah berhenti karena `CLOUDFLARE_API_TOKEN` tidak ada. Nama `CLOUDFLARE_ACCOUNT_ID` dan `FIREBASE_SERVICE_ACCOUNT` juga tidak ada pada proses. Subagen tidak menerima kredensial. Tidak ada penulisan data sekolah.

Acuan PRE-02 tetap berlaku. Staging R2 memuat 132.383 dokumen `pre02_*`. Firestore memuat 19.600 dokumen pada laporan PRE-02. Sisa antrean 112.783 dokumen. Jumlah Firestore dapat berubah setelah sinkron harian. Alur `.github/workflows/pre02-daily-firestore-sync.yml` ada di `main` setelah PR 4. GitHub Actions mencatat 0 run alur itu pada 28 Desember 2026 sekitar 14:15 WIB. Jadwal pertama adalah 15:15 WIB.

Jangan anggap PRE-03 Lulus hanya karena tes rekaan lulus. Pembacaan berikutnya pada 28 Desember 2026 memakai kredensial yang ada di lingkungan cloud. Isi paket dan daftar R2 sudah dibaca. Pemulihan penuh dan sisa antrean harian belum lengkap. PRE-03 tetap Lanjut.

## Subagen dan hak edit

Tiga subagen bekerja pada SHA kontrak yang sama. Masing-masing memakai worktree terpisah.

PRE-03-A menulis `docs/rencana-agen/bukti/PRE-03-A.md` dan `tests/PRE-03/a/`. Uji rekaan lulus. Pengamatan nyata tertunda. Lihat [Laporan A](PRE-03-A.md).

PRE-03-B menulis `docs/rencana-agen/bukti/PRE-03-B.md` dan `tests/PRE-03/b/`. Build mandiri lulus. Lihat [Laporan B](PRE-03-B.md).

PRE-03-C menulis `docs/rencana-agen/bukti/PRE-03-C.md` dan `tests/PRE-03/c/`. Pemindaian konfigurasi lulus. Daftar secret GitHub tidak terbaca. Lihat [Laporan C](PRE-03-C.md).

Integrator menggabungkan berkas itu.

Integrator juga menjalankan pemeriksa rencana, tes rekaan, dan percobaan baca R2.

## Hasil uji

I-01 memeriksa prasyarat PRE-03 dengan `node docs/rencana-agen/periksa.mjs PRE-03`. Hasil Lulus. Status Siap pada SHA kontrak. Status berubah setelah laporan ini.

I-02 menjalankan build mandiri dari salinan bersih. Perintah `npm ci` lalu `npm run verify` pada Node 24. Hasil Lulus. `verify` hanya dry-run Worker. Peringatan lint lama tidak menggagalkan verify.

A-01 menguji pembanding data rekaan dengan `node --test tests/PRE-03/a/*.test.mjs`. Hasil Lulus. 14 tes. Cloud nyata belum dibaca.

B-01 menguji kurikulum, Git, dan sumber lama dengan `node --test tests/PRE-03/b/*.test.mjs`. Hasil Lulus. 8 tes. `verify` kini memanggil `test:pre03`.

C-01 menguji pemindai jalur lokal dengan `node --test tests/PRE-03/c/*.test.mjs`. Hasil Lulus. 5 tes. Daftar secret GitHub tertunda.

I-03 membaca status antrean R2 dengan `npm run pre02:status`. Hasil Gagal. Token Cloudflare tidak ada. Ulangi dengan izin baca minimum.

I-04 mencocokkan daftar secret dan variabel GitHub. Hanya nama, tanpa nilai. Hasil Tertunda. Daftar ditolak. Cocokkan nama setelah izin baca Actions.

Lingkungan uji memakai Node `v24.24.0` dan npm `11.21.3`.

Data uji bersifat rekaan.

Tidak ada identitas siswa, jalur objek privat, atau nilai rahasia di laporan ini.

## Hambatan dan pemilik

Pembacaan cloud pada 28 Desember 2026 menemukan isi paket dan daftar R2. Pemulihan penuh dan sisa antrean harian belum lengkap. Pemilik Integrator PRE-03. Ulangi daftar koleksi, daftar objek R2, `pre02:status`, dan bukti pemulihan sebelum menandai Lulus.

Sisa antrean R2 masih ada. Jumlah dapat berubah setelah sinkron harian. Pemilik operasi PRE-02. Biarkan jadwal harian berjalan. Jangan menulis di luar jadwal tanpa izin.

Alur sinkron harian ada di `main`. Pemilik operasi PRE-02. Biarkan jadwal harian berjalan. Jangan menulis di luar jadwal tanpa izin.

`.env.example` memakai nama basis data yang sama dengan variabel GitHub `VITE_FIREBASE_DATABASE_ID`. CI rilis memakai nilai variabel itu.

`wrangler.toml` tidak memuat `RELEASE_SHA`. CI rilis memasang nama itu lewat `--var`. Health produksi mengembalikan revisi `7049645`.

Folder `functions/api/` dan nama `CLOUDFLARE_PAGES_PROJECT` masih ada. Pemilik S00. Tinjau peninggalan Pages. Proyek Pages `edumuria` tidak ada. Pemilik menghapusnya lewat web. Jangan buat ulang Pages.

Pengingat harian dan `VITE_FIREBASE_VAPID_KEY` tetap ditahan. Pemilik S35.

Tidak ada ketergantungan wajib pada folder komputer asal untuk build dan tes.

Skrip migrasi lama tetap historis.

Build dan tes tidak menjalankannya.

Sesi PRE-03 ini tidak mengubah layanan. Setelah laporan ini, merge PR 4 merilis Worker produksi. PRE-03 tetap Lanjut.

PRE-03 sendiri tidak membuka PR. Setelah status Lanjut, koordinator membuka PR gerbang agar pekerjaan tersimpan. Laporan itu meminta agar PR tidak digabung. PR 4 kemudian masuk `main` pada revisi `7049645`. PRE-03 tetap Lanjut.

Untuk membatalkan, hapus bukti PRE-03 dan tes `tests/PRE-03/`.

Jangan ubah data sekolah.

PRE-03 tetap Lanjut. S00 boleh mulai di cabang. Jangan nyatakan S00 lulus. Jangan tutup akses klien Firestore. Proyek Pages `edumuria` tidak ada. Jangan buat ulang Pages. PR 4 masuk `main`. Jangan mulai S01.

Percakapan baru: ulangi pembacaan cloud PRE-03-A. Jika data cloud lengkap dan selisih terbuka nol atau terjelaskan, tandai PRE-03 Lulus. Jika PR S00 masih terbuka, lanjutkan S00 dari cabang PR itu. S00 tetap di cabang sampai PRE-03 lulus dan tes wajib hijau.
