# PRE-03 · Kemandirian cloud

[Temuan awal](../temuan.md) · [Prosedur tim](../prosedur.md) · [Konfigurasi](../cloud.md) · [Status](../status.md) · [Serah terima S00](../bukti/S00.md)

**Prasyarat** PRE-02

**Status awal** Menunggu. Ikuti status terbaru dalam tabel sesi.

**CLOUD** Jalankan seluruh sesi di Codex Cloud dari GitHub. Buktikan bahwa agen berikutnya dapat bekerja tanpa komputer asal. Jangan membuka folder OPENCODE, meminta salinan data, mengimpor, membuat PR, menggabungkan cabang atau merilis aplikasi. CI pada PR hanya menjalankan verify.

Catatan 28 Desember 2026: mulai sisa PRE-03 dari `main` terbaru. Jika PR S00 masih terbuka, baca juga cabang PR itu. Status tetap Lanjut. S00 boleh mulai di cabang. Jangan nyatakan PRE-03 atau S00 lulus.

```sh
node docs/rencana-agen/periksa.mjs PRE-03
```

## Kontrak awal integrator

1. Ambil `main` terbaru di `arumiworks/edumuria`. Jika PR S00 masih terbuka, baca juga cabang PR itu. Catat SHA, yaitu penanda revisi Git. Jangan memeriksa visibilitas repo.
2. Pastikan PRE-01 dan PRE-02 lulus. Baca kedua laporan di `docs/rencana-agen/bukti/`. Pastikan [syarat migrasi](../migrasi-data.md#uji-dan-syarat-kelulusan) terpenuhi. Jangan menerima kehilangan data sebagai pengecualian.
3. Siapkan daftar pembanding dari PRE-02. Sertakan waktu pengukuran, versi skema, jumlah, metode pembandingan dan perubahan sah sejak audit awal.
4. Berikan SHA yang sama kepada tiga subagen dengan konteks baru. Jalankan A, B dan C bersamaan. Gunakan anggaran tim 310.000 token.
5. Berikan data rekaan dan hasil agregat saja. Integrator menangani akses nyata dengan izin baca minimum melalui layanan cloud yang diizinkan. Jangan berikan kredensial produksi kepada subagen.
6. Jika akses nyata belum tersedia, lanjutkan simulasi. Tandai bukti nyata yang tertunda. Jangan mengambil kunci dari komputer asal.

### PRE-03-A

- **Hak edit** `docs/rencana-agen/bukti/PRE-03-A.md` dan `tests/PRE-03/a/`.
- **CLOUD** Susun pemeriksaan baca-saja Firestore dan R2. Uji logika pembandingan dengan data rekaan. Integrator menjalankan pemeriksaan nyata secara terpisah.
- [ ] Pastikan sasaran Firestore proyek `edumuriaapp`, basis data bernama `default`, edisi Enterprise. Bedakan dari `(default)`. Gunakan daftar koleksi dan pembacaan kolom minimum.
- [ ] Cocokkan bukti agregat seluruh kolom, hubungan, dokumen riwayat dan rujukan berkas terhadap daftar hasil PRE-02. Gunakan pemeriksaan privat di layanan tepercaya. Pastikan data pribadi tetap terlindungi dan dapat dibaca oleh peran yang sah.
- [ ] Bandingkan setiap koleksi terhadap bukti PRE-02. Bedakan ID hilang, tambahan sah, duplikat, dan perubahan isi. Pisahkan `system_config` dari target impor.
- [ ] Gunakan 18.510 ID sasaran awal pada 17 koleksi sebagai acuan sejarah. Jelaskan satu pengguna tambahan dan perubahan terbaru. Jangan menghapus selisih.
- [ ] Telusuri seluruh halaman daftar objek `edumuria-assets`. Pastikan kursor bergerak sampai tuntas. Pisahkan kegagalan akses, hasil sebagian, objek kosong dan objek hilang.
- [ ] Cocokkan nama, ukuran dan tanda pemeriksa isi sesuai metode PRE-02. Jangan anggap setiap ETag sebagai MD5. Hitung hasil agregat dalam layanan tepercaya.
- [ ] Buka paket utama, arsip dan indeks di lingkungan yang diizinkan. Uji dekompresi, skema, kecocokan sekolah dan hubungan antarobjek. Jangan keluarkan data mentah.
- [ ] Gunakan 168 pasang paket, 113 indeks, 24.479 modul, 55 logo dan satu ringkasan global sebagai acuan awal. Jelaskan selisih dari 24.984 objek awal terhadap 25.005 objek sesudah penambahan dua objek cadangan `backups/pre-02/` dan 19 objek antrean cloud `pre02_staging/v1/` (serta satu objek `verification-report.json` sesudah seluruh batch harian selesai).
- [ ] Cocokkan ID siswa, pengesahan, alamat modul dan jumlah per jenis. Pastikan perbedaan presensi, jadwal dan buku antarsumber mengikuti aturan penggabungan.
- [ ] Telusuri keputusan PRE-02 untuk 95 baris siswa, 375 entri indeks, satu modul tanpa sumber dan profil historis. Cari bukti penyelesaian setiap kelompok.
- [ ] Pastikan ada bukti pemulihan untuk 60.970 rincian aktivitas, koreksi presensi, riwayat penghapusan, Promes dan perubahan kurikulum.
- [ ] Uji paket rekaan yang benar, indeks yatim, berkas rusak, ID tertukar antarsekolah dan daftar terpotong. Hasil sebagian harus memblokir kesimpulan lengkap.
- [ ] Laporkan per kelompok jumlah acuan, teramati, cocok, selisih terjelaskan dan selisih terbuka. Bedakan bukti ID, isi dan kemampuan pemulihan.

### PRE-03-B

- **Hak edit** `docs/rencana-agen/bukti/PRE-03-B.md` dan `tests/PRE-03/b/`.
- **CLOUD** Buka salinan GitHub baru pada SHA kontrak. Gunakan lingkungan sementara tanpa folder induk proyek, cache build, `.env.local`, `dist` atau `node_modules` lama.
- [ ] Catat status awal Git dan versi Node 24 serta npm. Gunakan konfigurasi rekaan sesuai `.env.example`. Blokir akses produksi dari tes.
- [ ] Jalankan perintah berikut sebelum mengubah salinan. Jika satu tahap gagal, jalankan tahap independen secara terpisah. Catat kode keluar masing-masing.

```sh
git rev-parse HEAD
git status --short --branch
node --version
npm --version
npm ci
node docs/rencana-agen/periksa.mjs
node docs/rencana-agen/periksa.mjs PRE-03
node docs/rencana-agen/periksa.mjs S01
npm run verify
git status --short
```

- [ ] Pastikan `verify` hanya menyimulasikan pengemasan Worker. Jika skrip berubah menjadi rilis nyata, hentikan skrip dan laporkan.
- [ ] Jika perlu, jalankan `npm run lint`, `npm run check:worker`, `npm test` dan `npm run build` sendiri. Uji kemasan dengan `npx --no-install wrangler deploy --dry-run`.
- [ ] Pastikan agen dapat membuka kartu, bukti, skill dan data kurikulum dari Git. Pastikan tidak ada tautan wajib ke komputer asal.
- [ ] Uji pembacaan dua berkas kurikulum dalam hasil build. Uji kegagalan akses sumber lama dengan data rekaan tanpa menjalankan skrip migrasi.
- [ ] Pisahkan kegagalan dependensi lokal, jaringan, konfigurasi lingkungan dan cacat produk. Catat langkah reproduksi minimum tanpa log mentah.

### PRE-03-C

- **Hak edit** `docs/rencana-agen/bukti/PRE-03-C.md` dan `tests/PRE-03/c/`.
- **CLOUD** Telusuri konfigurasi, dependensi dan jalur masuk agen. Gunakan hanya nama konfigurasi layanan yang dikonfirmasi integrator.
- [ ] Bandingkan `main` dan cabang kerja berdasarkan SHA saat ini. Pada audit, dua commit baru di `main` menyentuh `.agents/environment.json`. Catat cara mempertahankannya saat S00.
- [ ] Telusuri `package.json`, berkas pengunci, konfigurasi lingkungan agen, CI, Vite, Wrangler, kode aplikasi dan panduan. Cari jalur absolut, paket berawalan `file:` dan pemuatan berkas di luar repo.
- [ ] Bedakan referensi historis dari dependensi aktif. Pastikan build dan tes tidak menjalankan `scripts/migrate/`, memuat kunci lokal atau membutuhkan riwayat percakapan.
- [ ] Cocokkan nama pada [daftar konfigurasi](../cloud.md) dengan GitHub. Catat jenis, pemakai, ketersediaan dan tahap pengujian setiap nama. Jangan membaca nilai rahasia.
- [ ] Bandingkan dengan acuan awal 10 secret dan dua variabel. Pisahkan tujuh konfigurasi publik Vite, akun layanan Firebase, token dan ID akun Cloudflare.
- [ ] Pastikan desain Worker memakai `EDUMURIA_BUCKET`, `NOTICE_LIMIT` dan `RELEASE_SHA`. Tandai izin runtime, akses layanan dan pemasangan rahasia untuk S00.
- [ ] Catat `CLOUDFLARE_PAGES_PROJECT` sebagai peninggalan Pages. Jangan aktifkan `CRON_PUSH_SECRET`, `EDUMURIA_SITE_URL`, pengingat atau pengiriman pesan. Jadwalkan pemeriksaan `VITE_FIREBASE_VAPID_KEY` pada S35.
- [ ] Pastikan rancangan Gemini memakai kunci guru selama sesi. Laporkan setiap ketergantungan pada kunci bersama atau profil tersimpan kepada S00.
- [ ] Uji pemindai dengan contoh jalur lokal wajib dan kutipan historis. Pastikan hanya jalur yang dibutuhkan saat eksekusi memblokir kemandirian.

## Keputusan integrator

| Kondisi | Tindakan |
|---|---|
| Spesifikasi perlu bukti yang hanya ada di komputer asal | Tandai PRE-03 Terblokir. Buka kembali PRE-01 **LOKAL** untuk bagian itu. Tinjau dampaknya pada PRE-02 |
| Bahan pemulihan atau data aplikasi hanya ada di sumber asal | Tandai PRE-03 Terblokir. Kembalikan ke PRE-02 **LOKAL**. Jangan mengirim sumber privat ke GitHub |
| Akses baca cloud gagal, daftar terpotong, dependensi wajib hilang atau selisih belum dijelaskan | Pertahankan PRE-03 **CLOUD** sebagai Lanjut atau Terblokir. Ulangi pemeriksaan terdampak setelah perbaikan |
| Tes produk S00 gagal tanpa ketergantungan lokal | Catat kegagalan dan pemilik S00. Jangan menyatakan tes lulus. Tahan rilis sampai S00 menyelesaikannya |
| Semua data aplikasi tersedia dari cloud, bukti isi dan pemulihan lengkap, nol data belum selesai | Tandai PRE-03 Lulus. S00 yang sudah Lanjut di cabang tetap dikerjakan sampai tes wajib hijau |

- [ ] Cocokkan ketiga laporan pada revisi yang sama. Pastikan agen baru dapat mengulangi pemeriksaan tanpa bantuan komputer asal.
- [ ] Isi `docs/rencana-agen/bukti/PRE-03.md` sesuai [templat](../bukti/README.md). Sertakan keputusan, hasil tiap tes, hambatan, pemilik, revisi dan waktu pengamatan.
- [ ] Jangan masukkan nama individu, ID dokumen, alamat objek privat, tanda pemeriksa per siswa, kredensial atau salinan arsip ke Git.
- [ ] Perbarui status dan serah terima S00. Jalankan pemeriksa rencana dan `git diff --check`. Simpan hanya bukti aman di cabang kerja.
- [ ] Berhenti. Kelulusan PRE-03 tidak mengizinkan penghapusan folder asal. S00 menangani integrasi Hono, alur CI, rilis Worker, aturan Firestore dan penghentian Pages.
