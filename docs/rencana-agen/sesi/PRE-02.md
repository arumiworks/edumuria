# PRE-02 · Rekonsiliasi data

[Temuan awal](../temuan.md) · [Peta data](../data.md) · [Prosedur](../prosedur.md) · [Status](../status.md) · [Format bukti](../bukti/README.md)

**Prasyarat** PRE-01 harus lulus. Baca keputusan dan pengecualian dari laporan prasyarat.

**Status awal** Menunggu. Angka di bawah berasal dari audit awal. Belum ada perbaikan atau pemindahan data dalam sesi ini.

**Tujuan** Tentukan rincian yang masih dibutuhkan dari komputer asal. Buktikan lokasi dan cara pemulihan setiap kelompok data yang dipertahankan.

```sh
node docs/rencana-agen/periksa.mjs PRE-02
```

## Kontrak sebelum tiga subagen bekerja paralel

1. **LOKAL** berarti pekerjaan masih membutuhkan sumber lama di komputer asal. Gunakan proses baca saja yang menghasilkan hitungan agregat. Jangan membuka data individu dalam percakapan.
2. **CLOUD** berarti pekerjaan dapat berjalan dari repo dan layanan yang diizinkan. Gunakan data rekaan pada emulator untuk seluruh uji perubahan.
3. Integrator menetapkan versi sumber, waktu pembanding, sekolah, tahun, aturan pengecualian dan versi pemetaan. Jangan menganggap perubahan terbaru sebagai kehilangan data.
4. Mulai A, B dan C bersamaan. Berikan tiap agen kontrak yang sama dan contoh rekaan terpisah. Batasi tim sesuai [anggaran konteks](../prosedur.md).
5. Pisahkan hasil per kelompok dan satuan. Hitung baris sumber, ID unik, ID ganda, objek, hari dan peristiwa secara terpisah.
6. Berikan setiap baris sumber satu hasil akhir. Gunakan kategori cocok, duplikat terbukti, dipulihkan, pengecualian disetujui atau belum selesai. Jumlahnya harus sama dengan jumlah sumber.
7. Catat tambahan di cloud dan selisih nilai secara terpisah. ID yang sama dapat memiliki isi berbeda. Uji relasi induk, sekolah, tahun dan versi.

Subagen menulis hanya spesifikasi, hasil agregat aman dan uji sintetis di jalur masing-masing. Jangan mengunggah data atau menjalankan skrip migrasi lama. Jika sumber tidak tersedia, laporkan bagian LOKAL yang tertunda. Lanjutkan bagian CLOUD yang independen.

### PRE-02-A

- **Hak edit** `docs/rencana-agen/rekonsiliasi/siswa-akun.md` dan `tests/PRE-02/a/`.
- **Keluaran** Tabel selisih siswa, profil, sekolah dan akun. Sertakan aturan pencocokan dan uji konflik untuk S02, S09, S10 dan S11.

- [ ] **LOKAL** Hitung kembali isi `class_rosters` setelah penyaringan sekolah uji. Telusuri aturan nama di `scripts/migrate/import-firestore.mjs` dan `scripts/migrate/build-and-upload-school-bundles.mjs`.
- [ ] **LOKAL** Jelaskan 9.248 baris sumber, 9.153 siswa yang lolos dan 95 nama satu huruf pada empat sekolah. Catat 29 baris aktif menurut aturan impor.
- [ ] **LOKAL** Dari 95 baris itu, 94 memiliki NIS atau NISN dan 65 memiliki NISN. Sebanyak 21 memiliki NISN yang juga muncul pada data yang lolos. Kelompok ini beririsan.
- [ ] **LOKAL** Cocokkan identitas lama, NISN, sekolah, tahun dan riwayat kelas. Bedakan perpindahan, data ganda dan nama pendek yang sah. Tahan keputusan jika identitas bertentangan. Jangan membuat nama pengganti.
- [ ] **LOKAL** Petakan 915 profil otorisasi historis terhadap pengguna tanpa kredensial. Pisahkan akun nonaktif, uji, ganda, tanpa profil dan perubahan peran. Jangan menyamakan jumlah profil dengan jumlah akun aktif.
- [ ] **LOKAL** Pastikan peta instansi lama ke sekolah tujuan tidak bertabrakan. Catat hasil untuk 168 sekolah. Simpan bukti pemetaan yang diperlukan di lokasi privat yang diizinkan.
- [ ] **CLOUD** Cocokkan ID dengan Firestore dan paket R2. Acuan awal mencakup 9.153 siswa serta 889 ID pengguna yang ditemukan dalam 890 dokumen `users`. Jelaskan dokumen tambahan tanpa menghapusnya.
- [ ] **CLOUD** Bedakan dokumen `users`, identitas Firebase Auth dan izin Hono. Uji akun tertunda, akun diblokir, akses dua sekolah dan perubahan peran. Jangan mengaktifkan akun dari profil lama.
- [ ] **CLOUD** Uji nama satu huruf yang sah, NISN sama lintas tahun, ID bertabrakan dan pengulangan impor sintetis. Pastikan tidak ada siswa ganda atau perpindahan otomatis.

**Lulus A** Semua 95 baris dan setiap selisih profil mempunyai keputusan yang dapat ditelusuri secara privat. Tidak ada identitas ambigu yang otomatis digabung. Data yang wajib dipertahankan dapat ditemukan kembali tanpa sumber lokal.

### PRE-02-B

- **Hak edit** `docs/rencana-agen/rekonsiliasi/modul-soal.md` dan `tests/PRE-02/b/`.
- **Keluaran** Tabel hubungan indeks, isi, pengesahan dan riwayat penghapusan. Sertakan uji untuk S12, S20, S28 dan S37.

- [ ] **LOKAL** Cocokkan 24.480 metadata `modul_konten` dengan 24.474 berkas, lima isi tertanam dan satu berkas yang hilang. Baca bagian 13 pembuat paket untuk aturan pengecualian.
- [ ] **LOKAL** Cari salinan yang sah dari satu RPM hilang dalam sumber yang diizinkan. Pastikan identitas dan revisinya. Jika tidak ada, catat dampak dan minta keputusan pemilik. Jangan membuat isi kosong.
- [ ] **LOKAL** Bandingkan 16.433 entri `kelas_admin_index.items` dengan metadata memakai `parentDocumentId`, `kind` dan `id` terhadap `itemId`. Uji kembali 16.058 kecocokan dan 375 selisih.
- [ ] **LOKAL** Telusuri 322 ID unik yang tidak muncul dalam metadata. Hanya empat cocok dengan riwayat penghapusan berdasarkan ID saja. Pastikan induk, jenis, tahun dan versi sebelum menggolongkannya.
- [ ] **LOKAL** Pisahkan entri yatim, draf, perubahan induk, revisi, duplikat dan penghapusan sah. Selisih 375 entri belum membuktikan kehilangan 375 berkas.
- [ ] **LOKAL** Telusuri 2.396 catatan `riwayatModulTerhapus` dan 82 catatan `riwayatSoalTerhapus`. Tentukan metadata minimal yang perlu dipertahankan untuk mencegah pemulihan otomatis atas konten yang sengaja dihapus.
- [ ] **CLOUD** Pastikan 113 indeks R2 merujuk 23.311 RPM dan 1.168 soal yang dapat dibaca. Cocokkan setiap alamat, ukuran dan nilai pemeriksa isi. Pisahkan objek tambahan dan tautan putus.
- [ ] **CLOUD** Cocokkan 9.721 ID pengesahan di arsip sekolah. Uji keterkaitan dengan versi dokumen. Bedakan bukti persetujuan dan berkas final yang dapat dibuka.
- [ ] **CLOUD** Uji modul tertanam, berkas rusak, ID sama di sekolah lain dan referensi ke konten terhapus. Uji soal dengan jurnal pelaksanaan tanpa jawaban. Pastikan sistem menolak penghapusan yang merusak relasi.

**Lulus B** Setiap selisih indeks mempunyai penjelasan. Konten wajib tersedia dan dapat dibaca oleh peran yang tepat. Pengecualian yang disetujui tetap tercatat sebagai kehilangan atau pembatasan. Jangan menghitungnya sebagai pemulihan.

### PRE-02-C

- **Hak edit** `docs/rencana-agen/rekonsiliasi/aktivitas-kurikulum.md` dan `tests/PRE-02/c/`.
- **Keluaran** Matriks rincian, ringkasan, versi dan masa simpan untuk S14–S16, S18, S23, S25 dan S37.

- [ ] **LOKAL** Hitung peristiwa per sekolah dan hari dari `daily_activity`. Pisahkan satu peristiwa uji dari 69.231 catatan. Bandingkan 69.230 catatan yang memenuhi syarat dengan ringkasan arsip.
- [ ] **LOKAL** Gunakan batas 45 hari berisi aktivitas di pembuat paket. Telusuri 8.260 rincian yang tersedia dan 60.970 yang hanya terwakili dalam ringkasan di 107 sekolah.
- [ ] **LOKAL** Tentukan rincian yang diperlukan untuk pemulihan per periode. Catat tujuan, peran, masa simpan dan keputusan untuk data yang dikecualikan. Ringkasan tidak dapat menghasilkan kembali peristiwa individual.
- [ ] **LOKAL** Petakan 4.447 riwayat `attendance_history`. Audit awal menemukan 725 catatan berisi keadaan sebelumnya dan 3.762 dengan tanggal serta data sesudah perubahan. Hitung irisan kedua kelompok.
- [ ] **LOKAL** Susun urutan koreksi per kelas, tanggal dan versi. Telusuri kondisi awal, hasil koreksi dan peristiwa tanpa pasangan. Pisahkan riwayat perubahan dari 31.453 catatan presensi paket utama.
- [ ] **LOKAL** Petakan 172 dokumen dengan isi `curriculumOverrides` dari 423 dokumen yang memiliki kolom tersebut. Bedakan versi induk dan perubahan pengguna.
- [ ] **LOKAL** Petakan 68 dokumen dengan `weekly` dan `planSnapshot`, termasuk 242 entri mingguan. Pastikan perilaku `promes1004`, `learning2` dan `lockedAt`. Pertahankan urutan revisi dan status penguncian.
- [ ] **LOKAL** Uji ulang 276 larik `notulen` kelas dan 18 kolom `openingBalances` yang kosong pada audit awal. Pisahkan 59 dokumen `institution_notulen`. Jangan menghitung kolom kosong sebagai data hilang.
- [ ] **CLOUD** Uji akses rincian lama berdasarkan sekolah, peran dan periode. Gunakan simulasi 46 hari, hari kosong, koreksi berulang, konflik versi kurikulum dan Promes terkunci.
- [ ] **CLOUD** Pulihkan satu periode sintetis ke lingkungan kosong. Bandingkan urutan peristiwa dan jumlah per jenis. Ulangi pemulihan tanpa menggandakan catatan atau mengubah versi yang lebih baru.

**Lulus C** Seluruh kelompok mempunyai lokasi pemulihan atau keputusan pengecualian yang disetujui. Tunjukkan jumlah rincian yang dapat dipulihkan dan jumlah yang tetap berupa ringkasan.

## Integrator dan izin perubahan

- [ ] **CLOUD** Gabungkan hasil A, B dan C. Cocokkan dengan seluruh kelompok pada [temuan awal](../temuan.md). Catat perubahan sumber sejak audit. Jangan menjumlahkan salinan Firestore dan R2 sebagai data unik.
- [ ] **CLOUD** Tetapkan tujuan untuk setiap jenis data. Gunakan Firestore untuk transaksi aktif dan R2 privat untuk arsip yang diperlukan. Terapkan pembatasan sekolah dan peran melalui Hono. Uji penolakan akses lintas sekolah dan akses tanpa sesi.
- [ ] **LOKAL** Jika data wajib hanya tersedia di komputer asal, pertahankan sumber. Siapkan rencana perubahan terpisah beserta jumlah, tujuan, pencadangan, masa simpan dan cara membatalkan.
- [ ] **LOKAL** Jika tindakan nyata belum diizinkan, tandai bagian terkait Terblokir. Izin menulis dokumen atau merilis aplikasi tidak mencakup perubahan data sekolah.
- [ ] **LOKAL** Untuk pekerjaan nyata yang mendapat izin khusus, gunakan pemindahan terbatas yang dapat diulang. Hindari penimpaan versi aktif. Hentikan saat jumlah, hak akses atau versi berbeda dari rencana.
- [ ] **CLOUD** Setelah pemindahan yang diizinkan, baca ulang tujuan. Uji pemulihan terisolasi dan bandingkan hasil. Jika gagal, pertahankan salinan asal dan hentikan perpindahan penuh.
- [ ] **CLOUD** Simpan hanya hitungan agregat, hasil uji, revisi, keputusan dan batas bukti di `docs/rencana-agen/bukti/PRE-02.md`. Hindari ID asli, daftar objek, isi akun, kunci, laporan individu dan data mentah di GitHub maupun log CI.
- [ ] **CLOUD** Perbarui [status](../status.md). Catat sisa kerja LOKAL dan CLOUD per jalur. Jika sesi terputus, lanjutkan ID yang sama dari langkah terakhir yang terbukti.

## Syarat masuk PRE-03

Integrator membuka PRE-03 hanya setelah A, B dan C lulus. Jumlah hasil yang belum selesai harus nol. Setiap pengecualian memuat alasan, dampak dan keputusan pemilik. Tidak ada kebutuhan pemulihan yang masih bergantung pada komputer asal.

Jika syarat belum terpenuhi, pertahankan status Lanjut atau Terblokir. Jangan menghapus sumber lokal, mengganti aturan produksi, merilis aplikasi atau menutup Pages dalam PRE-02. Hentikan sesi setelah laporan.
