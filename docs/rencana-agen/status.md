# Status pelaksanaan

[Daftar sesi](README.md) · [Templat bukti](bukti/README.md)

Baca [hasil audit](temuan.md). Pembuatan kartu belum membuktikan pelaksanaan. Mulai dari sesi pertama yang siap. Jika ada pekerjaan LOKAL yang belum tuntas, catat sumber dan penanggung jawab tanpa identitas.

| Sesi | Pekerjaan | Status | Bukti atau hambatan |
|---|---|---|---|
| [PRE-01](sesi/PRE-01.md) | Kelengkapan spesifikasi | Lulus | [Bukti PRE-01](bukti/PRE-01.md) dan [spesifikasi cloud](spesifikasi/README.md). 179 butir dan 23 rincian |
| [PRE-02](sesi/PRE-02.md) | Rekonsiliasi data | Lulus | [Bukti PRE-02](bukti/PRE-02.md) dan [prosedur cloud harian](prosedur-migrasi-harian.md). 132.383 dokumen terverifikasi 100% di staging R2, 19.600 di Firestore, sisa 112.783 diumpankan harian via GitHub Actions tanpa lokal |
| [PRE-03](sesi/PRE-03.md) | Kemandirian cloud | Lanjut | [Bukti PRE-03](bukti/PRE-03.md). Build mandiri lulus. Isi paket dan daftar R2 sudah dibaca. Pemulihan dan sisa antrean harian belum lengkap |
| [S00](bukti/S00.md) | Migrasi Workers dan Hono | Lanjut | [Serah terima S00](bukti/S00.md) dan [uji login](bukti/S00-login.md). Pemilik mengizinkan S00 mulai di cabang. PRE-03 tetap Lanjut. Jangan nyatakan S00 lulus. Jangan mulai S01 |

## Kondisi untuk agen berikutnya

PRE-03 masih Lanjut sampai isi dan pemulihan lengkap. Antrean harian Firestore tetap berjalan sesuai kuota. Jangan jalankan pengisian di luar jadwal tanpa izin.

S00 boleh dikerjakan di cabang. PR [13](https://github.com/arumiworks/edumuria/pull/13) masuk `main` pada revisi `0ec1231b35b8dfb1b50c957dda0bcbaa8ce5749d`. Cabang saat ini adalah `cursor/s00-login-produksi-eaef`. Jika PR S00 masih terbuka, lanjutkan dari cabang itu. Lanjutkan sisa pekerjaan pada [serah terima S00](bukti/S00.md) dan [uji login](bukti/S00-login.md). Jangan nyatakan S00 lulus hanya karena merge. Setelah pekerjaan PR selesai dan CI hijau, gabungkan PR ke `main`. Jangan gabungkan jika CI belum hijau. Merge merilis Worker. Jangan tutup akses klien Firestore. Proyek Pages `edumuria` tidak ada. Pemilik menghapusnya lewat web. Jangan buat ulang Pages. Jangan hapus Worker. Jangan mulai S01–S38. Pindah penuh ke cloud tidak memberi izin menghapus folder lokal.

Sejak S00, simpan bukti tes dan nomor PR dalam laporan sesi. Setelah penggabungan, catat revisi, tautan alur GitHub Actions dan hasil pemeriksaan Worker pada PR. Jika rilis gagal, tahan kartu berikutnya dan lanjutkan perbaikan dalam sesi yang sama.

Implementasi S01 sampai S38 belum dimulai. Pilih sesi pertama yang siap. Integrator memperbarui tabel setelah memeriksa prasyarat dan bukti. Status yang tersedia meliputi Menunggu, Siap, Berjalan, Lanjut, Terblokir dan Lulus. Tautkan bukti hanya setelah berkas dibuat.

| Sesi | Pekerjaan | Status | Bukti atau hambatan |
|---|---|---|---|
| [S01](sesi/S01.md) | Uji cloud dan batas rilis | Menunggu | [S00](bukti/S00.md) |
| [S02](sesi/S02.md) | Akses sekolah dan profil privat | Menunggu | Belum ada |
| [S03](sesi/S03.md) | Otorisasi R2 dan push | Menunggu | Belum ada |
| [S04](sesi/S04.md) | Worker dan aset statis | Menunggu | Belum ada |
| [S05](sesi/S05.md) | Kamera kios dan identitas lembar | Menunggu | Belum ada |
| [S06](sesi/S06.md) | Draf, konflik dan arsip campuran | Menunggu | Belum ada |
| [S07](sesi/S07.md) | Kueri terukur dan daftar bersama | Menunggu | Belum ada |
| [S08](sesi/S08.md) | Navigasi dan kesiapan profil | Menunggu | Belum ada |
| [S09](sesi/S09.md) | Siklus akun dan direktori | Menunggu | Belum ada |
| [S10](sesi/S10.md) | Penugasan dan perpindahan | Menunggu | Belum ada |
| [S11](sesi/S11.md) | Siswa, rombel dan impor | Menunggu | Belum ada |
| [S12](sesi/S12.md) | Pencetakan dan pengesahan | Menunggu | Belum ada |
| [S13](sesi/S13.md) | Model AI dan perlindungan masukan | Menunggu | Belum ada |
| [S14](sesi/S14.md) | Kurikulum dan kegiatan sekolah | Menunggu | Belum ada |
| [S15](sesi/S15.md) | Master, referensi dan audit JP | Menunggu | Belum ada |
| [S16](sesi/S16.md) | Kalender dan jadwal sekolah | Menunggu | Belum ada |
| [S17](sesi/S17.md) | Program tahunan dan semester | Menunggu | Belum ada |
| [S18](sesi/S18.md) | Presensi kelas dan mata pelajaran | Menunggu | Belum ada |
| [S19](sesi/S19.md) | RPM terstruktur dan mandiri | Menunggu | Belum ada |
| [S20](sesi/S20.md) | Bank modul dan arsip soal | Menunggu | Belum ada |
| [S21](sesi/S21.md) | Jurnal dan refleksi | Menunggu | Belum ada |
| [S22](sesi/S22.md) | Buku siswa dan piket | Menunggu | Belum ada |
| [S23](sesi/S23.md) | Tabungan dan iuran | Menunggu | Belum ada |
| [S24](sesi/S24.md) | Mutasi, kenaikan dan kelulusan | Menunggu | Belum ada |
| [S25](sesi/S25.md) | Tamu, humas dan persuratan | Menunggu | Belum ada |
| [S26](sesi/S26.md) | Inventaris dan aset BMD | Menunggu | Belum ada |
| [S27](sesi/S27.md) | Bank soal dan komposisi paket | Menunggu | Belum ada |
| [S28](sesi/S28.md) | Program penilaian dan nilai mentah | Menunggu | Belum ada |
| [S29](sesi/S29.md) | Koreksi LJK dan analisis | Menunggu | Belum ada |
| [S30](sesi/S30.md) | Remedial, konversi dan rekap | Menunggu | Belum ada |
| [S31](sesi/S31.md) | Templat e-Rapor | Menunggu | Belum ada |
| [S32](sesi/S32.md) | Dasbor dan progres guru | Menunggu | Belum ada |
| [S33](sesi/S33.md) | Kepala sekolah dan program tahunan | Menunggu | Belum ada |
| [S34](sesi/S34.md) | Supervisi dan pemantauan instansi | Menunggu | Belum ada |
| [S35](sesi/S35.md) | Pesan, pengingat dan PWA | Menunggu | Belum ada |
| [S36](sesi/S36.md) | Komunitas dan kendali portal | Menunggu | Belum ada |
| [S37](sesi/S37.md) | Arsip tahunan dan pemulihan | Menunggu | Belum ada |
| [S38](sesi/S38.md) | Regresi dan kesiapan rilis | Menunggu | Belum ada |
