# PRE-02 · Rekonsiliasi data

[Kartu PRE-02](../sesi/PRE-02.md) · [Status](../status.md) · [Kontrak migrasi](../migrasi-data.md) · [Prosedur migrasi harian](../prosedur-migrasi-harian.md)

27 Desember 2026 · **Lanjut** pada cabang `codex/edumuria-cloud-ready` (revisi awal `4664863`). Kontrak rekonsiliasi, pencadangan tujuan ke R2 privat, uji pemulihan terisolasi 18.513 dokumen operasional, rute baca riwayat Hono, serta seluruh 29 uji `PRE-02` dan 26 uji unit telah lulus penuh. Sebanyak 19.600 dari 132.383 dokumen sasaran telah tertulis dan terverifikasi SHA-256 pada hari pertama sebelum mencapai batas kuota harian paket gratis Firestore (20.000 penulisan dokumen per hari). Sebanyak 112.783 dokumen sisanya dijadwalkan otomatis melalui [prosedur migrasi harian](../prosedur-migrasi-harian.md) (`npm run pre02:daily`) hingga tuntas 100 persen. PRE-03 tetap `Menunggu` sampai seluruh 455 batch tersisa selesai ditulis dan dibaca balik.

## Keputusan wawancara pemilik

1. **Izin penulisan produksi dan pencadangan awal**: Pemilik memberi izin khusus untuk mencadangkan 18 koleksi operasional aktif ke R2 privat `edumuria-assets`, memigrasikan seluruh data lokal yang kurang ke Firestore `edumuriaapp` (database `default`), dan mengeksekusi penulisan bertahap setiap hari mengikuti batas kuota paket gratis Firestore sampai selesai penuh.
2. **Perlindungan koleksi privat sebelum S00**: Seluruh rekaman sumber lengkap, kolom pribadi terpisah, riwayat koreksi, rincian aktivitas, serta antrean tinjauan disimpan pada tujuh koleksi privat `pre02_*` yang otomatis tertutup aturan tolak bawaan pada `firestore.rules` bagi SDK klien langsung dan hanya dilayani baca saja lewat Hono `/api/data` sesuai peran serta `npsn`. Seluruh 18 koleksi operasional aktif tetap utuh agar aplikasi Pages aktif tidak terputus sebelum S00.
3. **Satu metadata RPM tanpa berkas fisik di sumber asal**: Setelah seluruh salinan lokal dan R2 memastikan berkas fisik memang tidak ada di sumber asal, metadata aslinya dimigrasikan utuh ke `pre02_source_records` serta `pre02_review_queue` dengan penanda `hilang_di_sumber_asal` dan `contentAvailable: false` tanpa isi rekaan di produksi, sedangkan [mockup-rpm.md](../../../tests/PRE-02/b/mockup-rpm.md) tetap berada khusus di folder uji.
4. **Rekaman sumber ambigu atau berkonflik**: Seluruh 95 baris siswa bernama satu huruf, 16 profil historis tanpa pasangan pasti, 1 pasangan profil berbeda instansi, 8 revisi RPM berselisih hash, dan 375 selisih entri indeks dimigrasikan 100 persen ke koleksi terstruktur privat beserta penanda tinjauan di `pre02_review_queue` tanpa mengarang nama, tanpa menggabungkan paksa, dan tanpa mengaktifkan akun lama.
5. **Batas sesi dan kelanjutan harian**: Kode alat migrasi harian, rute Hono, uji, dan pemetaan disimpan ke cabang `codex/edumuria-cloud-ready` dengan status `Lanjut`. PRE-03 baru dimulai di Codex Cloud sesudah `npm run pre02:daily` menyelesaikan seluruh batch dan baca balik 100 persen.

## Bukti pencadangan R2 dan pemulihan terisolasi

Sebelum penulisan pertama ke koleksi `pre02_*`, integrator menjalankan `node scripts/rekonsiliasi/cloud-migrator.mjs backup --snapshot-id=pre02-20261226`:

| Pemeriksaan tujuan dan cadangan | Hasil terverifikasi |
|---|---|
| Proyek dan basis data Firestore | `edumuriaapp`, database `default`, Firestore Native edisi Enterprise, paket kuota harian gratis (20.000 tulis dan 50.000 baca per hari) |
| Dokumen operasional yang dicadangkan | 18.513 dokumen pada 18 koleksi tingkat atas (`students` 9.153, `users` 890, `institutions` 168, `kaldik_events` 3.102, `class_books` 2.854, `class_schedules` 972, `announcements` 409, `principal_records` 396, `admin_messages` 147, `transfer_requests` 138, `school_cocurricular_plans` 108, `supervision_assessments` 85, `institution_notulen` 59, `supervision_programs` 14, `academic_curriculum_versions` 6, `academic_reference_versions` 5, `school_assets` 5, `system_config` 2) |
| Objek cadangan privat di R2 `edumuria-assets` | Arsip terkompresi (2.037.989 byte gzip, 13.819.329 byte JSON) beserta manifest di bawah awalan privat `backups/pre-02/pre02-20261226/` yang ditolak oleh `worker/storage.ts` terhadap seluruh permintaan klien |
| Uji unduh balik dan pemulihan terisolasi | Arsip diunduh kembali dari R2, diverifikasi SHA-256 terkompresi maupun terurai, lalu dipulihkan ke `RehearsalDestination` kosong dengan kecocokan 18.513 dari 18.513 dokumen (100 persen) |
| Pemeriksaan R2 dan modul tertanam | URL `r2.dev` nonaktif, domain khusus 0, total objek menjadi 24.986 (24.984 objek awal ditambah 2 objek cadangan `PRE-02`), dan kelima objek `.bin` hasil ekstraksi modul tertanam cocok byte demi byte dengan muatan `base64` sumber lokal |
| Saringan rahasia pada muatan bisnis | Sebanyak 899 bidang `authEmail` pada `users_tanpa_kredensial` disaring sebelum membentuk dokumen `pre02_source_records` sementara seluruh bidang bisnis lain dipertahankan utuh |

## Tabel akuntansi rekonsiliasi wajib PRE-02

Tabel berikut merinci pemetaan 100 persen sumber lokal ke dalam 132.383 dokumen sasaran pada tujuh koleksi privat `pre02_*` beserta status penulisan aktual sesudah siklus hari pertama.

| Kelompok dan satuan sumber | Jumlah asal | Cocok utuh di operasional | Ditambahkan ke `pre02_*` | Dilengkapi atau dipecah | Riwayat terstruktur | Duplikat atau konflik ditinjau | Belum terpetakan | Tujuan unik di `pre02_*` | Tertulis Hari 1 (terverifikasi SHA-256) | Sisa antrean harian |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 30 koleksi Firestore asal (rekaman induk di `pre02_source_records`) | 47.114 | 0 | 46.446 | 668 | 0 | 0 | 0 | 47.114 | 19.600 | 27.514 |
| 7 kelompok RTDB pusat (`pre02_source_records`, 899 `authEmail` disaring) | 1.532 | 0 | 1.532 | 0 | 0 | 0 | 0 | 1.532 | 0 | 1.532 |
| `aktivasi_guru` pada 41 instansi (336 entri dalam 41 dokumen `pre02_source_records`) | 41 | 0 | 0 | 0 | 41 | 0 | 0 | 41 | 0 | 41 |
| Pecahan dokumen besar > 180 KB (`pre02_source_chunks` untuk 668 dokumen induk) | 2.240 | 0 | 0 | 2.240 | 0 | 0 | 0 | 2.240 | 0 | 2.240 |
| Baris penempatan siswa dari 623 `class_rosters` (`pre02_student_placements`) | 9.248 | 0 | 0 | 9.153 | 0 | 95 | 0 | 9.248 | 0 | 9.248 |
| Peristiwa `daily_activity` pada 151 instansi (`pre02_daily_activity`: 8.260 jendela 45 hari + 60.970 historis + 1 uji) | 69.231 | 0 | 0 | 0 | 69.231 | 0 | 0 | 69.231 | 0 | 69.231 |
| Penanda hapus modul dan soal (`pre02_deletion_history`: 2.396 RPM + 82 soal) | 2.478 | 0 | 0 | 0 | 2.478 | 0 | 0 | 2.478 | 0 | 2.478 |
| Antrean tinjauan konflik dan selisih (`pre02_review_queue`: 95 siswa + 17 profil + 1 RPM hilang asal + 8 RPM beda revisi + 375 selisih indeks) | 496 | 0 | 0 | 0 | 0 | 496 | 0 | 496 | 0 | 496 |
| Manifest verifikasi agregat dan bukti cadangan (`pre02_manifests`) | 3 | 0 | 3 | 0 | 0 | 0 | 0 | 3 | 0 | 3 |
| 18 koleksi operasional aktif (dipertahankan utuh tanpa perubahan merusak) | 18.513 | 18.513 | 0 | 0 | 0 | 0 | 0 | 18.513 | 18.513 | 0 |
| **Total dokumen baru `pre02_*`** | **132.383** | **0** | **47.981** | **12.061** | **71.750** | **591** | **0** | **132.383** | **19.600** | **112.783** |

Rincian lengkap per jalur tersedia pada laporan ketiga subagen paralel:
1. **Jalur A** ([siswa-akun.md](../rekonsiliasi/siswa-akun.md)): 9.248 penempatan siswa dengan pemisahan `ayah`, `ibu`, `payah`, `pibu`, `wali`, pelestarian 1.591 `nisn` berawalan nol, penanda `nisOrigin`, 95 baris nama satu huruf (`21` benturan lintas kelas + `73` unik + `1` tanpa NIS/NISN), 915 `auth_profiles`, 899 `users_tanpa_kredensial`, 172 instansi, dan 896 keanggotaan.
2. **Jalur B** ([modul-soal.md](../rekonsiliasi/modul-soal.md)): 24.480 metadata `modul_konten` (24.466 berkas fisik + 5 tertanam lolos penuh, 8 selisih revisi ditinjau, 1 RPM `hilang_di_sumber_asal`), 1.308 pecahan `kelas_admin_index` (16.433 entri: 16.058 cocok + 375 ditinjau), 9.721 `pengesahan_dokumen`, dan 2.478 riwayat penghapusan nonaktif.
3. **Jalur C** ([aktivitas-kurikulum.md](../rekonsiliasi/aktivitas-kurikulum.md)): 69.231 peristiwa `daily_activity` (memulihkan seluruh 60.970 peristiwa di luar jendela 45 tanggal aktif pada 107 sekolah dan mengisolasi 1 peristiwa uji), 4.447 `attendance_history` (termasuk 132 tautan `edxClassCorrection`), 68 `promes1004` terkunci, 172 `curriculumOverrides`, 59 `institution_notulen`, 276 larik `notulen: []` kosong, serta 18 objek `openingBalances: {}` kosong.

## Hasil pengujian dan verifikasi kode

| Perintah | Hasil nyata |
|---|---|
| `npm run test:pre02` | **29 dari 29 uji lulus** (Jalur A 5, Jalur B 9, Jalur C 6, Integrasi 9 termasuk pemecahan dokumen > 180 KB, otorisasi Hono `/api/data` pada seluruh koleksi `pre02_*`, serta siklus jeda dan lanjut kuota harian `HTTP 429`) |
| `npm test` | **26 dari 26 uji unit Worker lulus** (autentikasi JWT, adaptor Firestore REST, Gemini memori sesi, push FCM, dan penyimpanan R2) |
| `npm run verify` | Pemeriksa rencana (1.245+ tautan lokal), `oxlint` (0 galat), `tsc -p tsconfig.worker.json`, 26 uji unit, `vite build`, dan `wrangler deploy --dry-run` lulus penuh |
| `npm run pre02:status` | Memastikan 56 dari 511 batch (19.600 dokumen) cocok penuh di Firestore dan memetakan 455 batch tersisa (112.783 dokumen) ke dalam 6 siklus tulis harian |

## Ketergantungan lokal yang tersisa dan cara melanjutkan

Selama 112.783 dokumen sisanya masih menunggu kuota tulis harian dan verifikasi baca balik bertahap selesai, komputer asal beserta folder `../edunexa-clone-data/data`, `../institution-npsn-map.json`, kunci akun layanan, dan folder `work/private/pre02-run/` tetap diperlukan setiap hari satu kali sesudah pukul `15.00 WIB` menggunakan perintah `npm run pre02:daily` sesuai [prosedur migrasi harian](../prosedur-migrasi-harian.md).

Untuk membatalkan perubahan kode atau dokumentasi sesi ini tanpa menyentuh data produksi yang sudah tertulis, gunakan `git revert` pada commit `PRE-02` terbaru di cabang `codex/edumuria-cloud-ready`. Setelah `npm run pre02:daily` melaporkan `"fullyCompleted": true`, perbarui status `PRE-02` menjadi `Lulus`, dorong bukti akhir ke cabang kerja, lalu lanjutkan `PRE-03` sepenuhnya di Codex Cloud.
