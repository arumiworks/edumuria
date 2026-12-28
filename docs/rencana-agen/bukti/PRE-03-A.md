# PRE-03-A · Pemeriksaan baca Firestore dan R2

[Kartu PRE-03](../sesi/PRE-03.md) · [Bukti PRE-02](PRE-02.md) · [Format bukti](README.md)

28 Desember 2026. Revisi kontrak `f5ccd4717c8847240245b20cdbe22cc230c9b654`. Cabang `cursor/pre03-a-6e36`. Status Lanjut.

Subagen PRE-03-A tidak memiliki akses produksi. Pengamatan nyata Firestore dan R2 tertunda. Jika kredensial tersedia, integrator menjalankan pembacaan nyata secara terpisah.

Laporan ini mencatat acuan agregat PRE-02. Laporan ini juga mencatat uji logika pembandingan dengan data rekaan. Laporan ini tidak menyatakan kelulusan PRE-03.

Jumlah ID yang cocok tidak membuktikan isi. Ringkasan tidak membuktikan kemampuan pemulihan.

## Batas kerja

Subagen hanya menulis berkas ini dan `tests/PRE-03/a/`. Subagen tidak membaca `.env.local`, kredensial produksi, identitas siswa, atau arsip mentah. Subagen tidak memanggil Firestore atau R2 nyata. Data uji memakai sekolah rekaan `sekolah-rekaan-aruna` dan `sekolah-rekaan-bayu`.

Firestore yang dituju adalah proyek `[REDACTED]`. Basis data bernama `default`. Edisi Enterprise. Jangan ganti nama basis data menjadi `(default)`. Integrator memakai daftar koleksi dan pembacaan kolom minimum. Data pribadi tetap di layanan tepercaya.

## Acuan agregat PRE-02

Waktu bukti PRE-02 adalah 27 Desember 2026. PRE-02 berstatus Lulus pada cabang `codex/edumuria-cloud-ready`. Revisi awal cabang itu `4664863`. Metode PRE-02 mencakup unggah, unduh balik, dan pencocokan SHA-256. Jangan anggap setiap ETag sebagai MD5.

### Firestore operasional dan sejarah

Tabel berikut memuat acuan Firestore.

| Kelompok | Acuan PRE-02 | Teramati PRE-03-A | Cocok | Selisih terjelaskan | Selisih terbuka |
|---|---:|---:|---:|---:|---:|
| 17 koleksi sasaran awal, ID sejarah | 18.510 | Tertunda | Tertunda | 1 dokumen `users` tambahan pada audit awal | Pengamatan nyata tertunda |
| 18 koleksi operasional aktif | 18.513 | Tertunda | Tertunda | Koleksi ke-18 `system_config` terpisah dari target impor | Pengamatan nyata tertunda |
| Dokumen `users` teramati pada audit | 890 dari 889 ID sasaran | Tertunda | Tertunda | Satu pengguna tambahan. Jangan hapus selisih | Pengamatan nyata tertunda |
| `pre02_source_records` tertulis pada siklus pertama | 19.600 | Tertunda | Tertunda | Sisa antrean harian 112.783 dokumen | Jumlah Firestore berubah tiap hari |
| Total dokumen baru `pre02_*` | 132.383 | Tertunda | Tertunda | Staging R2 132.383. Firestore 19.600 pada laporan PRE-02 | Pengamatan nyata tertunda |

Pisahkan `system_config` dari target impor. Bandingkan setiap koleksi terhadap PRE-02. Bedakan ID hilang, tambahan sah, duplikat, dan perubahan isi.

### Koleksi `pre02_*` menurut laporan PRE-02

Tabel berikut memuat kelompok sumber pertama.

| Kelompok dan satuan | Tujuan unik | Staging R2 | Tertulis Firestore pada PRE-02 | Teramati PRE-03-A |
|---|---:|---:|---:|---|
| 30 koleksi Firestore asal | 47.114 | 47.114 | 19.600 | Tertunda |
| 7 kelompok RTDB pusat | 1.532 | 1.532 | 0 | Tertunda |
| `aktivasi_guru` pada 41 instansi | 41 | 41 | 0 | Tertunda |
| Pecahan dokumen besar | 2.240 | 2.240 | 0 | Tertunda |
| Baris penempatan siswa | 9.248 | 9.248 | 0 | Tertunda |

Tabel berikut memuat kelompok sumber berikutnya.

| Kelompok dan satuan | Tujuan unik | Staging R2 | Tertulis Firestore pada PRE-02 | Teramati PRE-03-A |
|---|---:|---:|---:|---|
| Peristiwa `daily_activity` | 69.231 | 69.231 | 0 | Tertunda |
| Penanda hapus modul dan soal | 2.478 | 2.478 | 0 | Tertunda |
| Antrean tinjauan | 496 | 496 | 0 | Tertunda |
| Manifest agregat | 3 | 3 | 0 | Tertunda |
| 18 koleksi operasional aktif | 18.513 | 18.513 | 18.513 | Tertunda |

Tabel berikut memuat total dokumen baru.

| Kelompok dan satuan | Tujuan unik | Staging R2 | Tertulis Firestore pada PRE-02 | Teramati PRE-03-A |
|---|---:|---:|---:|---|
| Total dokumen baru `pre02_*` | 132.383 | 132.383 | 19.600 | Tertunda |

Jumlah tertulis di Firestore bertambah menurut `pre02_staging/v1/status.json`. Integrator membaca status itu di layanan tepercaya. Subagen ini tidak membaca objek itu.

### Objek R2 `edumuria-assets`

Awalan agregat yang disebut PRE-02 adalah `backups/pre-02/` dan `pre02_staging/v1/`. Laporan ini tidak mencantumkan jalur objek berkas siswa.

Tabel berikut memuat acuan objek R2.

| Kelompok | Acuan | Teramati PRE-03-A | Catatan |
|---|---:|---|---|
| Objek awal sebelum PRE-02 | 24.984 | Tertunda | Termasuk 168 pasang paket, 113 indeks, 24.479 modul, 55 logo, 1 ringkasan global |
| Cadangan `backups/pre-02/` | 2 | Tertunda | Arsip operasional dan manifes cadangan |
| Antrean `pre02_staging/v1/` | 19 | Tertunda | 14 paket, digest, manifes, dua checkpoint, status |
| Total sesudah PRE-02 | 25.005 | Tertunda | 24.984 + 2 + 19 |
| `verification-report.json` | 1 sesudah seluruh batch selesai | Tertunda | Tambahan sesudah seluruh batch harian selesai |

Integrator menelusuri seluruh halaman daftar objek. Kursor harus bergerak sampai tuntas. Pisahkan kegagalan akses, hasil sebagian, objek kosong, dan objek hilang. Hasil sebagian memblokir kesimpulan lengkap.

### Isi paket menurut temuan awal dan PRE-02

Tabel berikut memuat isi paket bagian pertama.

| Isi | Acuan | Jenis bukti |
|---|---:|---|
| Siswa pada paket | 9.153 | ID dan isi |
| Pengesahan | 9.721 | ID, isi, hubungan versi |
| RPM pada indeks | 23.311 | ID, alamat, isi |
| Soal pada indeks | 1.168 | ID, alamat, isi |
| Presensi paket utama | 31.453 | Isi. Terpisah dari jejak koreksi |

Tabel berikut memuat isi paket bagian berikutnya.

| Isi | Acuan | Jenis bukti |
|---|---:|---|
| Jadwal pada paket | 23.983 | Isi. Ikuti aturan penggabungan |
| Entri buku pada paket | 69.928 | Isi. Ikuti aturan penggabungan |

Cocokkan ID siswa, pengesahan, alamat modul, dan jumlah per jenis. Perbedaan presensi, jadwal, dan buku antarsumber mengikuti aturan penggabungan. Jangan jumlahkan salinan Firestore dan R2 sebagai data unik.

### Keputusan PRE-02 yang masih perlu bukti penyelesaian

Tabel berikut memuat kelompok keputusan PRE-02.

| Kelompok | Jumlah acuan | Status PRE-02 | Teramati PRE-03-A |
|---|---:|---|---|
| Baris siswa nama satu huruf | 95 | Tersimpan dengan penanda tinjauan | Tertunda |
| Selisih entri indeks | 375 | Tersimpan di antrean tinjauan | Tertunda |
| Modul tanpa berkas sumber | 1 | `hilang_di_sumber_asal`, tanpa isi rekaan | Tertunda |
| Profil historis | 915 ID unik. 17 masuk antrean tinjauan | Tersimpan tanpa aktivasi akun | Tertunda |

Cari bukti penyelesaian setiap kelompok. Jangan mengarang nama. Jangan menggabungkan paksa.

### Bukti pemulihan yang wajib ada

Tabel berikut memuat kelompok bukti pemulihan.

| Kelompok | Jumlah acuan | Jenis bukti | Teramati PRE-03-A |
|---|---:|---|---|
| Rincian aktivitas historis | 60.970 | Pemulihan. Ringkasan tidak menggantikan rincian | Tertunda |
| Koreksi presensi `attendance_history` | 4.447 | Pemulihan urutan koreksi | Tertunda |
| Riwayat penghapusan | 2.478 | Pemulihan jejak. Jangan aktifkan ulang | Tertunda |
| Promes `promes1004` | 68 dokumen, 242 entri mingguan | Pemulihan versi dan kunci | Tertunda |
| Perubahan kurikulum `curriculumOverrides` | 172 dokumen berisi data | Pemulihan versi | Tertunda |

## Tiga jenis hasil

Pemeriksa memisahkan tiga jenis hasil.

1. Bukti ID mencatat kehadiran, kehilangan, tambahan, dan duplikat.

2. Bukti isi mencatat nama, ukuran, SHA-256, skema, dan kecocokan sekolah.

3. Bukti pemulihan mencatat dekompresi, pembukaan paket, dan pemulihan rincian.

ID yang cocok dengan isi berbeda tetap selisih isi. Ringkasan aktivitas tanpa rincian tetap selisih pemulihan. Jika ketiga jenis lengkap dan daftar tidak terpotong, kesimpulan lengkap sah.

## Hasil uji rekaan

Tabel berikut memuat uji A-01 sampai A-05.

| ID | Perilaku yang diuji | Perintah | Hasil | Sisa risiko |
|---|---|---|---|---|
| A-01 | Paket rekaan yang benar | `node --test tests/PRE-03/a/*.test.mjs` | Lulus | Tidak mengamati cloud nyata |
| A-02 | Indeks yatim memblokir kesimpulan | sama | Lulus | Indeks nyata belum dibuka |
| A-03 | Berkas rusak memblokir kesimpulan | sama | Lulus | Berkas nyata belum dibuka |
| A-04 | ID tertukar antarsekolah memblokir kesimpulan | sama | Lulus | Paket nyata belum dibuka |
| A-05 | Daftar terpotong memblokir kesimpulan lengkap | sama | Lulus | Daftar R2 nyata belum ditelusuri |

Tabel berikut memuat uji A-06 sampai A-10.

| ID | Perilaku yang diuji | Perintah | Hasil | Sisa risiko |
|---|---|---|---|---|
| A-06 | Hasil sebagian memblokir kesimpulan lengkap | sama | Lulus | Integrator wajib menolak hasil sebagian |
| A-07 | Jenis hasil ID, isi, dan pemulihan terpisah | sama | Lulus | Pengamatan nyata tertunda |
| A-08 | Kegagalan akses, daftar kosong, objek kosong, objek hilang | sama | Lulus | Akses nyata tertunda |
| A-09 | Kursor daftar bergerak sampai tuntas | sama | Lulus | Kursor R2 nyata tertunda |
| A-10 | ETag multipart bukan MD5 | sama | Lulus | ETag nyata tertunda |

Tabel berikut memuat uji A-11 sampai A-13.

| ID | Perilaku yang diuji | Perintah | Hasil | Sisa risiko |
|---|---|---|---|---|
| A-11 | ID hilang, tambahan sah, duplikat, perubahan isi | sama | Lulus | Koleksi nyata tertunda |
| A-12 | `system_config` terpisah dari target impor | sama | Lulus | Koleksi nyata tertunda |
| A-13 | Ringkasan tidak menggantikan pemulihan rincian | sama | Lulus | 60.970 rincian belum dibaca ulang |

Lingkungan uji memakai Node 24 dan data rekaan. Uji tidak memakai jaringan Firestore atau R2.

## Pengamatan yang masih wajib dilakukan integrator

Integrator menjalankan pembacaan nyata dengan izin baca minimum.

1. Pastikan Firestore `[REDACTED]`, basis data `default`, edisi Enterprise.

2. Cocokkan bukti agregat kolom, hubungan, riwayat, dan rujukan berkas terhadap PRE-02.

3. Bandingkan setiap koleksi. Pisahkan `system_config`.

4. Jelaskan 18.510 ID sejarah, satu pengguna tambahan, dan perubahan terbaru.

5. Telusuri seluruh halaman `edumuria-assets` sampai kursor tuntas.

6. Cocokkan nama, ukuran, dan pemeriksa isi. Jangan anggap setiap ETag sebagai MD5.

7. Buka paket utama, arsip, dan indeks di lingkungan yang diizinkan. Jangan keluarkan data mentah.

8. Jelaskan selisih 24.984 dan 25.005. Jika `verification-report.json` ada, catat objek itu.

9. Telusuri 95 baris siswa, 375 entri indeks, satu modul tanpa sumber, dan profil historis.

10. Pastikan bukti pemulihan untuk 60.970 rincian aktivitas, koreksi presensi, riwayat penghapusan, Promes, dan perubahan kurikulum.

11. Baca `pre02_staging/v1/status.json` untuk jumlah Firestore terkini.

Jika daftar terpotong, akses gagal, atau selisih belum dijelaskan, PRE-03 tetap Lanjut atau Terblokir.

## Cara mengulang uji subagen

```sh
export PATH="$HOME/.local/node24:$PATH"
node --test tests/PRE-03/a/*.test.mjs
```

Jika uji gagal, jangan nyatakan kesimpulan lengkap. Perbaiki logika di `tests/PRE-03/a/` saja.

Tidak ada perubahan jarak jauh dari subagen ini. Tidak ada PR. Untuk membatalkan, hapus `docs/rencana-agen/bukti/PRE-03-A.md` dan `tests/PRE-03/a/`.
