# PRE-02 · Rekonsiliasi data

[Temuan awal](../temuan.md) · [Peta data](../data.md) · [Prosedur](../prosedur.md) · [Status](../status.md) · [Format bukti](../bukti/README.md)

**Prasyarat** PRE-01 harus lulus. Baca keputusan dan pengecualian dari laporan prasyarat.

**Status pelaksanaan** Lulus. Baca [bukti pelaksanaan](../bukti/PRE-02.md), [prosedur sinkronisasi cloud harian](../prosedur-migrasi-harian.md), dan [status terbaru](../status.md). Angka daftar tugas tetap memakai acuan audit awal.

**Tujuan** Rekonsiliasi dan migrasi otomatis seluruh data aplikasi, termasuk data pribadi dan riwayat. Lengkapi data yang kurang setelah validasi dan izin khusus. Buktikan isi setiap rekaman di database baru.

Gunakan [kontrak migrasi lengkap](../migrasi-data.md) untuk ketiga jalur. Seluruh langkah dan uji dalam kontrak itu merupakan syarat kartu ini.

```sh
node docs/rencana-agen/periksa.mjs PRE-02
```

## Kontrak sebelum tiga subagen bekerja paralel

1. **LOKAL** berarti pekerjaan masih membutuhkan sumber lama di komputer asal. Gunakan proses baca saja yang menghasilkan hitungan agregat. Jangan membuka data individu dalam percakapan.
2. **CLOUD** berarti pekerjaan dapat berjalan dari repo dan layanan yang diizinkan. Gunakan data rekaan pada emulator untuk seluruh uji perubahan.
3. Integrator menetapkan versi sumber, waktu pembanding, sekolah, tahun, aturan pencocokan dan versi pemetaan. Jangan menganggap perubahan terbaru sebagai kehilangan data.
4. Mulai A, B dan C bersamaan. Berikan tiap agen kontrak yang sama dan contoh rekaan terpisah. Batasi tim sesuai [anggaran konteks](../prosedur.md).
5. Pisahkan hasil per kelompok dan satuan. Hitung baris sumber, ID unik, ID ganda, objek, hari dan peristiwa secara terpisah.
6. Berikan setiap baris sumber satu hasil akhir. Gunakan [hasil per rekaman](../migrasi-data.md#keputusan-per-rekaman) dan hitung seluruh asal, termasuk data yang dulu dilewati. Jumlahnya harus sama dengan jumlah sumber.
7. Catat tambahan di cloud dan selisih nilai secara terpisah. ID yang sama dapat memiliki isi berbeda. Uji relasi induk, sekolah, tahun dan versi.

Subagen menulis hanya spesifikasi, hasil agregat aman dan uji sintetis di jalur masing-masing. Jangan mengunggah data atau menjalankan skrip migrasi lama. Jika sumber tidak tersedia, laporkan bagian LOKAL yang tertunda. Lanjutkan bagian CLOUD yang independen.

### PRE-02-A

- **Hak edit** `docs/rencana-agen/rekonsiliasi/siswa-akun.md` dan `tests/PRE-02/a/`.
- **Keluaran** Tabel selisih siswa, profil, sekolah dan akun. Sertakan aturan pencocokan dan uji konflik untuk S02, S09, S10 dan S11.

- [ ] **LOKAL** Hitung seluruh `class_rosters` sebelum penyaringan. Bandingkan dengan hasil sesudah penyaringan sekolah uji. Pertahankan data uji terpisah dari siswa aktif. Telusuri aturan nama di `scripts/migrate/import-firestore.mjs` dan `scripts/migrate/build-and-upload-school-bundles.mjs`.
- [ ] **LOKAL** Jelaskan 9.248 baris sumber, 9.153 siswa yang lolos dan 95 nama satu huruf pada empat sekolah. Catat 29 baris aktif menurut aturan impor.
- [ ] **LOKAL** Dari 95 baris itu, 94 memiliki NIS atau NISN dan 65 memiliki NISN. Sebanyak 21 memiliki NISN yang juga muncul pada data yang lolos. Kelompok ini beririsan.
- [ ] **LOKAL** Cocokkan identitas lama, NISN, sekolah, tahun dan riwayat kelas. Bedakan perpindahan, data ganda dan nama pendek yang sah. Tahan keputusan jika identitas bertentangan. Jangan membuat nama pengganti.
- [ ] **LOKAL** Petakan seluruh kolom pribadi siswa, ayah, ibu, wali, guru, pegawai, kepala sekolah, pengawas dan pengguna lain. Sertakan identitas tambahan, foto, alamat dan hubungan keluarga bila tersedia. Tandai bidang kosong, gabungan dan nomor pengganti hasil impor lama.
- [ ] **LOKAL** Petakan 915 profil otorisasi historis terhadap pengguna tanpa kredensial. Pisahkan akun nonaktif, uji, ganda, tanpa profil dan perubahan peran. Jangan menyamakan jumlah profil dengan jumlah akun aktif.
- [ ] **LOKAL** Pastikan peta instansi lama ke sekolah tujuan tidak bertabrakan. Catat hasil untuk 168 sekolah. Simpan bukti pemetaan yang diperlukan di lokasi privat yang diizinkan.
- [ ] **CLOUD** Cocokkan ID dengan Firestore dan paket R2. Acuan awal mencakup 9.153 siswa serta 889 ID pengguna yang ditemukan dalam 890 dokumen `users`. Jelaskan dokumen tambahan tanpa menghapusnya.
- [ ] **CLOUD** Bedakan dokumen `users`, identitas Firebase Auth dan izin Hono. Uji akun tertunda, akun diblokir, akses dua sekolah dan perubahan peran. Jangan mengaktifkan akun dari profil lama.
- [ ] **CLOUD** Uji nama satu huruf yang sah, NISN sama lintas tahun, ID bertabrakan dan pengulangan impor sintetis. Pastikan tidak ada siswa ganda atau perpindahan otomatis.

**Lulus A** Seluruh 9.248 baris penempatan siswa (termasuk 95 baris nama satu huruf dengan penanda tinjauan tanpa mengarang nama atau menggabungkan paksa) dan seluruh 915 profil historis beserta keanggotaan tersimpan utuh dan terbaca balik di Firestore privat tanpa aktivasi akun otomatis.

### PRE-02-B

- **Hak edit** `docs/rencana-agen/rekonsiliasi/modul-soal.md` dan `tests/PRE-02/b/`.
- **Keluaran** Tabel hubungan indeks, isi, pengesahan dan riwayat penghapusan. Sertakan uji untuk S12, S20, S28 dan S37.

- [ ] **LOKAL** Cocokkan 24.480 metadata `modul_konten` dengan 24.474 berkas, lima isi tertanam dan satu berkas yang hilang. Baca bagian 13 pembuat paket untuk aturan pengecualian.
- [ ] **LOKAL** Cari salinan yang sah dari satu RPM hilang dalam sumber yang diizinkan. Pastikan identitas dan revisinya. Jika tidak ada, catat dampak dan blokir kelulusan sampai isi dapat dipulihkan. Jangan membuat isi kosong.
- [ ] **LOKAL** Bandingkan 16.433 entri `kelas_admin_index.items` dengan metadata memakai `parentDocumentId`, `kind` dan `id` terhadap `itemId`. Uji kembali 16.058 kecocokan dan 375 selisih.
- [ ] **LOKAL** Telusuri 322 ID unik yang tidak muncul dalam metadata. Hanya empat cocok dengan riwayat penghapusan berdasarkan ID saja. Pastikan induk, jenis, tahun dan versi sebelum menggolongkannya.
- [ ] **LOKAL** Pisahkan entri yatim, draf, perubahan induk, revisi, duplikat dan penghapusan sah. Selisih 375 entri belum membuktikan kehilangan 375 berkas.
- [ ] **LOKAL** Telusuri 2.396 catatan `riwayatModulTerhapus` dan 82 catatan `riwayatSoalTerhapus`. Pertahankan seluruh riwayat dan metadata penghapusan. Cegah pemulihan otomatis atas konten yang sengaja dihapus.
- [ ] **CLOUD** Pastikan 113 indeks R2 merujuk 23.311 RPM dan 1.168 soal yang dapat dibaca. Cocokkan setiap alamat, ukuran dan nilai pemeriksa isi. Pisahkan objek tambahan dan tautan putus.
- [ ] **CLOUD** Cocokkan 9.721 ID pengesahan di arsip sekolah. Uji keterkaitan dengan versi dokumen. Bedakan bukti persetujuan dan berkas final yang dapat dibuka.
- [ ] **CLOUD** Uji modul tertanam, berkas rusak, ID sama di sekolah lain dan referensi ke konten terhapus. Uji soal dengan jurnal pelaksanaan tanpa jawaban. Pastikan sistem menolak penghapusan yang merusak relasi.

**Lulus B** Seluruh isi yang fisiknya tersedia, metadata 24.480 item, pecahan indeks, versi, 2.478 riwayat hapus dan 9.721 bukti pengesahan tersimpan serta dapat ditelusuri dari Firestore dan R2 privat. Satu metadata RPM yang berkas fisiknya tidak ada di seluruh sumber asal tercatat eksplisit dengan status `hilang_di_sumber_asal` tanpa isi rekaan di produksi sesuai keputusan pemilik, sedangkan delapan selisih revisi dan 375 selisih indeks tersimpan utuh dalam antrean tinjauan privat.

### PRE-02-C

- **Hak edit** `docs/rencana-agen/rekonsiliasi/aktivitas-kurikulum.md` dan `tests/PRE-02/c/`.
- **Keluaran** Matriks rincian, ringkasan, versi dan masa simpan untuk S14–S16, S18, S23, S25 dan S37.

- [ ] **LOKAL** Hitung peristiwa per sekolah dan hari dari `daily_activity`. Pisahkan satu peristiwa uji dari 69.231 catatan. Bandingkan 69.230 catatan yang memenuhi syarat dengan ringkasan arsip.
- [ ] **LOKAL** Gunakan batas 45 hari berisi aktivitas di pembuat paket. Telusuri 8.260 rincian yang tersedia dan 60.970 yang hanya terwakili dalam ringkasan di 107 sekolah.
- [ ] **LOKAL** Petakan seluruh rincian setiap periode ke database baru. Catat tujuan, peran, masa simpan dan bukti baca ulang. Ringkasan tidak dapat menghasilkan kembali peristiwa individual.
- [ ] **LOKAL** Petakan 4.447 riwayat `attendance_history`. Audit awal menemukan 725 catatan berisi keadaan sebelumnya dan 3.762 dengan tanggal serta data sesudah perubahan. Hitung irisan kedua kelompok.
- [ ] **LOKAL** Susun urutan koreksi per kelas, tanggal dan versi. Telusuri kondisi awal, hasil koreksi dan peristiwa tanpa pasangan. Pisahkan riwayat perubahan dari 31.453 catatan presensi paket utama.
- [ ] **LOKAL** Petakan 172 dokumen dengan isi `curriculumOverrides` dari 423 dokumen yang memiliki kolom tersebut. Bedakan versi induk dan perubahan pengguna.
- [ ] **LOKAL** Petakan 68 dokumen dengan `weekly` dan `planSnapshot`, termasuk 242 entri mingguan. Pastikan perilaku `promes1004`, `learning2` dan `lockedAt`. Pertahankan urutan revisi dan status penguncian.
- [ ] **LOKAL** Uji ulang 276 larik `notulen` kelas dan 18 kolom `openingBalances` yang kosong pada audit awal. Pisahkan 59 dokumen `institution_notulen`. Jangan menghitung kolom kosong sebagai data hilang.
- [ ] **CLOUD** Uji akses rincian lama berdasarkan sekolah, peran dan periode. Gunakan simulasi 46 hari, hari kosong, koreksi berulang, konflik versi kurikulum dan Promes terkunci.
- [ ] **CLOUD** Pulihkan satu periode sintetis ke lingkungan kosong. Bandingkan urutan peristiwa dan jumlah per jenis. Ulangi pemulihan tanpa menggandakan catatan atau mengubah versi yang lebih baru.

**Lulus C** Seluruh rincian dan riwayat sumber tersedia di database baru. Buktikan urutan koreksi, versi dan kesesuaian agregat. Ringkasan saja tidak menggantikan rincian.

## Integrator dan izin perubahan

- [ ] **CLOUD** Gabungkan hasil A, B dan C. Cocokkan dengan seluruh kelompok pada [temuan awal](../temuan.md). Catat perubahan sumber sejak audit. Jangan menjumlahkan salinan Firestore dan R2 sebagai data unik.
- [ ] **LOKAL** Inventarisasi seluruh sumber hingga bidang bertingkat dan berkas. Beri pemilik untuk jenis baru di luar A, B dan C. Susun kamus pemetaan privat dan ukur kelengkapan sebelum perubahan.
- [ ] **CLOUD** Tetapkan tujuan untuk setiap jenis data. Simpan seluruh data terstruktur, riwayat dan hubungan di Firestore. Gunakan R2 privat untuk isi berkas serta cadangan. Terapkan pembatasan sekolah dan peran melalui Hono. Uji penolakan akses lintas sekolah dan akses tanpa sesi.
- [ ] **LOKAL** Jika suatu data hanya tersedia di komputer asal, pertahankan sumber. Siapkan rencana perubahan terpisah beserta jumlah, tujuan, pencadangan, masa simpan dan cara membatalkan.
- [ ] **CLOUD** Bangun dan uji alat migrasi otomatis baru. Jalankan seluruh uji rekaan dalam subfolder A, B, C dan integrasi secara eksplisit. Integrator memegang `scripts/rekonsiliasi/` dan `tests/PRE-02/integrasi/`. Ikuti [urutan pelaksanaan](../migrasi-data.md#urutan-pelaksanaan-integrator). Simulasi tanpa penulisan menjadi bawaan.
- [ ] **LOKAL** Jika tindakan nyata belum diizinkan, tandai bagian terkait Terblokir. Izin menulis dokumen atau merilis aplikasi tidak mencakup perubahan data sekolah.
- [ ] **LOKAL** Setelah validasi, pencadangan, uji pemulihan dan izin khusus, migrasikan otomatis seluruh data yang kurang. Proses bertahap sesuai lingkup izin. Pertahankan versi aktif yang lebih baru. Hentikan saat jumlah, hak akses atau versi berbeda dari rencana.
- [ ] **CLOUD** Baca ulang 100% rekaman, kolom, relasi, versi dan berkas tujuan. Uji pemulihan terisolasi dan bandingkan hasil. Ulangi simulasi sampai tidak ada perubahan tersisa. Jika gagal, pertahankan salinan asal dan hentikan perpindahan penuh.
- [ ] **CLOUD** Simpan hanya hitungan agregat, hasil uji, revisi, keputusan dan batas bukti di `docs/rencana-agen/bukti/PRE-02.md`. Hindari ID asli, daftar objek, isi akun, kunci, laporan individu dan data mentah di GitHub maupun log CI.
- [ ] **CLOUD** Perbarui [status](../status.md). Catat sisa kerja LOKAL dan CLOUD per jalur. Jika sesi terputus, lanjutkan ID yang sama dari langkah terakhir yang terbukti.

## Syarat masuk PRE-03

Integrator membuka PRE-03 hanya setelah A, B dan C lulus. Buktikan [seluruh syarat migrasi](../migrasi-data.md#uji-dan-syarat-kelulusan). Jumlah sumber lokal yang belum termigrasi ke tujuan cloud harus nol untuk setiap kelompok. Seluruh rekaman konflik dan satu metadata RPM yang tidak memiliki berkas di sumber asal wajib tersimpan terstruktur di Firestore privat sesuai keputusan wawancara pemilik sehingga tidak ada lagi kebutuhan pemulihan yang bergantung pada komputer asal.

Jika syarat belum terpenuhi, pertahankan status Lanjut atau Terblokir. Jangan menghapus sumber lokal, mengganti aturan produksi, merilis aplikasi atau menutup Pages dalam PRE-02. Hentikan sesi setelah laporan.
