# Hasil audit sebelum PRE-01

[Urutan sesi](README.md) · [Status](status.md) · [PRE-01](sesi/PRE-01.md) · [PRE-02](sesi/PRE-02.md) · [PRE-03](sesi/PRE-03.md)

Audit baca saja ini memakai revisi `692af301c1ad0a519813d1e101d67297e52f0c84`. Angka berikut merupakan acuan historis. Waktu pengukuran yang sama untuk semua layanan tidak tersedia. Catat waktu baru saat mengulang pemeriksaan. Laporkan perubahan yang sah sejak audit. Jangan mengembalikan data aktif hanya untuk menyamai angka di sini.

## Kapan komputer asal masih dibutuhkan

| Tahap | LOKAL | CLOUD | Bukti untuk lanjut |
|---|---|---|---|
| PRE-01 | Baca dokumentasi dan kode antarmuka pembanding. Pastikan perilaku, variasi dan batas bukti | Tulis spesifikasi, kriteria penerimaan dan contoh rekaan | Agen lain dapat menjelaskan dan menguji setiap kebutuhan hanya dengan repo |
| PRE-02 | Hitung selisih dari sumber mentah serta periksa bahan pemulihan. Selesaikan kebutuhan data yang hanya ada di lokal | Cocokkan tujuan privat dan buktikan hasil pemulihan | Setiap kelompok memiliki bukti kecocokan, pemulihan atau pengecualian yang disetujui. Tidak ada kebutuhan terbuka yang bergantung pada lokal |
| PRE-03 | Tidak ada. Kembalikan kekurangan ke sesi asal | Ulangi pemeriksaan dari GitHub, Firestore dan R2 tanpa folder asal | Ketiga jalur memberi bukti pada revisi yang sama. Integrator mencatat keputusan pindah |
| S00 dan S01–S38 | Tidak ada | Codex Cloud, GitHub Actions, Hono, Workers, Firebase Auth, Firestore dan R2 | S00 membuktikan rilis dan izin produksi. S01–S38 mengikuti status masing-masing |

LOKAL menandai sumber yang masih dibutuhkan. Simpan sumber sampai ada keputusan tersendiri mengenai retensi dan penghapusan. CLOUD menandai pekerjaan yang dapat dilakukan tanpa komputer asal. Jangan menjadikan data mentah sebagai masukan pengembangan.

## GitHub dan spesifikasi

- Git lokal dan cabang `codex/edumuria-cloud-ready` sama pada saat audit. Ada 274 berkas terlacak, termasuk 52 berkas rencana dan 105 berkas skill. Tidak ada perubahan kerja tersisa. Angka ini mendahului penambahan dokumen PRE.
- Cabang `main` pada `dc93ab27` memiliki dua commit tambahan sejak titik bersama `752fd05`. Keduanya menyentuh `.agents/environment.json`. S00 belum digabung. Pertahankan konfigurasi saat integrasi.
- Repo mengabaikan `.env.local`, `node_modules` dan `dist`. Susun ulang dependensi dan hasil build dari berkas pengunci. Delapan nama konfigurasi Firebase lokal tercakup dalam [konfigurasi GitHub](cloud.md). Audit menemukan 10 secret dan dua variabel. Nilai, kesamaan kredensial dan izin runtime belum dibuktikan.
- Dua JSON kurikulum di `public/` sesuai setelah penggantian nama produk. Ada 581 elemen kurikulum. Periksa juga `struktur_alokasi_sd.json`.
- [Peta data](data.md) menyebut seluruh 30 koleksi asal dengan 47.114 dokumen, sembilan kelompok utama Realtime Database dan audit atas delapan halaman utama. Dua salinan lokal memiliki nama dan ukuran yang sama untuk 30 JSON Firestore dan 192 JSON per instansi. Jangan menghitung dua salinan sebagai sumber yang berbeda.
- [Indeks](indeks.md) mencakup 179 butir. Sebanyak 11 tersedia, 105 parsial, 58 belum ditemukan dan lima memerlukan verifikasi. Pemeriksa awal meloloskan 675 tautan. Pemeriksa struktur tidak menentukan kelengkapan perilaku. [PRE-01](sesi/PRE-01.md) mencatat tambahan beserta pemiliknya.

## Firestore

Target audit adalah proyek `edumuriaapp` dan database Enterprise bernama `default`. Audit membandingkan daftar ID setelah penyaringan dan pembentukan ID menurut [aturan impor](../../scripts/migrate/import-firestore.mjs) serta [pengguna](../../scripts/migrate/import-users.mjs). Jangan menjalankan kedua skrip. Seluruh ID sasaran berikut ditemukan. Nilai setiap kolom, seluruh subkoleksi dan status Firebase Auth belum diuji.

| Koleksi | ID sasaran | Dokumen teramati |
|---|---:|---:|
| institutions | 168 | 168 |
| students | 9.153 | 9.153 |
| users | 889 | 890 |
| class_schedules | 972 | 972 |
| kaldik_events | 3.102 | 3.102 |
| class_books | 2.854 | 2.854 |
| announcements | 409 | 409 |
| institution_notulen | 59 | 59 |
| school_assets | 5 | 5 |
| principal_records | 396 | 396 |
| school_cocurricular_plans | 108 | 108 |
| supervision_programs | 14 | 14 |
| supervision_assessments | 85 | 85 |
| academic_curriculum_versions | 6 | 6 |
| academic_reference_versions | 5 | 5 |
| transfer_requests | 138 | 138 |
| admin_messages | 147 | 147 |
| **Total 17 koleksi** | **18.510** | **18.511** |

Koleksi ke-18 adalah `system_config`. Pisahkan dari target impor. Pertahankan dokumen pengguna tambahan sampai ada keputusan yang sah.

| Koleksi tujuan yang tidak ditemukan pada tingkat utama | Sumber | Bukti dan batas |
|---|---:|---|
| attendance | 4.447 | Pembuat paket mengisi kekosongan per sekolah, kelas dan tanggal. Riwayat koreksi lengkap belum terbukti |
| pengesahan_dokumen | 9.721 | ID ditemukan pada arsip R2. Periksa kaitan dengan berkas final |
| rpm_modules | 23.312 | Indeks R2 memuat 23.311 RPM. Satu berkas sumber belum ditemukan |
| question_bank | 1.168 | Indeks R2 memuat 1.168 soal |

Skrip lama dapat membuat kerangka RPM, soal contoh dan presensi tanpa rincian. Jangan mengisi keempat koleksi secara otomatis. Tentukan sumber aktif dan sumber historis per operasi. Uji pembacaan keduanya melalui Hono pada S00.

## R2 dan isi paket

Audit menelusuri seluruh halaman daftar objek `edumuria-assets`. Untuk berkas modul dan logo, audit mencocokkan nama, ukuran dan ETag dengan hasil hitung lokal. Bandingkan isi secara terpisah jika cara unggah mengubah arti ETag.

| Kelompok | Objek | Bukti |
|---|---:|---|
| Modul fisik | 24.474 | Termasuk dalam pencocokan 24.479 objek modul |
| Isi tertanam | 5 | Isi terurai dari metadata sumber |
| Logo | 55 | Cocok dengan sumber |
| Indeks modul | 113 | Alamat modul cocok per sekolah |
| Paket utama | 168 | Dapat dibaca. ID siswa cocok per sekolah |
| Arsip | 168 | Dapat dibaca. ID pengesahan cocok per sekolah |
| Ringkasan global | 1 | Dapat dibaca |
| **Total** | **24.984** | Tidak mewakili jumlah dokumen Firestore |

| Isi paket | Jumlah | Isi paket | Jumlah |
|---|---:|---|---:|
| Siswa | 9.153 | Jadwal | 23.983 |
| Presensi | 31.453 | Jurnal mengajar | 66.737 |
| Entri buku | 69.928 | Nilai | 33.079 |
| Nilai formatif | 103.889 | Kalender | 8.106 |
| RPM | 23.311 | Soal | 1.168 |
| Pengesahan | 9.721 | Aktivitas dalam ringkasan | 69.230 |

Periksa [pembuat paket](../../scripts/migrate/build-and-upload-school-bundles.mjs) tanpa menjalankannya. Paket menggabungkan beberapa sumber serta menyingkirkan sebagian entri berulang. Hindari menjumlahkan salinan lintas layanan.

## Selisih yang menentukan keputusan pindah

| Pemilik | Bukti awal | Keputusan yang harus dicatat |
|---|---|---|
| PRE-02-A | 95 dari 9.248 baris siswa dilewati karena nama satu huruf. Empat sekolah, 29 aktif. Ada 915 profil lama | Pastikan identitas, keanggotaan dan hak akses. Jangan membuat akun dari kata sandi lama |
| PRE-02-B | Satu berkas RPM hilang. Dari 16.433 entri indeks, 375 tidak cocok. Ada 322 ID unik tanpa metadata | Bedakan perubahan versi, penghapusan dan kehilangan isi. Hanya empat ID cocok dengan riwayat hapus berdasarkan ID saja |
| PRE-02-B | 2.396 catatan penghapusan modul dan 82 penghapusan soal | Tentukan jejak minimal yang diperlukan tanpa menghidupkan kembali konten terhapus |
| PRE-02-C | Hanya 8.260 rincian aktivitas tersedia. Batas 45 hari menyisakan 60.970 peristiwa dalam ringkasan saja pada 107 sekolah | Pulihkan rincian yang diperlukan atau catat keputusan retensi. Simpan bukti batas pemulihan |
| PRE-02-C | 4.447 riwayat presensi, 172 dokumen perubahan kurikulum berisi data dan 68 dokumen rencana mingguan | Cocokkan versi dan urutan perubahan. Bedakan kolom kosong dan isi yang benar-benar hilang |
| PRE-03 | Data tujuan belum diuji dari salinan cloud mandiri | Pastikan ketersediaan, pemulihan dan akses dengan lingkup minimum. Laporkan batas pengujian secara terpisah |

Simpan hasil agregat di Git. Batasi data pribadi dan bahan pemulihan ke lokasi privat yang disetujui. Jangan sertakan kredensial, rekap sandi, data akun mentah, arsip sekolah, kode pembanding atau daftar jalur objek privat dalam repo. Cukup simpan spesifikasi yang dapat diuji dan contoh rekaan.
